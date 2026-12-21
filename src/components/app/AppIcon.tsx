'use client';

import { useState } from 'react';

export function AppIcon({ url, name }: { url: string; name: string }) {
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
            loading="lazy"
            decoding="async"
            className="w-[21px] h-[21px] object-contain opacity-90 shrink-0 transition-transform duration-200 group-hover:scale-105"
            onError={() => setFailedUrl(url)}
        />
    );
}
