import postInstallData from './post-install-notes.json';
import type { DistroId } from './data';
import { escapeShellString, type PackageInfo } from './scripts/shared';

interface PostInstallNoteEntry {
    distros: readonly string[];
    note: string;
}

export const POST_INSTALL_NOTES: Readonly<Record<string, PostInstallNoteEntry>> = postInstallData.notes;

export function getPostInstallNotes(packages: PackageInfo[], distroId: DistroId): string[] {
    const seen = new Set<string>();
    const notes: string[] = [];

    for (const { app } of packages) {
        if (seen.has(app.id)) continue;
        const entry = POST_INSTALL_NOTES[app.id];
        if (!entry || !entry.distros.includes(distroId)) continue;
        seen.add(app.id);
        notes.push(entry.note);
    }

    return notes;
}

export function generatePostInstallNotesBlock(notes: string[]): string {
    if (notes.length === 0) return '';
    const lines = notes.map(note => `    printf '  - %s\\n' "${escapeShellString(note)}" >&3`).join('\n');
    return `if [ "$CANCELLED" -eq 0 ]; then
    echo >&3
    info "Optional post-install setup:"
${lines}
fi
`;
}
