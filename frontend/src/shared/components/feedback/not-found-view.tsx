import Link from 'next/link';
import { FileQuestion } from 'lucide-react';
import { Button } from '@/shared/components/ui/button';

export interface NotFoundViewProps {
  title?: string;
  description?: string;
  homeHref?: string;
}

export function NotFoundView({
  title = 'Page not found',
  description = 'The requested resource could not be found or is no longer available.',
  homeHref = '/',
}: NotFoundViewProps) {
  return (
    <div className="mx-auto flex min-h-[280px] max-w-[480px] flex-col items-center justify-center px-6 py-10 text-center">
      <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-full border border-border bg-muted text-muted-foreground">
        <FileQuestion className="h-5 w-5" aria-hidden="true" />
      </div>
      <h2 className="text-[20px] font-semibold tracking-tight text-foreground">{title}</h2>
      <p className="mt-2 text-sm text-muted-foreground">{description}</p>
      <div className="mt-6">
        <Button type="button" variant="outline" asChild>
          <Link href={homeHref}>Go home</Link>
        </Button>
      </div>
    </div>
  );
}
