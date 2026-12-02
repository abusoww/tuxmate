'use client';

import { Heart } from 'lucide-react';
import { analytics } from '@/lib/analytics';

export function ContributeLink({
    href = 'https://github.com/abusoww/tuxmate/blob/main/CONTRIBUTING.md',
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
                aria-label="Contribute to TuxMate"
                title="Contribute"
                onClick={() => analytics.contributeClicked()}
                className="group inline-flex items-center justify-center w-8 h-8 rounded-lg hover:bg-[var(--bg-hover)] text-[var(--text-muted)] hover:text-rose-400 transition-all duration-200"
            >
                <Heart className="w-4 h-4 transition-transform duration-200 group-hover:scale-110" />
            </a>
        );
    }

    return (
        <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Contribute to TuxMate on GitHub"
            title="Contribute"
            className="group inline-flex items-center gap-1.5 px-2.5 h-8 rounded-lg hover:bg-[var(--bg-hover)] text-xs sm:text-sm text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-all duration-200"
            onClick={() => analytics.contributeClicked()}
        >
            <Heart className="w-4 h-4 transition-all duration-200 group-hover:text-rose-400 group-hover:scale-110" />
            <span className="hidden sm:inline">Contribute</span>
        </a>
    );
}
