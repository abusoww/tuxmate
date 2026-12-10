'use client';

import { useState, useCallback, useRef, useEffect } from 'react';

export interface TooltipState {
    content: string;
    x: number;
    top: number;
    bottom: number;
}

export function useTooltip() {
    const [tooltip, setTooltip] = useState<TooltipState | null>(null);
    const showTimeout = useRef<NodeJS.Timeout | null>(null);
    const hideTimeout = useRef<NodeJS.Timeout | null>(null);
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
        }, 150);
    }, [cancel]);

    const show = useCallback((content: string, e: React.SyntheticEvent<HTMLElement>) => {
        if (!content) return;
        const target = e.currentTarget;
        isOverTrigger.current = true;
        cancel();

        const rect = target.getBoundingClientRect();
        const anchorX = rect.left + rect.width / 2;

        // Open immediately on click or keyboard focus, and after a short hover delay for pointer enter.
        const delay = e.type === 'mouseenter' ? 160 : 0;
        if (delay === 0) {
            setTooltip({
                content,
                x: anchorX,
                top: rect.top,
                bottom: rect.bottom,
            });
            return;
        }

        showTimeout.current = setTimeout(() => {
            setTooltip({
                content,
                x: anchorX,
                top: rect.top,
                bottom: rect.bottom,
            });
        }, delay);
    }, [cancel]);

    const hide = useCallback(() => {
        isOverTrigger.current = false;
        tryHide();
    }, [tryHide]);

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
            cancel();
            isOverTrigger.current = false;
            isOverTooltip.current = false;
            setTooltip(null);
        };

        const dismissImmediate = () => {
            cancel();
            isOverTrigger.current = false;
            isOverTooltip.current = false;
            setTooltip(null);
        };

        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') dismissImmediate();
        };

        window.addEventListener('mousedown', dismiss, true);
        window.addEventListener('scroll', dismissImmediate, true);
        window.addEventListener('keydown', handleKeyDown);

        return () => {
            cancel();
            window.removeEventListener('mousedown', dismiss, true);
            window.removeEventListener('scroll', dismissImmediate, true);
            window.removeEventListener('keydown', handleKeyDown);
        };
    }, [cancel]);

    return { tooltip, show, hide, tooltipMouseEnter, tooltipMouseLeave, setTooltipRef };
}
