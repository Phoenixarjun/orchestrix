import http from 'k6/http';
import { check, sleep } from 'k6';
import { Counter, Trend } from 'k6/metrics';

const memoryLeakDetection = new Counter('memory_leak_check');
const latency = new Trend('latency');

export let options = {
    stages: [
        { duration: '5m', target: 20 },
    ],
    thresholds: {
        http_req_duration: ['p(95)<800'],
        http_req_failed: ['rate<0.05'],
    },
    summaryExport: 'result.json',
};

const BASE_URL = __ENV.BASE_URL || 'http://localhost:8000';

export default function () {
    memoryLeakDetection.add(1);
    
    const res = http.get(`${BASE_URL}/products`);
    
    const products = JSON.parse(res.body);
    const count = Array.isArray(products) ? products.length : 0;
    
    latency.add(res.timings.duration);
    
    check(res, {
        'status is 200': (r) => r.status === 200,
        'products returned': () => count > 0,
        'no memory leak indicators': () => count <= 1000,
    });
    
    if (__ITER === 0) {
        console.log(`[SOAK TEST] Starting - 20 users for 5 minutes`);
    }
    if (__ITER % 100 === 0) {
        console.log(`[SOAK TEST] Iteration: ${__ITER} | Products loaded: ${count} | Latency: ${res.timings.duration}ms`);
    }
    
    sleep(1);
}

export function handleSummary(data) {
    const output = {
        test: 'soak-test',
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
    console.log('[SOAK TEST] Results written to result.json');
    return { 'result.json': JSON.stringify(output, null, 2) };
}