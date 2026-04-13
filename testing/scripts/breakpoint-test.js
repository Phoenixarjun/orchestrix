import http from 'k6/http';
import { check, sleep } from 'k6';
import { Counter, Rate, Trend } from 'k6/metrics';

const failureRate = new Rate('http_req_failed');
const latency = new Trend('breakpoint_latency');
const breakingPoint = new Counter('breaking_point_reached');

export let options = {
    stages: [
        { duration: '30s', target: 10 },
        { duration: '30s', target: 30 },
        { duration: '1m', target: 50 },
        { duration: '2m', target: 100 },
        { duration: '3m', target: 150 },
        { duration: '5m', target: 200 },
    ],
    thresholds: {
        http_req_failed: ['rate<0.20'],
    },
    summaryExport: 'result.json',
};

const BASE_URL = __ENV.BASE_URL || 'http://localhost:8000';

export default function () {
    const res = http.get(`${BASE_URL}/products`);
    
    latency.add(res.timings.duration);
    
    const isFailed = res.status >= 400 || res.status === 0;
    failureRate.add(isFailed ? 1 : 0);
    
    if (isFailed) {
        breakingPoint.add(1);
    }
    
    check(res, {
        'status OK or expected error': (r) => r.status === 200 || r.status >= 400,
    });
    
    if (__ITER === 0) {
        console.log(`[BREAKPOINT TEST] Starting - Ramping to 200 users`);
    }
    if (__ITER % 50 === 0) {
        console.log(`[BREAKPOINT TEST] Iteration: ${__ITER} | Status: ${res.status} | Latency: ${res.timings.duration}ms`);
    }
    
    sleep(Math.random() * 1 + 0.5);
}

export function handleSummary(data) {
    const output = {
        test: 'breakpoint-test',
        timestamp: new Date().toISOString(),
        metrics: {
            success_rate: 1 - (data.metrics.http_req_failed?.values?.rate || 0),
            failure_rate: data.metrics.http_req_failed?.values?.rate || 0,
            p95_latency_ms: data.metrics.http_req_duration?.values?.['p(95)'] || 0,
            p99_latency_ms: data.metrics.http_req_duration?.values?.['p(99)'] || 0,
            avg_latency_ms: data.metrics.http_req_duration?.values?.avg || 0,
            rps: data.metrics.http_reqs?.values?.rate || 0,
            total_requests: data.metrics.http_reqs?.values?.count || 0,
        }
    };
    console.log('[BREAKPOINT TEST] Results written to result.json');
    return { 'result.json': JSON.stringify(output, null, 2) };
}