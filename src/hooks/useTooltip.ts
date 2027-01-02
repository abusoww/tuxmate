'use client';

import { useState, useCallback, useRef, useEffect } from 'react';
import type { AppHoverCardData } from '@/lib/tooltips';

export interface TooltipState {
    card?: AppHoverCardData;
    content?: string;
    x: number;
    top: number;
    bottom: number;
    openedByKeyboard?: boolean;
}

export type TooltipPayload = string | AppHoverCardData;

function getPayloadKey(payload: TooltipPayload): string {
    return typeof payload === 'string'
        ? `text:${payload}`
        : `card:${payload.appId}:${payload.available ? '1' : '0'}:${payload.repoLabel}`;
}

export function useTooltip() {
    const [tooltip, setTooltip] = useState<TooltipState | null>(null);
    const showTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
    const hideTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
    const isOverTrigger = useRef(false);
    const isOverTooltip = useRef(false);
    const isFocusWithinTooltip = useRef(false);
    const activeKeyRef = useRef<string | null>(null);
    const lastTriggerRef = useRef<HTMLElement | null>(null);
    const tooltipRef = useRef<HTMLDivElement | null>(null);

    const setTooltipRef = useCallback((el: HTMLDivElement | null) => {
        tooltipRef.current = el;
    }, []);

    const cancel = useCallback(() => {
        if (showTimeout.current) {
            clearTimeout(showTimeout.current);
            showTimeout.current = null;
        }
        if (hideTimeout.current) {
            clearTimeout(hideTimeout.current);
            hideTimeout.current = null;
        }
    }, []);

    const tryHide = useCallback(() => {
        cancel();
        hideTimeout.current = setTimeout(() => {
            if (!isOverTrigger.current && !isOverTooltip.current && !isFocusWithinTooltip.current) {
                activeKeyRef.current = null;
                setTooltip(null);
            }
        }, 160);
    }, [cancel]);

    const show = useCallback((payload: TooltipPayload, e: React.SyntheticEvent<HTMLElement>, delayOverride?: number) => {
        if (typeof payload === 'string' && !payload) return;
        const target = e.currentTarget;
        const payloadKey = getPayloadKey(payload);
        const isPointerEnter = e.type === 'mouseenter';
        const openedByKeyboard = e.type === 'keydown';

        if (isPointerEnter) {
            isOverTrigger.current = true;
        }
        cancel();

        const buildState = (): TooltipState | null => {
            if (!target.isConnected || target.offsetParent === null) return null;
            const rect = target.getBoundingClientRect();
            const anchorX = rect.left + rect.width / 2;
            return typeof payload === 'string'
                ? { content: payload, x: anchorX, top: rect.top, bottom: rect.bottom, openedByKeyboard }
                : { card: payload, x: anchorX, top: rect.top, bottom: rect.bottom, openedByKeyboard };
        };

        const defaultDelay = isPointerEnter ? 620 : 0;
        const delay = delayOverride !== undefined ? delayOverride : defaultDelay;
        if (delay <= 0) {
            const immediate = buildState();
            if (immediate) {
                lastTriggerRef.current = target;
                activeKeyRef.current = payloadKey;
                setTooltip(immediate);
            }
            return;
        }

        // Keep the open card intact when pointer crosses a child trigger (e.g. info icon) for the same app.
        if (activeKeyRef.current === payloadKey) {
            return;
        }

        // Clear any previously open card while waiting for deliberate hover intent on a different target.
        activeKeyRef.current = null;
        setTooltip(null);
        showTimeout.current = setTimeout(() => {
            const nextState = buildState();
            if (nextState) {
                lastTriggerRef.current = target;
                activeKeyRef.current = payloadKey;
                setTooltip(nextState);
            }
        }, delay);
    }, [cancel]);

    const hide = useCallback(() => {
        isOverTrigger.current = false;
        tryHide();
    }, [tryHide]);

    const dismissNow = useCallback((restoreFocus = false) => {
        cancel();
        isOverTrigger.current = false;
        isOverTooltip.current = false;
        isFocusWithinTooltip.current = false;
        activeKeyRef.current = null;
        setTooltip(null);
        if (restoreFocus && lastTriggerRef.current?.isConnected) {
            lastTriggerRef.current.focus();
        }
        lastTriggerRef.current = null;
    }, [cancel]);

    const tooltipMouseEnter = useCallback(() => {
        isOverTooltip.current = true;
        cancel();
    }, [cancel]);

    const tooltipMouseLeave = useCallback(() => {
        isOverTooltip.current = false;
        tryHide();
    }, [tryHide]);

    const tooltipFocus = useCallback(() => {
        isFocusWithinTooltip.current = true;
        cancel();
    }, [cancel]);

    const tooltipBlur = useCallback((e: React.FocusEvent<HTMLDivElement>) => {
        if (tooltipRef.current && e.relatedTarget instanceof Node && tooltipRef.current.contains(e.relatedTarget)) {
            return;
        }
        isFocusWithinTooltip.current = false;
        tryHide();
    }, [tryHide]);

    useEffect(() => {
        const dismiss = (e: MouseEvent) => {
            if (tooltipRef.current && tooltipRef.current.contains(e.target as Node)) {
                return;
            }
            dismissNow();
        };

        const handleScroll = (e: Event) => {
            // Capture-phase scroll catches internal scrolling inside overflowing tooltip cards; ignore it.
            if (tooltipRef.current && e.target instanceof Node && tooltipRef.current.contains(e.target)) {
                return;
            }
            dismissNow();
        };

        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape' && activeKeyRef.current !== null) {
                e.stopPropagation();
                const focusInsideTooltip = Boolean(
                    tooltipRef.current &&
                    document.activeElement instanceof Node &&
                    tooltipRef.current.contains(document.activeElement)
                );
                dismissNow(focusInsideTooltip);
            }
        };

        const handleWindowDismiss = () => dismissNow();

        window.addEventListener('mousedown', dismiss, true);
        window.addEventListener('scroll', handleScroll, true);
        window.addEventListener('resize', handleWindowDismiss);
        window.addEventListener('blur', handleWindowDismiss);
        window.addEventListener('keydown', handleKeyDown, true);

        return () => {
            cancel();
            window.removeEventListener('mousedown', dismiss, true);
            window.removeEventListener('scroll', handleScroll, true);
            window.removeEventListener('resize', handleWindowDismiss);
            window.removeEventListener('blur', handleWindowDismiss);
            window.removeEventListener('keydown', handleKeyDown, true);
        };
    }, [cancel, dismissNow]);

    return {
        tooltip,
        show,
        hide,
        dismissNow,
        tooltipMouseEnter,
        tooltipMouseLeave,
        tooltipFocus,
        tooltipBlur,
        setTooltipRef,
    };
}
