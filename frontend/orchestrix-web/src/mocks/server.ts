import { setupServer } from 'msw/node';
import { authHandlers } from './handlers/auth';
import { orderHandlers } from './handlers/orders';

export const server = setupServer(...authHandlers, ...orderHandlers);