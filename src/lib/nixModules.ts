import nixModulesData from './nix-modules.json';

export const NIX_MODULE_MAP: Readonly<Record<string, readonly string[]>> = nixModulesData.modules;

export function getNixModuleOptions(pkg: string): readonly string[] | undefined {
    return NIX_MODULE_MAP[pkg.trim()];
}
