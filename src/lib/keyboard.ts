function isOverlayVisible(el: Element): boolean {
    if (el.hasAttribute('data-closing')) return false;
    let cur: Element | null = el;
    while (cur && cur !== document.documentElement) {
        if (cur.hasAttribute('hidden')) return false;
        if (typeof window !== 'undefined' && window.getComputedStyle(cur).display === 'none') {
            return false;
        }
        cur = cur.parentElement;
    }
    return true;
}

// Page-wide shortcuts must not take keys from text fields, from a focused control's own Space/Enter, or from an open dialog/listbox.
export function shouldIgnoreShortcut(e: KeyboardEvent): boolean {
    if (e.ctrlKey || e.altKey || e.metaKey) return true;
    const overlays = document.querySelectorAll('dialog[open], [role="listbox"], [role="dialog"]');
    for (const overlay of overlays) {
        if (isOverlayVisible(overlay)) return true;
    }
    const target = e.target;
    if (!(target instanceof HTMLElement)) return false;
    if (target.isContentEditable || target.closest('input, textarea, select')) return true;
    if (e.key !== ' ' && e.key !== 'Enter') return false;
    // App-list items (category headers included) are driven by the list navigation, which toggles them on Space.
    const control = target.closest('button, a[href], summary, [role="button"]');
    return control !== null && !control.hasAttribute('data-nav-id');
}
