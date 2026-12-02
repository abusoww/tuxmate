'use client';

export function LoadingSkeleton() {
    const widths = ['58%', '74%', '48%', '82%', '64%', '52%', '76%', '68%', '46%', '72%'];

    return (
        <div className="min-h-screen bg-[var(--bg-primary)] text-[var(--text-primary)] flex">
            <aside className="hidden lg:flex w-[340px] xl:w-[364px] shrink-0 flex-col border-r border-[var(--border-primary)]/60 p-5 gap-5">
                <div className="flex items-center gap-3.5 pt-1">
                    <div className="w-14 h-14 rounded-xl bg-[var(--bg-tertiary)] skeleton-pulse" />
                    <div className="space-y-2">
                        <div className="h-6 w-28 rounded bg-[var(--bg-tertiary)] skeleton-pulse" />
                        <div className="h-3 w-40 rounded bg-[var(--bg-tertiary)] skeleton-pulse" />
                    </div>
                </div>
                <div className="h-10 rounded-xl bg-[var(--bg-tertiary)] skeleton-pulse" />
                <div className="h-12 rounded-xl bg-[var(--bg-tertiary)] skeleton-pulse" />
                <div className="h-24 rounded-xl bg-[var(--bg-tertiary)] skeleton-pulse" />
                <div className="grid grid-cols-2 gap-2.5">
                    <div className="h-11 rounded-xl bg-[var(--bg-tertiary)] skeleton-pulse" />
                    <div className="h-11 rounded-xl bg-[var(--bg-tertiary)] skeleton-pulse" />
                    <div className="h-11 rounded-xl bg-[var(--bg-tertiary)] skeleton-pulse" />
                    <div className="h-11 rounded-xl bg-[var(--bg-tertiary)] skeleton-pulse" />
                </div>
            </aside>

            <div className="flex-1 min-w-0 px-4 sm:px-7 lg:px-10 pt-6 lg:pt-8">
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-x-8 gap-y-6">
                    {[0, 1, 2, 3].map((col) => (
                        <div key={col} className="space-y-6">
                            {[0, 1].map((sec) => (
                                <div key={sec}>
                                    <div className="h-9 px-3 mb-2 flex items-center gap-2 border-l-4 border-[var(--accent)] bg-[var(--bg-secondary)] skeleton-pulse" />
                                    <div className="space-y-1.5">
                                        {Array.from({ length: 8 }).map((_, idx) => (
                                            <div key={idx} className="flex items-center gap-3 px-3 py-1.5">
                                                <div className="w-[19px] h-[19px] rounded-[5px] border-2 border-[var(--border-secondary)] skeleton-pulse shrink-0" />
                                                <div className="w-5 h-5 rounded bg-[var(--bg-tertiary)] skeleton-pulse shrink-0" />
                                                <div
                                                    className="h-4 rounded bg-[var(--bg-tertiary)] skeleton-pulse"
                                                    style={{ width: widths[(col * 3 + sec * 5 + idx) % widths.length] }}
                                                />
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            ))}
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}
