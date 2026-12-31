'use client';

import { useState, useMemo, useCallback, useRef, useEffect } from 'react';
import { Check, Copy, Link2, Share2, X } from 'lucide-react';
import { distros, type DistroId } from '@/lib/data';
import { MAX_SHARE_NOTE_LENGTH } from '@/lib/profiles';
import { copyToClipboard } from '@/lib/clipboard';
import { modalDialogRef, markDialogClosing, useBodyScrollLock, MODAL_DIALOG_CLASS } from '@/lib/dialog';

interface ShareSetupModalProps {
    isOpen: boolean;
    onClose: () => void;
    distroId: DistroId;
    selectedCount: number;
    buildShareUrl: (note?: string) => string;
    onCopied?: () => void;
    onNotify?: (message: string, tone?: 'ok' | 'err') => void;
}

function ShareSetupModalContent({
    onClose,
    distroId,
    selectedCount,
    buildShareUrl,
    onCopied,
    onNotify,
}: Omit<ShareSetupModalProps, 'isOpen'>) {
    const [note, setNote] = useState('');
    const [copied, setCopied] = useState(false);
    const [isClosing, setIsClosing] = useState(false);
    const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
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
    const shareUrl = useMemo(() => buildShareUrl(note), [buildShareUrl, note]);

    const canNativeShare =
        typeof navigator !== 'undefined' && typeof navigator.share === 'function';

    const cancelCloseTimer = useCallback(() => {
        if (closeTimerRef.current) {
            clearTimeout(closeTimerRef.current);
            closeTimerRef.current = null;
        }
    }, []);

    useEffect(() => {
        return () => {
            cancelCloseTimer();
            if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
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
        }, 160);
    }, [onClose]);

    const handleNativeClose = useCallback(() => {
        cancelCloseTimer();
        setIsClosing(false);
        onClose();
    }, [cancelCloseTimer, onClose]);

    const handleCopyLink = useCallback(async () => {
        const ok = await copyToClipboard(shareUrl);
        if (!ok) {
            onNotify?.('Clipboard blocked. Select and copy the URL manually.', 'err');
            return;
        }
        setCopied(true);
        onCopied?.();
        if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
        copyTimerRef.current = setTimeout(() => setCopied(false), 2500);
    }, [shareUrl, onCopied, onNotify]);

    const handleNativeShare = useCallback(async () => {
        if (!canNativeShare) return;
        try {
            const trimmedNote = note.trim();
            await navigator.share({
                title: trimmedNote || `TuxMate (${currentDistro?.name || distroId})`,
                text: trimmedNote
                    ? `${trimmedNote} (${selectedCount} apps on ${currentDistro?.name || distroId})`
                    : `${selectedCount} Linux app${selectedCount !== 1 ? 's' : ''} for ${currentDistro?.name || distroId}`,
                url: shareUrl,
            });
        } catch (err) {
            if (err instanceof Error && err.name === 'AbortError') return;
            void handleCopyLink();
        }
    }, [canNativeShare, note, currentDistro, distroId, selectedCount, shareUrl, handleCopyLink]);

    return (
        <dialog
            ref={attachDialogRef}
            data-closing={isClosing ? 'true' : undefined}
            aria-labelledby="share-setup-title"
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
            <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4">
                <div
                    className={`fixed inset-0 bg-black/45 backdrop-blur-xs ${isClosing ? 'animate-fade-out' : 'animate-fade-in'}`}
                    onClick={requestClose}
                    aria-hidden="true"
                />

                <div
                    className={`relative z-10 w-full sm:max-w-lg max-h-[90dvh] sm:max-h-[86vh] flex flex-col bg-[var(--bg-primary)] border border-[var(--border-secondary)] rounded-t-2xl sm:rounded-[12px] shadow-2xl overflow-hidden ${
                        isClosing ? 'animate-modal-exit' : 'animate-modal-enter'
                    }`}
                >
                    <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-[var(--border-primary)] shrink-0">
                        <div className="min-w-0">
                            <h3 id="share-setup-title" className="text-[16px] font-bold tracking-[-0.015em] text-[var(--text-primary)] truncate">
                                Share setup
                            </h3>
                            <p className="text-xs text-[var(--text-muted)] mt-0.5">
                                {selectedCount} app{selectedCount !== 1 ? 's' : ''} for {currentDistro?.name || distroId}
                            </p>
                        </div>

                        <button
                            type="button"
                            onClick={requestClose}
                            className="p-1.5 rounded-[7px] hover:bg-[var(--bg-hover)] text-[var(--text-muted)] hover:text-[var(--text-primary)] pressable cursor-pointer"
                            aria-label="Close share dialog"
                        >
                            <X className="w-[18px] h-[18px]" />
                        </button>
                    </div>

                    <div className="flex-1 min-h-0 overflow-y-auto p-5 space-y-4 scrollbar-thin">
                        <div className="space-y-1.5">
                            <div className="flex items-center justify-between text-xs">
                                <label htmlFor="share-note-input" className="font-medium text-[var(--text-secondary)]">
                                    Add a short note <span className="text-[var(--text-muted)] font-normal">(optional)</span>
                                </label>
                                <span className="font-mono text-[11px] text-[var(--text-muted)]">
                                    {note.length}/{MAX_SHARE_NOTE_LENGTH}
                                </span>
                            </div>
                            <input
                                id="share-note-input"
                                type="text"
                                value={note}
                                maxLength={MAX_SHARE_NOTE_LENGTH}
                                onChange={(e) => setNote(e.target.value)}
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter') {
                                        e.preventDefault();
                                        void handleCopyLink();
                                    }
                                }}
                                placeholder="e.g. My Arch rice deps, Fedora gaming setup..."
                                className="w-full h-10 px-3.5 rounded-[7px] border border-[var(--border-primary)] bg-[var(--bg-well)] focus:border-[var(--border-secondary)] focus:bg-[var(--bg-secondary)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]/55 outline-none transition-colors"
                            />
                            <p className="text-[11.5px] text-[var(--text-muted)]">
                                Shown at the top when someone opens your link.
                            </p>
                        </div>

                        <div className="space-y-1.5">
                            <div className="flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)]">
                                <Link2 className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                                <span>Shareable link</span>
                            </div>
                            <div className="px-3.5 py-2.5 rounded-[7px] border border-[var(--border-primary)] bg-[var(--bg-well)] font-mono text-xs text-[var(--text-secondary)] overflow-x-auto whitespace-nowrap select-all scrollbar-thin">
                                {shareUrl}
                            </div>
                        </div>
                    </div>

                    <div className="flex items-center gap-2 px-5 py-3.5 pb-[calc(0.9rem+env(safe-area-inset-bottom))] sm:pb-3.5 border-t border-[var(--border-primary)] shrink-0">
                        <button
                            type="button"
                            onClick={() => void handleCopyLink()}
                            className={`flex-1 h-10 px-4 rounded-[7px] text-sm font-bold flex items-center justify-center gap-2 hover:brightness-108 pressable cursor-pointer ${
                                copied ? 'bg-emerald-600 text-white' : ''
                            }`}
                            style={copied ? undefined : { backgroundColor: distroColor, color: distroOnColor }}
                        >
                            {copied ? <Check className="w-4 h-4 check-draw" /> : <Copy className="w-4 h-4" />}
                            <span>{copied ? 'Link Copied!' : 'Copy Link'}</span>
                        </button>

                        {canNativeShare && (
                            <button
                                type="button"
                                onClick={() => void handleNativeShare()}
                                className="h-10 px-3.5 rounded-[7px] border border-[var(--border-primary)] bg-[var(--bg-secondary)] hover:bg-[var(--bg-tertiary)] text-sm font-semibold text-[var(--text-primary)] inline-flex items-center gap-1.5 pressable cursor-pointer"
                            >
                                <Share2 className="w-4 h-4" />
                                <span>Share</span>
                            </button>
                        )}
                    </div>
                </div>
            </div>
        </dialog>
    );
}

export function ShareSetupModal({ isOpen, ...rest }: ShareSetupModalProps) {
    if (!isOpen || rest.selectedCount === 0) return null;
    return <ShareSetupModalContent {...rest} />;
}
