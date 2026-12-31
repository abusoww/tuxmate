'use client';

import { useEffect, useSyncExternalStore } from 'react';

const openDialogs: HTMLDialogElement[] = [];
const dialogListeners = new Set<() => void>();

function notifyDialogListeners() {
    for (const listener of dialogListeners) {
        listener();
    }
}

function removeOpenDialog(dialog: HTMLDialogElement) {
    const idx = openDialogs.indexOf(dialog);
    if (idx !== -1) {
        openDialogs.splice(idx, 1);
        return true;
    }
    return false;
}

export function getTopmostOpenDialog(): HTMLDialogElement | null {
    for (let i = openDialogs.length - 1; i >= 0; i--) {
        const dialog = openDialogs[i];
        if (dialog.isConnected && dialog.open && !dialog.hasAttribute('data-closing')) {
            return dialog;
        }
    }
    return null;
}

function subscribeDialogs(listener: () => void) {
    dialogListeners.add(listener);
    return () => {
        dialogListeners.delete(listener);
    };
}

export function useTopmostDialog(): HTMLDialogElement | null {
    return useSyncExternalStore(subscribeDialogs, getTopmostOpenDialog, () => null);
}

// Mark closing synchronously so toasts and clipboard helpers reparent to document.body before exit unmount.
export function markDialogClosing(dialog: HTMLDialogElement | null) {
    if (!dialog) return;
    dialog.setAttribute('data-closing', 'true');
    if (removeOpenDialog(dialog)) {
        notifyDialogListeners();
    }
}

// Ref callback for a mounted-only <dialog>: open it as a modal (focus moves in, the page behind turns inert) and close it
// on unmount so the browser returns focus to the element that opened it.
export function modalDialogRef(dialog: HTMLDialogElement | null) {
    if (!dialog) return;
    if (!dialog.open) {
        if (!dialog.hasAttribute('tabindex')) {
            dialog.setAttribute('tabindex', '-1');
        }
        dialog.showModal();
        // Focus the dialog surface unless a descendant requests autofocus (e.g. a text field),
        // avoiding an unsolicited browser focus ring on header close/action buttons.
        if (!dialog.querySelector('[autofocus]')) {
            dialog.focus({ preventScroll: true });
        }
    }
    if (!openDialogs.includes(dialog)) {
        openDialogs.push(dialog);
        notifyDialogListeners();
    }
    return () => {
        const removed = removeOpenDialog(dialog);
        if (dialog.open) dialog.close();
        if (removed) notifyDialogListeners();
    };
}

let scrollLockCount = 0;
let savedBodyOverflow = '';

export function useBodyScrollLock(active = true) {
    useEffect(() => {
        if (!active || typeof document === 'undefined') return;
        if (scrollLockCount === 0) {
            savedBodyOverflow = document.body.style.overflow;
            document.body.style.overflow = 'hidden';
        }
        scrollLockCount += 1;
        return () => {
            scrollLockCount = Math.max(0, scrollLockCount - 1);
            if (scrollLockCount === 0) {
                document.body.style.overflow = savedBodyOverflow;
            }
        };
    }, [active]);
}

export const MODAL_DIALOG_CLASS = 'm-0 p-0 w-full h-full max-w-none max-h-none bg-transparent overflow-visible outline-none backdrop:bg-transparent';
