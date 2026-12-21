'use client';

import { useState, useMemo, useCallback, useRef, useEffect } from 'react';
import { Check, Copy, X, Download, Terminal, FileCode2, Share2, FileDown, Upload } from 'lucide-react';
import { distros, type DistroId } from '@/lib/data';
import { generateInstallScript } from '@/lib/generateInstallScript';
import { copyToClipboard } from '@/lib/clipboard';
import { DistroRepoOptions } from './DistroRepoOptions';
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
    useFlatpakFallback,
    hasFlatpakFallbackPackages,
    flatpakFallbackAppNames,
    onNotify,
}: Omit<CommandDrawerProps, 'isOpen'>) {
    const isNix = distroId === 'nix';
    const distroOnColor = distros.find(d => d.id === distroId)?.onColor || '#ffffff';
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
        });
    }, [selectedCount, distroId, selectedApps, selectedHelper, hasYayInstalled, hasRpmFusionInstalled, useFlatpakFallback]);

    const handleCopyActive = async () => {
        if (selectedCount === 0) return;
        if (activeTab === 'command') {
            if (!command) return;
            onCopyCommand();
        } else {
            if (!fullScript) return;
            const ok = await copyToClipboard(fullScript);
            if (!ok) {
                onNotify?.('Clipboard blocked. Select and copy manually.', 'err');
                return;
            }
            setScriptCopied(true);
            if (scriptCopyTimerRef.current) clearTimeout(scriptCopyTimerRef.current);
            scriptCopyTimerRef.current = setTimeout(() => setScriptCopied(false), 2500);
        }
    };

    const isCurrentCopied = activeTab === 'command' ? copied : scriptCopied;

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
                    className={`fixed inset-0 bg-black/45 backdrop-blur-xs ${isClosing ? 'animate-fade-out' : 'animate-fade-in'}`}
                    onClick={requestClose}
                    aria-hidden="true"
                />

                <div
                    className={`relative z-10 w-full md:max-w-3xl max-h-[86vh] flex flex-col bg-[var(--bg-primary)] border border-[var(--border-primary)] rounded-t-2xl md:rounded-2xl shadow-2xl overflow-hidden ${
                        isClosing ? 'animate-modal-exit' : 'animate-modal-enter'
                    }`}
                >
                    <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-[var(--border-primary)]">
                        <div className="flex items-center gap-3 min-w-0">
                            <span className="w-1 h-5 rounded-full shrink-0" style={{ backgroundColor: distroColor }} />
                            <div className="min-w-0">
                                <h3 id="drawer-title" className="text-sm font-bold uppercase tracking-wider text-[var(--text-primary)] truncate">
                                    {isNix ? 'Configuration Preview' : 'Terminal Preview'}
                                </h3>
                                <p className="text-xs text-[var(--text-muted)] mt-0.5">
                                    {selectedCount} app{selectedCount !== 1 ? 's' : ''} selected
                                </p>
                            </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                            <button
                                type="button"
                                onClick={onImportProfile}
                                className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-secondary)] hover:bg-[var(--bg-hover)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-all active:scale-[0.97]"
                                title="Import JSON profile"
                            >
                                <Upload className="w-3.5 h-3.5" />
                                <span className="hidden sm:inline">Import</span>
                            </button>
                            <button
                                type="button"
                                onClick={onExportProfile}
                                className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-secondary)] hover:bg-[var(--bg-hover)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-all active:scale-[0.97]"
                                title="Export JSON profile"
                            >
                                <FileDown className="w-3.5 h-3.5" />
                                <span className="hidden sm:inline">Export</span>
                            </button>
                            <button
                                type="button"
                                onClick={onShareLink}
                                className={`inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg border text-xs font-medium transition-all active:scale-[0.97] ${
                                    linkCopied
                                        ? 'border-emerald-500/40 bg-emerald-500/15 text-[var(--success-text)]'
                                        : 'border-[var(--border-primary)] bg-[var(--bg-secondary)] hover:bg-[var(--bg-hover)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                                }`}
                                title="Share setup link"
                            >
                                {linkCopied ? <Check className="w-3.5 h-3.5 check-draw" /> : <Share2 className="w-3.5 h-3.5" />}
                                <span className="hidden sm:inline">{linkCopied ? 'Link Copied' : 'Share'}</span>
                            </button>
                            <button
                                type="button"
                                onClick={requestClose}
                                className="p-1.5 rounded-lg hover:bg-[var(--bg-hover)] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors ml-1"
                                aria-label="Close preview"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>
                    </div>

                    <div className="flex-1 overflow-y-auto p-5 space-y-4 scrollbar-thin">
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
                            <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-b border-[var(--border-primary)] bg-[var(--bg-tertiary)]/45">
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

                                <div className="flex items-center gap-2">
                                    <button
                                        type="button"
                                        onClick={onDownload}
                                        className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-primary)] hover:bg-[var(--bg-hover)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-all active:scale-[0.97]"
                                    >
                                        <Download className="w-3.5 h-3.5" />
                                        <span>{isNix ? 'configuration.nix' : 'Script'}</span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={handleCopyActive}
                                        className="inline-flex items-center gap-1.5 h-8 px-3.5 rounded-lg text-xs font-semibold transition-all shadow-xs hover:brightness-110 active:scale-[0.97]"
                                        style={{ backgroundColor: distroColor, color: distroOnColor }}
                                    >
                                        {isCurrentCopied ? <Check className="w-3.5 h-3.5 check-draw" /> : <Copy className="w-3.5 h-3.5" />}
                                        <span>{isCurrentCopied ? 'Copied!' : 'Copy'}</span>
                                    </button>
                                </div>
                            </div>

                            {activeTab === 'command' ? (
                                <div className="p-4 sm:p-5 font-mono text-sm leading-relaxed overflow-x-auto">
                                    <div className="flex items-start gap-3">
                                        {!isNix && (
                                            <span className="select-none shrink-0 font-bold" style={{ color: distroColor }}>
                                                $
                                            </span>
                                        )}
                                        <code className="text-[var(--text-primary)] whitespace-pre-wrap break-words select-text">
                                            {command}
                                        </code>
                                    </div>
                                </div>
                            ) : (
                                <pre className="p-4 sm:p-5 font-mono text-xs leading-[1.65] text-[var(--text-primary)] overflow-x-auto max-h-[48vh] scrollbar-thin select-text">
                                    <code>{fullScript}</code>
                                </pre>
                            )}
                        </div>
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
