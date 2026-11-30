'use client';

import Link, { type LinkProps } from 'next/link';
import type { AnchorHTMLAttributes } from 'react';
import { usePrefetchOnIntent } from '@/shared/hooks/use-prefetch-on-intent';

type PrefetchLinkProps = LinkProps &
  Omit<AnchorHTMLAttributes<HTMLAnchorElement>, keyof LinkProps> & {
    href: string;
  };

export function PrefetchLink({ href, onMouseEnter, onFocus, ...rest }: PrefetchLinkProps) {
  const intent = usePrefetchOnIntent(href);
  return (
    <Link
      href={href}
      onMouseEnter={(e) => {
        intent.onMouseEnter();
        onMouseEnter?.(e);
      }}
      onFocus={(e) => {
        intent.onFocus();
        onFocus?.(e);
      }}
      {...rest}
    />
  );
}
