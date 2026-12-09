import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
    return twMerge(clsx(inputs))
}

export function buildAppRequestUrl(query: string): string {
    const cleaned = query.trim().slice(0, 80);
    const params = new URLSearchParams({
        template: 'app_request.yml',
    });
    if (cleaned) {
        params.set('title', `Add ${cleaned}`);
        params.set('app_name', cleaned);
    }
    return `https://github.com/abusoww/tuxmate/issues/new?${params.toString()}`;
}
