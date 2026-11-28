'use client';

import { useParams, useRouter } from 'next/navigation';
import { CameraDetailView } from '@/features/cameras/components/camera-detail-view';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/shared/components/ui/dialog';

export default function CameraDetailModalPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();

  return (
    <Dialog open onOpenChange={(open) => !open && router.back()}>
      <DialogContent className="max-h-[90vh] max-w-4xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Camera Details</DialogTitle>
        </DialogHeader>
        {params.id && <CameraDetailView cameraId={params.id} />}
      </DialogContent>
    </Dialog>
  );
}
