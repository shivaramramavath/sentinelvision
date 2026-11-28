import { Home } from 'lucide-react';
import { EmptyState } from '@/shared/components/feedback/empty-state';

export default function DashboardHomePage() {
  return <EmptyState icon={Home} title="SentinelVision" description="Available after phase 47" />;
}
