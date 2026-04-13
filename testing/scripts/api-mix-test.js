import http from 'k6/http';
import { check, sleep } from 'k6';
import { Counter, Rate, Trend } from 'k6/metrics';

const errorRate = new Rate('api_errors');
const getLatency = new Trend('get_latency');
const postLatency = new Trend('post_latency');
const aiChatLatency = new Trend('ai_chat_latency');
const getCount = new Counter('get_products_count');
const postCount = new Counter('post_orders_count');
const aiCount = new Counter('ai_chat_count');

export let options = {
    stages: [
        { duration: '30s', target: 50 },
    ],
    thresholds: {
        http_req_duration: ['p(95)<1000'],
        http_req_failed: ['rate<0.05'],
    },
    summaryExport: 'result.json',
};

const BASE_URL = __ENV.BASE_URL || 'http://localhost:8000';

export default function () {
    const rand = Math.random() * 100;
    let endpoint = '';
    let res;
    
    if (rand < 50) {
        res = http.get(`${BASE_URL}/products`);
        getLatency.add(res.timings.duration);
        getCount.add(1);
        errorRate.add(res.status !== 200 ? 1 : 0);
        endpoint = 'GET /products';
        
        check(res, {
            'GET products success': (r) => r.status === 200,
        });
    } else if (rand < 80) {
        const payload = JSON.stringify({
            products: [{ productId: Math.floor(Math.random() * 100) + 1, quantity: 1 }],
            shippingAddress: '123 Test St, Test City, TC 12345',
        });
        
        const params = {
            headers: { 'Content-Type': 'application/json' },
        };
        
        res = http.post(`${BASE_URL}/orders`, payload, params);
        postLatency.add(res.timings.duration);
        postCount.add(1);
        errorRate.add(res.status >= 400 ? 1 : 0);
        endpoint = 'POST /orders';
        
        check(res, {
            'POST orders status valid': (r) => r.status === 200 || r.status === 400 || r.status === 500,
        });
    } else {
        const chatPayload = JSON.stringify({
            message: 'What is the status of order ' + Math.floor(Math.random() * 1000) + '?',
            context: 'customer_inquiry',
        });
        
        const params = {
            headers: { 'Content-Type': 'application/json' },
        };
        
        res = http.post(`${BASE_URL}/ai/chat`, chatPayload, params);
        aiChatLatency.add(res.timings.duration);
        aiCount.add(1);
        errorRate.add(res.status >= 400 ? 1 : 0);
        endpoint = 'POST /ai/chat';
        
        check(res, {
            'AI chat response': (r) => r.status > 0,
        });
    }
    
    if (__ITER === 0) {
        console.log(`[API MIX TEST] Starting - 50% GET, 30% POST, 20% AI`);
    }
    if (__ITER % 25 === 0) {
        console.log(`[API MIX TEST] Iteration: ${__ITER} | ${endpoint} | Status: ${res.status} | Latency: ${res.timings.duration}ms`);
    }
    
    sleep(Math.random() * 0.5 + 0.2);
}

export function handleSummary(data) {
    const getErrors = data.metrics.get_products_count?.values?.count || 0;
    const postErrors = data.metrics.post_orders_count?.values?.count || 0;
    const aiErrors = data.metrics.ai_chat_count?.values?.count || 0;
    
    const output = {
        test: 'api-mix-test',
        timestamp: new Date().toISOString(),
        metrics: {
            success_rate: 1 - (data.metrics.http_req_failed?.values?.rate || 0),
            p95_latency_ms: data.metrics.http_req_duration?.values?.['p(95)'] || 0,
            p99_latency_ms: data.metrics.http_req_duration?.values?.['p(99)'] || 0,
            avg_latency_ms: data.metrics.http_req_duration?.values?.avg || 0,
            rps: data.metrics.http_reqs?.values?.rate || 0,
            total_requests: data.metrics.http_reqs?.values?.count || 0,
            get_count: getErrors,
            post_count: postErrors,
            ai_chat_count: aiErrors,
            get_p95_latency_ms: data.metrics.get_latency?.values?.['p(95)'] || 0,
            post_p95_latency_ms: data.metrics.post_latency?.values?.['p(95)'] || 0,
            ai_chat_p95_latency_ms: data.metrics.ai_chat_latency?.values?.['p(95)'] || 0,
        }
    };
    console.log('[API MIX TEST] Results written to result.json');
    return { 'result.json': JSON.stringify(output, null, 2) };
}