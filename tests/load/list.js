import http from 'k6/http';
import { check, sleep } from 'k6';
import { BASE_URL, STANDARD_THRESHOLDS } from './config.js';

export const options = {
  stages: [
    { duration: '15s', target: 20 },
    { duration: '45s', target: 60 },
    { duration: '15s', target: 0 },
  ],
  thresholds: STANDARD_THRESHOLDS,
};

export default function () {
  const headers = __ENV.API_TOKEN ? { Authorization: `Bearer ${__ENV.API_TOKEN}` } : {};

  for (const path of ['/cases?limit=20', '/candidates?limit=20', '/alerts?limit=20']) {
    const first = http.get(`${BASE_URL}${path}`, { headers });
    check(first, {
      'list returns 200': (r) => r.status === 200,
      'list includes ETag': (r) => Boolean(r.headers['ETag'] || r.headers['Etag']),
    });

    const etag = first.headers['ETag'] || first.headers['Etag'];
    if (etag) {
      const revalidated = http.get(`${BASE_URL}${path}`, {
        headers: { ...headers, 'If-None-Match': etag },
      });
      check(revalidated, {
        'revalidation returns 304': (r) => r.status === 304,
      });
    }
  }

  sleep(0.25);
}
