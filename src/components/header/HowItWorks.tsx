'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { createPortal } from 'react-dom';
import { HelpCircle, X } from 'lucide-react';
import { analytics } from '@/lib/analytics';
import { shouldIgnoreShortcut } from '@/lib/keyboard';
import { modalDialogRef, MODAL_DIALOG_CLASS } from '@/lib/dialog';

// onOpen: the page clears its toast, which would otherwise stay behind this modal.
export function HowItWorks({ onOpen }: { onOpen?: () => void }) {
    const [isOpen, setIsOpen] = useState(false);
    const [isClosing, setIsClosing] = useState(false);
    const [mounted, setMounted] = useState(false);
    const buttonRef = useRef<HTMLButtonElement>(null);
    const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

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

    useEffect(() => {
        document.body.style.overflow = isOpen ? 'hidden' : '';
        return () => {
            document.body.style.overflow = '';
        };
    }, [isOpen]);

    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.ctrlKey || e.altKey || e.metaKey) return;
            // While help is open, `?` closes it even if a viewport resize hid its trigger button.
            if (!isOpen && (shouldIgnoreShortcut(e) || buttonRef.current?.offsetParent === null)) return;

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
            ref={modalDialogRef}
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
                    className={`fixed inset-0 bg-black/45 backdrop-blur-xs ${isClosing ? 'animate-fade-out' : 'animate-fade-in'}`}
                    onClick={handleClose}
                />

                <div
                    className={`relative z-10 w-full max-w-xl max-h-[85vh] flex flex-col bg-[var(--bg-primary)] border border-[var(--border-primary)] rounded-2xl shadow-2xl overflow-hidden ${
                        isClosing ? 'animate-modal-exit' : 'animate-modal-enter'
                    }`}
                >
                    <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--border-primary)]">
                        <h3 id="how-it-works-title" className="text-base font-semibold text-[var(--text-primary)]">
                            How TuxMate Works
                        </h3>
                        <button
                            type="button"
                            onClick={handleClose}
                            className="p-1.5 rounded-lg hover:bg-[var(--bg-hover)] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
                            aria-label="Close help"
                        >
                            <X className="w-4 h-4" />
                        </button>
                    </div>

                    <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6 text-sm scrollbar-thin">
                        <section>
                            <h4 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)] mb-3 pl-2.5 border-l-2 border-[var(--accent)]">
                                Keyboard Shortcuts
                            </h4>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2">
                                {[
                                    ['↑↓←→ / hjkl', 'Navigate apps & categories'],
                                    ['Space', 'Toggle focused item'],
                                    ['/', 'Focus search bar'],
                                    ['p', 'Preview command & full script'],
                                    ['y', 'Copy install command'],
                                    ['d', 'Download shell script'],
                                    ['s', 'Copy shareable setup URL'],
                                    ['c', 'Clear all selections'],
                                    ['[', 'Collapse / expand sidebar'],
                                    ['1 / 2', 'Switch AUR helper (yay/paru)'],
                                    ['t', 'Toggle light / dark theme'],
                                    ['?', 'Open or close help'],
                                ].map(([key, desc]) => (
                                    <div key={key} className="flex items-center justify-between gap-2 py-1">
                                        <span className="text-[13px] text-[var(--text-muted)]">{desc}</span>
                                        <kbd className="px-2 py-0.5 bg-[var(--bg-secondary)] border border-[var(--border-primary)] rounded-md text-[11px] font-mono text-[var(--text-primary)] shrink-0">
                                            {key}
                                        </kbd>
                                    </div>
                                ))}
                            </div>
                        </section>

                        <section>
                            <h4 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)] mb-3 pl-2.5 border-l-2 border-[var(--accent)]">
                                Sharing & Repository Guarantees
                            </h4>
                            <ul className="space-y-2.5 text-[13.5px] text-[var(--text-muted)] leading-relaxed">
                                <li>
                                    <strong className="text-[var(--text-secondary)]">Shareable setups & JSON profiles:</strong> Press <kbd className="px-1.5 py-0.5 bg-[var(--bg-secondary)] border border-[var(--border-primary)] rounded text-xs font-mono text-[var(--text-primary)]">s</kbd> to copy a shareable setup link, or export/import <code className="font-mono text-xs text-[var(--text-primary)]">.json</code> profiles from the Command bar.
                                </li>
                                <li>
                                    <strong className="text-[var(--text-secondary)]">Official-first mappings:</strong> Every package target is verified against live upstream indexes with zero untrusted PPAs or COPRs.
                                </li>
                                <li>
                                    <strong className="text-[var(--text-secondary)]">Arch AUR & Fedora RPM Fusion:</strong> AUR packages (<code className="font-mono text-xs text-[var(--text-primary)]">yay</code>/<code className="font-mono text-xs text-[var(--text-primary)]">paru</code>) and Fedora RPM Fusion packages are explicitly badged, with toggles if you already have them configured.
                                </li>
                                <li>
                                    <strong className="text-[var(--text-secondary)]">Inspect full scripts before running:</strong> Press <kbd className="px-1.5 py-0.5 bg-[var(--bg-secondary)] border border-[var(--border-primary)] rounded text-xs font-mono text-[var(--text-primary)]">p</kbd> to open the preview, with both the one-liner and the complete shell script.
                                </li>
                            </ul>
                        </section>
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
                title="Help & Shortcuts (?)"
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-all duration-200 hover:scale-[1.03] active:scale-[0.97] ${
                    isOpen
                        ? 'bg-[var(--bg-hover)] text-[var(--text-primary)]'
                        : 'bg-[var(--bg-tertiary)] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
                }`}
            >
                <HelpCircle className="w-3.5 h-3.5" />
                <span>Help</span>
            </button>
            {isOpen && mounted && typeof document !== 'undefined' && createPortal(modal, document.body)}
        </>
    );
}
