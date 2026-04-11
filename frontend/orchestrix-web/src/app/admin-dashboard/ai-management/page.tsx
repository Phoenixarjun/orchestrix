import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { BrainCircuit } from 'lucide-react';
import { TelemetryCharts } from '@/features/admin/components/TelemetryCharts';
import { ENV, getApiGatewayUrl } from '@/lib/config/env';

export const metadata = {
  title: 'AI Management Dashboard',
  description: 'Orchestrix telemetry and metrics for the Multi-Agent engine.',
};

export const dynamic = 'force-dynamic';

export type TelemetryData = {
  overview: {
    total_interactions: number;
    avg_latency_ms: number;
    min_latency_ms: number;
    max_latency_ms: number;
    total_blocked_requests: number;
    token_compression_savings_usd: number;
  };
  intents: Record<string, number>;
  models: Record<string, number>;
  security_events: Record<string, number>;
  token_trends: Array<{
    date: string;
    raw_tokens: number;
    toon_tokens: number;
  }>;
};

async function getTelemetryData(): Promise<TelemetryData | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get('orchestrix_token')?.value;

  if (!token) {
    console.warn('[AI Dashboard] No auth token found in cookies, redirecting to login');
    redirect('/auth/login');
  }

  const endpoint = `${getApiGatewayUrl()}/api/v1/admin/telemetry/stats`;

  try {
    const res = await fetch(endpoint, {
      headers: {
        Authorization: `Bearer ${token}`
      },
      cache: 'no-store'
    });

    if (!res.ok) {
      const errorBody = await res.text();
      console.error(`[AI Dashboard] Gateway returned ${res.status} from ${endpoint}:`, errorBody);
      if (res.status === 401 || res.status === 403) {
        redirect('/unauthorized');
      }
      return null;
    }

    return await res.json();
  } catch (error) {
    console.error(`[AI Dashboard] Failed to reach Gateway at ${endpoint}:`, error);
    return null;
  }
}

export default async function AIManagementPage() {
  const data = await getTelemetryData();

  if (!data) {
    return (
      <div className="flex h-[50vh] flex-col items-center justify-center space-y-4">
        <BrainCircuit className="h-10 w-10 text-destructive animate-pulse" />
        <h2 className="text-xl font-semibold text-foreground">Analytics Unavailable</h2>
        <p className="text-sm text-muted-foreground w-[400px] text-center leading-relaxed">
          Failed to establish a secure connection via the API Gateway. Ensure both the Spring Boot Gateway and the FastAPI Orchestrator are online.
        </p>
      </div>
    );
  }

  return (
    <div className="flex-1 space-y-6 px-4 md:px-8 py-6 w-full max-w-7xl mx-auto">
      <div className="flex items-center space-x-3 pb-4 border-b border-border/50">
         <div className="p-2 bg-primary/10 rounded-lg border border-primary/20">
           <BrainCircuit className="w-5 h-5 text-primary" />
         </div>
         <div>
           <h2 className="text-2xl font-bold tracking-tight text-foreground">AI Fleet Management</h2>
           <p className="text-sm text-muted-foreground mt-1">Real-time telemetry and resource usage from the Orchestrix graph engine.</p>
         </div>
      </div>
      
      <TelemetryCharts data={data} />
    </div>
  );
}
