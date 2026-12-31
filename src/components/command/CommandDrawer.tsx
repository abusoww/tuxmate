'use client';

import { useState, useMemo, useCallback, useRef, useEffect, useLayoutEffect } from 'react';
import { Check, Copy, X, Download, Share2, FileDown, Upload } from 'lucide-react';
import { apps, distros, getIconUrl, type DistroId } from '@/lib/data';
import { generateInstallScript } from '@/lib/generateInstallScript';
import type { NixOutputMode } from '@/lib/scripts';
import { copyToClipboard } from '@/lib/clipboard';
import { DistroRepoOptions } from './DistroRepoOptions';
import { AppIcon } from '@/components/app/AppIcon';
import { modalDialogRef, markDialogClosing, useBodyScrollLock, MODAL_DIALOG_CLASS } from '@/lib/dialog';

interface CommandDrawerProps {
    isOpen: boolean;
    onClose: () => void;
    command: string;
    selectedApps: Set<string>;
    selectedCount: number;
    copied: boolean;
    linkCopied: boolean;
    onCopyCommand: () => void;
    onDownload: () => void;
    onShareLink: () => void;
    onExportProfile: () => void;
    onImportProfile: () => void;
    onToggleApp?: (appId: string) => void;
    getPackageName?: (appId: string) => string | null;
    distroColor: string;
    distroId: DistroId;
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
    useFlatpakFallback: boolean;
    hasFlatpakFallbackPackages: boolean;
    flatpakFallbackAppNames: string[];
    onNotify?: (message: string, tone?: 'ok' | 'err') => void;
}

function CommandDrawerContent({
    onClose,
    command,
    selectedApps,
    selectedCount,
    copied,
    linkCopied,
    onCopyCommand,
    onDownload,
    onShareLink,
    onExportProfile,
    onImportProfile,
    onToggleApp,
    getPackageName,
    distroColor,
    distroId,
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
    useFlatpakFallback,
    hasFlatpakFallbackPackages,
    flatpakFallbackAppNames,
    onNotify,
}: Omit<CommandDrawerProps, 'isOpen'>) {
    const isNix = distroId === 'nix';
    const isNixConfig = isNix && nixMode !== 'shell';
    const currentDistro = distros.find(d => d.id === distroId);
    const distroOnColor = currentDistro?.onColor || '#ffffff';
    const [activeTab, setActiveTab] = useState<'command' | 'script' | 'apps'>('command');
    const [scriptCopied, setScriptCopied] = useState(false);
    const [isClosing, setIsClosing] = useState(false);
    const tabRefs = useRef<Record<'command' | 'script' | 'apps', HTMLButtonElement | null>>({
        command: null,
        script: null,
        apps: null,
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
    }, [activeTab, selectedCount, nixMode]);
    const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const scriptCopyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const dialogElRef = useRef<HTMLDialogElement | null>(null);

    useBodyScrollLock(true);

    const attachDialogRef = useCallback((el: HTMLDialogElement | null) => {
        dialogElRef.current = el;
        return modalDialogRef(el);
    }, []);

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
            onClose();
        }, 180);
    }, [onClose]);

    const handleNativeClose = useCallback(() => {
        cancelCloseTimer();
        setIsClosing(false);
        onClose();
    }, [cancelCloseTimer, onClose]);

    const fullScript = useMemo(() => {
        if (selectedCount === 0) return '';
        return generateInstallScript({
            distroId,
            selectedAppIds: selectedApps,
            helper: selectedHelper,
            hasAurHelperInstalled: hasYayInstalled,
            hasRpmFusionInstalled,
            useFlatpakFallback,
            nixMode,
        });
    }, [selectedCount, distroId, selectedApps, selectedHelper, hasYayInstalled, hasRpmFusionInstalled, useFlatpakFallback, nixMode]);

    const selectedAppList = useMemo(
        () => apps.filter(app => selectedApps.has(app.id)),
        [selectedApps]
    );

    const handleCopyActive = async () => {
        if (selectedCount === 0) return;
        if (activeTab === 'script') {
            if (!fullScript) return;
            const ok = await copyToClipboard(fullScript);
            if (!ok) {
                onNotify?.('Clipboard blocked. Select and copy manually.', 'err');
                return;
            }
            setScriptCopied(true);
            if (scriptCopyTimerRef.current) clearTimeout(scriptCopyTimerRef.current);
            scriptCopyTimerRef.current = setTimeout(() => setScriptCopied(false), 2500);
            return;
        }
        if (!command) return;
        onCopyCommand();
    };

    const isCurrentCopied = activeTab === 'script' ? scriptCopied : copied;
    const nixFileLabel = nixMode === 'home-manager' ? 'home.nix' : 'configuration.nix';

    return (
        <dialog
            ref={attachDialogRef}
            data-closing={isClosing ? 'true' : undefined}
            aria-labelledby="drawer-title"
            className={MODAL_DIALOG_CLASS}
            onCancel={(e) => {
                e.preventDefault();
                requestClose();
            }}
            onClose={(e) => {
                // Ignore stale queued close events after React Strict Mode ref cleanup + re-open.
                if (e.currentTarget.open) return;
                handleNativeClose();
            }}
        >
            <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center md:p-4">
                <div
                    className={`fixed inset-0 bg-black/50 backdrop-blur-[2px] ${isClosing ? 'animate-fade-out' : 'animate-fade-in'}`}
                    onClick={requestClose}
                    aria-hidden="true"
                />

                <div
                    className={`relative z-10 w-full md:max-w-3xl max-h-[86vh] flex flex-col bg-[var(--bg-primary)] border border-[var(--border-secondary)] rounded-t-2xl md:rounded-[12px] shadow-2xl overflow-hidden ${
                        isClosing ? 'animate-modal-exit' : 'animate-modal-enter'
                    }`}
                >
                    <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-[var(--border-primary)]">
                        <div className="min-w-0">
                            <h3 id="drawer-title" className="text-[16px] font-bold tracking-[-0.015em] text-[var(--text-primary)] truncate">
                                {currentDistro?.name || distroId} &middot; {selectedCount} app{selectedCount !== 1 ? 's' : ''}
                            </h3>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                            <button
                                type="button"
                                onClick={onImportProfile}
                                className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-[7px] text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] pressable cursor-pointer"
                                title="Import JSON profile"
                            >
                                <Upload className="w-3.5 h-3.5" />
                                <span className="hidden sm:inline">Import</span>
                            </button>
                            <button
                                type="button"
                                onClick={onExportProfile}
                                className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-[7px] text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] pressable cursor-pointer"
                                title="Export JSON profile"
                            >
                                <FileDown className="w-3.5 h-3.5" />
                                <span className="hidden sm:inline">Export</span>
                            </button>
                            <button
                                type="button"
                                onClick={onShareLink}
                                className={`inline-flex items-center gap-1.5 h-8 px-2.5 rounded-[7px] text-xs font-medium pressable cursor-pointer ${
                                    linkCopied
                                        ? 'text-[var(--success-text)]'
                                        : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
                                }`}
                                title="Share setup link"
                            >
                                {linkCopied ? <Check className="w-3.5 h-3.5 check-draw" /> : <Share2 className="w-3.5 h-3.5" />}
                                <span className="hidden sm:inline">{linkCopied ? 'Copied' : 'Share'}</span>
                            </button>
                            <button
                                type="button"
                                onClick={requestClose}
                                className="p-1.5 rounded-[7px] hover:bg-[var(--bg-hover)] text-[var(--text-muted)] hover:text-[var(--text-primary)] pressable ml-1 cursor-pointer"
                                aria-label="Close preview"
                            >
                                <X className="w-[18px] h-[18px]" />
                            </button>
                        </div>
                    </div>

                    <div className="flex items-center justify-between gap-3 px-5 border-b border-[var(--border-primary)]">
                        <div role="tablist" aria-label="Output format" className="relative flex items-center gap-5">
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
                            {([
                                { id: 'command' as const, label: isNixConfig ? 'Snippet' : 'One-liner' },
                                { id: 'script' as const, label: isNixConfig ? nixFileLabel : 'Full script (.sh)' },
                                { id: 'apps' as const, label: `Apps (${selectedCount})` },
                            ]).map(({ id, label }) => {
                                const active = activeTab === id;
                                return (
                                    <button
                                        key={id}
                                        ref={(el) => { tabRefs.current[id] = el; }}
                                        type="button"
                                        role="tab"
                                        aria-selected={active}
                                        onClick={() => setActiveTab(id)}
                                        className={`relative h-10 text-[13px] font-semibold pressable cursor-pointer ${
                                            active
                                                ? 'text-[var(--text-primary)]'
                                                : 'text-[var(--text-muted)] hover:text-[var(--text-secondary)]'
                                        }`}
                                    >
                                        <span>{label}</span>
                                    </button>
                                );
                            })}
                        </div>

                        <div className="flex items-center gap-2 py-2">
                            <button
                                type="button"
                                onClick={onDownload}
                                className="inline-flex items-center gap-1.5 h-8 px-3 rounded-[7px] border border-[var(--border-primary)] bg-[var(--bg-secondary)] hover:bg-[var(--bg-tertiary)] text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] pressable cursor-pointer"
                            >
                                <Download className="w-3.5 h-3.5" />
                                <span>{isNixConfig ? nixFileLabel : 'Download .sh'}</span>
                            </button>
                            <button
                                type="button"
                                onClick={handleCopyActive}
                                className="inline-flex items-center gap-1.5 h-8 px-3.5 rounded-[7px] text-xs font-bold hover:brightness-108 pressable cursor-pointer"
                                style={{ backgroundColor: distroColor, color: distroOnColor }}
                            >
                                {isCurrentCopied ? <Check className="w-3.5 h-3.5 check-draw" /> : <Copy className="w-3.5 h-3.5" />}
                                <span>{isCurrentCopied ? 'Copied!' : 'Copy'}</span>
                            </button>
                        </div>
                    </div>

                    <div className="flex-1 overflow-y-auto p-5 space-y-4 scrollbar-thin">
                        {activeTab !== 'apps' && (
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
                        )}

                        {activeTab === 'command' && (
                            <div key="drawer-cmd" className="rounded-[9px] border border-[var(--border-primary)] bg-[var(--bg-well)] p-4 sm:p-5 font-mono text-[13.5px] leading-[1.65] overflow-x-auto animate-mobile-tab">
                                <div className="flex items-start gap-2.5">
                                    {!isNixConfig && (
                                        <span className="select-none shrink-0 font-bold" style={{ color: `var(--distro-${distroId})` }}>
                                            $
                                        </span>
                                    )}
                                    <code className="text-[var(--text-primary)] whitespace-pre-wrap break-words select-text [overflow-wrap:anywhere]">
                                        {command}
                                    </code>
                                </div>
                            </div>
                        )}

                        {activeTab === 'script' && (
                            <pre key="drawer-script" className="rounded-[9px] border border-[var(--border-primary)] bg-[var(--bg-well)] p-4 sm:p-5 font-mono text-xs leading-[1.65] text-[var(--text-primary)] overflow-x-auto max-h-[50vh] scrollbar-thin select-text animate-mobile-tab">
                                <code>{fullScript}</code>
                            </pre>
                        )}

                        {activeTab === 'apps' && (
                            <div key="drawer-apps" className="divide-y divide-[var(--border-primary)] animate-mobile-tab">
                                {selectedAppList.map((app) => {
                                    const pkg = getPackageName ? getPackageName(app.id) : (app.targets[distroId] ?? null);
                                    return (
                                        <div key={app.id} className="py-2.5 flex items-center gap-3">
                                            <AppIcon url={getIconUrl(app.icon, app.id)} name={app.name} />
                                            <div className="flex-1 min-w-0">
                                                <p className="text-[14px] font-semibold text-[var(--text-primary)] truncate">
                                                    {app.name}
                                                </p>
                                                {pkg && (
                                                    <p className="font-mono text-[11.5px] text-[var(--text-muted)] truncate">
                                                        {pkg}
                                                    </p>
                                                )}
                                            </div>
                                            {onToggleApp && (
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        const removingLast = selectedCount <= 1;
                                                        onToggleApp(app.id);
                                                        if (removingLast) onClose();
                                                    }}
                                                    aria-label={`Remove ${app.name}`}
                                                    className="p-1.5 rounded-[6px] text-[var(--text-muted)] hover:text-red-400 hover:bg-red-500/10 transition-colors cursor-pointer"
                                                >
                                                    <X className="w-4 h-4" />
                                                </button>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </dialog>
    );
}

export function CommandDrawer({ isOpen, ...rest }: CommandDrawerProps) {
    if (!isOpen) return null;
    return <CommandDrawerContent {...rest} />;
}
