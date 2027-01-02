'use client';

import { Fragment, type ReactNode } from 'react';

interface InlineMarkdownProps {
    text: string;
    codeClassName?: string;
    linkClassName?: string;
    stopLinkPropagation?: boolean;
}

const INLINE_TOKEN_RE = /\*\*([^*]+)\*\*|`([^`]+)`|\[([^\]]+)\]\(((?:[^()\s]|\([^()\s]*\))+)\)/g;

function parseSafeHttpUrl(raw: string): string | null {
    const trimmed = raw.trim();
    if (!trimmed) return null;
    try {
        const parsed = new URL(trimmed);
        if ((parsed.protocol !== 'http:' && parsed.protocol !== 'https:') || !parsed.hostname) {
            return null;
        }
        return trimmed;
    } catch {
        return null;
    }
}

export function InlineMarkdown({
    text,
    codeClassName = 'font-mono text-[var(--text-primary)] text-[11.5px]',
    linkClassName = 'text-[var(--link-text)] underline underline-offset-2 hover:text-[var(--text-primary)] transition-colors',
    stopLinkPropagation = false,
}: InlineMarkdownProps): ReactNode {
    const nodes: ReactNode[] = [];
    let lastIndex = 0;
    let key = 0;

    for (const match of text.matchAll(INLINE_TOKEN_RE)) {
        const index = match.index ?? 0;
        if (index > lastIndex) {
            nodes.push(<Fragment key={key++}>{text.slice(lastIndex, index)}</Fragment>);
        }

        const [full, boldText, codeText, linkLabel, linkHref] = match;
        if (boldText !== undefined) {
            nodes.push(
                <strong key={key++} className="font-semibold text-[var(--text-primary)]">
                    {boldText}
                </strong>
            );
        } else if (codeText !== undefined) {
            nodes.push(
                <code key={key++} className={codeClassName}>
                    {codeText}
                </code>
            );
        } else if (linkLabel !== undefined && linkHref !== undefined) {
            const safeUrl = linkLabel.trim().length > 0 ? parseSafeHttpUrl(linkHref) : null;
            if (safeUrl) {
                nodes.push(
                    <a
                        key={key++}
                        href={safeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={linkClassName}
                        onClick={stopLinkPropagation ? (e) => e.stopPropagation() : undefined}
                    >
                        {linkLabel}
                    </a>
                );
            } else {
                nodes.push(<Fragment key={key++}>{full}</Fragment>);
            }
        }

        lastIndex = index + full.length;
    }

    if (lastIndex < text.length) {
        nodes.push(<Fragment key={key++}>{text.slice(lastIndex)}</Fragment>);
    }

    return nodes;
}
