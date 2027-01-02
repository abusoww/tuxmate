import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, fireEvent, act, cleanup } from '@testing-library/react';
import { InlineMarkdown } from '@/components/common/InlineMarkdown';
import { Tooltip } from '@/components/common/Tooltip';
import { useTooltip } from '@/hooks/useTooltip';
import { apps } from '@/lib/data';
import { buildAppHoverCardData } from '@/lib/tooltips';

function TooltipHarness({
    onEnableFlatpakFallback,
}: {
    onEnableFlatpakFallback?: (appId: string) => void;
}) {
    const {
        tooltip,
        show,
        hide,
        dismissNow,
        tooltipMouseEnter,
        tooltipMouseLeave,
        tooltipFocus,
        tooltipBlur,
        setTooltipRef,
    } = useTooltip();

    const brave = apps.find(a => a.id === 'brave')!;
    const card = buildAppHoverCardData(brave, 'ubuntu', {
        isAvailable: false,
        isFlatpakFallback: false,
        useFlatpakFallback: false,
    });

    return (
        <div>
            <Tooltip
                tooltip={tooltip}
                onMouseEnter={tooltipMouseEnter}
                onMouseLeave={tooltipMouseLeave}
                onFocus={tooltipFocus}
                onBlur={tooltipBlur}
                onEnableFlatpakFallback={onEnableFlatpakFallback}
                onDismiss={dismissNow}
                setRef={setTooltipRef}
            />
            <div
                data-testid="row"
                onMouseEnter={(e) => show(card, e, 420)}
                onMouseLeave={hide}
            >
                <div
                    data-testid="row-trigger"
                    tabIndex={0}
                    onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            show(card, e, 0);
                        }
                    }}
                >
                    Brave
                </div>
                <button
                    type="button"
                    data-testid="info-btn"
                    tabIndex={-1}
                    onMouseEnter={(e) => {
                        e.stopPropagation();
                        show(card, e, 140);
                    }}
                >
                    i
                </button>
            </div>
        </div>
    );
}

describe('InlineMarkdown & Tooltip behavior', () => {
    afterEach(() => {
        cleanup();
        vi.useRealTimers();
    });

    it('renders safe bold, code, and balanced-paren links while preserving malformed/unmatched syntax literally', () => {
        const { container } = render(
            <div>
                <InlineMarkdown text="Run `sudo apt update` with **APT** or check [docs](https://example.com/a_(b))." />
            </div>
        );
        expect(container.querySelector('code')?.textContent).toBe('sudo apt update');
        expect(container.querySelector('strong')?.textContent).toBe('APT');
        const link = container.querySelector('a');
        expect(link?.getAttribute('href')).toBe('https://example.com/a_(b)');
        expect(link?.textContent).toBe('docs');
        expect(container.querySelectorAll('span').length).toBe(0);

        const edge = render(
            <div>
                <InlineMarkdown text="** ` [bad](https://) [ ](https://example.com) [evil](javascript:alert(1)) [a](https://example.com/x y) (note)" />
            </div>
        );
        expect(edge.container.querySelectorAll('a').length).toBe(0);
        expect(edge.container.querySelectorAll('strong').length).toBe(0);
        expect(edge.container.querySelectorAll('code').length).toBe(0);
        expect(edge.container.textContent).toBe(
            '** ` [bad](https://) [ ](https://example.com) [evil](javascript:alert(1)) [a](https://example.com/x y) (note)'
        );
    });

    it('keeps open tooltip alive when crossing the sibling info button and when scrolling inside the card', () => {
        vi.useFakeTimers();
        const { getByTestId, container } = render(<TooltipHarness />);
        const row = getByTestId('row');
        const infoBtn = getByTestId('info-btn');

        Object.defineProperty(row, 'offsetParent', { configurable: true, value: document.body });
        Object.defineProperty(infoBtn, 'offsetParent', { configurable: true, value: document.body });
        vi.spyOn(row, 'getBoundingClientRect').mockReturnValue({
            left: 100, right: 360, top: 280, bottom: 312, width: 260, height: 32, x: 100, y: 280, toJSON: () => ({}),
        });
        vi.spyOn(infoBtn, 'getBoundingClientRect').mockReturnValue({
            left: 340, right: 360, top: 286, bottom: 306, width: 20, height: 20, x: 340, y: 286, toJSON: () => ({}),
        });

        fireEvent.mouseEnter(row);
        act(() => {
            vi.advanceTimersByTime(450);
        });
        expect(container.querySelector('[data-tux-tooltip="true"]')).not.toBeNull();

        // Crossing (i) for the same app must NOT clear the open tooltip
        fireEvent.mouseEnter(infoBtn);
        expect(container.querySelector('[data-tux-tooltip="true"]')).not.toBeNull();

        // Internal scroll inside the tooltip card must NOT dismiss it
        const scrollCard = container.querySelector('[data-tux-tooltip="true"] .overflow-y-auto')!;
        fireEvent.scroll(scrollCard);
        expect(container.querySelector('[data-tux-tooltip="true"]')).not.toBeNull();

        // External scroll on window/document DOES dismiss it
        fireEvent.scroll(document.body);
        act(() => {
            vi.advanceTimersByTime(150);
        });
        expect(container.querySelector('[data-tux-tooltip="true"]')).toBeNull();
    });

    it('opens interactive dialog on keyboard Enter, focuses interactive content, and restores focus on Escape', () => {
        vi.useFakeTimers();
        const rafSpy = vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
            cb(0);
            return 1;
        });

        const { getByTestId, container } = render(<TooltipHarness />);
        const trigger = getByTestId('row-trigger');
        Object.defineProperty(trigger, 'offsetParent', { configurable: true, value: document.body });
        vi.spyOn(trigger, 'getBoundingClientRect').mockReturnValue({
            left: 100, right: 360, top: 280, bottom: 312, width: 260, height: 32, x: 100, y: 280, toJSON: () => ({}),
        });

        trigger.focus();
        fireEvent.keyDown(trigger, { key: 'Enter' });

        const dialog = container.querySelector('[data-tux-tooltip="true"]');
        expect(dialog?.getAttribute('role')).toBe('dialog');
        expect(dialog?.contains(document.activeElement)).toBe(true);

        fireEvent.keyDown(window, { key: 'Escape' });
        act(() => {
            vi.advanceTimersByTime(150);
        });
        expect(container.querySelector('[data-tux-tooltip="true"]')).toBeNull();
        expect(document.activeElement).toBe(trigger);

        rafSpy.mockRestore();
    });

    it('pins tall mid-viewport tooltips to the row edge without occluding the trigger row and respects clientWidth', () => {
        const origClientWidth = Object.getOwnPropertyDescriptor(document.documentElement, 'clientWidth');
        const origClientHeight = Object.getOwnPropertyDescriptor(document.documentElement, 'clientHeight');
        Object.defineProperty(document.documentElement, 'clientWidth', { configurable: true, value: 1000 });
        Object.defineProperty(document.documentElement, 'clientHeight', { configurable: true, value: 600 });

        const brave = apps.find(a => a.id === 'brave')!;
        const card = buildAppHoverCardData(brave, 'ubuntu', {
            isAvailable: false,
            isFlatpakFallback: false,
            useFlatpakFallback: false,
        });

        const { container } = render(
            <Tooltip
                tooltip={{ card, x: 960, top: 280, bottom: 312 }}
                onMouseEnter={vi.fn()}
                onMouseLeave={vi.fn()}
            />
        );

        const wrapper = container.querySelector('[data-tux-tooltip="true"]') as HTMLDivElement;
        const cardEl = wrapper.querySelector('.overflow-y-auto') as HTMLDivElement;

        // Horizontal clamp uses clientWidth (1000 - 318 - 12 = 670), never clipping under classic scrollbars
        expect(wrapper.style.left).toBe('670px');
        // Side card budget below = 600 - 312 - 12 - 8 = 268px (>= 160), so card pins cleanly at top=312 without burying row 280..312
        expect(wrapper.style.top).toBe('312px');
        expect(cardEl.style.maxHeight).toBe('268px');

        if (origClientWidth) Object.defineProperty(document.documentElement, 'clientWidth', origClientWidth);
        if (origClientHeight) Object.defineProperty(document.documentElement, 'clientHeight', origClientHeight);
    });
});
