import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate, Trend } from 'k6/metrics';

const errorRate = new Rate('errors');
const latency = new Trend('latency');

export let options = {
    stages: [
        { duration: '10s', target: 200 },
    ],
    thresholds: {
        http_req_duration: ['p(95)<500'],
        http_req_failed: ['rate<0.01'],
    },
    summaryExport: 'result.json',
};

const BASE_URL = __ENV.BASE_URL || 'http://localhost:8000';

export default function () {
    const res = http.get(`${BASE_URL}/products`);
    
    latency.add(res.timings.duration);
    errorRate.add(res.status !== 200);
    
    check(res, {
        'status is 200': (r) => r.status === 200,
        'response time < 500ms': (r) => r.timings.duration < 500,
    });
    
    if (__ITER === 0) {
        console.log(`[SPIKE TEST] Starting - Target: 200 users over 10s`);
    }
    if (__ITER % 50 === 0) {
        console.log(`[SPIKE TEST] Iteration: ${__ITER} | Status: ${res.status} | Latency: ${res.timings.duration}ms`);
    }
    
    sleep(Math.random() * 0.5 + 0.1);
}

export function handleSummary(data) {
    const output = {
        test: 'spike-test',
        timestamp: new Date().toISOString(),
        metrics: {
            success_rate: 1 - (data.metrics.http_req_failed?.values?.rate || 0),
            p95_latency_ms: data.metrics.http_req_duration?.values?.['p(95)'] || 0,
            p99_latency_ms: data.metrics.http_req_duration?.values?.['p(99)'] || 0,
            avg_latency_ms: data.metrics.http_req_duration?.values?.avg || 0,
            rps: data.metrics.http_reqs?.values?.rate || 0,
            total_requests: data.metrics.http_reqs?.values?.count || 0,
        }
    };
    console.log('[SPIKE TEST] Results written to result.json');
    return { 'result.json': JSON.stringify(output, null, 2) };
}