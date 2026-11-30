import Link from 'next/link';
import { ShieldAlert } from 'lucide-react';
import { t } from '@/lib/i18n';
import { Button } from '@/shared/components/ui/button';

export default function ForbiddenPage() {
  return (
    <div
      role="alert"
      className="mx-auto flex min-h-[60vh] max-w-[480px] flex-col items-center justify-center px-6 py-12 text-center"
    >
      <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-full border border-border bg-muted text-muted-foreground">
        <ShieldAlert className="h-5 w-5" aria-hidden="true" />
      </div>
      <h1 className="text-[20px] font-semibold tracking-tight text-foreground">
        {t('forbidden.title')}
      </h1>
      <p className="mt-2 text-sm text-muted-foreground">{t('forbidden.description')}</p>
      <p className="mt-2 font-mono text-xs text-muted-foreground">
        {t('error.referencePrefix')}: HTTP-403
      </p>
      <div className="mt-6 flex items-center gap-3">
        <Button type="button" asChild className="min-h-[44px]">
          <Link href="/">{t('error.goHome')}</Link>
        </Button>
      </div>
    </div>
  );
}
