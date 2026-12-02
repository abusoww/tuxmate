'use client';

import { Github } from 'lucide-react';
import { analytics } from '@/lib/analytics';

export function GitHubLink({
    href = 'https://github.com/abusoww/tuxmate',
    iconOnly = false,
}: {
    href?: string;
    iconOnly?: boolean;
}) {
    if (iconOnly) {
        return (
            <a
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="View on GitHub"
                title="View on GitHub"
                onClick={() => analytics.githubClicked()}
                className="group inline-flex items-center justify-center w-8 h-8 rounded-lg hover:bg-[var(--bg-hover)] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-all duration-200"
            >
                <Github className="w-4 h-4 transition-transform duration-200 group-hover:scale-110" />
            </a>
        );
    }

    return (
        <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="group inline-flex items-center gap-1.5 px-2.5 h-8 rounded-lg hover:bg-[var(--bg-hover)] text-xs sm:text-sm text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-all duration-200"
            title="View on GitHub"
            onClick={() => analytics.githubClicked()}
        >
            <Github className="w-4 h-4 transition-transform duration-200 group-hover:rotate-12" />
            <span className="hidden sm:inline">GitHub</span>
        </a>
    );
}
