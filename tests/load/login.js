import http from 'k6/http';
import { check, sleep } from 'k6';
import { BASE_URL, STANDARD_THRESHOLDS } from './config.js';

export const options = {
  stages: [
    { duration: '15s', target: 10 },
    { duration: '30s', target: 25 },
    { duration: '15s', target: 0 },
  ],
  thresholds: STANDARD_THRESHOLDS,
};

export default function () {
  const payload = JSON.stringify({
    email: __ENV.LOAD_EMAIL || 'operator@sentinelvision.local',
    password: __ENV.LOAD_PASSWORD || 'ChangeMe123!',
  });

  const res = http.post(`${BASE_URL}/auth/login`, payload, {
    headers: { 'Content-Type': 'application/json' },
  });

  check(res, {
    'login status 200 or 201': (r) => r.status === 200 || r.status === 201,
  });

  sleep(0.5);
}
