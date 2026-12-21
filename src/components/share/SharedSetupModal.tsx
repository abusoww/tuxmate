'use client';

import { useState, useMemo, useCallback, useRef, useEffect } from 'react';
import { Check, Copy, Download, FileCode2, SlidersHorizontal, Terminal, X } from 'lucide-react';
import { apps, distros, getIconUrl, getUniversalTarget, type AppData, type DistroId } from '@/lib/data';
import { isAurPackage } from '@/lib/aur';
import { generateInstallScript } from '@/lib/generateInstallScript';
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
    hasFlatpakFallbackPackages,
    flatpakFallbackAppNames,
    onNotify,
}: Omit<SharedSetupModalProps, 'sharedSetup'> & { sharedSetup: SharedSetupInfo }) {
    const isNix = distroId === 'nix';
    const [activeTab, setActiveTab] = useState<'command' | 'script'>('command');
    const [scriptCopied, setScriptCopied] = useState(false);
    const [isClosing, setIsClosing] = useState(false);
    const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const scriptCopyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const dialogElRef = useRef<HTMLDialogElement | null>(null);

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
        });
    }, [distroId, selectedApps, selectedHelper, hasYayInstalled, hasRpmFusionInstalled, useFlatpakFallback]);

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
                    className={`relative z-10 w-full md:max-w-3xl max-h-[90dvh] md:max-h-[86vh] flex flex-col bg-[var(--bg-primary)] border border-[var(--border-primary)] rounded-t-2xl md:rounded-2xl shadow-2xl overflow-hidden ${
                        isClosing ? 'animate-modal-exit' : 'animate-modal-enter'
                    }`}
                >
                    <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-[var(--border-primary)]">
                        <div className="flex items-start gap-3 min-w-0">
                            <div
                                className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5"
                                style={{ backgroundColor: `color-mix(in srgb, ${distroColor}, transparent 82%)` }}
                            >
                                <DistroIcon url={currentDistro?.iconUrl || ''} name={currentDistro?.name || distroId} size={20} />
                            </div>
                            <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-2">
                                    <span className="text-[10.5px] font-mono uppercase tracking-[0.14em] text-[var(--text-muted)] font-semibold">
                                        Shared Setup
                                    </span>
                                    <span
                                        className="text-[11px] font-medium px-2 py-px rounded-full"
                                        style={{
                                            backgroundColor: `color-mix(in srgb, ${distroColor}, transparent 84%)`,
                                            color: `color-mix(in srgb, ${distroColor} 65%, var(--text-primary))`,
                                        }}
                                    >
                                        {currentDistro?.name || distroId}
                                        {hasFlatpakFallbackPackages ? ' + Flatpak' : ''}
                                    </span>
                                </div>
                                <h2
                                    id="shared-setup-title"
                                    className="font-heading text-base sm:text-lg font-bold text-[var(--text-primary)] leading-snug mt-0.5 break-words"
                                >
                                    {sharedSetup.note
                                        ? sharedSetup.note
                                        : `${includedApps.length} app${includedApps.length !== 1 ? 's' : ''} ready to install`}
                                </h2>
                                {sharedSetup.note && (
                                    <p className="text-xs text-[var(--text-muted)] mt-0.5">
                                        {includedApps.length} app{includedApps.length !== 1 ? 's' : ''} pre-selected · review before running
                                    </p>
                                )}
                            </div>
                        </div>

                        <button
                            type="button"
                            onClick={requestClose}
                            className="p-1.5 rounded-lg hover:bg-[var(--bg-hover)] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors shrink-0"
                            aria-label="Close shared setup summary"
                        >
                            <X className="w-5 h-5" />
                        </button>
                    </div>

                    <div className="flex-1 overflow-y-auto p-5 space-y-4 scrollbar-thin">
                        <div>
                            <p className="text-[10.5px] uppercase tracking-[0.14em] text-[var(--text-muted)] font-semibold mb-2">
                                Included apps ({includedApps.length})
                            </p>
                            <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto pr-1 scrollbar-thin">
                                {includedApps.map(app => {
                                    const pkg = getPackageName(app.id);
                                    const isFp = isFlatpakFallback(app.id);
                                    const isAur = distroId === 'arch' && Boolean(app.targets.arch && isAurPackage(app.targets.arch));
                                    const universal = getUniversalTarget(app, distroId);

                                    return (
                                        <span
                                            key={app.id}
                                            title={pkg ? `${app.name}: ${pkg}` : app.name}
                                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-secondary)]/70 text-xs text-[var(--text-primary)]"
                                        >
                                            <AppIcon url={getIconUrl(app.icon, app.id)} name={app.name} />
                                            <span className="font-medium">{app.name}</span>
                                            {isFp && (
                                                <span className="text-[9.5px] font-mono uppercase px-1 rounded bg-[#4A90D9]/15 text-[var(--flatpak-text)]">
                                                    FP
                                                </span>
                                            )}
                                            {isAur && (
                                                <span className="text-[9.5px] font-mono uppercase px-1 rounded bg-[#1793D1]/15 text-[var(--aur-text)]">
                                                    AUR
                                                </span>
                                            )}
                                            {universal === 'script' && (
                                                <span className="text-[9.5px] font-mono uppercase px-1 rounded bg-amber-500/15 text-[var(--warn-text)]">
                                                    SH
                                                </span>
                                            )}
                                            {universal === 'npm' && (
                                                <span className="text-[9.5px] font-mono uppercase px-1 rounded bg-rose-500/15 text-[var(--npm-text)]">
                                                    NPM
                                                </span>
                                            )}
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
                            hasFlatpakFallbackPackages={hasFlatpakFallbackPackages}
                            flatpakFallbackAppNames={flatpakFallbackAppNames}
                        />

                        <div className="rounded-xl border border-[var(--border-primary)] bg-[var(--bg-secondary)] overflow-hidden">
                            <div className="flex items-center justify-between gap-2 px-3.5 py-2 border-b border-[var(--border-primary)] bg-[var(--bg-tertiary)]/45">
                                <div role="tablist" aria-label="Output format" className="flex items-center gap-1.5">
                                    <button
                                        type="button"
                                        role="tab"
                                        aria-selected={activeTab === 'command'}
                                        onClick={() => setActiveTab('command')}
                                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all duration-150 ${
                                            activeTab === 'command'
                                                ? 'bg-[var(--bg-primary)] text-[var(--text-primary)] shadow-xs border border-[var(--border-secondary)]'
                                                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                                        }`}
                                    >
                                        <Terminal className="w-3.5 h-3.5" />
                                        <span>{isNix ? 'Snippet' : 'One-Liner'}</span>
                                    </button>
                                    <button
                                        type="button"
                                        role="tab"
                                        aria-selected={activeTab === 'script'}
                                        onClick={() => setActiveTab('script')}
                                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all duration-150 ${
                                            activeTab === 'script'
                                                ? 'bg-[var(--bg-primary)] text-[var(--text-primary)] shadow-xs border border-[var(--border-secondary)]'
                                                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                                        }`}
                                    >
                                        <FileCode2 className="w-3.5 h-3.5" />
                                        <span>{isNix ? 'configuration.nix' : 'Full Script (.sh)'}</span>
                                    </button>
                                </div>
                            </div>

                            {activeTab === 'command' ? (
                                <div className="p-4 font-mono text-xs sm:text-sm leading-relaxed overflow-x-auto max-h-44 scrollbar-thin">
                                    <div className="flex items-start gap-2.5">
                                        {!isNix && (
                                            <span className="select-none shrink-0 font-bold" style={{ color: distroColor }}>
                                                $
                                            </span>
                                        )}
                                        <code className="flex-1 min-w-0 text-[var(--text-primary)] whitespace-pre-wrap break-words select-text [overflow-wrap:anywhere]">
                                            {command}
                                        </code>
                                    </div>
                                </div>
                            ) : (
                                <pre className="p-4 font-mono text-xs leading-[1.6] text-[var(--text-primary)] overflow-x-auto max-h-56 scrollbar-thin select-text">
                                    <code>{fullScript}</code>
                                </pre>
                            )}
                        </div>
                    </div>

                    <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2 px-5 py-3.5 pb-[calc(0.9rem+env(safe-area-inset-bottom))] sm:pb-3.5 border-t border-[var(--border-primary)]/70 bg-[var(--bg-secondary)]/30">
                        <div className="grid grid-cols-2 sm:flex sm:items-center gap-2">
                            <button
                                type="button"
                                onClick={requestClose}
                                className="inline-flex items-center justify-center gap-1.5 h-10 px-3.5 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-secondary)] hover:bg-[var(--bg-hover)] text-xs sm:text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] active:scale-[0.98] transition-all"
                            >
                                <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />
                                <span>Customize apps</span>
                            </button>

                            <button
                                type="button"
                                onClick={onDownload}
                                className="inline-flex items-center justify-center gap-1.5 h-10 px-3.5 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-primary)] hover:bg-[var(--bg-hover)] text-xs sm:text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] active:scale-[0.98] transition-all"
                            >
                                <Download className="w-4 h-4 shrink-0" />
                                <span>{isNix ? 'Download .nix' : 'Download .sh'}</span>
                            </button>
                        </div>

                        <button
                            type="button"
                            onClick={() => void handleCopyActive()}
                            className={`w-full sm:w-auto inline-flex items-center justify-center gap-1.5 h-10 px-4 rounded-xl text-xs sm:text-sm font-semibold shadow-xs hover:brightness-110 active:scale-[0.98] transition-all ${
                                isCurrentCopied ? 'bg-emerald-600 text-white' : ''
                            }`}
                            style={isCurrentCopied ? undefined : { backgroundColor: distroColor, color: distroOnColor }}
                        >
                            {isCurrentCopied ? <Check className="w-4 h-4 check-draw" /> : <Copy className="w-4 h-4" />}
                            <span>
                                {isCurrentCopied
                                    ? 'Copied!'
                                    : activeTab === 'script'
                                        ? `Copy ${isNix ? '.nix' : 'Script'}`
                                        : `Copy ${isNix ? 'Snippet' : 'Command'}`}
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
