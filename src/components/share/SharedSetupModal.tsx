'use client';

import { useState, useMemo, useCallback, useRef, useEffect, useLayoutEffect } from 'react';
import { Check, Copy, Download, SlidersHorizontal, X } from 'lucide-react';
import { apps, distros, getIconUrl, getUniversalTarget, type AppData, type DistroId } from '@/lib/data';
import { isAurPackage } from '@/lib/aur';
import { isRpmFusionPackage } from '@/lib/rpmFusion';
import { isUnfreePackage } from '@/lib/nixUnfree';
import { isChimeraUserPackage } from '@/lib/chimeraUser';
import { generateInstallScript } from '@/lib/generateInstallScript';
import type { NixOutputMode } from '@/lib/scripts';
import { copyToClipboard } from '@/lib/clipboard';
import { modalDialogRef, markDialogClosing, useBodyScrollLock, MODAL_DIALOG_CLASS } from '@/lib/dialog';
import { DistroIcon } from '@/components/distro/DistroIcon';
import { AppIcon } from '@/components/app/AppIcon';
import { DistroRepoOptions } from '@/components/command/DistroRepoOptions';
import type { SharedSetupInfo } from '@/hooks/useLinuxInit';

interface SharedSetupModalProps {
    sharedSetup: SharedSetupInfo | null;
    onDismiss: () => void;
    command: string;
    selectedApps: Set<string>;
    copied: boolean;
    onCopyCommand: () => void;
    onDownload: () => void;
    distroId: DistroId;
    useFlatpakFallback: boolean;
    isFlatpakFallback: (id: string) => boolean;
    getPackageName: (id: string) => string | null;
    hasAurPackages: boolean;
    aurAppNames: string[];
    hasYayInstalled: boolean;
    setHasYayInstalled: (value: boolean) => void;
    selectedHelper: 'yay' | 'paru';
    setSelectedHelper: (helper: 'yay' | 'paru') => void;
    hasRpmFusionPackages: boolean;
    rpmFusionAppNames: string[];
    hasRpmFusionInstalled: boolean;
    setHasRpmFusionInstalled: (value: boolean) => void;
    hasUnfreePackages: boolean;
    unfreeAppNames: string[];
    nixMode?: NixOutputMode;
    setNixMode?: (mode: NixOutputMode) => void;
    hasFlatpakFallbackPackages: boolean;
    flatpakFallbackAppNames: string[];
    onNotify?: (message: string, tone?: 'ok' | 'err') => void;
}

const APP_MAP = new Map<string, AppData>(apps.map(a => [a.id, a]));

function SharedSetupModalContent({
    sharedSetup,
    onDismiss,
    command,
    selectedApps,
    copied,
    onCopyCommand,
    onDownload,
    distroId,
    useFlatpakFallback,
    isFlatpakFallback,
    getPackageName,
    hasAurPackages,
    aurAppNames,
    hasYayInstalled,
    setHasYayInstalled,
    selectedHelper,
    setSelectedHelper,
    hasRpmFusionPackages,
    rpmFusionAppNames,
    hasRpmFusionInstalled,
    setHasRpmFusionInstalled,
    hasUnfreePackages,
    unfreeAppNames,
    nixMode = 'nixos',
    setNixMode,
    hasFlatpakFallbackPackages,
    flatpakFallbackAppNames,
    onNotify,
}: Omit<SharedSetupModalProps, 'sharedSetup'> & { sharedSetup: SharedSetupInfo }) {
    const isNix = distroId === 'nix';
    const isNixConfig = isNix && nixMode !== 'shell';
    const nixFileName = nixMode === 'home-manager' ? 'home.nix' : 'configuration.nix';
    const [activeTab, setActiveTab] = useState<'command' | 'script'>('command');
    const [scriptCopied, setScriptCopied] = useState(false);
    const [isClosing, setIsClosing] = useState(false);
    const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const scriptCopyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const dialogElRef = useRef<HTMLDialogElement | null>(null);
    const tabRefs = useRef<Record<'command' | 'script', HTMLButtonElement | null>>({
        command: null,
        script: null,
    });
    const [tabIndicator, setTabIndicator] = useState<{ left: number; width: number; ready: boolean }>({
        left: 0,
        width: 0,
        ready: false,
    });

    useLayoutEffect(() => {
        const el = tabRefs.current[activeTab];
        if (!el) return;
        const nextLeft = el.offsetLeft;
        const nextWidth = el.offsetWidth;
        setTabIndicator(prev =>
            prev.left === nextLeft && prev.width === nextWidth && prev.ready
                ? prev
                : { left: nextLeft, width: nextWidth, ready: true }
        );
    }, [activeTab, isNixConfig, nixFileName]);

    useBodyScrollLock(true);

    const attachDialogRef = useCallback((el: HTMLDialogElement | null) => {
        dialogElRef.current = el;
        return modalDialogRef(el);
    }, []);

    const currentDistro = useMemo(
        () => distros.find(d => d.id === distroId),
        [distroId]
    );
    const distroColor = currentDistro?.color || 'var(--accent)';
    const distroOnColor = currentDistro?.onColor || '#ffffff';

    const includedApps = useMemo(() => {
        return Array.from(selectedApps)
            .map(id => APP_MAP.get(id))
            .filter((app): app is AppData => Boolean(app));
    }, [selectedApps]);

    const fullScript = useMemo(() => {
        if (selectedApps.size === 0) return '';
        return generateInstallScript({
            distroId,
            selectedAppIds: selectedApps,
            helper: selectedHelper,
            hasAurHelperInstalled: hasYayInstalled,
            hasRpmFusionInstalled,
            useFlatpakFallback,
            nixMode,
        });
    }, [distroId, selectedApps, selectedHelper, hasYayInstalled, hasRpmFusionInstalled, useFlatpakFallback, nixMode]);

    const cancelCloseTimer = useCallback(() => {
        if (closeTimerRef.current) {
            clearTimeout(closeTimerRef.current);
            closeTimerRef.current = null;
        }
    }, []);

    useEffect(() => {
        return () => {
            cancelCloseTimer();
            if (scriptCopyTimerRef.current) clearTimeout(scriptCopyTimerRef.current);
        };
    }, [cancelCloseTimer]);

    const requestClose = useCallback(() => {
        if (closeTimerRef.current) return;
        markDialogClosing(dialogElRef.current);
        setIsClosing(true);
        closeTimerRef.current = setTimeout(() => {
            closeTimerRef.current = null;
            setIsClosing(false);
            onDismiss();
        }, 160);
    }, [onDismiss]);

    const handleNativeClose = useCallback(() => {
        cancelCloseTimer();
        setIsClosing(false);
        onDismiss();
    }, [cancelCloseTimer, onDismiss]);

    const handleCopyActive = useCallback(async () => {
        if (activeTab === 'command') {
            onCopyCommand();
            return;
        }
        const ok = await copyToClipboard(fullScript);
        if (!ok) {
            onNotify?.('Clipboard blocked. Select and copy the script manually.', 'err');
            return;
        }
        setScriptCopied(true);
        if (scriptCopyTimerRef.current) clearTimeout(scriptCopyTimerRef.current);
        scriptCopyTimerRef.current = setTimeout(() => setScriptCopied(false), 2500);
    }, [activeTab, fullScript, onCopyCommand, onNotify]);

    const isCurrentCopied = activeTab === 'command' ? copied : scriptCopied;

    return (
        <dialog
            ref={attachDialogRef}
            data-closing={isClosing ? 'true' : undefined}
            aria-labelledby="shared-setup-title"
            className={MODAL_DIALOG_CLASS}
            onCancel={(e) => {
                e.preventDefault();
                requestClose();
            }}
            onClose={(e) => {
                if (e.currentTarget.open) return;
                handleNativeClose();
            }}
        >
            <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center md:p-4">
                <div
                    className={`fixed inset-0 bg-black/50 backdrop-blur-xs ${isClosing ? 'animate-fade-out' : 'animate-fade-in'}`}
                    onClick={requestClose}
                    aria-hidden="true"
                />

                <div
                    className={`relative z-10 w-full md:max-w-3xl max-h-[90dvh] md:max-h-[86vh] flex flex-col bg-[var(--bg-primary)] border border-[var(--border-secondary)] rounded-t-2xl md:rounded-[12px] shadow-2xl overflow-hidden ${
                        isClosing ? 'animate-modal-exit' : 'animate-modal-enter'
                    }`}
                >
                    <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-[var(--border-primary)]">
                        <div className="flex items-start gap-3 min-w-0">
                            <div className="mt-0.5 shrink-0">
                                <DistroIcon url={currentDistro?.iconUrl || ''} name={currentDistro?.name || distroId} size={22} />
                            </div>
                            <div className="min-w-0">
                                <p className="text-xs font-medium text-[var(--text-muted)]">
                                    Shared setup &middot;{' '}
                                    <span className="text-[var(--text-secondary)]">
                                        {currentDistro?.name || distroId}
                                        {hasFlatpakFallbackPackages ? ' + Flatpak' : ''}
                                    </span>
                                </p>
                                <h2
                                    id="shared-setup-title"
                                    className="text-base sm:text-lg font-bold tracking-[-0.015em] text-[var(--text-primary)] leading-snug mt-0.5 break-words"
                                >
                                    {sharedSetup.note
                                        ? sharedSetup.note
                                        : `${includedApps.length} app${includedApps.length !== 1 ? 's' : ''} ready to install`}
                                </h2>
                                {sharedSetup.note && (
                                    <p className="text-xs text-[var(--text-muted)] mt-0.5">
                                        {includedApps.length} app{includedApps.length !== 1 ? 's' : ''} pre-selected &middot; review before running
                                    </p>
                                )}
                            </div>
                        </div>

                        <button
                            type="button"
                            onClick={requestClose}
                            className="p-1.5 rounded-[7px] hover:bg-[var(--bg-hover)] text-[var(--text-muted)] hover:text-[var(--text-primary)] pressable shrink-0 cursor-pointer"
                            aria-label="Close shared setup summary"
                        >
                            <X className="w-[18px] h-[18px]" />
                        </button>
                    </div>

                    <div className="flex-1 overflow-y-auto p-5 space-y-4 scrollbar-thin">
                        <div>
                            <p className="text-xs font-semibold text-[var(--text-muted)] mb-2">
                                Included apps ({includedApps.length})
                            </p>
                            <div className="flex flex-wrap gap-x-3.5 gap-y-2 max-h-36 overflow-y-auto pr-1 scrollbar-thin">
                                {includedApps.map(app => {
                                    const pkg = getPackageName(app.id);
                                    const isFp = isFlatpakFallback(app.id);
                                    const isAur = distroId === 'arch' && Boolean(app.targets.arch && isAurPackage(app.targets.arch));
                                    const isRpmf = distroId === 'fedora' && Boolean(app.targets.fedora && isRpmFusionPackage(app.targets.fedora));
                                    const isUnfree = distroId === 'nix' && Boolean(app.targets.nix && isUnfreePackage(app.targets.nix));
                                    const isChimeraUser = distroId === 'chimera' && Boolean(app.targets.chimera && isChimeraUserPackage(app.targets.chimera));
                                    const universal = getUniversalTarget(app, distroId);

                                    return (
                                        <span
                                            key={app.id}
                                            title={pkg ? `${app.name}: ${pkg}` : app.name}
                                            className="inline-flex items-center gap-1.5 text-[13px] text-[var(--text-primary)]"
                                        >
                                            <AppIcon url={getIconUrl(app.icon, app.id)} name={app.name} />
                                            <span className="font-medium">{app.name}</span>
                                            {isFp && <span className="text-[10.5px] font-mono text-[var(--flatpak-text)]">flatpak</span>}
                                            {isAur && <span className="text-[10.5px] font-mono text-[var(--aur-text)]">aur</span>}
                                            {isRpmf && <span className="text-[10.5px] font-mono text-[var(--rpmf-text)]">rpmf</span>}
                                            {isUnfree && <span className="text-[10.5px] font-mono text-[var(--warn-text)]">unfree</span>}
                                            {isChimeraUser && <span className="text-[10.5px] font-mono text-[var(--chimera-text)]">user</span>}
                                            {universal === 'script' && <span className="text-[10.5px] font-mono text-[var(--warn-text)]">script</span>}
                                            {universal === 'npm' && <span className="text-[10.5px] font-mono text-[var(--npm-text)]">npm</span>}
                                        </span>
                                    );
                                })}
                            </div>
                        </div>

                        <DistroRepoOptions
                            distroId={distroId}
                            hasAurPackages={hasAurPackages}
                            aurAppNames={aurAppNames}
                            selectedHelper={selectedHelper}
                            setSelectedHelper={setSelectedHelper}
                            hasYayInstalled={hasYayInstalled}
                            setHasYayInstalled={setHasYayInstalled}
                            hasRpmFusionPackages={hasRpmFusionPackages}
                            rpmFusionAppNames={rpmFusionAppNames}
                            hasRpmFusionInstalled={hasRpmFusionInstalled}
                            setHasRpmFusionInstalled={setHasRpmFusionInstalled}
                            hasUnfreePackages={hasUnfreePackages}
                            unfreeAppNames={unfreeAppNames}
                            nixMode={nixMode}
                            setNixMode={setNixMode}
                            hasFlatpakFallbackPackages={hasFlatpakFallbackPackages}
                            flatpakFallbackAppNames={flatpakFallbackAppNames}
                        />

                        <div>
                            <div role="tablist" aria-label="Output format" className="relative flex items-center gap-5 border-b border-[var(--border-primary)] mb-3">
                                {tabIndicator.ready && (
                                    <span
                                        aria-hidden="true"
                                        className="pointer-events-none absolute bottom-0 left-0 h-[2px] rounded-t drawer-tab-indicator"
                                        style={{
                                            width: `${tabIndicator.width}px`,
                                            transform: `translateX(${tabIndicator.left}px)`,
                                            backgroundColor: distroColor,
                                            transition: 'transform 220ms var(--ease-out), width 220ms var(--ease-out)',
                                        }}
                                    />
                                )}
                                <button
                                    ref={(el) => { tabRefs.current.command = el; }}
                                    type="button"
                                    role="tab"
                                    aria-selected={activeTab === 'command'}
                                    onClick={() => setActiveTab('command')}
                                    className={`relative h-9 text-xs font-semibold pressable cursor-pointer ${
                                        activeTab === 'command'
                                            ? 'text-[var(--text-primary)]'
                                            : 'text-[var(--text-muted)] hover:text-[var(--text-secondary)]'
                                    }`}
                                >
                                    <span>{isNixConfig ? 'Snippet' : 'One-Liner'}</span>
                                </button>
                                <button
                                    ref={(el) => { tabRefs.current.script = el; }}
                                    type="button"
                                    role="tab"
                                    aria-selected={activeTab === 'script'}
                                    onClick={() => setActiveTab('script')}
                                    className={`relative h-9 text-xs font-semibold pressable cursor-pointer ${
                                        activeTab === 'script'
                                            ? 'text-[var(--text-primary)]'
                                            : 'text-[var(--text-muted)] hover:text-[var(--text-secondary)]'
                                    }`}
                                >
                                    <span>{isNixConfig ? nixFileName : 'Full Script (.sh)'}</span>
                                </button>
                            </div>

                            {activeTab === 'command' ? (
                                <div key="shared-cmd" className="rounded-[9px] border border-[var(--border-primary)] bg-[var(--bg-well)] p-4 font-mono text-xs sm:text-[13px] leading-relaxed overflow-x-auto max-h-44 scrollbar-thin animate-mobile-tab">
                                    <div className="flex items-start gap-2.5">
                                        {!isNixConfig && (
                                            <span className="select-none shrink-0 font-bold" style={{ color: `var(--distro-${distroId})` }}>
                                                $
                                            </span>
                                        )}
                                        <code className="flex-1 min-w-0 text-[var(--text-primary)] whitespace-pre-wrap break-words select-text [overflow-wrap:anywhere]">
                                            {command}
                                        </code>
                                    </div>
                                </div>
                            ) : (
                                <pre key="shared-script" className="rounded-[9px] border border-[var(--border-primary)] bg-[var(--bg-well)] p-4 font-mono text-xs leading-[1.6] text-[var(--text-primary)] overflow-x-auto max-h-56 scrollbar-thin select-text animate-mobile-tab">
                                    <code>{fullScript}</code>
                                </pre>
                            )}
                        </div>
                    </div>

                    <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2 px-5 py-3.5 pb-[calc(0.9rem+env(safe-area-inset-bottom))] sm:pb-3.5 border-t border-[var(--border-primary)]">
                        <div className="grid grid-cols-2 sm:flex sm:items-center gap-2">
                            <button
                                type="button"
                                onClick={requestClose}
                                className="inline-flex items-center justify-center gap-1.5 h-10 px-3.5 rounded-[7px] border border-[var(--border-primary)] bg-[var(--bg-secondary)] hover:bg-[var(--bg-tertiary)] text-xs sm:text-sm font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] pressable cursor-pointer"
                            >
                                <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />
                                <span>Customize apps</span>
                            </button>

                            <button
                                type="button"
                                onClick={onDownload}
                                className="inline-flex items-center justify-center gap-1.5 h-10 px-3.5 rounded-[7px] border border-[var(--border-primary)] bg-[var(--bg-secondary)] hover:bg-[var(--bg-tertiary)] text-xs sm:text-sm font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] pressable cursor-pointer"
                            >
                                <Download className="w-4 h-4 shrink-0" />
                                <span>{isNixConfig ? `Download ${nixFileName}` : 'Download .sh'}</span>
                            </button>
                        </div>

                        <button
                            type="button"
                            onClick={() => void handleCopyActive()}
                            className={`w-full sm:w-auto inline-flex items-center justify-center gap-1.5 h-10 px-4 rounded-[7px] text-xs sm:text-sm font-bold hover:brightness-108 pressable cursor-pointer ${
                                isCurrentCopied ? 'bg-emerald-600 text-white' : ''
                            }`}
                            style={isCurrentCopied ? undefined : { backgroundColor: distroColor, color: distroOnColor }}
                        >
                            {isCurrentCopied ? <Check className="w-4 h-4 check-draw" /> : <Copy className="w-4 h-4" />}
                            <span>
                                {isCurrentCopied
                                    ? 'Copied!'
                                    : activeTab === 'script'
                                        ? `Copy ${isNixConfig ? nixFileName : 'Script'}`
                                        : `Copy ${isNixConfig ? 'Snippet' : 'Command'}`}
                            </span>
                        </button>
                    </div>
                </div>
            </div>
        </dialog>
    );
}

export function SharedSetupModal({ sharedSetup, ...rest }: SharedSetupModalProps) {
    if (!sharedSetup || rest.selectedApps.size === 0) return null;
    return <SharedSetupModalContent sharedSetup={sharedSetup} {...rest} />;
}
