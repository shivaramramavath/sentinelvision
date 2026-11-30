'use client';

import { useMutation, useQueryClient, type QueryKey } from '@tanstack/react-query';
import { toast } from 'sonner';

export interface OptimisticMutation<TVars, TData> {
  key: QueryKey;
  apply(old: TData, vars: TVars): TData;
}

export interface AlertFilters {
  unreadOnly?: boolean;
  limit?: number;
}

export const qk = {
  alerts: {
    all: ['alerts'] as const,
    list: (f: AlertFilters = {}) => ['alerts', 'list', f] as const,
    unread: ['alerts', 'unread'] as const,
  },
  cases: {
    all: ['cases'] as const,
    detail: (id: string) => ['cases', id] as const,
  },
  candidates: {
    all: ['candidates'] as const,
  },
  cameras: {
    all: ['cameras'] as const,
    detail: (id: string) => ['cameras', id] as const,
  },
  analytics: {
    overview: ['analytics', 'overview'] as const,
    priority: ['analytics', 'priority'] as const,
    actions: ['analytics', 'actions'] as const,
  },
} as const;

export function useOptimisticAction<TVars, TData, TResult = unknown>(options: {
  mutationFn: (vars: TVars) => Promise<TResult>;
  optimistic: OptimisticMutation<TVars, TData>;
  errorMessage?: string;
}) {
  const queryClient = useQueryClient();

  return useMutation<TResult, Error, TVars, { previous: Array<[QueryKey, TData | undefined]> }>({
    mutationFn: options.mutationFn,
    onMutate: async (vars) => {
      await queryClient.cancelQueries({ queryKey: options.optimistic.key });
      const previous = queryClient.getQueriesData<TData>({
        queryKey: options.optimistic.key,
      });
      queryClient.setQueriesData<TData>({ queryKey: options.optimistic.key }, (old) =>
        old === undefined ? old : options.optimistic.apply(old, vars),
      );
      return { previous };
    },
    onError: (err, _vars, context) => {
      if (context?.previous) {
        for (const [key, data] of context.previous) {
          queryClient.setQueryData(key, data);
        }
      }
      toast.error(options.errorMessage ?? err.message ?? 'Action failed; rolled back');
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: options.optimistic.key });
    },
  });
}
