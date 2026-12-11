import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
  stages: [
    { duration: '12s', target: 4 },
    { duration: '12s', target: 8 },
    { duration: '12s', target: 12 },
    { duration: '12s', target: 16 },
    { duration: '12s', target: 0 },
  ],
};

const BASE = __ENV.BASE_URL;
const COOKIES = (__ENV.SESSION_COOKIES || '')
  .split(',')
  .map((c) => c.trim())
  .filter(Boolean);

const ENDPOINTS = [
  '/api/v1/accounts',
  '/api/v1/transactions?page=0&size=20',
  '/api/v1/customers/me',
];

export default function () {
  const cookie = COOKIES[(__VU + __ITER) % COOKIES.length];
  const path = ENDPOINTS[Math.floor(Math.random() * ENDPOINTS.length)];
  const res = http.get(`${BASE}${path}`, {
    headers: {
      Cookie: `DB_SESSION=${cookie}`,
      Accept: 'application/json',
    },
  });
  check(res, { 'status is 200': (r) => r.status === 200 });
  sleep(0.2);
}

export function handleSummary(data) {
  return { 'stress-test/raw/k6_read_summary.json': JSON.stringify(data, null, 2) };
}
