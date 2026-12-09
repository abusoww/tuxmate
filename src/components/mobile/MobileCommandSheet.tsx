'use client';

import { useState, useMemo, useRef, useEffect } from 'react';
import { Check, Copy, Download, FileCode2, ListChecks, Share2, Terminal, Trash2, X } from 'lucide-react';
import { apps, distros, getIconUrl, type DistroId } from '@/lib/data';
import { generateInstallScript } from '@/lib/generateInstallScript';
import { copyToClipboard } from '@/lib/clipboard';
import { DistroRepoOptions } from '@/components/command/DistroRepoOptions';
import { AppIcon } from '@/components/app/AppIcon';
import { MobileSheet, useMobileSheetClose } from './MobileSheet';

type MobileCommandTab = 'command' | 'script' | 'apps';

interface MobileCommandSheetProps {
    isOpen: boolean;
    onClose: () => void;
    command: string;
    selectedApps: Set<string>;
    selectedCount: number;
    distroId: DistroId;
    copied: boolean;
    linkCopied: boolean;
    onCopyCommand: () => void;
    onDownload: () => void;
    onShareLink: () => void;
    buildShareUrl: () => string;
    onToggleApp: (appId: string) => void;
    onClearAll: () => void;
    getPackageName: (appId: string) => string | null;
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

function MobileCommandSheetContent({
    onClose,
    command,
    selectedApps,
    selectedCount,
    distroId,
    copied,
    linkCopied,
    onCopyCommand,
    onDownload,
    onShareLink,
    buildShareUrl,
    onToggleApp,
    onClearAll,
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
    useFlatpakFallback,
    hasFlatpakFallbackPackages,
    flatpakFallbackAppNames,
    onNotify,
}: Omit<MobileCommandSheetProps, 'isOpen'>) {
    const requestClose = useMobileSheetClose();
    const isNix = distroId === 'nix';
    const currentDistro = distros.find(d => d.id === distroId);
    const distroColor = currentDistro?.color || 'var(--accent)';

    const [activeTab, setActiveTab] = useState<MobileCommandTab>('command');
    const [scriptCopied, setScriptCopied] = useState(false);
    const scriptCopyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    useEffect(() => {
        return () => {
            if (scriptCopyTimerRef.current) clearTimeout(scriptCopyTimerRef.current);
        };
    }, []);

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

    const selectedAppList = useMemo(
        () => apps.filter(app => selectedApps.has(app.id)),
        [selectedApps]
    );

    const handleCopyPrimary = async () => {
        if (activeTab === 'script') {
            const ok = await copyToClipboard(fullScript);
            if (!ok) {
                onNotify?.('Clipboard blocked. Select and copy manually.', 'err');
                return;
            }
            setScriptCopied(true);
            if (scriptCopyTimerRef.current) clearTimeout(scriptCopyTimerRef.current);
            scriptCopyTimerRef.current = setTimeout(() => setScriptCopied(false), 2500);
        } else {
            onCopyCommand();
        }
    };

    const handleNativeShare = async () => {
        if (selectedCount === 0) return;
        const url = buildShareUrl();
        if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
            try {
                await navigator.share({
                    title: `TuxMate (${currentDistro?.name})`,
                    text: `Install ${selectedCount} ${selectedCount === 1 ? 'app' : 'apps'} on ${currentDistro?.name}`,
                    url,
                });
                return;
            } catch (err) {
                if (err instanceof DOMException && err.name === 'AbortError') return;
            }
        }
        onShareLink();
    };

    const isPrimaryCopied = activeTab === 'script' ? scriptCopied : copied;
    const tabs = [
        { id: 'command' as const, label: isNix ? 'Snippet' : 'One-Liner', Icon: Terminal },
        { id: 'script' as const, label: isNix ? 'Full .nix' : 'Script .sh', Icon: FileCode2 },
        { id: 'apps' as const, label: `Apps (${selectedCount})`, Icon: ListChecks },
    ];
    const activeTabIndex = tabs.findIndex(t => t.id === activeTab);

    return (
        <>
            <div
                data-sheet-handle
                className="px-4 pt-1.5 pb-3 flex items-center justify-between gap-2 border-b border-[var(--border-primary)]/70 touch-none"
            >
                <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-1 h-6 rounded-full shrink-0" style={{ backgroundColor: distroColor }} />
                    <div className="min-w-0">
                        <h2
                            id="mobile-command-title"
                            className="font-heading text-[15.5px] font-bold text-[var(--text-primary)] leading-tight truncate"
                        >
                            {currentDistro?.name} {isNix ? 'Config' : 'Install'}
                        </h2>
                        <p className="text-xs text-[var(--text-muted)] mt-0.5">
                            {selectedCount} {selectedCount === 1 ? 'app' : 'apps'} ready
                        </p>
                    </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                    <button
                        type="button"
                        onClick={() => {
                            onClearAll();
                            onClose();
                        }}
                        className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg text-xs font-medium text-[var(--text-muted)] active:bg-red-500/15 active:text-red-400 active:scale-95 transition-transform"
                        aria-label="Clear all selected apps"
                    >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Clear</span>
                    </button>

                    <button
                        type="button"
                        onClick={requestClose}
                        aria-label="Close command preview"
                        className="inline-flex items-center justify-center w-9 h-9 rounded-xl text-[var(--text-muted)] active:bg-[var(--bg-hover)] active:text-[var(--text-primary)] active:scale-90 transition-transform"
                    >
                        <X className="w-5 h-5" />
                    </button>
                </div>
            </div>

            <div className="px-4 pt-3 pb-2 shrink-0">
                <div
                    role="tablist"
                    aria-label="Output view"
                    className="relative grid grid-cols-3 p-1 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-primary)]"
                >
                    <span
                        aria-hidden="true"
                        className="absolute top-1 bottom-1 left-1 w-[calc((100%-8px)/3)] rounded-lg bg-[var(--bg-primary)] border border-[var(--border-secondary)]/80 shadow-xs transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] pointer-events-none"
                        style={{ transform: `translateX(${activeTabIndex * 100}%)` }}
                    />

                    {tabs.map(({ id, label, Icon }) => {
                        const active = activeTab === id;
                        return (
                            <button
                                key={id}
                                type="button"
                                role="tab"
                                aria-selected={active}
                                onClick={() => setActiveTab(id)}
                                className={`relative z-10 inline-flex items-center justify-center gap-1.5 h-9 rounded-lg text-xs font-semibold active:scale-[0.96] transition-transform duration-150 ${
                                    active
                                        ? 'text-[var(--text-primary)]'
                                        : 'text-[var(--text-muted)] active:text-[var(--text-primary)]'
                                }`}
                            >
                                <Icon className="w-3.5 h-3.5 shrink-0" />
                                <span className="truncate">{label}</span>
                            </button>
                        );
                    })}
                </div>
            </div>

            <div className="flex-1 overflow-y-auto px-4 py-2 space-y-3 scrollbar-thin">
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

                {activeTab === 'command' && (
                    <div key="tab-command" className="rounded-2xl border border-[var(--border-primary)] bg-[var(--bg-secondary)] p-4 font-mono text-[13px] leading-[1.65] overflow-x-auto animate-mobile-tab">
                        <div className="flex items-start gap-2.5">
                            {!isNix && (
                                <span className="select-none shrink-0 font-bold" style={{ color: distroColor }}>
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
                    <div key="tab-script" className="rounded-2xl border border-[var(--border-primary)] bg-[var(--bg-secondary)] overflow-hidden animate-mobile-tab">
                        <pre className="p-4 font-mono text-[11.5px] leading-[1.65] text-[var(--text-primary)] overflow-x-auto max-h-[42dvh] scrollbar-thin select-text">
                            <code>{fullScript}</code>
                        </pre>
                    </div>
                )}

                {activeTab === 'apps' && (
                    <div key="tab-apps" className="rounded-2xl border border-[var(--border-primary)] bg-[var(--bg-secondary)]/55 divide-y divide-[var(--border-primary)]/45 overflow-hidden animate-mobile-tab">
                        {selectedAppList.map((app, idx) => {
                            const pkg = getPackageName(app.id);
                            return (
                                <div
                                    key={app.id}
                                    className="px-3.5 py-2.5 flex items-center gap-3 animate-mobile-row"
                                    style={{ animationDelay: `${Math.min(idx * 22, 140)}ms` }}
                                >
                                    <div className="w-8 h-8 rounded-lg bg-[var(--bg-tertiary)]/75 border border-[var(--border-primary)]/60 flex items-center justify-center shrink-0">
                                        <AppIcon url={getIconUrl(app.icon, app.id)} name={app.name} />
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <p className="text-[14px] font-semibold text-[var(--text-primary)] truncate">
                                            {app.name}
                                        </p>
                                        {pkg && (
                                            <p className="font-mono text-[11px] text-[var(--text-muted)] truncate">
                                                {pkg}
                                            </p>
                                        )}
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            const removingLast = selectedCount <= 1;
                                            onToggleApp(app.id);
                                            if (removingLast) onClose();
                                        }}
                                        aria-label={`Remove ${app.name}`}
                                        className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-[var(--text-muted)] active:bg-red-500/15 active:text-red-400 active:scale-90 transition-transform shrink-0"
                                    >
                                        <X className="w-4 h-4" />
                                    </button>
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>

            <div className="px-4 pt-3 pb-[calc(0.9rem+env(safe-area-inset-bottom))] border-t border-[var(--border-primary)]/70 bg-[var(--bg-primary)] space-y-2 shrink-0">
                <button
                    type="button"
                    onClick={handleCopyPrimary}
                    className="w-full h-11 rounded-xl text-sm font-semibold text-white flex items-center justify-center gap-2 shadow-sm active:scale-[0.98] transition-all"
                    style={{ backgroundColor: distroColor }}
                >
                    {isPrimaryCopied ? (
                        <Check className="w-4 h-4 check-draw" strokeWidth={2.75} />
                    ) : (
                        <Copy className="w-4 h-4" />
                    )}
                    <span>
                        {isPrimaryCopied
                            ? 'Copied to clipboard'
                            : activeTab === 'script'
                                ? `Copy ${isNix ? 'configuration.nix' : 'Full Script'}`
                                : `Copy ${isNix ? 'Snippet' : 'Command'}`}
                    </span>
                </button>

                <div className="grid grid-cols-2 gap-2">
                    <button
                        type="button"
                        onClick={onDownload}
                        className="h-10 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-secondary)] active:bg-[var(--bg-hover)] text-xs font-semibold text-[var(--text-primary)] flex items-center justify-center gap-1.5 active:scale-[0.97] transition-all"
                    >
                        <Download className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
                        <span>{isNix ? 'Download .nix' : 'Download .sh'}</span>
                    </button>

                    <button
                        type="button"
                        onClick={handleNativeShare}
                        className={`h-10 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 active:scale-[0.97] transition-all ${
                            linkCopied
                                ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-400'
                                : 'border-[var(--border-primary)] bg-[var(--bg-secondary)] active:bg-[var(--bg-hover)] text-[var(--text-primary)]'
                        }`}
                    >
                        {linkCopied ? (
                            <Check className="w-3.5 h-3.5 check-draw" />
                        ) : (
                            <Share2 className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
                        )}
                        <span>{linkCopied ? 'Link Copied' : 'Share Setup'}</span>
                    </button>
                </div>
            </div>
        </>
    );
}

export function MobileCommandSheet({
    isOpen,
    onClose,
    ...rest
}: MobileCommandSheetProps) {
    const currentDistro = distros.find(d => d.id === rest.distroId);
    const distroColor = currentDistro?.color || 'var(--accent)';

    return (
        <MobileSheet
            isOpen={isOpen && rest.selectedCount > 0}
            onClose={onClose}
            ariaLabelledBy="mobile-command-title"
            accentColor={distroColor}
            maxHeightClass="max-h-[90dvh]"
        >
            <MobileCommandSheetContent onClose={onClose} {...rest} />
        </MobileSheet>
    );
}
