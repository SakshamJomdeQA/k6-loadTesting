import http from 'k6/http';
import { check, sleep } from 'k6';
import { htmlReport } from 'https://raw.githubusercontent.com/benc-uk/k6-reporter/main/dist/bundle.js';
import { textSummary } from 'https://jslib.k6.io/k6-summary/0.0.1/index.js';

// Advanced test with multiple scenarios
export let options = {
  scenarios: {
    // Scenario 1: Smoke Test - 1 VU for 1 minute
    smoke_test: {
      executor: 'constant-vus',
      vus: 1,
      duration: '1m',
      tags: { test_type: 'smoke' },
      exec: 'smokeTest',
    },
    
    // Scenario 2: Load Test - 8000 RPS
    load_test: {
      executor: 'constant-arrival-rate',
      rate: 8000,
      timeUnit: '1s',
      duration: '5m',
      preAllocatedVUs: 200,
      maxVUs: 1000,
      startTime: '1m', // Start after smoke test
      tags: { test_type: 'load' },
      exec: 'loadTest',
    },
    
    // Scenario 3: Stress Test - Ramp up to find breaking point
    stress_test: {
      executor: 'ramping-arrival-rate',
      startRate: 1000,
      timeUnit: '1s',
      preAllocatedVUs: 100,
      maxVUs: 2000,
      stages: [
        { duration: '2m', target: 2000 },  // Ramp to 2000 RPS
        { duration: '5m', target: 5000 },  // Ramp to 5000 RPS
        { duration: '2m', target: 10000 }, // Ramp to 10000 RPS
        { duration: '5m', target: 10000 }, // Hold at 10000 RPS
        { duration: '2m', target: 0 },     // Ramp down
      ],
      startTime: '6m', // Start after load test
      tags: { test_type: 'stress' },
      exec: 'stressTest',
    },
  },
  
  thresholds: {
    http_req_duration: ['p(95)<1000', 'p(99)<2000'],
    http_req_failed: ['rate<0.05'],
    'http_req_duration{test_type:load}': ['p(95)<500'],
  },
};

// Smoke test function
export function smokeTest() {
  let response = http.get('https://contentqa-welcome-httptest.devcontentstackapps.com');
  check(response, {
    'smoke: status is 200': (r) => r.status === 200,
  });
  sleep(1);
}

// Load test function
export function loadTest() {
  let response = http.get('https://contentqa-welcome-httptest.devcontentstackapps.com', {
    tags: { name: 'LoadTest' },
  });
  
  check(response, {
    'load: status is 200': (r) => r.status === 200,
    'load: response time OK': (r) => r.timings.duration < 1000,
  });
}

// Stress test function
export function stressTest() {
  let response = http.get('https://contentqa-welcome-httptest.devcontentstackapps.com', {
    tags: { name: 'StressTest' },
  });
  
  check(response, {
    'stress: status is 200': (r) => r.status === 200,
  });
}

// Generate HTML report after test
export function handleSummary(data) {
  return {
    'summary.html': htmlReport(data),
    'summary.json': JSON.stringify(data),
    stdout: textSummary(data, { indent: ' ', enableColors: true }),
  };
}

