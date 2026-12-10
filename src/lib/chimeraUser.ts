import chimeraUserList from './chimera-user.json';

export const KNOWN_CHIMERA_USER_PACKAGES = new Set<string>(chimeraUserList.packages);

export function isChimeraUserPackage(packageName: string): boolean {
    return KNOWN_CHIMERA_USER_PACKAGES.has(packageName.trim());
}
