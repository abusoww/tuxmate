'use client';

import { useState, useCallback, useRef, useEffect } from 'react';
import type { AppHoverCardData } from '@/lib/tooltips';

export interface TooltipState {
    card?: AppHoverCardData;
    content?: string;
    x: number;
    top: number;
    bottom: number;
    instant?: boolean;
}

export type TooltipPayload = string | AppHoverCardData;

const WARM_WINDOW_MS = 260;

export function useTooltip() {
    const [tooltip, setTooltip] = useState<TooltipState | null>(null);
    const showTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
    const hideTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
    const isOverTrigger = useRef(false);
    const isOverTooltip = useRef(false);
    const isOpenRef = useRef(false);
    const lastClosedAtRef = useRef(0);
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

    const closeTooltip = useCallback(() => {
        if (isOpenRef.current) {
            isOpenRef.current = false;
            lastClosedAtRef.current = Date.now();
        }
        setTooltip(null);
    }, []);

    const tryHide = useCallback(() => {
        cancel();
        hideTimeout.current = setTimeout(() => {
            if (!isOverTrigger.current && !isOverTooltip.current) {
                closeTooltip();
            }
        }, 150);
    }, [cancel, closeTooltip]);

    const show = useCallback((payload: TooltipPayload, e: React.SyntheticEvent<HTMLElement>, delayOverride?: number) => {
        if (typeof payload === 'string' && !payload) return;
        const target = e.currentTarget;
        isOverTrigger.current = true;
        cancel();

        const rect = target.getBoundingClientRect();
        const anchorX = rect.left + rect.width / 2;

        // Skip hover delay when moving directly between adjacent items while a hover card is warm.
        const isWarm = isOpenRef.current || Date.now() - lastClosedAtRef.current < WARM_WINDOW_MS;

        const nextState: TooltipState = typeof payload === 'string'
            ? { content: payload, x: anchorX, top: rect.top, bottom: rect.bottom, instant: isWarm }
            : { card: payload, x: anchorX, top: rect.top, bottom: rect.bottom, instant: isWarm };

        const defaultDelay = e.type === 'mouseenter' ? 180 : 0;
        const delay = isWarm ? 0 : (delayOverride !== undefined ? delayOverride : defaultDelay);
        if (delay <= 0) {
            isOpenRef.current = true;
            setTooltip(nextState);
            return;
        }

        showTimeout.current = setTimeout(() => {
            isOpenRef.current = true;
            setTooltip(nextState);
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
        closeTooltip();
    }, [cancel, closeTooltip]);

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
        window.addEventListener('keydown', handleKeyDown);

        return () => {
            cancel();
            window.removeEventListener('mousedown', dismiss, true);
            window.removeEventListener('scroll', dismissNow, true);
            window.removeEventListener('keydown', handleKeyDown);
        };
    }, [cancel, dismissNow]);

    return { tooltip, show, hide, dismissNow, tooltipMouseEnter, tooltipMouseLeave, setTooltipRef };
}
