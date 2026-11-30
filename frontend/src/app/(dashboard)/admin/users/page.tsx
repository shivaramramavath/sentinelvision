'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { apiClient } from '@/infrastructure/api/client/axios.client';
import { PageHeader } from '@/shared/components/layout/page-header';
import { Badge } from '@/shared/components/ui/badge';
import { Button } from '@/shared/components/ui/button';

interface UserRow {
  id: string;
  email: string;
  name: string;
  role: string;
  status: string;
}

export default function AdminUsersPage() {
  const queryClient = useQueryClient();
  const { data } = useQuery({
    queryKey: ['admin', 'users'],
    queryFn: async () => {
      const res = await apiClient.get<UserRow[]>('/users');
      return res.data;
    },
    staleTime: 20_000,
  });

  const toggleStatus = useMutation({
    mutationFn: async (u: UserRow) => {
      const next = u.status === 'active' ? 'disabled' : 'active';
      await apiClient.patch(`/users/${u.id}/status`, { status: next });
    },
    onSuccess: () => {
      toast.success('User status updated');
      void queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
    },
    onError: () => {
      toast.error('Step-up authentication required');
    },
  });

  return (
    <div className="space-y-6">
      <PageHeader title="Users & Roles" description="Manage operator roles and account status." />
      <div className="divide-y divide-border rounded-lg border border-border bg-card">
        {(data ?? []).map((u) => (
          <div
            key={u.id}
            className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs"
          >
            <div>
              <p className="font-medium text-foreground">
                {u.name} · {u.email}
              </p>
              <p className="text-muted-foreground">Role: {u.role}</p>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant={u.status === 'active' ? 'secondary' : 'outline'}>{u.status}</Badge>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => toggleStatus.mutate(u)}
              >
                {u.status === 'active' ? 'Disable' : 'Activate'}
              </Button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
