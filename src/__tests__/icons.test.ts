import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect } from 'vitest';
import { apps, distros, getIconUrl } from '@/lib/data';

const PUBLIC_DIR = path.join(process.cwd(), 'public');

describe('Local Bundled Icons', () => {
    it('serves every distro icon from a non-empty local asset in public/icons/distros', () => {
        for (const distro of distros) {
            expect(distro.iconUrl).toMatch(/^\/icons\/distros\/.+\.svg$/);
            expect(distro.iconUrl).not.toContain('api.iconify.design');
            const diskPath = path.join(PUBLIC_DIR, distro.iconUrl);
            expect(fs.existsSync(diskPath), `Missing distro icon on disk: ${distro.iconUrl}`).toBe(true);
            expect(fs.statSync(diskPath).size).toBeGreaterThan(50);
        }
    });

    it('serves every catalog app icon from a non-empty local asset in public/icons/apps', () => {
        for (const app of apps) {
            const resolved = getIconUrl(app.icon, app.id);
            expect(resolved, `App ${app.id} did not resolve to local icon`).toMatch(/^\/icons\/apps\/.+/);
            expect(resolved).not.toContain('api.iconify.design');
            const diskPath = path.join(PUBLIC_DIR, resolved);
            expect(fs.existsSync(diskPath), `Missing app icon on disk for ${app.id}: ${resolved}`).toBe(true);
            expect(fs.statSync(diskPath).size).toBeGreaterThan(50);
        }
    });
});
