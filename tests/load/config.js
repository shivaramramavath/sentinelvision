export const BASE_URL = __ENV.API_BASE_URL || 'http://127.0.0.1:4000/api/v1';

export const PERF_BUDGETS = [
  { route: 'POST /auth/login', p95Ms: 300, rps: 25 },
  { route: 'GET /cases', p95Ms: 300, rps: 60 },
  { route: 'GET /candidates', p95Ms: 300, rps: 60 },
  { route: 'GET /alerts', p95Ms: 300, rps: 60 },
  { route: 'GET /analytics/overview', p95Ms: 300, rps: 80 },
  { route: 'GET /cases/priority', p95Ms: 300, rps: 80 },
  { route: 'GET /sightings/needs-human', p95Ms: 300, rps: 40 },
];

export const STANDARD_THRESHOLDS = {
  http_req_duration: ['p(95)<300'],
  http_req_failed: ['rate<0.001'],
};
