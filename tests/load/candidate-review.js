import http from 'k6/http';
import { check, sleep } from 'k6';
import { BASE_URL, STANDARD_THRESHOLDS } from './config.js';

export const options = {
  stages: [
    { duration: '15s', target: 15 },
    { duration: '45s', target: 40 },
    { duration: '15s', target: 0 },
  ],
  thresholds: STANDARD_THRESHOLDS,
};

export default function () {
  const headers = {
    'Content-Type': 'application/json',
    ...(__ENV.API_TOKEN ? { Authorization: `Bearer ${__ENV.API_TOKEN}` } : {}),
  };

  const queueRes = http.get(`${BASE_URL}/sightings/needs-human?limit=20`, {
    headers,
  });
  check(queueRes, { 'needs-human 200': (r) => r.status === 200 });

  if (__ENV.LOAD_SIGHTING_ID) {
    const confirmRes = http.post(
      `${BASE_URL}/sightings/${__ENV.LOAD_SIGHTING_ID}/confirm`,
      JSON.stringify({ note: 'k6 load test' }),
      { headers },
    );
    check(confirmRes, {
      'confirm 200 or 409': (r) => r.status === 200 || r.status === 409,
    });
  }

  sleep(0.5);
}
