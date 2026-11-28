import type { Permission, Role } from '@/features/auth/types/auth.types';

export interface RouteRule {
  pattern: RegExp;
  permissions?: Permission[];
  roles?: Role[];
  public?: boolean;
}

export const AUTH_ROUTES = [
  '/login',
  '/register',
  '/verify-email',
  '/forgot-password',
  '/reset-password',
  '/oauth/callback',
] as const;

export const ROUTE_RULES: RouteRule[] = [
  { pattern: /^\/login(?:\/|$)/, public: true },
  { pattern: /^\/register(?:\/|$)/, public: true },
  { pattern: /^\/verify-email(?:\/|$)/, public: true },
  { pattern: /^\/forgot-password(?:\/|$)/, public: true },
  { pattern: /^\/reset-password(?:\/|$)/, public: true },
  { pattern: /^\/oauth\/callback(?:\/|$)/, public: true },
  { pattern: /^\/privacy(?:\/|$)/, public: true },
  { pattern: /^\/403(?:\/|$)/, public: true },
  { pattern: /^\/mobile\/login(?:\/|$)/, public: true },
  { pattern: /^\/mobile\/register(?:\/|$)/, public: true },
  {
    pattern: /^\/mobile(?:\/|$)/,
    roles: ['mobile_operator', 'super_admin'],
    permissions: ['stream:publish'],
  },
  { pattern: /^\/admin(?:\/|$)/, permissions: ['users:manage'] },
  { pattern: /^\/cases\/new(?:\/|$)/, permissions: ['cases:write'] },
  { pattern: /^\/cases(?:\/|$)/, permissions: ['cases:read'] },
  { pattern: /^\/tracking(?:\/|$)/, permissions: ['sightings:read'] },
  { pattern: /^\/review(?:\/|$)/, permissions: ['candidates:review'] },
  { pattern: /^\/cameras(?:\/|$)/, permissions: ['cameras:read'] },
  { pattern: /^\/search(?:\/|$)/, permissions: ['search:run'] },
  { pattern: /^\/alerts(?:\/|$)/, permissions: ['alerts:read'] },
  { pattern: /^\/evidence(?:\/|$)/, permissions: ['evidence:read'] },
  {
    pattern: /^\/profile(?:\/|$)/,
    roles: ['super_admin', 'investigator', 'reviewer', 'viewer'],
  },
  {
    pattern: /^\/$/,
    roles: ['super_admin', 'investigator', 'reviewer', 'viewer'],
  },
];

export function isAuthRoute(pathname: string): boolean {
  return AUTH_ROUTES.some((route) => pathname === route || pathname.startsWith(`${route}/`));
}

export function isPublicRoute(pathname: string): boolean {
  const rule = ROUTE_RULES.find((entry) => entry.pattern.test(pathname));
  return Boolean(rule?.public);
}

export function getHomeRouteForRole(role?: Role | null): string {
  if (role === 'mobile_operator') {
    return '/mobile/stream';
  }
  return '/';
}

export function canAccess(
  pathname: string,
  permissions: readonly Permission[],
  role?: Role | null,
): boolean {
  const rule = ROUTE_RULES.find((entry) => entry.pattern.test(pathname));
  if (!rule) {
    return false;
  }
  if (rule.public) {
    return true;
  }
  if (role === 'mobile_operator' && !pathname.startsWith('/mobile')) {
    return false;
  }
  if (rule.roles && (!role || !rule.roles.includes(role))) {
    return false;
  }
  if (rule.permissions && rule.permissions.length > 0) {
    return rule.permissions.every((permission) => permissions.includes(permission));
  }
  return true;
}
