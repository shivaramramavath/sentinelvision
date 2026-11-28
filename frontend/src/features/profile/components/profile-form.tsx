'use client';

import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import {
  useAuthAccessToken,
  useAuthUser,
  useSetAuthSession,
} from '@/features/auth/stores/auth.store';
import { mapAuthErrorMessage } from '@/features/auth/utils/error-messages';
import { userService } from '@/features/users/api/user.api';
import { Badge } from '@/shared/components/ui/badge';
import { Button } from '@/shared/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/shared/components/ui/card';
import { Input } from '@/shared/components/ui/input';
import { Label } from '@/shared/components/ui/label';

export function ProfileForm() {
  const user = useAuthUser();
  const accessToken = useAuthAccessToken();
  const setSession = useSetAuthSession();
  const [name, setName] = useState(user?.name ?? '');
  const [isPending, setIsPending] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (user?.name) {
      setName(user.name);
    }
  }, [user?.name]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMessage(null);
    setIsPending(true);
    try {
      const updated = await userService.updateProfile({ name: name.trim() });
      if (accessToken) {
        setSession(accessToken, updated);
      }
      toast.success('Profile updated');
    } catch (error) {
      setErrorMessage(mapAuthErrorMessage(error));
    } finally {
      setIsPending(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between gap-2">
          <div>
            <CardTitle>Details</CardTitle>
            <CardDescription>
              Manage your account display name and role information.
            </CardDescription>
          </div>
          {user?.role ? <Badge variant="secondary">{user.role}</Badge> : null}
        </div>
      </CardHeader>
      <CardContent>
        <form onSubmit={onSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="profile-name">Name</Label>
            <Input
              id="profile-name"
              type="text"
              minLength={2}
              maxLength={80}
              required
              className="h-10"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="profile-email">Email</Label>
            <Input
              id="profile-email"
              type="email"
              value={user?.email ?? ''}
              disabled
              className="h-10 bg-muted"
            />
          </div>
          {errorMessage ? (
            <p role="alert" className="text-xs text-red-600">
              {errorMessage}
            </p>
          ) : null}
          <Button
            type="submit"
            disabled={isPending || name.trim().length < 2}
            className="h-10 bg-black text-white hover:bg-black/90"
          >
            {isPending ? 'Saving...' : 'Save changes'}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
