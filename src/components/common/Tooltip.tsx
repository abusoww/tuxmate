'use client';

import { useState, useEffect, useRef } from 'react';
import { type TooltipState } from '@/hooks/useTooltip';

interface TooltipProps {
    tooltip: TooltipState | null;
    onMouseEnter: () => void;
    onMouseLeave: () => void;
    setRef?: (el: HTMLDivElement | null) => void;
}

const TOOLTIP_WIDTH = 336;
const TOP_FLIP_THRESHOLD = 190;

export function Tooltip({ tooltip, onMouseEnter, onMouseLeave, setRef }: TooltipProps) {
    const [current, setCurrent] = useState<TooltipState | null>(null);
    const [visible, setVisible] = useState(false);
    const timeoutRef = useRef<NodeJS.Timeout | null>(null);

    useEffect(() => {
        if (timeoutRef.current) {
            clearTimeout(timeoutRef.current);
            timeoutRef.current = null;
        }

        let rafId: number | null = null;
        if (tooltip) {
            // eslint-disable-next-line react-hooks/set-state-in-effect
            setCurrent(tooltip);
            rafId = requestAnimationFrame(() => setVisible(true));
        } else {
            setVisible(false);
            timeoutRef.current = setTimeout(() => setCurrent(null), 90);
        }

        return () => {
            if (rafId !== null) cancelAnimationFrame(rafId);
            if (timeoutRef.current) clearTimeout(timeoutRef.current);
        };
    }, [tooltip]);

    if (!current) return null;

    const renderInline = (text: string) => {
        return text.split(/(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\((?:[^()\s]|\([^()\s]*\))+\))/g).map((part, i) => {
            if (part.startsWith('**') && part.endsWith('**')) {
                return <strong key={i} className="font-semibold text-[var(--text-primary)]">{part.slice(2, -2)}</strong>;
            }
            if (part.startsWith('`') && part.endsWith('`')) {
                return (
                    <code key={i} className="px-1.5 py-0.5 rounded bg-[var(--bg-tertiary)] font-mono text-[var(--text-primary)] text-[11px]">
                        {part.slice(1, -1)}
                    </code>
                );
            }
            if (part.startsWith('[') && part.includes('](') && part.endsWith(')')) {
                const match = part.match(/^\[([^\]]+)\]\((.+)\)$/);
                if (match && /^https?:\/\//i.test(match[2].trim())) {
                    return (
                        <a
                            key={i}
                            href={match[2].trim()}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-[var(--link-text)] underline underline-offset-2 hover:text-[var(--text-primary)] transition-colors"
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

    const lines = current.content.split('\n').filter(Boolean);
    const viewportWidth = typeof window !== 'undefined' ? window.innerWidth : 1920;
    const rawLeft = current.x - TOOLTIP_WIDTH / 2;
    const tooltipLeft = Math.max(12, Math.min(rawLeft, viewportWidth - TOOLTIP_WIDTH - 12));
    const placeBelow = current.top < TOP_FLIP_THRESHOLD;

    return (
        <div
            ref={setRef}
            role="tooltip"
            className="fixed hidden md:block pointer-events-auto z-[9999]"
            style={{
                left: tooltipLeft,
                top: placeBelow ? current.bottom + 8 : current.top - 8,
            }}
            onMouseEnter={onMouseEnter}
            onMouseLeave={onMouseLeave}
        >
            <div
                className={`absolute left-0 ${placeBelow ? 'top-0' : 'bottom-0'} transition-all duration-120 ${
                    visible
                        ? 'opacity-100 translate-y-0'
                        : `opacity-0 pointer-events-none ${placeBelow ? '-translate-y-1' : 'translate-y-1'}`
                }`}
            >
                <div
                    className="px-3.5 py-2.5 rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-secondary)] border-l-[3px] border-l-[var(--accent)] shadow-2xl space-y-1.5"
                    style={{ width: `${TOOLTIP_WIDTH}px` }}
                >
                    {lines.map((line, idx) => (
                        <p
                            key={idx}
                            className={`text-[12.5px] leading-[1.5] break-words ${
                                idx === 0 && lines.length > 1
                                    ? 'text-[var(--text-primary)] font-medium'
                                    : idx === lines.length - 1 && lines.length > 2
                                        ? 'text-[11.5px] text-[var(--text-muted)] pt-1 border-t border-[var(--border-primary)]/70'
                                        : 'text-[var(--text-secondary)]'
                            }`}
                        >
                            {renderInline(line)}
                        </p>
                    ))}
                </div>
            </div>
        </div>
    );
}
