declare global {
    interface Window {
        umami?: {
            track: (eventName: string, eventData?: Record<string, string | number | boolean>) => void;
        };
    }
}

const sentInSession = new Set<string>();

export function track(
    eventName: string,
    eventData?: Record<string, string | number | boolean>
): void {
    if (typeof window !== 'undefined' && window.umami) {
        if (eventData && Object.keys(eventData).length > 0) {
            window.umami.track(eventName, eventData);
        } else {
            window.umami.track(eventName);
        }
    }
}

function trackOncePerSession(
    key: string,
    eventName: string,
    eventData?: Record<string, string | number | boolean>
): void {
    if (sentInSession.has(key)) return;
    sentInSession.add(key);
    track(eventName, eventData);
}

export const EVENTS = {
    DISTRO_SELECTED: 'Distro Selected',

    APP_SELECTED: 'App Selected',
    APP_DESELECTED: 'App Deselected',

    COMMAND_COPIED: 'Command Copied',
    SCRIPT_DOWNLOADED: 'Script Downloaded',

    GITHUB_CLICKED: 'GitHub Clicked',
    CONTRIBUTE_CLICKED: 'Contribute Clicked',

    HELP_OPENED: 'How It Works Opened',
    HELP_CLOSED: 'How It Works Closed',
    THEME_CHANGED: 'Theme Changed',
    CATEGORY_EXPANDED: 'Category Expanded',
    CATEGORY_COLLAPSED: 'Category Collapsed',
} as const;

interface AnalyticsClient {
    distroSelected: (distro: string) => void;
    appSelected: (app: string, category: string, distro: string) => void;
    appDeselected: (app: string, category: string, distro: string) => void;
    commandCopied: (distro: string, appCount?: number) => void;
    scriptDownloaded: (distro: string, appCount?: number) => void;
    githubClicked: () => void;
    contributeClicked: () => void;
    helpOpened: () => void;
    helpClosed: () => void;
    themeChanged: (theme: 'light' | 'dark') => void;
    categoryExpanded: (category: string) => void;
    categoryCollapsed: (category: string) => void;
}

const noop = () => {};

// Umami Cloud bills each custom event AND each attached property as +1 event.
// Only track high-signal conversions (copied command / downloaded script),
// deduplicated once per distro per session, with a single { distro } property.
export const analytics: AnalyticsClient = {
    distroSelected: noop,
    appSelected: noop,
    appDeselected: noop,
    commandCopied: (distro: string) => {
        trackOncePerSession(`copy:${distro}`, EVENTS.COMMAND_COPIED, { distro });
    },
    scriptDownloaded: (distro: string) => {
        trackOncePerSession(`dl:${distro}`, EVENTS.SCRIPT_DOWNLOADED, { distro });
    },
    githubClicked: noop,
    contributeClicked: noop,
    helpOpened: noop,
    helpClosed: noop,
    themeChanged: noop,
    categoryExpanded: noop,
    categoryCollapsed: noop,
};
