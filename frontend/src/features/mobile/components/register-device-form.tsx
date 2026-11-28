'use client';

import { useState } from 'react';
import { mapAuthErrorMessage } from '@/features/auth/utils/error-messages';
import { deviceService } from '@/lib/api';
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

export function RegisterDeviceForm({ onRegistered }: { onRegistered: () => void }) {
  const [name, setName] = useState('');
  const [isPending, setIsPending] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMessage(null);
    setIsPending(true);
    try {
      await deviceService.registerDevice({ name: name.trim() });
      onRegistered();
    } catch (error) {
      setErrorMessage(mapAuthErrorMessage(error));
    } finally {
      setIsPending(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Register this device</CardTitle>
        <CardDescription>
          Request administrator approval before streaming from this phone.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={onSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="device-name">Device name</Label>
            <Input
              id="device-name"
              type="text"
              minLength={2}
              maxLength={60}
              required
              placeholder="Field Phone 01"
              className="h-12"
              value={name}
              onChange={(e) => setName(e.target.value)}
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
            className="h-12 w-full bg-black text-white hover:bg-black/90"
          >
            {isPending ? 'Submitting...' : 'Request approval'}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
