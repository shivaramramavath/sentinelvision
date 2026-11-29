import http from 'k6/http';
import { check, sleep } from 'k6';
import { BASE_URL, STANDARD_THRESHOLDS } from './config.js';

export const options = {
  stages: [
    { duration: '15s', target: 25 },
    { duration: '45s', target: 80 },
    { duration: '15s', target: 0 },
  ],
  thresholds: STANDARD_THRESHOLDS,
};

export default function () {
  const headers = __ENV.API_TOKEN ? { Authorization: `Bearer ${__ENV.API_TOKEN}` } : {};

  const overview = http.get(`${BASE_URL}/analytics/overview`, { headers });
  const priority = http.get(`${BASE_URL}/cases/priority`, { headers });
  const queue = http.get(`${BASE_URL}/actions/queue`, { headers });

  check(overview, { 'overview 200': (r) => r.status === 200 });
  check(priority, { 'priority 200': (r) => r.status === 200 });
  check(queue, { 'actions queue 200': (r) => r.status === 200 });

  sleep(0.2);
}
