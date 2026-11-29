'use client';

import { AlertTriangle, CheckCircle2, Upload, X, XCircle } from 'lucide-react';
import { useRef, useState } from 'react';
import { Badge } from '@/shared/components/ui/badge';
import { Button } from '@/shared/components/ui/button';
import { cn } from '@/shared/utils/cn';
import { useCheckReference, useUploadReference } from '../hooks/use-references';
import { MAX_REFERENCE_COUNT, referenceFileSchema } from '../schemas/reference.schema';
import type { PhotoCheckResultDto } from '../types/reference.types';

interface StagedFile {
  id: string;
  file: File;
  checking: boolean;
  checkResult?: PhotoCheckResultDto;
  error?: string;
}

interface ReferenceUploaderProps {
  caseId: string;
  existingCount: number;
}

export function ReferenceUploader({ caseId, existingCount }: ReferenceUploaderProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [staged, setStaged] = useState<StagedFile[]>([]);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const checkMutation = useCheckReference(caseId);
  const uploadMutation = useUploadReference(caseId);

  const atLimit = existingCount >= MAX_REFERENCE_COUNT;
  const remainingSlots = Math.max(0, MAX_REFERENCE_COUNT - existingCount);

  const handleFiles = async (fileList: FileList | null) => {
    if (!fileList || atLimit) return;
    setUploadError(null);

    const incoming = Array.from(fileList).slice(0, remainingSlots);
    const items: StagedFile[] = incoming.map((file) => ({
      id: `${file.name}-${file.size}-${Math.random().toString(36).slice(2, 7)}`,
      file,
      checking: true,
    }));

    setStaged((prev) => [...prev, ...items].slice(0, remainingSlots));

    for (const item of items) {
      const parsed = referenceFileSchema.safeParse({
        size: item.file.size,
        type: item.file.type,
      });

      if (!parsed.success) {
        setStaged((prev) =>
          prev.map((s) =>
            s.id === item.id
              ? {
                  ...s,
                  checking: false,
                  error: parsed.error.issues[0]?.message ?? 'Invalid file',
                }
              : s,
          ),
        );
        continue;
      }

      try {
        const result = await checkMutation.mutateAsync(item.file);
        setStaged((prev) =>
          prev.map((s) => (s.id === item.id ? { ...s, checking: false, checkResult: result } : s)),
        );
      } catch (err) {
        setStaged((prev) =>
          prev.map((s) =>
            s.id === item.id
              ? {
                  ...s,
                  checking: false,
                  error: err instanceof Error ? err.message : 'Check failed',
                }
              : s,
          ),
        );
      }
    }
  };

  const uploadable = staged.filter(
    (s) => !s.checking && !s.error && s.checkResult?.verdict !== 'unusable',
  );

  const handleUploadAll = async () => {
    if (uploadable.length === 0) return;
    setUploadError(null);
    setUploadProgress(0);
    try {
      await uploadMutation.mutateAsync({
        files: uploadable.map((u) => u.file),
        onProgress: setUploadProgress,
      });
      setStaged([]);
      setUploadProgress(null);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Upload failed');
      setUploadProgress(null);
    }
  };

  return (
    <div className="space-y-4">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          if (!atLimit) setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          void handleFiles(e.dataTransfer.files);
        }}
        className={cn(
          'flex flex-col items-center justify-center rounded-lg border-2 border-dashed p-6 text-center transition-colors',
          atLimit
            ? 'cursor-not-allowed border-border bg-muted/40 opacity-60'
            : dragOver
              ? 'border-primary bg-primary/5'
              : 'border-border hover:border-muted-foreground/50',
        )}
      >
        <Upload className="mb-2 h-6 w-6 text-muted-foreground" />
        {atLimit ? (
          <p className="text-sm font-medium text-muted-foreground">Maximum of 5 photos reached</p>
        ) : (
          <>
            <p className="text-sm text-muted-foreground">
              Drop photos here or{' '}
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                className="font-medium text-foreground underline underline-offset-4"
              >
                browse
              </button>
              ; 1 to 5 clear photos, face visible if possible
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              JPEG, PNG, or WebP · Max 8 MB · At least 160 px
            </p>
          </>
        )}
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          disabled={atLimit}
          className="hidden"
          onChange={(e) => {
            void handleFiles(e.target.files);
            e.target.value = '';
          }}
        />
      </div>

      {staged.length > 0 && (
        <div className="space-y-2 rounded-lg border border-border p-4">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium">Instant photo check</span>
            <Button
              size="sm"
              onClick={handleUploadAll}
              disabled={uploadable.length === 0 || uploadMutation.isPending}
            >
              {uploadMutation.isPending
                ? `Uploading (${uploadProgress ?? 0}%)…`
                : `Upload ${uploadable.length} photo${uploadable.length === 1 ? '' : 's'}`}
            </Button>
          </div>

          {uploadProgress !== null && (
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
              <div
                className="h-full bg-primary transition-all"
                style={{ width: `${uploadProgress}%` }}
              />
            </div>
          )}

          {uploadError && <p className="text-xs text-destructive">{uploadError}</p>}

          <div className="space-y-2">
            {staged.map((item) => (
              <div
                key={item.id}
                className="flex items-start justify-between gap-3 rounded-md border border-border px-3 py-2 text-xs"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="truncate font-medium">{item.file.name}</span>
                    {item.checking && <Badge variant="outline">Checking…</Badge>}
                    {item.checkResult?.verdict === 'good' && (
                      <Badge className="gap-1 bg-emerald-600 text-white hover:bg-emerald-600">
                        <CheckCircle2 className="h-3 w-3" />
                        Good
                      </Badge>
                    )}
                    {item.checkResult?.verdict === 'limited' && (
                      <Badge className="gap-1 bg-amber-500 text-white hover:bg-amber-500">
                        <AlertTriangle className="h-3 w-3" />
                        Limited (body only)
                      </Badge>
                    )}
                    {(item.error || item.checkResult?.verdict === 'unusable') && (
                      <Badge variant="destructive" className="gap-1">
                        <XCircle className="h-3 w-3" />
                        Not usable
                      </Badge>
                    )}
                  </div>
                  {item.error && <p className="text-destructive">{item.error}</p>}
                  {item.checkResult?.reasons.map((r, idx) => (
                    <p key={idx} className="text-muted-foreground">
                      {r}
                    </p>
                  ))}
                </div>
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  aria-label="Remove staged photo"
                  onClick={() => setStaged((prev) => prev.filter((s) => s.id !== item.id))}
                >
                  <X className="h-3.5 w-3.5" />
                </Button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
