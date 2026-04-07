import { http, HttpResponse, delay } from 'msw';

const TEST_USER = {
  id: '550e8400-e29b-41d4-a716-446655440000',
  role: 'ROLE_CUSTOMER',
  email: 'test@example.com',
};

const TEST_TOKEN =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiI1NTBlODQwMC1lMjliLTQxZDQtYTcxNi00NDY2NTU0NDAwMDAiLCJyb2xlIjoiUk9MRV9DVVNUT01FUiIsImVtYWlsIjoidGVzdEBleGFtcGxlLmNvbSIsImV4cCI6MTkwMDAwMDAwMH0.sflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c';

export const authHandlers = [
  http.post('/api/auth/login', async ({ request }) => {
    await delay(200);
    const body = (await request.json()) as { email: string; password: string };
    if (
      body.email === 'test@example.com' &&
      body.password === 'password123'
    ) {
      return HttpResponse.json(
        {
          token: TEST_TOKEN,
          user: {
            id: TEST_USER.id,
            role: TEST_USER.role,
            email: TEST_USER.email,
          },
        },
        { status: 200 }
      );
    }
    return HttpResponse.json(
      { message: 'Invalid email or password' },
      { status: 401 }
    );
  }),
  http.get('/api/auth/me', ({ request }) => {
    const authHeader = request.headers.get('Authorization');
    if (authHeader?.startsWith('Bearer ')) {
      return HttpResponse.json(
        {
          id: TEST_USER.id,
          role: TEST_USER.role,
          email: TEST_USER.email,
        },
        { status: 200 }
      );
    }
    return HttpResponse.json({ message: 'Unauthorized' }, { status: 401 });
  }),
  http.post('/api/auth/register', async ({ request }) => {
    await delay(200);
    const body = (await request.json()) as {
      email: string;
      password: string;
      firstName: string;
      lastName: string;
    };
    return HttpResponse.json(
      {
        token: TEST_TOKEN,
        user: {
          id: TEST_USER.id,
          role: 'ROLE_CUSTOMER',
          email: body.email,
        },
      },
      { status: 201 }
    );
  }),
  http.post('/api/auth/logout', async () => {
    await delay(100);
    return HttpResponse.json({ message: 'Logged out' }, { status: 200 });
  }),
];