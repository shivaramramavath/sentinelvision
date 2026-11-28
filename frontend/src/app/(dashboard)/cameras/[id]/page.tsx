import { RoleGuard } from '@/features/auth/components/role-guard';
import { CameraDetailView } from '@/features/cameras/components/camera-detail-view';

export default async function CameraDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  return (
    <RoleGuard>
      <CameraDetailView cameraId={id} />
    </RoleGuard>
  );
}
