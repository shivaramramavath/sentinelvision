import { describe, expect, it } from 'vitest';
import { qk } from '@/shared/hooks/use-optimistic-mutation';
import { getCloudinaryUrls, toCloudinaryThumbUrl } from '@/shared/utils/cloudinary-url';

describe('Phase 49: Web performance utilities', () => {
  it('injects Cloudinary auto format/quality and width transforms', () => {
    const raw = 'https://res.cloudinary.com/demo/image/upload/v123456/evidence/crop.png';
    const transformed = toCloudinaryThumbUrl(raw, 160);
    expect(transformed).toBe(
      'https://res.cloudinary.com/demo/image/upload/f_auto,q_auto,w_160,c_fill/v123456/evidence/crop.png',
    );
    expect(toCloudinaryThumbUrl(transformed, 160)).toBe(transformed);
    expect(getCloudinaryUrls(raw, 112)).toEqual({
      thumbUrl:
        'https://res.cloudinary.com/demo/image/upload/f_auto,q_auto,w_112,c_fill/v123456/evidence/crop.png',
      url: raw,
    });
    expect(toCloudinaryThumbUrl('https://example.com/a.png', 160)).toBe(
      'https://example.com/a.png',
    );
  });

  it('builds stable query keys via qk factory', () => {
    expect(qk.alerts.list({ unreadOnly: true, limit: 20 })).toEqual([
      'alerts',
      'list',
      { unreadOnly: true, limit: 20 },
    ]);
    expect(qk.alerts.unread).toEqual(['alerts', 'unread']);
    expect(qk.analytics.overview).toEqual(['analytics', 'overview']);
  });
});
