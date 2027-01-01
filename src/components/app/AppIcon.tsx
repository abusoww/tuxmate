'use client';

import { useState } from 'react';

export function AppIcon({ url, name, priority = false }: { url: string; name: string; priority?: boolean }) {
    const [failedUrl, setFailedUrl] = useState<string | null>(null);
    const error = !url || failedUrl === url;

    if (error) {
        return (
            <div className="w-[21px] h-[21px] rounded bg-[var(--bg-tertiary)] flex items-center justify-center text-[11px] font-bold text-[var(--text-secondary)] shrink-0">
                {name[0]}
            </div>
        );
    }

    return (
        // eslint-disable-next-line @next/next/no-img-element
        <img
            src={url}
            alt=""
            aria-hidden="true"
            width={21}
            height={21}
            loading={priority ? 'eager' : 'lazy'}
            decoding={priority ? 'sync' : 'async'}
            data-priority-icon={priority ? 'true' : undefined}
            className="w-[21px] h-[21px] object-contain opacity-90 shrink-0 app-icon-hover"
            onError={() => setFailedUrl(url)}
        />
    );
}
