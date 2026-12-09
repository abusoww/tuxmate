import nixUnfreeList from './nix-unfree.json';

export const UNFREE_PACKAGES = new Set(
    nixUnfreeList.packages.map(pkg => pkg.trim().toLowerCase())
);

export function isUnfreePackage(pkg: string): boolean {
    return UNFREE_PACKAGES.has(pkg.trim().toLowerCase());
}
