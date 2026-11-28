import Link from 'next/link';
import { Button } from '@/shared/components/ui/button';

export default function NotFound() {
  return (
    <div className="flex min-h-[320px] flex-col items-center justify-center p-6 text-center">
      <h2 className="text-[20px] font-semibold text-foreground">Page not found</h2>
      <p className="mt-1 text-sm text-muted-foreground">The requested page does not exist.</p>
      <Button asChild className="mt-4" variant="outline">
        <Link href="/">Return home</Link>
      </Button>
    </div>
  );
}
