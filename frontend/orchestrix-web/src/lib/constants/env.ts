/**
 * Validated environment configuration.
 * RULE: Never access process.env directly in components.
 * Always import from this module.
 */

function requireEnv(key: string): string {
  const value = process.env[key];
  if (!value) {
    throw new Error(`[Orchestrix] Missing required environment variable: "${key}"`);
  }
  return value;
}

export const env = {
  apiGatewayUrl: requireEnv('NEXT_PUBLIC_API_GATEWAY_URL'),
} as const;
