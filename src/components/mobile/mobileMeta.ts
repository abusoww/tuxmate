import {
    Globe, MessageCircle, Code2, FileCode, Wrench,
    Terminal, Command, Play, Palette, Gamepad2, Briefcase,
    Network, Lock, Share2, Cpu, Sparkles, Wand2, type LucideIcon,
} from 'lucide-react';
import { apps, distros, isAppAvailable, type Category, type DistroId } from '@/lib/data';

export interface MobileCategoryMeta {
    icon: LucideIcon;
    color: string;
    shortLabel: string;
}

export const MOBILE_CATEGORY_META: Record<Category, MobileCategoryMeta> = {
    'Web Browsers': { icon: Globe, color: 'var(--cat-orange)', shortLabel: 'Browsers' },
    'Communication': { icon: MessageCircle, color: 'var(--cat-blue)', shortLabel: 'Comms' },
    'Media': { icon: Play, color: 'var(--cat-yellow)', shortLabel: 'Media' },
    'Gaming': { icon: Gamepad2, color: 'var(--cat-purple)', shortLabel: 'Gaming' },
    'Office': { icon: Briefcase, color: 'var(--cat-indigo)', shortLabel: 'Office' },
    'Creative': { icon: Palette, color: 'var(--cat-cyan)', shortLabel: 'Creative' },
    'System': { icon: Cpu, color: 'var(--cat-red)', shortLabel: 'System' },
    'File Sharing': { icon: Share2, color: 'var(--cat-teal)', shortLabel: 'Files' },
    'Security': { icon: Lock, color: 'var(--cat-green)', shortLabel: 'Security' },
    'VPN & Network': { icon: Network, color: 'var(--cat-emerald)', shortLabel: 'Network' },
    'Dev: Editors': { icon: FileCode, color: 'var(--cat-sky)', shortLabel: 'Editors' },
    'Dev: Languages': { icon: Code2, color: 'var(--cat-rose)', shortLabel: 'Langs' },
    'Dev: Tools': { icon: Wrench, color: 'var(--cat-slate)', shortLabel: 'DevTools' },
    'Terminal': { icon: Terminal, color: 'var(--cat-zinc)', shortLabel: 'Terminal' },
    'CLI Tools': { icon: Command, color: 'var(--cat-gray)', shortLabel: 'CLI' },
    'Ricing': { icon: Wand2, color: 'var(--cat-violet)', shortLabel: 'Ricing' },
    'AI Tools': { icon: Sparkles, color: 'var(--cat-fuchsia)', shortLabel: 'AI' },
};

export const MOBILE_DISTRO_COUNTS: Record<DistroId, number> = Object.fromEntries(
    distros.map(d => [d.id, apps.filter(a => isAppAvailable(a, d.id)).length])
) as Record<DistroId, number>;
