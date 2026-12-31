'use client';

import { useState } from 'react';
import { ArrowLeft, BookOpen, ChevronRight, FileDown, Github, Heart, Upload, X } from 'lucide-react';
import { analytics } from '@/lib/analytics';
import { ThemeToggle } from '@/components/ui/theme-toggle';
import { MobileSheet, useMobileSheetClose } from './MobileSheet';

interface MobileMenuSheetProps {
    isOpen: boolean;
    onClose: () => void;
    selectedCount: number;
    onImportProfile: () => void;
    onExportProfile: () => void;
}

const MOBILE_TIPS: ReadonlyArray<{ tag: string; warn?: boolean; body: string }> = [
    {
        tag: 'Audit first',
        warn: true,
        body: 'Always inspect the generated command or full .sh script before running it on your machine.',
    },
    {
        tag: 'One-liner vs .sh',
        body: 'One-liners stop on the first error. Download .sh for retries, skipping installed apps, safe logging, and Ctrl+C summaries.',
    },
    {
        tag: 'Flatpak apps',
        body: 'First time using Flatpak? Log out and back in once so newly installed app icons appear in your launcher.',
    },
    {
        tag: 'Arch AUR',
        warn: true,
        body: 'AUR packages are community PKGBUILDs. Pick yay or paru and toggle helper installation inside the Command sheet.',
    },
    {
        tag: 'Upgrade safety',
        body: 'Zero untrusted PPAs, COPRs, Packman, or silent repo edits, keeping future OS upgrades clean.',
    },
];

const VERIFIED_REPOS: ReadonlyArray<[string, string]> = [
    ['ubuntu', '26.04 LTS (main, universe, multiverse)'],
    ['debian', '13 Trixie (main only)'],
    ['arch', 'core, extra, multilib + AUR'],
    ['fedora', '44 official + updates + RPM Fusion'],
    ['opensuse', 'Tumbleweed (oss, non-oss)'],
    ['void', 'Void Linux (current free repo)'],
    ['chimera', 'Chimera Linux (main + user via apk)'],
    ['nix', 'nixos-unstable (NixOS, Home Mgr, nix shell)'],
    ['flatpak', 'Flathub official store'],
    ['snap', 'Snap Store stable channel'],
    ['homebrew', 'Active formulae & casks'],
];

function MobileMenuSheetContent({
    selectedCount,
    onImportProfile,
    onExportProfile,
}: Omit<MobileMenuSheetProps, 'isOpen' | 'onClose'>) {
    const requestClose = useMobileSheetClose();
    const [view, setView] = useState<'menu' | 'help'>('menu');
    const [hasNavigated, setHasNavigated] = useState(false);

    return (
        <>
            <div
                data-sheet-handle
                className="px-5 pt-1 pb-3 flex items-center justify-between gap-3 border-b border-[var(--border-primary)] touch-none"
            >
                <div className="flex items-center gap-2 min-w-0">
                    {view === 'help' && (
                        <button
                            type="button"
                            onClick={() => {
                                setHasNavigated(true);
                                setView('menu');
                            }}
                            aria-label="Back to menu"
                            className="inline-flex items-center justify-center w-8 h-8 -ml-1.5 rounded-lg text-[var(--text-secondary)] active:bg-[var(--bg-hover)] transition-colors"
                        >
                            <ArrowLeft className="w-4 h-4" />
                        </button>
                    )}
                    <div>
                        <h2 id="mobile-menu-title" className="text-[16px] font-bold tracking-tight text-[var(--text-primary)] leading-tight">
                            {view === 'help' ? 'Field notes' : 'Menu'}
                        </h2>
                        {view === 'help' && (
                            <p className="font-mono text-[11px] text-[var(--text-muted)] mt-0.5">
                                tuxmate(1)
                            </p>
                        )}
                    </div>
                </div>

                <button
                    type="button"
                    onClick={requestClose}
                    aria-label="Close menu"
                    className="inline-flex items-center justify-center w-9 h-9 rounded-lg text-[var(--text-muted)] active:text-[var(--text-primary)] outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-secondary)] transition-colors"
                >
                    <X className="w-5 h-5" />
                </button>
            </div>

            {view === 'menu' ? (
                <div
                    key="view-menu"
                    className={`overflow-y-auto px-5 pt-2 pb-[calc(1.25rem+env(safe-area-inset-bottom))] scrollbar-thin ${
                        hasNavigated ? 'animate-mobile-slide-left' : ''
                    }`}
                >
                    <div className="divide-y divide-[var(--border-primary)]/60">
                        <div className="py-3.5 flex items-center justify-between gap-3">
                            <div>
                                <p className="text-[14.5px] font-semibold text-[var(--text-primary)]">Appearance</p>
                                <p className="text-xs text-[var(--text-muted)] mt-0.5">Dark stone or warm cream</p>
                            </div>
                            <ThemeToggle />
                        </div>

                        <button
                            type="button"
                            onClick={() => {
                                analytics.helpOpened();
                                setHasNavigated(true);
                                setView('help');
                            }}
                            className="w-full min-h-[54px] py-3 flex items-center justify-between gap-3 text-left active:opacity-75 transition-opacity"
                        >
                            <div className="flex items-center gap-3 min-w-0">
                                <BookOpen className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
                                <div className="min-w-0">
                                    <p className="text-[14.5px] font-medium text-[var(--text-primary)]">
                                        Field notes & repos
                                    </p>
                                    <p className="text-xs text-[var(--text-muted)]">
                                        Tips, labels & verified sources
                                    </p>
                                </div>
                            </div>
                            <ChevronRight className="w-4 h-4 text-[var(--text-subtle)] shrink-0" />
                        </button>

                        <button
                            type="button"
                            onClick={() => {
                                requestClose();
                                onImportProfile();
                            }}
                            className="w-full min-h-[50px] py-3 flex items-center justify-between gap-3 text-left active:opacity-75 transition-opacity"
                        >
                            <div className="flex items-center gap-3 min-w-0">
                                <Upload className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
                                <span className="text-[14.5px] font-medium text-[var(--text-primary)]">
                                    Import JSON profile
                                </span>
                            </div>
                            <ChevronRight className="w-4 h-4 text-[var(--text-subtle)] shrink-0" />
                        </button>

                        {selectedCount > 0 && (
                            <button
                                type="button"
                                onClick={() => {
                                    requestClose();
                                    onExportProfile();
                                }}
                                className="w-full min-h-[50px] py-3 flex items-center justify-between gap-3 text-left active:opacity-75 transition-opacity"
                            >
                                <div className="flex items-center gap-3 min-w-0">
                                    <FileDown className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
                                    <span className="text-[14.5px] font-medium text-[var(--text-primary)]">
                                        Export JSON profile
                                    </span>
                                </div>
                                <span className="font-mono text-xs text-[var(--text-subtle)]">
                                    {selectedCount}
                                </span>
                            </button>
                        )}
                    </div>

                    <div className="grid grid-cols-2 gap-2.5 pt-4 mt-2 border-t border-[var(--border-primary)]">
                        <a
                            href="https://github.com/abusoww/tuxmate"
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={() => analytics.githubClicked()}
                            className="h-10 rounded-[10px] border border-[var(--border-primary)] bg-[var(--bg-secondary)] active:bg-[var(--bg-hover)] flex items-center justify-center gap-2 text-[13px] font-medium text-[var(--text-secondary)] active:text-[var(--text-primary)] transition-colors"
                        >
                            <Github className="w-4 h-4" />
                            <span>GitHub</span>
                        </a>

                        <a
                            href="https://github.com/abusoww/tuxmate/blob/main/CONTRIBUTING.md"
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={() => analytics.contributeClicked()}
                            className="h-10 rounded-[10px] border border-[var(--border-primary)] bg-[var(--bg-secondary)] active:bg-[var(--bg-hover)] flex items-center justify-center gap-2 text-[13px] font-medium text-[var(--text-secondary)] active:text-[var(--npm-text)] transition-colors"
                        >
                            <Heart className="w-4 h-4" />
                            <span>Contribute</span>
                        </a>
                    </div>
                </div>
            ) : (
                <div
                    key="view-help"
                    className="flex-1 overflow-y-auto px-5 pt-4 pb-[calc(1.5rem+env(safe-area-inset-bottom))] space-y-5 scrollbar-thin animate-mobile-slide-right"
                >
                    <section className="space-y-3">
                        <h3 className="text-[13px] font-semibold text-[var(--text-primary)]">
                            Good to know
                        </h3>
                        <div className="divide-y divide-[var(--border-primary)]/60">
                            {MOBILE_TIPS.map((tip) => (
                                <div key={tip.tag} className="py-2.5 first:pt-0">
                                    <p
                                        className={`font-mono text-[11.5px] font-semibold ${
                                            tip.warn ? 'text-[var(--warn-text)]' : 'text-[var(--text-primary)]'
                                        }`}
                                    >
                                        {tip.tag}
                                    </p>
                                    <p className="text-[12.5px] text-[var(--text-secondary)] leading-relaxed mt-0.5">
                                        {tip.body}
                                    </p>
                                </div>
                            ))}
                        </div>
                    </section>

                    <section className="pt-4 border-t border-[var(--border-primary)] space-y-2.5">
                        <h3 className="text-[13px] font-semibold text-[var(--text-primary)]">
                            Labels
                        </h3>
                        <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs text-[var(--text-secondary)]">
                            <div className="flex items-baseline gap-2">
                                <span className="font-mono text-[11px] font-semibold text-[var(--aur-text)]">aur</span>
                                <span>Arch community</span>
                            </div>
                            <div className="flex items-baseline gap-2">
                                <span className="font-mono text-[11px] font-semibold text-[var(--rpmf-text)]">rpmf</span>
                                <span>RPM Fusion</span>
                            </div>
                            <div className="flex items-baseline gap-2">
                                <span className="font-mono text-[11px] font-semibold text-[var(--flatpak-text)]">flatpak</span>
                                <span>Flathub fallback</span>
                            </div>
                            <div className="flex items-baseline gap-2">
                                <span className="font-mono text-[11px] font-semibold text-[var(--warn-text)]">unfree</span>
                                <span>Nix non-free</span>
                            </div>
                        </div>
                    </section>

                    <section className="pt-4 border-t border-[var(--border-primary)] space-y-2">
                        <h3 className="text-[13px] font-semibold text-[var(--text-primary)]">
                            Verified repositories
                        </h3>
                        <dl className="divide-y divide-[var(--border-primary)]/50 text-xs">
                            {VERIFIED_REPOS.map(([id, scope]) => (
                                <div key={id} className="py-1.5 grid grid-cols-[76px_1fr] gap-2 items-baseline">
                                    <dt className="font-mono font-semibold text-[var(--text-primary)]">{id}</dt>
                                    <dd className="text-[var(--text-secondary)]">{scope}</dd>
                                </div>
                            ))}
                        </dl>
                    </section>
                </div>
            )}
        </>
    );
}

export function MobileMenuSheet({
    isOpen,
    onClose,
    selectedCount,
    onImportProfile,
    onExportProfile,
}: MobileMenuSheetProps) {
    return (
        <MobileSheet
            isOpen={isOpen}
            onClose={onClose}
            ariaLabelledBy="mobile-menu-title"
            maxHeightClass="max-h-[86dvh]"
        >
            <MobileMenuSheetContent
                selectedCount={selectedCount}
                onImportProfile={onImportProfile}
                onExportProfile={onExportProfile}
            />
        </MobileSheet>
    );
}
