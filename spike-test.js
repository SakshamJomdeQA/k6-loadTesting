import http from 'k6/http';
import { check, sleep } from 'k6';

// Spike Test - Sudden traffic surge
export let options = {
  scenarios: {
    spike: {
      executor: 'ramping-arrival-rate',
      startRate: 100,
      timeUnit: '1s',
      preAllocatedVUs: 50,
      maxVUs: 2000,
      stages: [
        { duration: '30s', target: 100 },   // Normal load
        { duration: '10s', target: 10000 }, // Sudden spike to 10000 RPS
        { duration: '1m', target: 10000 },  // Hold spike
        { duration: '10s', target: 100 },   // Back to normal
        { duration: '30s', target: 100 },   // Recovery period
      ],
    },
  },
  
  thresholds: {
    http_req_duration: ['p(95)<2000'],
    http_req_failed: ['rate<0.10'], // Allow 10% error rate during spike
  },
};

export default function() {
  let response = http.get('https://contentqa-welcome-httptest.devcontentstackapps.com');
  
  check(response, {
    'status is 200': (r) => r.status === 200,
    'not server error': (r) => r.status < 500,
  });
}

