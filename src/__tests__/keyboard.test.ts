import { describe, it, expect, afterEach } from 'vitest';
import { shouldIgnoreShortcut } from '@/lib/keyboard';

function press(target: HTMLElement, key: string, init: KeyboardEventInit = {}) {
    let ignored: boolean | undefined;
    const listener = (e: KeyboardEvent) => { ignored = shouldIgnoreShortcut(e); };
    window.addEventListener('keydown', listener);
    target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, ...init }));
    window.removeEventListener('keydown', listener);
    return ignored;
}

describe('shouldIgnoreShortcut', () => {
    afterEach(() => { document.body.innerHTML = ''; });

    it('lets shortcuts through from the page itself', () => {
        expect(press(document.body, 'y')).toBe(false);
        expect(press(document.body, ' ')).toBe(false);
    });

    it('ignores every key typed into a text field', () => {
        document.body.innerHTML = '<input id="q">';
        expect(press(document.getElementById('q')!, 'y')).toBe(true);
    });

    it('leaves Space and Enter to a focused button, but not letter shortcuts', () => {
        document.body.innerHTML = '<button id="b"><span id="s">Copy</span></button>';
        expect(press(document.getElementById('s')!, ' ')).toBe(true);
        expect(press(document.getElementById('b')!, 'Enter')).toBe(true);
        expect(press(document.getElementById('b')!, 'j')).toBe(false);
    });

    it('keeps Space for the list navigation on a focused category header', () => {
        document.body.innerHTML = '<button id="b" data-nav-id="category:Creative">Creative</button>';
        expect(press(document.getElementById('b')!, ' ')).toBe(false);
    });

    it('ignores everything while a dialog or listbox dropdown is open', () => {
        document.body.innerHTML = '<dialog open><button id="b">Close</button></dialog>';
        expect(press(document.body, 'c')).toBe(true);

        document.body.innerHTML = '<div role="listbox"><button role="option">Ubuntu</button></div>';
        expect(press(document.body, 'j')).toBe(true);

        document.body.innerHTML = '<div role="dialog"><button>Linux Mint</button></div>';
        expect(press(document.body, 't')).toBe(true);
    });

    it('ignores browser and system shortcuts', () => {
        expect(press(document.body, 'd', { ctrlKey: true })).toBe(true);
    });

    it('does not block shortcuts for hidden or closing dialogs and listboxes', () => {
        document.body.innerHTML = '<div style="display: none"><dialog open><button>Hidden</button></dialog></div>';
        expect(press(document.body, 'c')).toBe(false);

        document.body.innerHTML = '<dialog open data-closing="true"><button>Closing</button></dialog>';
        expect(press(document.body, 'c')).toBe(false);
    });
});
