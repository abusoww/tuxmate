'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { createPortal } from 'react-dom';
import { HelpCircle, X } from 'lucide-react';
import { apps, distros } from '@/lib/data';
import { analytics } from '@/lib/analytics';
import { shouldIgnoreShortcut } from '@/lib/keyboard';
import { modalDialogRef, markDialogClosing, useBodyScrollLock, MODAL_DIALOG_CLASS } from '@/lib/dialog';

const KEYBINDINGS: ReadonlyArray<[string, string]> = [
    ['hjkl / arrows', 'Navigate grid'],
    ['Space', 'Toggle item'],
    ['Tab', 'Move focus'],
    ['/', 'Search apps, packages, distros'],
    ['p', 'Preview script'],
    ['y', 'Copy command'],
    ['d', 'Download script'],
    ['s', 'Share setup'],
    ['c', 'Clear selection'],
    ['1 / 2', 'AUR helper (yay / paru)'],
    ['[', 'Toggle sidebar'],
    ['t', 'Toggle theme'],
    ['?', 'Toggle help'],
    ['Esc', 'Close / clear focus'],
];

const CODE = 'font-mono text-[11.5px] text-[var(--text-primary)] whitespace-nowrap';

const TIPS_AND_WARNINGS: ReadonlyArray<{ tag: string; tone?: 'warn' | 'tip'; body: React.ReactNode }> = [
    {
        tag: 'Audit first',
        tone: 'warn',
        body: (
            <>
                Never blindly run scripts from the internet, including ours. Press <code className={CODE}>p</code> to inspect the full <code className={CODE}>.sh</code> before running it.
            </>
        ),
    },
    {
        tag: 'One-liner vs .sh',
        tone: 'tip',
        body: (
            <>
                One-liners abort on the first error. For larger setups, download <code className={CODE}>.sh</code>: runs with <code className={CODE}>set -euo pipefail</code> and <code className={CODE}>umask 022</code>, skips installed apps, retries failures 3x, logs to a private <code className={CODE}>0600</code> file in <code className={CODE}>/tmp/tuxmate-*</code>, and prints a summary on <code className={CODE}>Ctrl+C</code>.
            </>
        ),
    },
    {
        tag: 'Distro finder',
        tone: 'tip',
        body: (
            <>
                Running Linux Mint, CachyOS, Bazzite, Pop!_OS, or Nobara? Type your OS in Search or open &ldquo;Don&apos;t see your distro?&rdquo; inside the distribution picker to match its compatible base.
            </>
        ),
    },
    {
        tag: 'Flatpak apps',
        tone: 'tip',
        body: 'First time installing Flatpaks? Log out and back in once so new icons appear in your app menu.',
    },
    {
        tag: 'Arch AUR',
        tone: 'warn',
        body: (
            <>
                AUR packages are community PKGBUILDs, not official repo builds. Already have <code className={CODE}>yay</code> or <code className={CODE}>paru</code>? Uncheck &ldquo;Install yay/paru if missing&rdquo; in the sidebar or Preview to omit the one-liner bootstrap. Downloaded <code className={CODE}>.sh</code> scripts auto-detect installed helpers.
            </>
        ),
    },
    {
        tag: 'Fedora & Nix',
        tone: 'tip',
        body: (
            <>
                Fedora <code className={CODE}>rpmf</code> enables RPM Fusion and passes <code className={CODE}>--allowerasing</code> for <code className={CODE}>ffmpeg</code> to replace <code className={CODE}>ffmpeg-free</code>. Nix supports <code className={CODE}>NixOS</code> modules, <code className={CODE}>Home Manager</code> (<code className={CODE}>home.packages</code>), and <code className={CODE}>nix shell</code>, flagging <code className={CODE}>unfree</code> packages automatically.
            </>
        ),
    },
    {
        tag: 'Upgrade safety',
        tone: 'tip',
        body: (
            <>
                Zero PPAs, COPRs, Packman, OBS home repos, or silent Debian <code className={CODE}>sources.list</code> edits, so future distro upgrades stay clean. Pause over any app to inspect its exact package name or why it is omitted.
            </>
        ),
    },
    {
        tag: 'Dotfiles trick',
        tone: 'tip',
        body: (
            <>
                Bookmark the share link (<code className={CODE}>s</code>) or keep an exported <code className={CODE}>.json</code> profile in your dotfiles to rebuild a fresh machine in seconds.
            </>
        ),
    },
];

const REPOS: ReadonlyArray<[string, string]> = [
    ['ubuntu', '26.04 LTS (main, universe, multiverse)'],
    ['debian', '13 Trixie (main only)'],
    ['arch', 'core, extra, multilib + AUR (yay / paru)'],
    ['fedora', '44 official + updates + RPM Fusion (free, nonfree)'],
    ['opensuse', 'Tumbleweed (oss, non-oss)'],
    ['void', 'Void Linux (current free repo)'],
    ['chimera', 'Chimera Linux (main + user via apk)'],
    ['nix', 'nixos-unstable (NixOS modules, Home Manager, nix shell)'],
    ['flatpak', 'Flathub official store (also optional Linux fallback)'],
    ['snap', 'Snap Store stable channel (--classic when required)'],
    ['homebrew', 'Active formulae & casks (skips deprecated / Gatekeeper-blocked)'],
];

// onOpen: the page clears its toast, which would otherwise stay behind this modal.
export function HowItWorks({ onOpen }: { onOpen?: () => void }) {
    const [isOpen, setIsOpen] = useState(false);
    const [isClosing, setIsClosing] = useState(false);
    const [mounted, setMounted] = useState(false);
    const buttonRef = useRef<HTMLButtonElement>(null);
    const dialogElRef = useRef<HTMLDialogElement | null>(null);
    const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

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
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setMounted(true);
        return cancelCloseTimer;
    }, [cancelCloseTimer]);

    const handleOpen = useCallback(() => {
        cancelCloseTimer();
        setIsClosing(false);
        setIsOpen(true);
        onOpen?.();
        analytics.helpOpened();
    }, [onOpen, cancelCloseTimer]);

    const handleClose = useCallback(() => {
        if (closeTimerRef.current) return;
        markDialogClosing(dialogElRef.current);
        setIsClosing(true);
        analytics.helpClosed();
        closeTimerRef.current = setTimeout(() => {
            closeTimerRef.current = null;
            setIsOpen(false);
            setIsClosing(false);
        }, 180);
    }, []);

    const handleNativeClose = useCallback(() => {
        cancelCloseTimer();
        setIsOpen(false);
        setIsClosing(false);
    }, [cancelCloseTimer]);

    useBodyScrollLock(isOpen);

    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.ctrlKey || e.altKey || e.metaKey) return;
            // While help is open, `?` closes it even if a viewport resize hid its trigger button.
            const btn = buttonRef.current;
            const triggerHidden = !btn || btn.offsetParent === null || Boolean(btn.closest('[inert], [aria-hidden="true"]'));
            if (!isOpen && (shouldIgnoreShortcut(e) || triggerHidden)) return;

            if (e.key === '?' || (e.shiftKey && e.key === '/')) {
                e.preventDefault();
                if (isOpen) handleClose();
                else handleOpen();
            }
        };

        document.addEventListener('keydown', handleKeyDown);
        return () => document.removeEventListener('keydown', handleKeyDown);
    }, [isOpen, handleOpen, handleClose]);

    const modal = (
        <dialog
            ref={attachDialogRef}
            data-closing={isClosing ? 'true' : undefined}
            aria-labelledby="how-it-works-title"
            className={MODAL_DIALOG_CLASS}
            onCancel={(e) => {
                e.preventDefault();
                handleClose();
            }}
            onClose={(e) => {
                // Ignore stale queued close events after React Strict Mode ref cleanup + re-open.
                if (e.currentTarget.open) return;
                handleNativeClose();
            }}
        >
            <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4">
                <div
                    className={`fixed inset-0 bg-black/50 backdrop-blur-xs ${isClosing ? 'animate-fade-out' : 'animate-fade-in'}`}
                    onClick={handleClose}
                />

                <div
                    className={`relative z-10 w-full max-w-2xl max-h-[86vh] flex flex-col bg-[var(--bg-primary)] border border-[var(--border-secondary)] rounded-xl shadow-2xl overflow-hidden ${
                        isClosing ? 'animate-modal-exit' : 'animate-modal-enter'
                    }`}
                >
                    <div className="flex items-center justify-between px-5 py-3.5 border-b border-[var(--border-primary)] shrink-0">
                        <div className="flex items-baseline gap-2.5">
                            <h3 id="how-it-works-title" className="font-mono text-sm font-semibold text-[var(--text-primary)]">
                                tuxmate(1)
                            </h3>
                            <span className="text-xs text-[var(--text-muted)]">
                                Field notes &amp; reference
                            </span>
                        </div>
                        <button
                            type="button"
                            onClick={handleClose}
                            className="p-1.5 rounded-[7px] hover:bg-[var(--bg-hover)] text-[var(--text-muted)] hover:text-[var(--text-primary)] pressable cursor-pointer"
                            aria-label="Close help"
                        >
                            <X className="w-4 h-4" />
                        </button>
                    </div>

                    <div className="flex-1 min-h-0 overflow-y-auto px-5 py-4 divide-y divide-[var(--border-primary)]/60 scrollbar-thin">
                        <section className="pb-4">
                            <h4 className="text-[13px] font-semibold text-[var(--text-primary)] mb-2.5">
                                Good to know
                            </h4>
                            <dl className="space-y-2 text-[12.5px]">
                                {TIPS_AND_WARNINGS.map((item) => (
                                    <div key={item.tag} className="grid grid-cols-1 sm:grid-cols-[118px_1fr] gap-x-3 gap-y-0.5 items-baseline">
                                        <dt
                                            className={`font-mono text-[11.5px] font-semibold ${
                                                item.tone === 'warn' ? 'text-[var(--warn-text)]' : 'text-[var(--text-primary)]'
                                            }`}
                                        >
                                            {item.tag}
                                        </dt>
                                        <dd
                                            className="text-[var(--text-secondary)] leading-relaxed"
                                            style={{ fontVariantLigatures: 'none' }}
                                        >
                                            {item.body}
                                        </dd>
                                    </div>
                                ))}
                            </dl>
                        </section>

                        <section className="py-4">
                            <h4 className="text-[13px] font-semibold text-[var(--text-primary)] mb-2.5">
                                Shortcuts
                            </h4>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-0.5">
                                {KEYBINDINGS.map(([key, desc]) => (
                                    <div key={key} className="flex items-center justify-between gap-3 py-0.5 text-[12px]">
                                        <span className="text-[var(--text-secondary)]">{desc}</span>
                                        <kbd className="font-mono text-[11px] text-[var(--text-primary)] bg-[var(--bg-secondary)] border border-[var(--border-primary)] rounded px-1.5 py-px shrink-0">
                                            {key}
                                        </kbd>
                                    </div>
                                ))}
                            </div>
                        </section>

                        <section className="py-4">
                            <h4 className="text-[13px] font-semibold text-[var(--text-primary)] mb-2.5">
                                Verified repositories
                            </h4>
                            <dl className="space-y-0.5 text-[12px]">
                                {REPOS.map(([id, scope]) => (
                                    <div key={id} className="grid grid-cols-[78px_1fr] gap-3 items-baseline">
                                        <dt className="font-mono font-medium text-[var(--text-primary)]">{id}</dt>
                                        <dd className="text-[var(--text-secondary)] leading-snug">{scope}</dd>
                                    </div>
                                ))}
                            </dl>
                        </section>

                        <section className="pt-4 pb-1">
                            <h4 className="text-[13px] font-semibold text-[var(--text-primary)] mb-2.5">
                                Labels
                            </h4>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1.5 text-[12px] text-[var(--text-secondary)]">
                                <span className="inline-flex items-baseline gap-2">
                                    <span className="font-mono text-[11px] font-semibold text-[var(--aur-text)] w-12 shrink-0">aur</span>
                                    <span>Arch community repo</span>
                                </span>
                                <span className="inline-flex items-baseline gap-2">
                                    <span className="font-mono text-[11px] font-semibold text-[var(--rpmf-text)] w-12 shrink-0">rpmf</span>
                                    <span>Fedora RPM Fusion</span>
                                </span>
                                <span className="inline-flex items-baseline gap-2">
                                    <span className="font-mono text-[11px] font-semibold text-[var(--flatpak-text)] w-12 shrink-0">flatpak</span>
                                    <span>Flathub fallback</span>
                                </span>
                                <span className="inline-flex items-baseline gap-2">
                                    <span className="font-mono text-[11px] font-semibold text-[var(--warn-text)] w-12 shrink-0">unfree</span>
                                    <span>Nix non-free license</span>
                                </span>
                                <span className="inline-flex items-baseline gap-2">
                                    <span className="font-mono text-[11px] font-semibold text-[var(--chimera-text)] w-12 shrink-0">user</span>
                                    <span>Chimera user repo</span>
                                </span>
                                <span className="inline-flex items-baseline gap-2">
                                    <span className="font-mono text-[11px] font-semibold text-[var(--npm-text)] w-12 shrink-0">npm</span>
                                    <span>Global npm package</span>
                                </span>
                                <span className="inline-flex items-baseline gap-2">
                                    <span className="font-mono text-[11px] font-semibold text-[var(--warn-text)] w-12 shrink-0">script</span>
                                    <span>Upstream installer script</span>
                                </span>
                                <span className="inline-flex items-center gap-2">
                                    <span className="inline-flex items-center gap-1 w-12 shrink-0">
                                        <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="#4A90D9" aria-hidden="true">
                                            <path d="M23 12l-2.44-2.79.34-3.69-3.61-.82-1.89-3.2L12 2.96 8.6 1.5 6.71 4.69 3.1 5.5l.34 3.7L1 12l2.44 2.79-.34 3.7 3.61.82 1.89 3.2 3.4-1.47 3.4 1.46 1.89-3.19 3.61-.82-.34-3.69L23 12m-12.91 4.72l-3.8-3.81 1.48-1.48 2.32 2.33 5.85-5.87 1.48 1.48-7.33 7.35z" />
                                        </svg>
                                        <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="#82BEA0" aria-hidden="true">
                                            <path d="M23 12l-2.44-2.79.34-3.69-3.61-.82-1.89-3.2L12 2.96 8.6 1.5 6.71 4.69 3.1 5.5l.34 3.7L1 12l2.44 2.79-.34 3.7 3.61.82 1.89 3.2 3.4-1.47 3.4 1.46 1.89-3.19 3.61-.82-.34-3.69L23 12m-12.91 4.72l-3.8-3.81 1.48-1.48 2.32 2.33 5.85-5.87 1.48 1.48-7.33 7.35z" />
                                        </svg>
                                    </span>
                                    <span>Verified (Flathub / Snap)</span>
                                </span>
                            </div>
                        </section>
                    </div>

                    <div className="px-5 py-2.5 border-t border-[var(--border-primary)] bg-[var(--bg-well)]/60 flex items-center justify-between text-[11.5px] text-[var(--text-muted)] shrink-0">
                        <span className="font-mono">
                            {apps.length} apps &middot; {distros.length} ecosystems
                        </span>
                        <span>Scroll for repos &amp; labels &middot; Esc to close</span>
                    </div>
                </div>
            </div>
        </dialog>
    );

    return (
        <>
            <button
                ref={buttonRef}
                type="button"
                onClick={handleOpen}
                aria-label="Help and shortcuts"
                title="Help & shortcuts (?)"
                className={`inline-flex items-center gap-1.5 h-8 px-2.5 rounded-[7px] text-[13px] font-medium pressable cursor-pointer ${
                    isOpen
                        ? 'bg-[var(--bg-secondary)] text-[var(--text-primary)]'
                        : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
                }`}
            >
                <HelpCircle className="w-3.5 h-3.5" />
                <span>Help</span>
            </button>
            {isOpen && mounted && typeof document !== 'undefined' && createPortal(modal, document.body)}
        </>
    );
}
