import http from 'k6/http';
import { check, sleep, group } from 'k6';
import { Rate, Trend, Counter } from 'k6/metrics';

let errorRate = new Rate('errors');
let responseTimeTrend = new Trend('custom_response_time');
let requestCounter = new Counter('total_requests');

const RPS = 8000;

export let options = {
  scenarios: {
    constant_request_rate: {
      executor: 'constant-arrival-rate',
      rate: RPS,
      timeUnit: '1s',
      duration: '3m',
      preAllocatedVUs: 100,
      maxVUs: 500, 
    },
  },

  thresholds: {
    http_req_duration: ['p(95)<500', 'p(99)<1000'], 
    http_req_failed: ['rate<0.01'], 
    errors: ['rate<0.05'], 
  },
};

export function setup() {
  console.log(`Starting load test with ${RPS} RPS target`);
  console.log('📊 Target URL: https://contentqa-welcome-httptest.devcontentstackapps.com');
  return { 
    baseUrl: 'https://contentqa-welcome-httptest.devcontentstackapps.com',
    timestamp: new Date().toISOString()
  };
}

export default function(data) {
  group('Homepage Load', function() {
    let response = http.get(data.baseUrl, {
      tags: { name: 'HomePage' }, 
      timeout: '30s',
    });
    
    let checkRes = check(response, {
      'status is 200': (r) => r.status === 200,
      'status is not 500': (r) => r.status !== 500,
      'response time < 1000ms': (r) => r.timings.duration < 1000,
      'response has body': (r) => r.body && r.body.length > 0,
      'no error in body': (r) => !r.body.includes('error'),
    });
    
    
    errorRate.add(!checkRes);
    responseTimeTrend.add(response.timings.duration);
    requestCounter.add(1);
    
    
    if (response.status !== 200) {
      console.error(`❌ Request failed with status: ${response.status}`);
    }
  });
  sleep(1);
}


export function teardown(data) {
  console.log('✅ Load test completed');
  console.log(`📅 Started at: ${data.timestamp}`);
  console.log(`📅 Ended at: ${new Date().toISOString()}`);
}


