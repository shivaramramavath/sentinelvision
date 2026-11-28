import { SetMetadata } from '@nestjs/common';

export const AUDIENCE_KEY = 'auth:audience';

export const Audience = (...audiences: Array<'web' | 'mobile'>) =>
  SetMetadata(AUDIENCE_KEY, audiences);
