'use client';

import { useState } from 'react';
import { useSearchByCase, useSearchByImage, useSearchMultiAngle } from '../hooks/use-search';
import type { SearchResultDto } from '../types/search.types';
import { ImageDropzone } from './image-dropzone';
import { SearchResults } from './search-results';

type TabKey = 'by_photo' | 'multi_angle' | 'by_case';

export function SearchTabs() {
  const [tab, setTab] = useState<TabKey>('by_photo');
  const [singleFiles, setSingleFiles] = useState<File[]>([]);
  const [multiFiles, setMultiFiles] = useState<File[]>([]);
  const [caseId, setCaseId] = useState('');
  const [results, setResults] = useState<SearchResultDto[]>([]);
  const [hasSearched, setHasSearched] = useState(false);

  const byImage = useSearchByImage();
  const multiAngle = useSearchMultiAngle();
  const byCase = useSearchByCase();

  const isPending = byImage.isPending || multiAngle.isPending || byCase.isPending;
  const activeError =
    (byImage.error as Error | null) ??
    (multiAngle.error as Error | null) ??
    (byCase.error as Error | null);

  const runSearch = async () => {
    setHasSearched(true);
    if (tab === 'by_photo' && singleFiles[0]) {
      const res = await byImage.mutateAsync(singleFiles[0]);
      setResults(res);
    } else if (tab === 'multi_angle' && multiFiles.length > 0) {
      const res = await multiAngle.mutateAsync(multiFiles);
      setResults(res);
    } else if (tab === 'by_case' && caseId.trim()) {
      const res = await byCase.mutateAsync({ caseId: caseId.trim() });
      setResults(res);
    }
  };

  return (
    <div className="space-y-6">
      <div className="inline-flex rounded-md border border-border bg-muted/40 p-0.5">
        {(
          [
            { key: 'by_photo', label: 'By photo' },
            { key: 'multi_angle', label: 'Multiple photos' },
            { key: 'by_case', label: 'Similar cases' },
          ] as const
        ).map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => {
              setTab(item.key);
              setHasSearched(false);
              setResults([]);
            }}
            className={`rounded px-3 py-1.5 text-xs font-medium ${tab === item.key ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground'}`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === 'by_photo' && (
        <ImageDropzone
          files={singleFiles}
          multiple={false}
          maxFiles={1}
          onChange={setSingleFiles}
        />
      )}

      {tab === 'multi_angle' && (
        <ImageDropzone files={multiFiles} multiple maxFiles={5} onChange={setMultiFiles} />
      )}

      {tab === 'by_case' && (
        <div className="space-y-2">
          <label className="block text-xs font-medium text-foreground">Source Case ID</label>
          <input
            type="text"
            value={caseId}
            onChange={(e) => setCaseId(e.target.value)}
            placeholder="Enter Mongo Case ID"
            className="w-full max-w-md rounded-md border border-border bg-card px-3 py-2 text-sm text-foreground"
          />
        </div>
      )}

      <button
        type="button"
        disabled={
          isPending ||
          (tab === 'by_photo' && singleFiles.length === 0) ||
          (tab === 'multi_angle' && multiFiles.length === 0) ||
          (tab === 'by_case' && !caseId.trim())
        }
        onClick={() => void runSearch()}
        className="rounded-md bg-foreground px-4 py-2 text-xs font-medium text-background disabled:opacity-50"
      >
        {isPending ? 'Searching…' : 'Search watchlist'}
      </button>

      <SearchResults
        results={results}
        hasSearched={hasSearched}
        isPending={isPending}
        error={activeError}
      />
    </div>
  );
}
