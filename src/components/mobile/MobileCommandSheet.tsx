'use client';

import { useState, useMemo, useRef, useEffect, useLayoutEffect } from 'react';
import { Check, Copy, Download, Share2, Trash2, X } from 'lucide-react';
import { apps, distros, getIconUrl, type DistroId } from '@/lib/data';
import { generateInstallScript } from '@/lib/generateInstallScript';
import type { NixOutputMode } from '@/lib/scripts';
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
    nixMode?: NixOutputMode;
    setNixMode?: (mode: NixOutputMode) => void;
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
    nixMode = 'nixos',
    setNixMode,
    useFlatpakFallback,
    hasFlatpakFallbackPackages,
    flatpakFallbackAppNames,
    onNotify,
}: Omit<MobileCommandSheetProps, 'isOpen'>) {
    const requestClose = useMobileSheetClose();
    const isNix = distroId === 'nix';
    const isNixShell = isNix && nixMode === 'shell';
    const isNixConfig = isNix && !isNixShell;
    const nixFileName = nixMode === 'home-manager' ? 'home.nix' : 'configuration.nix';
    const currentDistro = distros.find(d => d.id === distroId);
    const distroColor = currentDistro?.color || 'var(--accent)';
    const distroOnColor = currentDistro?.onColor || '#ffffff';

    const [activeTab, setActiveTab] = useState<MobileCommandTab>('command');
    const [scriptCopied, setScriptCopied] = useState(false);
    const scriptCopyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const tabRefs = useRef<Record<MobileCommandTab, HTMLButtonElement | null>>({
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
            nixMode,
        });
    }, [selectedCount, distroId, selectedApps, selectedHelper, hasYayInstalled, hasRpmFusionInstalled, useFlatpakFallback, nixMode]);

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

    const handleOpenShare = () => {
        if (selectedCount === 0) return;
        onClose();
        onShareLink();
    };

    const isPrimaryCopied = activeTab === 'script' ? scriptCopied : copied;
    const tabs: ReadonlyArray<{ id: MobileCommandTab; label: string }> = [
        { id: 'command', label: isNixConfig ? 'Snippet' : 'One-liner' },
        { id: 'script', label: isNixConfig ? nixFileName : 'Script .sh' },
        { id: 'apps', label: `Apps (${selectedCount})` },
    ];

    return (
        <>
            <div
                data-sheet-handle
                className="px-5 pt-1 pb-3 flex items-center justify-between gap-2 touch-none"
            >
                <div className="min-w-0">
                    <h2
                        id="mobile-command-title"
                        className="text-[16px] font-bold tracking-tight text-[var(--text-primary)] leading-tight truncate"
                    >
                        {currentDistro?.name} {isNixConfig ? 'config' : 'install'}
                    </h2>
                    <p className="text-[12px] text-[var(--text-muted)] mt-0.5">
                        {selectedCount} {selectedCount === 1 ? 'app' : 'apps'} selected
                    </p>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                    <button
                        type="button"
                        onClick={() => {
                            onClearAll();
                            onClose();
                        }}
                        className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg text-xs font-medium text-[var(--text-muted)] active:text-red-400 outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-secondary)] pressable"
                        aria-label="Clear all selected apps"
                    >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Clear</span>
                    </button>

                    <button
                        type="button"
                        onClick={requestClose}
                        aria-label="Close command preview"
                        className="inline-flex items-center justify-center w-9 h-9 rounded-lg text-[var(--text-muted)] active:text-[var(--text-primary)] outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-secondary)] pressable"
                    >
                        <X className="w-5 h-5" />
                    </button>
                </div>
            </div>

            <div className="px-5 border-b border-[var(--border-primary)] shrink-0">
                <div
                    role="tablist"
                    aria-label="Output view"
                    className="relative flex items-center gap-5"
                >
                    {tabIndicator.ready && (
                        <span
                            aria-hidden="true"
                            className="pointer-events-none absolute bottom-0 left-0 h-[2px] rounded-full drawer-tab-indicator"
                            style={{
                                width: `${tabIndicator.width}px`,
                                transform: `translateX(${tabIndicator.left}px)`,
                                backgroundColor: distroColor,
                                transition: 'transform 220ms var(--ease-out), width 220ms var(--ease-out)',
                            }}
                        />
                    )}
                    {tabs.map(({ id, label }) => {
                        const active = activeTab === id;
                        return (
                            <button
                                key={id}
                                ref={(el) => { tabRefs.current[id] = el; }}
                                type="button"
                                role="tab"
                                aria-selected={active}
                                onClick={() => setActiveTab(id)}
                                className={`relative pb-2.5 pt-1 text-[13px] pressable ${
                                    active
                                        ? 'font-semibold text-[var(--text-primary)]'
                                        : 'font-medium text-[var(--text-muted)]'
                                }`}
                            >
                                <span>{label}</span>
                            </button>
                        );
                    })}
                </div>
            </div>

            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3.5 scrollbar-thin">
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
                    <div key="tab-command" className="rounded-xl border border-[var(--border-primary)] bg-[var(--bg-well)] p-3.5 font-mono text-[12.5px] leading-[1.65] overflow-x-auto animate-mobile-tab">
                        <div className="flex items-start gap-2">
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
                    <div key="tab-script" className="rounded-xl border border-[var(--border-primary)] bg-[var(--bg-well)] overflow-hidden animate-mobile-tab">
                        <pre className="p-3.5 font-mono text-[11.5px] leading-[1.65] text-[var(--text-primary)] overflow-x-auto max-h-[42dvh] scrollbar-thin select-text">
                            <code>{fullScript}</code>
                        </pre>
                    </div>
                )}

                {activeTab === 'apps' && (
                    <div key="tab-apps" className="divide-y divide-[var(--border-primary)]/70 animate-mobile-tab">
                        {selectedAppList.map((app, idx) => {
                            const pkg = getPackageName(app.id);
                            return (
                                <div
                                    key={app.id}
                                    className="py-2.5 flex items-center gap-3 animate-item-reveal"
                                    style={{ animationDelay: `${Math.min(idx * 22, 140)}ms` }}
                                >
                                    <AppIcon url={getIconUrl(app.icon, app.id)} name={app.name} />
                                    <div className="flex-1 min-w-0">
                                        <p className="text-[14px] font-medium text-[var(--text-primary)] truncate">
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
                                        className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-[var(--text-muted)] active:text-red-400 pressable shrink-0"
                                    >
                                        <X className="w-4 h-4" />
                                    </button>
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>

            <div className="px-5 pt-3 pb-[calc(0.9rem+env(safe-area-inset-bottom))] border-t border-[var(--border-primary)] bg-[var(--bg-primary)] space-y-2 shrink-0">
                <button
                    type="button"
                    onClick={handleCopyPrimary}
                    className="w-full h-11 rounded-[10px] text-[13.5px] font-semibold flex items-center justify-center gap-2 pressable"
                    style={{ backgroundColor: distroColor, color: distroOnColor }}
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
                                ? `Copy ${isNixConfig ? nixFileName : 'full script'}`
                                : `Copy ${isNixConfig ? 'snippet' : 'command'}`}
                    </span>
                </button>

                <div className="grid grid-cols-2 gap-2">
                    <button
                        type="button"
                        onClick={onDownload}
                        className="h-10 rounded-[10px] border border-[var(--border-primary)] bg-[var(--bg-secondary)] active:bg-[var(--bg-hover)] text-xs font-semibold text-[var(--text-primary)] flex items-center justify-center gap-1.5 pressable"
                    >
                        <Download className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                        <span>{isNixConfig ? `Download ${nixFileName}` : 'Download .sh'}</span>
                    </button>

                    <button
                        type="button"
                        onClick={handleOpenShare}
                        className={`h-10 rounded-[10px] border text-xs font-semibold flex items-center justify-center gap-1.5 pressable ${
                            linkCopied
                                ? 'border-emerald-500/35 bg-emerald-500/12 text-[var(--success-text)]'
                                : 'border-[var(--border-primary)] bg-[var(--bg-secondary)] active:bg-[var(--bg-hover)] text-[var(--text-primary)]'
                        }`}
                    >
                        {linkCopied ? (
                            <Check className="w-3.5 h-3.5 check-draw" />
                        ) : (
                            <Share2 className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                        )}
                        <span>{linkCopied ? 'Link copied' : 'Share setup'}</span>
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
