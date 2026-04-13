// Centralized environment configuration

const PUBLIC_URL = process.env.NEXT_PUBLIC_API_GATEWAY_URL;
const INTERNAL_URL = process.env.API_GATEWAY_INTERNAL_URL;

if (!PUBLIC_URL) {
  throw new Error('Missing NEXT_PUBLIC_API_GATEWAY_URL in environment variables.');
}

export const ENV = {
  API_GATEWAY_URL: PUBLIC_URL,
  API_GATEWAY_INTERNAL_URL: INTERNAL_URL || PUBLIC_URL,
};

export function getApiGatewayUrl(): string {
  if (typeof window === 'undefined') {
    return ENV.API_GATEWAY_INTERNAL_URL;
  }
  return ENV.API_GATEWAY_URL;
}
