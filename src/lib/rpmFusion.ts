import rpmFusionList from './fedora-rpmfusion.json';

export const KNOWN_RPMFUSION_PACKAGES = new Set(rpmFusionList.packages);

export function isRpmFusionPackage(packageName: string): boolean {
    return KNOWN_RPMFUSION_PACKAGES.has(packageName.trim());
}
