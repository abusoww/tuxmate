import nixModulesData from './nix-modules.json';

export const NIX_MODULE_MAP: Readonly<Record<string, readonly string[]>> = nixModulesData.modules;
export const NIX_COMPANION_MODULE_MAP: Readonly<Record<string, readonly string[]>> = nixModulesData.companionModules;

export function getNixModuleOptions(pkg: string): readonly string[] | undefined {
    return NIX_MODULE_MAP[pkg.trim()];
}

export function getNixCompanionModuleOptions(pkg: string): readonly string[] | undefined {
    return NIX_COMPANION_MODULE_MAP[pkg.trim()];
}

export function requiresNixOsModule(pkg: string): boolean {
    const key = pkg.trim();
    return Boolean(NIX_MODULE_MAP[key] || NIX_COMPANION_MODULE_MAP[key]);
}
