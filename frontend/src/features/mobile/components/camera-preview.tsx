'use client';

import { useEffect, useRef } from 'react';
import { VideoOff } from 'lucide-react';

export function CameraPreview({ stream }: { stream: MediaStream | null }) {
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    if (video.srcObject !== stream) {
      video.srcObject = stream;
    }
  }, [stream]);

  if (!stream) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-zinc-950 text-zinc-400">
        <VideoOff className="h-8 w-8" />
        <p className="text-xs">Camera preview inactive</p>
      </div>
    );
  }

  return <video ref={videoRef} autoPlay playsInline muted className="h-full w-full object-cover" />;
}
