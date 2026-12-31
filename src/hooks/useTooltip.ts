'use client';

import { useState, useCallback, useRef, useEffect } from 'react';
import type { AppHoverCardData } from '@/lib/tooltips';

export interface TooltipState {
    card?: AppHoverCardData;
    content?: string;
    x: number;
    top: number;
    bottom: number;
}

export type TooltipPayload = string | AppHoverCardData;

export function useTooltip() {
    const [tooltip, setTooltip] = useState<TooltipState | null>(null);
    const showTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
    const hideTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
    const isOverTrigger = useRef(false);
    const isOverTooltip = useRef(false);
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
            if (!isOverTrigger.current && !isOverTooltip.current) {
                setTooltip(null);
            }
        }, 160);
    }, [cancel]);

    const show = useCallback((payload: TooltipPayload, e: React.SyntheticEvent<HTMLElement>, delayOverride?: number) => {
        if (typeof payload === 'string' && !payload) return;
        const target = e.currentTarget;
        isOverTrigger.current = true;
        cancel();

        const buildState = (): TooltipState | null => {
            if (!target.isConnected || target.offsetParent === null) return null;
            const rect = target.getBoundingClientRect();
            const anchorX = rect.left + rect.width / 2;
            return typeof payload === 'string'
                ? { content: payload, x: anchorX, top: rect.top, bottom: rect.bottom }
                : { card: payload, x: anchorX, top: rect.top, bottom: rect.bottom };
        };

        const defaultDelay = e.type === 'mouseenter' ? 620 : 0;
        const delay = delayOverride !== undefined ? delayOverride : defaultDelay;
        if (delay <= 0) {
            const immediate = buildState();
            if (immediate) setTooltip(immediate);
            return;
        }

        // Clear any previously open card while waiting for deliberate hover intent on the new target.
        setTooltip(null);
        showTimeout.current = setTimeout(() => {
            const nextState = buildState();
            if (nextState) setTooltip(nextState);
        }, delay);
    }, [cancel]);

    const hide = useCallback(() => {
        isOverTrigger.current = false;
        tryHide();
    }, [tryHide]);

    const dismissNow = useCallback(() => {
        cancel();
        isOverTrigger.current = false;
        isOverTooltip.current = false;
        setTooltip(null);
    }, [cancel]);

    const tooltipMouseEnter = useCallback(() => {
        isOverTooltip.current = true;
        cancel();
    }, [cancel]);

    const tooltipMouseLeave = useCallback(() => {
        isOverTooltip.current = false;
        tryHide();
    }, [tryHide]);

    useEffect(() => {
        const dismiss = (e: MouseEvent) => {
            if (tooltipRef.current && tooltipRef.current.contains(e.target as Node)) {
                return;
            }
            dismissNow();
        };

        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') dismissNow();
        };

        window.addEventListener('mousedown', dismiss, true);
        window.addEventListener('scroll', dismissNow, true);
        window.addEventListener('resize', dismissNow);
        window.addEventListener('blur', dismissNow);
        window.addEventListener('keydown', handleKeyDown);

        return () => {
            cancel();
            window.removeEventListener('mousedown', dismiss, true);
            window.removeEventListener('scroll', dismissNow, true);
            window.removeEventListener('resize', dismissNow);
            window.removeEventListener('blur', dismissNow);
            window.removeEventListener('keydown', handleKeyDown);
        };
    }, [cancel, dismissNow]);

    return { tooltip, show, hide, dismissNow, tooltipMouseEnter, tooltipMouseLeave, setTooltipRef };
}
