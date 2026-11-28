import {
  AlertTriangle,
  Camera,
  FolderSearch,
  Home,
  type LucideIcon,
  Search,
  ShieldCheck,
  User,
  Users,
  Video,
} from 'lucide-react';

export interface NavItem {
  key: string;
  label: string;
  href: string;
  icon: LucideIcon;
  permission?: string;
  mobile?: boolean;
}

export const NAV_ITEMS: NavItem[] = [
  { key: 'home', label: 'Home', href: '/', icon: Home, mobile: true },
  { key: 'cases', label: 'Cases', href: '/cases', icon: Users, mobile: true },
  { key: 'review', label: 'Review', href: '/review', icon: ShieldCheck, mobile: true },
  { key: 'cameras', label: 'Cameras', href: '/cameras', icon: Camera, mobile: true },
  { key: 'search', label: 'Search', href: '/search', icon: Search },
  { key: 'alerts', label: 'Alerts', href: '/alerts', icon: AlertTriangle },
  { key: 'evidence', label: 'Evidence', href: '/evidence', icon: FolderSearch },
  { key: 'admin', label: 'Admin', href: '/admin/system', icon: Video },
  { key: 'profile', label: 'Profile', href: '/profile', icon: User },
];
