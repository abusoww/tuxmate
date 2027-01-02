import type { DistroId } from '../data';
import ubuntuGuides from './ubuntu.json';
import debianGuides from './debian.json';
import archGuides from './arch.json';
import fedoraGuides from './fedora.json';
import opensuseGuides from './opensuse.json';
import voidGuides from './void.json';
import chimeraGuides from './chimera.json';
import nixGuides from './nix.json';
import snapGuides from './snap.json';

export const UNAVAILABLE_GUIDES: Partial<Record<DistroId, Readonly<Record<string, string>>>> = {
    ubuntu: ubuntuGuides,
    debian: debianGuides,
    arch: archGuides,
    fedora: fedoraGuides,
    opensuse: opensuseGuides,
    void: voidGuides,
    chimera: chimeraGuides,
    nix: nixGuides,
    snap: snapGuides,
};

export function getUnavailableGuide(appId: string, distroId: DistroId): string | undefined {
    if (!Object.prototype.hasOwnProperty.call(UNAVAILABLE_GUIDES, distroId)) {
        return undefined;
    }
    const distroMap = UNAVAILABLE_GUIDES[distroId];
    if (!distroMap || !Object.prototype.hasOwnProperty.call(distroMap, appId)) {
        return undefined;
    }
    return distroMap[appId];
}
