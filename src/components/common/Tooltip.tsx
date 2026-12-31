'use client';

import { useState, useEffect, useRef } from 'react';
import { Check, Copy } from 'lucide-react';
import { type TooltipState } from '@/hooks/useTooltip';
import { copyToClipboard } from '@/lib/clipboard';

interface TooltipProps {
    tooltip: TooltipState | null;
    onMouseEnter: () => void;
    onMouseLeave: () => void;
    onEnableFlatpakFallback?: (appId: string) => void;
    onDismiss?: () => void;
    setRef?: (el: HTMLDivElement | null) => void;
}

const TOOLTIP_WIDTH = 318;
const TOP_FLIP_THRESHOLD = 280;

function renderInline(text: string) {
    return text.split(/(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\((?:[^()\s]|\([^()\s]*\))+\))/g).map((part, i) => {
        if (part.startsWith('**') && part.endsWith('**')) {
            return <strong key={i} className="font-semibold text-[var(--text-primary)]">{part.slice(2, -2)}</strong>;
        }
        if (part.startsWith('`') && part.endsWith('`')) {
            return (
                <code key={i} className="font-mono text-[var(--text-primary)] text-[11.5px]">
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
}

const REPO_TONE_CLASS: Record<string, string> = {
    ok: 'text-[var(--success-text)]',
    aur: 'text-[var(--aur-text)]',
    flatpak: 'text-[var(--flatpak-text)]',
    warn: 'text-[var(--warn-text)]',
    off: 'text-[var(--text-muted)]',
};

export function Tooltip({
    tooltip,
    onMouseEnter,
    onMouseLeave,
    onEnableFlatpakFallback,
    onDismiss,
    setRef,
}: TooltipProps) {
    const [current, setCurrent] = useState<TooltipState | null>(null);
    const [visible, setVisible] = useState(false);
    const [copiedPkg, setCopiedPkg] = useState<string | null>(null);
    const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const copiedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    useEffect(() => {
        if (timeoutRef.current) {
            clearTimeout(timeoutRef.current);
            timeoutRef.current = null;
        }

        let rafId: number | null = null;
        let rafId2: number | null = null;
        if (tooltip) {
            // eslint-disable-next-line react-hooks/set-state-in-effect
            setCurrent(tooltip);
            setCopiedPkg(null);
            // Double rAF guarantees one committed paint at opacity 0 before animating in across all engines.
            rafId = requestAnimationFrame(() => {
                rafId2 = requestAnimationFrame(() => setVisible(true));
            });
        } else {
            setVisible(false);
            timeoutRef.current = setTimeout(() => setCurrent(null), 125);
        }

        return () => {
            if (rafId !== null) cancelAnimationFrame(rafId);
            if (rafId2 !== null) cancelAnimationFrame(rafId2);
            if (timeoutRef.current) clearTimeout(timeoutRef.current);
        };
    }, [tooltip]);

    useEffect(() => {
        return () => {
            if (copiedTimerRef.current) clearTimeout(copiedTimerRef.current);
        };
    }, []);

    if (!current) return null;

    const viewportWidth = typeof window !== 'undefined' ? window.innerWidth : 1920;
    const rawLeft = current.x - TOOLTIP_WIDTH / 2;
    const tooltipLeft = Math.max(12, Math.min(rawLeft, viewportWidth - TOOLTIP_WIDTH - 12));
    const placeBelow = current.top < TOP_FLIP_THRESHOLD;

    const handleCopyPkg = async (pkg: string) => {
        const ok = await copyToClipboard(pkg);
        if (!ok) return;
        setCopiedPkg(pkg);
        if (copiedTimerRef.current) clearTimeout(copiedTimerRef.current);
        copiedTimerRef.current = setTimeout(() => setCopiedPkg(null), 1500);
    };

    return (
        <div
            ref={setRef}
            role="tooltip"
            className="fixed hidden md:block pointer-events-auto z-[9999]"
            style={{
                left: tooltipLeft,
                top: placeBelow ? current.bottom : current.top,
            }}
            onMouseEnter={onMouseEnter}
            onMouseLeave={onMouseLeave}
        >
            <div
                data-visible={visible ? 'true' : 'false'}
                className={`tooltip-surface absolute left-0 ${placeBelow ? 'top-0 pt-2' : 'bottom-0 pb-2'}`}
                style={{
                    transformOrigin: placeBelow ? 'top center' : 'bottom center',
                    opacity: visible ? 1 : 0,
                    transform: visible
                        ? 'translateY(0) scale(1)'
                        : placeBelow
                            ? 'translateY(-5px) scale(0.96)'
                            : 'translateY(5px) scale(0.96)',
                    pointerEvents: visible ? 'auto' : 'none',
                }}
            >
                <div
                    className="px-3.5 py-3 rounded-[10px] bg-[var(--bg-secondary)] border border-[var(--border-secondary)] shadow-[0_16px_40px_rgba(0,0,0,0.4)]"
                    style={{ width: `${TOOLTIP_WIDTH}px` }}
                >
                    {current.card ? (
                        <>
                            <div className="flex items-center gap-2.5 mb-1.5">
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                    src={current.card.iconUrl}
                                    alt=""
                                    className={`w-[18px] h-[18px] object-contain shrink-0 ${
                                        !current.card.available ? 'grayscale opacity-55' : ''
                                    }`}
                                />
                                <span className="flex-1 text-[14px] font-bold text-[var(--text-primary)] truncate">
                                    {current.card.name}
                                </span>
                                <span className={`text-[11px] font-semibold shrink-0 ${REPO_TONE_CLASS[current.card.repoTone] ?? 'text-[var(--text-muted)]'}`}>
                                    {current.card.repoLabel}
                                </span>
                            </div>

                            <p className="text-[12.5px] leading-[1.5] text-[var(--text-secondary)]">
                                {current.card.description}
                            </p>

                            {current.card.note && (
                                <p className="text-[11.5px] leading-[1.45] text-[var(--text-muted)] mt-1">
                                    {renderInline(current.card.note)}
                                </p>
                            )}

                            {current.card.available && current.card.packageValue && (() => {
                                const isMultiLine = current.card!.packageValue!.includes('\n');
                                return (
                                    <div className={`mt-2.5 pt-2.5 border-t border-[var(--border-primary)] ${
                                        isMultiLine
                                            ? 'space-y-1.5'
                                            : 'flex items-baseline justify-between gap-x-3 gap-y-1 flex-wrap'
                                    }`}>
                                        <span className="block text-[11.5px] text-[var(--text-muted)] shrink-0">
                                            {current.card!.packageLabel || 'Package'}
                                        </span>
                                        <button
                                            type="button"
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                void handleCopyPkg(current.card!.packageValue!);
                                            }}
                                            title="Click to copy package target"
                                            className={`group/pkg inline-flex gap-1.5 font-mono text-[12px] font-medium text-[var(--text-primary)] hover:text-[var(--link-text)] cursor-pointer pressable ${
                                                isMultiLine
                                                    ? 'w-full items-start justify-between text-left whitespace-pre-wrap break-words'
                                                    : 'items-center break-all text-right'
                                            }`}
                                        >
                                            <span>{current.card!.packageValue}</span>
                                            {copiedPkg === current.card!.packageValue ? (
                                                <Check className="w-3 h-3 mt-0.5 text-[var(--success-text)] shrink-0" />
                                            ) : (
                                                <Copy className="w-3 h-3 mt-0.5 text-[var(--text-subtle)] opacity-0 group-hover/pkg:opacity-100 shrink-0 transition-opacity" />
                                            )}
                                        </button>
                                    </div>
                                );
                            })()}

                            {!current.card.available && current.card.unavailableLines && current.card.unavailableLines.length > 0 && (
                                <div className="mt-2.5 pt-2.5 border-t border-[var(--border-primary)] space-y-1.5">
                                    {current.card.unavailableLines.map((line, idx) => (
                                        <p
                                            key={idx}
                                            className={`leading-[1.5] break-words ${
                                                idx === 0
                                                    ? 'text-[12.2px] text-[var(--text-secondary)]'
                                                    : 'text-[11.5px] text-[var(--text-muted)]'
                                            }`}
                                        >
                                            {renderInline(line)}
                                        </p>
                                    ))}
                                </div>
                            )}

                            {!current.card.available && current.card.canEnableFlatpakFallback && onEnableFlatpakFallback && (
                                <button
                                    type="button"
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        onEnableFlatpakFallback(current.card!.appId);
                                        onDismiss?.();
                                    }}
                                    className="mt-2.5 w-full h-8 px-3 rounded-[6px] border border-[#4A90D9]/40 bg-[#4A90D9]/12 hover:bg-[#4A90D9]/20 text-[12px] font-semibold text-[var(--flatpak-text)] pressable cursor-pointer"
                                >
                                    Enable Flatpak fallback &amp; select
                                </button>
                            )}
                        </>
                    ) : (
                        <div className="space-y-1.5">
                            {(current.content ?? '').split('\n').filter(Boolean).map((line, idx, arr) => (
                                <p
                                    key={idx}
                                    className={`text-[12.5px] leading-[1.5] break-words ${
                                        idx === 0 && arr.length > 1
                                            ? 'text-[var(--text-primary)] font-medium'
                                            : idx === arr.length - 1 && arr.length > 2
                                                ? 'text-[11.5px] text-[var(--text-muted)] pt-1.5 border-t border-[var(--border-primary)]'
                                                : 'text-[var(--text-secondary)]'
                                    }`}
                                >
                                    {renderInline(line)}
                                </p>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
