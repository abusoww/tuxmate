import { getTopmostOpenDialog } from './dialog';

export async function copyToClipboard(text: string): Promise<boolean> {
    if (!text) return false;

    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        try {
            await navigator.clipboard.writeText(text);
            return true;
        } catch {
            // Fall through to legacy textarea copy when clipboard API is blocked
        }
    }

    if (typeof document === 'undefined') return false;

    const prevFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.top = '-9999px';
    textarea.style.left = '-9999px';
    textarea.style.opacity = '0';

    // Mount inside the topmost active modal <dialog> so top-layer inertness does not block text selection.
    const container = getTopmostOpenDialog() ?? document.body;
    try {
        container.appendChild(textarea);
        textarea.focus({ preventScroll: true });
        textarea.select();
        textarea.setSelectionRange(0, text.length);
        return document.execCommand('copy');
    } catch {
        return false;
    } finally {
        textarea.remove();
        prevFocused?.focus?.({ preventScroll: true });
    }
}
