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
    'Web Browsers': { icon: Globe, color: '#f97316', shortLabel: 'Browsers' },
    'Communication': { icon: MessageCircle, color: '#3b82f6', shortLabel: 'Comms' },
    'Media': { icon: Play, color: 'var(--cat-yellow)', shortLabel: 'Media' },
    'Gaming': { icon: Gamepad2, color: '#a855f7', shortLabel: 'Gaming' },
    'Office': { icon: Briefcase, color: '#6366f1', shortLabel: 'Office' },
    'Creative': { icon: Palette, color: '#06b6d4', shortLabel: 'Creative' },
    'System': { icon: Cpu, color: '#ef4444', shortLabel: 'System' },
    'File Sharing': { icon: Share2, color: '#14b8a6', shortLabel: 'Sharing' },
    'Security': { icon: Lock, color: '#22c55e', shortLabel: 'Security' },
    'VPN & Network': { icon: Network, color: '#10b981', shortLabel: 'Network' },
    'Dev: Editors': { icon: FileCode, color: '#0ea5e9', shortLabel: 'Editors' },
    'Dev: Languages': { icon: Code2, color: '#f43f5e', shortLabel: 'Languages' },
    'Dev: Tools': { icon: Wrench, color: '#64748b', shortLabel: 'Dev Tools' },
    'Terminal': { icon: Terminal, color: '#71717a', shortLabel: 'Terminal' },
    'CLI Tools': { icon: Command, color: '#6b7280', shortLabel: 'CLI' },
    'Ricing': { icon: Wand2, color: '#8b5cf6', shortLabel: 'Ricing' },
    'AI Tools': { icon: Sparkles, color: '#d946ef', shortLabel: 'AI' },
};

export const MOBILE_DISTRO_COUNTS: Record<DistroId, number> = Object.fromEntries(
    distros.map(d => [d.id, apps.filter(a => isAppAvailable(a, d.id)).length])
) as Record<DistroId, number>;
