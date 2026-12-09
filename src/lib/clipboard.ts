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

    try {
        const textarea = document.createElement('textarea');
        textarea.value = text;
        textarea.setAttribute('readonly', '');
        textarea.style.position = 'fixed';
        textarea.style.top = '-9999px';
        textarea.style.left = '-9999px';
        textarea.style.opacity = '0';

        // Mount inside an open modal <dialog> so top-layer inertness does not block text selection
        const container = document.querySelector('dialog[open]') ?? document.body;
        container.appendChild(textarea);
        textarea.focus();
        textarea.select();
        const ok = document.execCommand('copy');
        container.removeChild(textarea);
        return ok;
    } catch {
        return false;
    }
}
