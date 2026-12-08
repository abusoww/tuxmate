'use client';

export function LoadingSkeleton() {
    const widths = ['58%', '74%', '48%', '82%', '64%', '52%', '76%', '68%', '46%', '72%'];

    return (
        <div className="min-h-screen bg-[var(--bg-primary)] text-[var(--text-primary)]">
            <div className="md:hidden flex flex-col">
                <div className="border-b border-[var(--border-primary)]/60">
                    <div className="px-3.5 h-[54px] flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                            <div className="w-8 h-8 rounded-lg bg-[var(--bg-tertiary)] skeleton-pulse" />
                            <div className="h-5 w-20 rounded bg-[var(--bg-tertiary)] skeleton-pulse" />
                        </div>
                        <div className="flex items-center gap-1.5">
                            <div className="h-9 w-24 rounded-xl bg-[var(--bg-tertiary)] skeleton-pulse" />
                            <div className="w-9 h-9 rounded-xl bg-[var(--bg-tertiary)] skeleton-pulse" />
                            <div className="w-9 h-9 rounded-xl bg-[var(--bg-tertiary)] skeleton-pulse" />
                        </div>
                    </div>
                    <div className="px-3.5 pt-1 pb-2.5 flex items-center gap-1.5 overflow-hidden">
                        {[44, 82, 74, 68, 78].map((w, idx) => (
                            <div
                                key={idx}
                                className="h-8 rounded-full bg-[var(--bg-tertiary)] skeleton-pulse shrink-0"
                                style={{ width: `${w}px` }}
                            />
                        ))}
                    </div>
                </div>

                <div className="px-3.5 pt-3.5 space-y-4">
                    {[0, 1].map((sec) => (
                        <div
                            key={sec}
                            className="rounded-2xl border border-[var(--border-primary)]/80 bg-[var(--bg-secondary)]/55 overflow-hidden"
                        >
                            <div className="h-10 px-3.5 border-l-[3.5px] border-[var(--accent)] bg-[var(--bg-tertiary)]/55 skeleton-pulse" />
                            <div className="divide-y divide-[var(--border-primary)]/40">
                                {Array.from({ length: 5 }).map((_, idx) => (
                                    <div key={idx} className="px-3.5 py-2.5 flex items-center gap-3">
                                        <div className="w-9 h-9 rounded-xl bg-[var(--bg-tertiary)] skeleton-pulse shrink-0" />
                                        <div className="flex-1 space-y-1.5">
                                            <div
                                                className="h-4 rounded bg-[var(--bg-tertiary)] skeleton-pulse"
                                                style={{ width: widths[(sec * 4 + idx) % widths.length] }}
                                            />
                                            <div className="h-3 w-4/5 rounded bg-[var(--bg-tertiary)]/75 skeleton-pulse" />
                                        </div>
                                        <div className="w-[22px] h-[22px] rounded-[7px] border-2 border-[var(--border-secondary)] skeleton-pulse shrink-0" />
                                    </div>
                                ))}
                            </div>
                        </div>
                    ))}
                </div>
            </div>

            <div className="hidden md:flex min-h-screen">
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
        </div>
    );
}
