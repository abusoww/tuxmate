// Ref callback for a mounted-only <dialog>: open it as a modal (focus moves in, the page behind turns inert) and close it
// on unmount so the browser returns focus to the element that opened it.
export function modalDialogRef(dialog: HTMLDialogElement | null) {
    if (!dialog) return;
    if (!dialog.open) dialog.showModal();
    return () => {
        if (dialog.open) dialog.close();
    };
}

export const MODAL_DIALOG_CLASS = 'm-0 p-0 w-full h-full max-w-none max-h-none bg-transparent overflow-visible backdrop:bg-transparent';
