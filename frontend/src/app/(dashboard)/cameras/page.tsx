import { CamerasWorkspace } from '@/features/cameras/components/cameras-workspace';
import { PageHeader } from '@/shared/components/layout/page-header';

export default function CamerasPage() {
  return (
    <div className="space-y-6">
      <PageHeader title="Cameras" description="Manage fixed CCTV and mobile streaming cameras." />
      <CamerasWorkspace />
    </div>
  );
}
