import { en, type MessageKey } from '@/messages/en';

export function t(key: MessageKey): string {
  return en[key];
}

export function translateErrorCode(code?: string, fallback?: string): string {
  if (code) {
    const key = `code.${code}` as MessageKey;
    if (key in en) {
      return en[key];
    }
  }
  return fallback ?? en['state.errorFallback'];
}
