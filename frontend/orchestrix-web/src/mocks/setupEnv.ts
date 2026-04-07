/**
 * MSW Test Environment Setup
 * 
 * This file documents the exact code to add to jest.setup.ts
 * to integrate MSW with Jest.
 * 
 * IMPORTANT: MSW must be installed first:
 *   npm install msw --save-dev
 *   npx msw init ./public --save
 * 
 * Add the following to jest.setup.ts:
 */

import { server } from './mocks/server';

beforeAll(() => server.listen({ onUnhandledRequest: 'bypass' }));

afterEach(() => server.resetHandlers());

afterAll(() => server.close());

/**
 * Optional: Create a helper to easily add custom handlers per test:
 * 
 * // In your test file:
 * import { server } from '@/mocks/server';
 * import { http, HttpResponse } from 'msw';
 * 
 * test('my test', async () => {
 *   server.use(
 *     http.get('/api/custom', () => {
 *       return HttpResponse.json({ custom: 'data' });
 *     })
 *   );
 *   // ... rest of test
 * });
 */