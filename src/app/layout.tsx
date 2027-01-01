import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { ThemeProvider } from "@/hooks/useTheme";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

const jakarta = localFont({
  src: "./fonts/plus-jakarta-sans-latin.woff2",
  variable: "--font-sans",
  weight: "200 800",
  style: "normal",
  display: "swap",
});

const jetbrainsMono = localFont({
  src: "./fonts/jetbrains-mono-latin.woff2",
  variable: "--font-mono",
  weight: "100 800",
  style: "normal",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://tuxmate.com"),
  alternates: {
    canonical: "/",
  },
  title: "TuxMate - Linux Bulk App Installer",
  description: "Generate inspectable cross-distro install commands and shell scripts for 285+ Linux applications across Ubuntu, Debian, Arch, Fedora, openSUSE, Void, Chimera, NixOS, Flatpak, Snap, and Homebrew.",
  openGraph: {
    title: "TuxMate - Linux Bulk App Installer",
    description: "Generate inspectable install commands and scripts for 285+ apps across 11 Linux package ecosystems.",
    type: "website",
    url: "https://tuxmate.com",
    images: [
      {
        url: "/og-image.png",
        width: 1200,
        height: 630,
        alt: "TuxMate - The missing bulk installer for Linux",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "TuxMate - Linux Bulk App Installer",
    description: "Generate inspectable install commands and scripts for 285+ apps across 11 Linux package ecosystems.",
    images: ["/og-image.png"],
  },
};

const themeScript = `
  (function() {
    var theme = null;
    try {
      theme = localStorage.getItem('theme');
    } catch (e) {}
    try {
      var isDark = theme === 'dark' ? true : theme === 'light' ? false : window.matchMedia('(prefers-color-scheme: dark)').matches;
      if (!isDark) {
        document.documentElement.classList.add('light');
      }
      var meta = document.querySelector('meta[name="theme-color"]');
      if (meta) {
        meta.setAttribute('content', isDark ? '#262522' : '#fbf7f0');
      }
    } catch (e) {}
  })();
`;

// Hold pre-rendered default DOM hidden until client state + priority icons hydrate, with a failsafe so no-JS/crawlers and stalled networks stay unaffected.
const bootStyle = `html[data-tux-boot="pending"] #tuxmate-app{opacity:0;visibility:hidden}html[data-tux-boot="pending"] #tuxmate-app *,html[data-tux-boot="pending"] #tuxmate-app *::before,html[data-tux-boot="pending"] #tuxmate-app *::after{transition-duration:0ms!important}`;

const bootScript = `
  (function() {
    try {
      var root = document.documentElement;
      root.dataset.tuxBoot = 'pending';
      window.__tuxBootTimer = setTimeout(function() {
        if (root.dataset.tuxBoot === 'pending') {
          root.dataset.tuxBoot = 'timed-out';
        }
      }, 2200);
    } catch (e) {}
  })();
`;

const swScript = process.env.NODE_ENV === 'production'
  ? `
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(function() {});
    }
  `
  : `
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.getRegistrations().then(function(regs) {
        regs.forEach(function(r) { r.unregister().catch(function() {}); });
      }).catch(function() {});
    }
  `;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const umamiId = process.env.NEXT_PUBLIC_UMAMI_ID;
  const umamiDomains = process.env.NEXT_PUBLIC_UMAMI_DOMAINS || "tuxmate.com";
  const cfBeacon = process.env.NEXT_PUBLIC_CF_BEACON_TOKEN;

  return (
    <html lang="en" suppressHydrationWarning className={`${jakarta.variable} ${jetbrainsMono.variable}`}>
      <head>
        <link rel="manifest" href="/manifest.json" />
        <meta name="theme-color" content="#262522" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="default" />
        <link rel="apple-touch-icon" href="/icon-192.png" />

        <style dangerouslySetInnerHTML={{ __html: bootStyle }} />
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        <script dangerouslySetInnerHTML={{ __html: bootScript }} />
        <script dangerouslySetInnerHTML={{ __html: swScript }} />

        {umamiId && (
          <script
            defer
            src="https://cloud.umami.is/script.js"
            data-website-id={umamiId}
            data-domains={umamiDomains}
          />
        )}
        {cfBeacon && (
          <script defer src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon={JSON.stringify({ token: cfBeacon })} />
        )}
      </head>
      <body className="antialiased">
        <ThemeProvider>
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}
