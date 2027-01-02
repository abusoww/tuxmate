'use client';

import type { ReactNode } from 'react';

interface InlineMarkdownProps {
    text: string;
    codeClassName?: string;
    linkClassName?: string;
    stopLinkPropagation?: boolean;
}

const INLINE_TOKEN_RE = /(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\((?:[^()\s]|\([^()\s]*\))+\))/g;

export function InlineMarkdown({
    text,
    codeClassName = 'font-mono text-[var(--text-primary)] text-[11.5px]',
    linkClassName = 'text-[var(--link-text)] underline underline-offset-2 hover:text-[var(--text-primary)] transition-colors',
    stopLinkPropagation = false,
}: InlineMarkdownProps): ReactNode {
    return text.split(INLINE_TOKEN_RE).map((part, i) => {
        if (part.startsWith('**') && part.endsWith('**')) {
            return (
                <strong key={i} className="font-semibold text-[var(--text-primary)]">
                    {part.slice(2, -2)}
                </strong>
            );
        }
        if (part.startsWith('`') && part.endsWith('`')) {
            return (
                <code key={i} className={codeClassName}>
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
                        className={linkClassName}
                        onClick={stopLinkPropagation ? (e) => e.stopPropagation() : undefined}
                    >
                        {match[1]}
                    </a>
                );
            }
        }
        return <span key={i}>{part}</span>;
    });
}
