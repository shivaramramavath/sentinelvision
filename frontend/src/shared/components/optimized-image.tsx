'use client';

import { useState } from 'react';
import { toCloudinaryThumbUrl } from '@/shared/utils/cloudinary-url';
import { cn } from '@/shared/utils/cn';

interface OptimizedImageProps {
  src: string;
  alt: string;
  width?: number;
  aspectClass?: string;
  className?: string;
  transformWidth?: number;
}

export function OptimizedImage({
  src,
  alt,
  aspectClass = 'aspect-square',
  className,
  transformWidth = 160,
}: OptimizedImageProps) {
  const [loaded, setLoaded] = useState(false);
  const resolvedSrc = toCloudinaryThumbUrl(src, transformWidth);

  return (
    <div className={cn('relative overflow-hidden rounded-md bg-muted/60', aspectClass, className)}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={resolvedSrc}
        alt={alt}
        loading="lazy"
        decoding="async"
        onLoad={() => setLoaded(true)}
        className={cn(
          'h-full w-full object-cover transition-opacity duration-150',
          loaded ? 'opacity-100' : 'opacity-0',
        )}
      />
    </div>
  );
}
