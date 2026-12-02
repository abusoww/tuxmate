'use client';

import { useState, useEffect, useRef } from 'react';
import { type TooltipState } from '@/hooks/useTooltip';

interface TooltipProps {
    tooltip: TooltipState | null;
    onMouseEnter: () => void;
    onMouseLeave: () => void;
    setRef?: (el: HTMLDivElement | null) => void;
}

const TOOLTIP_WIDTH = 310;

export function Tooltip({ tooltip, onMouseEnter, onMouseLeave, setRef }: TooltipProps) {
    const [current, setCurrent] = useState<TooltipState | null>(null);
    const [visible, setVisible] = useState(false);
    const timeoutRef = useRef<NodeJS.Timeout | null>(null);

    useEffect(() => {
        if (timeoutRef.current) {
            clearTimeout(timeoutRef.current);
            timeoutRef.current = null;
        }

        if (tooltip) {
            // eslint-disable-next-line react-hooks/set-state-in-effect
            setCurrent(tooltip);
            requestAnimationFrame(() => setVisible(true));
        } else {
            setVisible(false);
            timeoutRef.current = setTimeout(() => setCurrent(null), 60);
        }

        return () => {
            if (timeoutRef.current) clearTimeout(timeoutRef.current);
        };
    }, [tooltip]);

    if (!current) return null;

    const renderContent = (text: string) => {
        return text.split(/(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)]+\))/g).map((part, i) => {
            if (part.startsWith('**') && part.endsWith('**')) {
                return <strong key={i} className="font-semibold text-[var(--text-primary)]">{part.slice(2, -2)}</strong>;
            }
            if (part.startsWith('`') && part.endsWith('`')) {
                return (
                    <code key={i} className="px-1 py-0.5 rounded bg-[var(--bg-tertiary)] font-mono text-[var(--text-primary)] text-[11px]">
                        {part.slice(1, -1)}
                    </code>
                );
            }
            if (part.startsWith('[') && part.includes('](') && part.endsWith(')')) {
                const match = part.match(/\[(.*?)\]\((.*?)\)/);
                if (match) {
                    return (
                        <a
                            key={i}
                            href={match[2]}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-[var(--accent)] underline underline-offset-2 hover:text-[var(--text-primary)] transition-colors"
                            onClick={(e) => e.stopPropagation()}
                        >
                            {match[1]}
                        </a>
                    );
                }
            }
            return <span key={i}>{part}</span>;
        });
    };

    const viewportWidth = typeof window !== 'undefined' ? window.innerWidth : 1920;
    const mouseX = current.x;
    const rawLeft = mouseX - 24;
    const tooltipLeft = Math.max(12, Math.min(rawLeft, viewportWidth - TOOLTIP_WIDTH - 12));

    return (
        <div
            ref={setRef}
            role="tooltip"
            className="fixed hidden md:block pointer-events-auto z-[9999]"
            style={{ left: tooltipLeft, top: Math.max(12, current.y - 10) }}
            onMouseEnter={onMouseEnter}
            onMouseLeave={onMouseLeave}
        >
            <div
                className={`absolute left-0 bottom-0 transition-opacity duration-100 ${
                    visible ? 'opacity-100' : 'opacity-0 pointer-events-none'
                }`}
            >
                <div
                    className="px-3.5 py-2.5 rounded-md bg-[var(--bg-secondary)] border border-[var(--border-secondary)] border-l-[3px] border-l-[var(--accent)] shadow-xl"
                    style={{ width: `${TOOLTIP_WIDTH}px` }}
                >
                    <p className="text-[12.5px] leading-[1.55] text-[var(--text-secondary)] break-words">
                        {renderContent(current.content)}
                    </p>
                </div>
            </div>
        </div>
    );
}
