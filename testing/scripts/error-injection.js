import http from 'k6/http';
import { check, sleep } from 'k6';
import { Counter, Rate } from 'k6/metrics';

const errorRequests = new Counter('error_requests_sent');
const errorResponses = new Counter('error_404_responses');
const networkErrors = new Counter('network_errors');

export let options = {
    stages: [
        { duration: '30s', target: 50 },
        { duration: '1m', target: 100 },
        { duration: '30s', target: 0 },
    ],
    thresholds: {
        http_req_duration: ['p(95)<1000'],
    },
    summaryExport: 'result.json',
};

const BASE_URL = __ENV.BASE_URL || 'http://localhost:8000';

export default function () {
    const paths = [
        '/api/nonexistent-endpoint-1',
        '/api/v2/bad-path',
        '/api/products/99999',
        '/api/orders/invalid-id-abc',
        '/api/users/find',
        '/api/bad-request-format',
    ];
    
    const randomPath = paths[Math.floor(Math.random() * paths.length)];
    errorRequests.add(1);
    
    const res = http.get(`${BASE_URL}${randomPath}`);
    
    if (res.status === 404) {
        errorResponses.add(1);
    } else if (res.status === 0) {
        networkErrors.add(1);
    }
    
    check(res, {
        'got response': (r) => r.status > 0,
        '404 or 5xx as expected': (r) => r.status === 404 || r.status >= 500,
    });
    
    if (__ITER === 0) {
        console.log(`[ERROR INJECTION] Starting - Testing fault tolerance`);
    }
    if (__ITER % 50 === 0) {
        console.log(`[ERROR INJECTION] Iteration: ${__ITER} | Path: ${randomPath} | Status: ${res.status}`);
    }
    
    sleep(Math.random() * 0.2);
}

export function handleSummary(data) {
    const output = {
        test: 'error-injection',
        timestamp: new Date().toISOString(),
        metrics: {
            error_404_count: data.metrics.error_404_responses?.values?.count || 0,
            error_404_rate: data.metrics.error_404_responses?.values?.rate || 0,
            network_error_count: data.metrics.network_errors?.values?.count || 0,
            network_error_rate: data.metrics.network_errors?.values?.rate || 0,
            p95_latency_ms: data.metrics.http_req_duration?.values?.['p(95)'] || 0,
            rps: data.metrics.http_reqs?.values?.rate || 0,
            total_requests: data.metrics.http_reqs?.values?.count || 0,
        }
    };
    console.log('[ERROR INJECTION] Results written to result.json');
    return { 'result.json': JSON.stringify(output, null, 2) };
}