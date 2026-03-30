"use client";

import React from 'react';
import { TelemetryData } from '@/app/admin-dashboard/ai-management/page';
import { 
  PieChart, 
  Pie, 
  Cell, 
  ResponsiveContainer, 
  Tooltip as RechartsTooltip,
  Legend,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  BarChart,
  Bar
} from 'recharts';
import { Activity, Zap, ShieldAlert, DollarSign, BrainCircuit, TrendingUp, Network, ShieldCheck } from 'lucide-react';

export function TelemetryCharts({ data }: { data: TelemetryData }) {
  const { overview, intents, token_trends, models, security_events } = data;

  // Transform intent mapping into a structured array for Recharts
  const pieData = Object.entries(intents).map(([name, value]) => ({
    name: name.replace('_agent', '').replace('_', ' ').toUpperCase(),
    value
  }));

  const modelData = Object.entries(models).map(([name, value]) => ({
    name: name.split('/').pop() || name, // Extracts the actual model name safely
    value
  })).sort((a, b) => b.value - a.value);

  const securityData = Object.entries(security_events).map(([name, value]) => ({
    name: name.toUpperCase(),
    value
  }));

  // Match the strict AGENT.md Data Visualization Palette (Section 2.6)
  const COLORS = [
    '#1E2A78', // Indigo
    '#6C5CE7', // Violet
    '#2ECC71', // Emerald
    '#F4A261', // Amber
    '#E63946', // Crimson 
    '#38BDF8', // Sky
    '#14B8A6', // Teal
  ];

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      
      {/* KPI Overview Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        
        {/* Total Interactions */}
        <div className="rounded-xl border border-border bg-card p-6 shadow-sm flex flex-col justify-between overflow-hidden relative group">
          <div className="absolute top-0 right-0 p-4 opacity-10 transition-transform group-hover:scale-110 group-hover:opacity-20">
            <Activity className="w-16 h-16 text-foreground" />
          </div>
          <div className="flex flex-row items-center justify-between space-y-0 pb-2">
            <h3 className="tracking-tight text-sm font-medium text-muted-foreground">Total Interactions</h3>
            <Activity className="h-4 w-4 text-primary" />
          </div>
          <div>
            <div className="text-3xl font-bold text-foreground">
              {overview.total_interactions.toLocaleString()}
            </div>
            <p className="text-xs text-success mt-1 font-medium">Active sessions tracked</p>
          </div>
        </div>

        {/* Average Latency */}
        <div className="rounded-xl border border-border bg-card p-6 shadow-sm flex flex-col justify-between overflow-hidden relative group">
          <div className="absolute top-0 right-0 p-4 opacity-10 transition-transform group-hover:scale-110 group-hover:opacity-20">
            <Zap className="w-16 h-16 text-foreground" />
          </div>
          <div className="flex flex-row items-center justify-between space-y-0 pb-2">
            <h3 className="tracking-tight text-sm font-medium text-muted-foreground">Average Latency</h3>
            <Zap className="h-4 w-4 text-warning" />
          </div>
          <div>
            <div className="text-3xl font-bold text-foreground">
              {overview.avg_latency_ms.toFixed(1)} <span className="text-lg text-muted-foreground font-normal">ms</span>
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Limits: {overview.min_latency_ms.toFixed(0)}ms - {overview.max_latency_ms.toFixed(0)}ms
            </p>
          </div>
        </div>

        {/* Security Blocks */}
        <div className="rounded-xl border border-border bg-card p-6 shadow-sm flex flex-col justify-between overflow-hidden relative group">
          <div className="absolute top-0 right-0 p-4 opacity-10 transition-transform group-hover:scale-110 group-hover:opacity-20">
            <ShieldAlert className="w-16 h-16 text-destructive" />
          </div>
          <div className="flex flex-row items-center justify-between space-y-0 pb-2">
            <h3 className="tracking-tight text-sm font-medium text-muted-foreground">Security Blocks</h3>
            <ShieldAlert className="h-4 w-4 text-destructive" />
          </div>
          <div>
            <div className="text-3xl font-bold text-foreground">
              {overview.total_blocked_requests.toLocaleString()}
            </div>
            <p className="text-xs text-destructive mt-1 font-medium">Guardrails triggered</p>
          </div>
        </div>

        {/* Cost Savings */}
        <div className="rounded-xl border border-border bg-card p-6 shadow-sm flex flex-col justify-between overflow-hidden relative group">
          <div className="absolute top-0 right-0 p-4 opacity-10 transition-transform group-hover:scale-110 group-hover:opacity-20">
            <DollarSign className="w-16 h-16 text-success" />
          </div>
          <div className="flex flex-row items-center justify-between space-y-0 pb-2">
            <h3 className="tracking-tight text-sm font-medium text-muted-foreground">Costs Prevented</h3>
            <DollarSign className="h-4 w-4 text-success" />
          </div>
          <div>
            <div className="text-3xl font-bold text-success">
              ${overview.token_compression_savings_usd.toFixed(2)}
            </div>
            <p className="text-xs text-success mt-1 font-medium">Via TOON Compression</p>
          </div>
        </div>

      </div>

      {/* Charts Layer */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        
        {/* Intent Distribution Donut */}
        <div className="col-span-1 border border-border bg-card rounded-xl p-6 shadow-sm">
          <div className="mb-6 flex items-center justify-between">
            <div>
              <h3 className="text-lg font-semibold text-foreground tracking-tight">Agent Intent Distribution</h3>
              <p className="text-sm text-muted-foreground mt-0.5">Categorization of inbound AI orchestrator requests.</p>
            </div>
            <BrainCircuit className="w-5 h-5 text-muted-foreground opacity-50" />
          </div>
          
          <div className="h-[300px] w-full">
            {pieData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={pieData}
                    cx="50%"
                    cy="50%"
                    innerRadius={80}
                    outerRadius={115}
                    paddingAngle={3}
                    dataKey="value"
                    stroke="var(--card)" // Integrates with theme backdrop seamlessly
                    strokeWidth={2}
                  >
                    {pieData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} className="hover:opacity-80 transition-opacity" />
                    ))}
                  </Pie>
                  <RechartsTooltip 
                    contentStyle={{ 
                      backgroundColor: 'var(--card)',
                      borderColor: 'rgba(255, 255, 255, 0.1)',
                      borderRadius: '8px',
                      color: 'var(--foreground)',
                      boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)'
                    }}
                    itemStyle={{ color: 'var(--foreground)', fontWeight: 500 }}
                  />
                  <Legend 
                    verticalAlign="bottom" 
                    height={36} 
                    iconType="circle"
                    formatter={(value) => <span className="text-foreground text-sm font-medium ml-1.5">{value}</span>}
                  />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center border border-dashed border-border/50 rounded-lg bg-background/50">
                <p className="text-muted-foreground text-sm">Waiting for AI invocations...</p>
              </div>
            )}
          </div>
        </div>
        
        {/* Token Trends Line Chart */}
        <div className="col-span-1 border border-border bg-card rounded-xl p-6 shadow-sm">
          <div className="mb-6 flex items-center justify-between">
            <div>
              <h3 className="text-lg font-semibold text-foreground tracking-tight">Token Compression ROI</h3>
              <p className="text-sm text-muted-foreground mt-0.5">Raw vs TOON tokens saved over time.</p>
            </div>
            <TrendingUp className="w-5 h-5 text-muted-foreground opacity-50" />
          </div>
          
          <div className="h-[300px] w-full">
            {token_trends.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={token_trends} margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
                  <XAxis 
                    dataKey="date" 
                    stroke="var(--muted-foreground)" 
                    fontSize={12} 
                    tickLine={false} 
                    axisLine={false} 
                  />
                  <YAxis 
                    stroke="var(--muted-foreground)" 
                    fontSize={12} 
                    tickLine={false} 
                    axisLine={false}
                    tickFormatter={(value) => `${value}`}
                  />
                  <RechartsTooltip 
                    contentStyle={{ 
                      backgroundColor: 'var(--card)',
                      borderColor: 'rgba(255, 255, 255, 0.1)',
                      borderRadius: '8px',
                      color: 'var(--foreground)'
                    }}
                  />
                  <Legend />
                  <Line 
                    type="monotone" 
                    dataKey="raw_tokens" 
                    name="Raw (Original)" 
                    stroke="#1E2A78" 
                    strokeWidth={3}
                    dot={{ r: 4, fill: "#1E2A78", strokeWidth: 2, stroke: "var(--card)" }}
                    activeDot={{ r: 6, strokeWidth: 0 }}
                  />
                  <Line 
                    type="monotone" 
                    dataKey="toon_tokens" 
                    name="TOON (Optimized)" 
                    stroke="#6C5CE7" 
                    strokeWidth={3}
                    dot={{ r: 4, fill: "#6C5CE7", strokeWidth: 2, stroke: "var(--card)" }}
                    activeDot={{ r: 6, strokeWidth: 0 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center border border-dashed border-border/50 rounded-lg bg-background/50">
                <p className="text-muted-foreground text-sm">Insufficent time-series data...</p>
              </div>
            )}
          </div>
        </div>

        {/* Model Execution Routing Bar Chart */}
        <div className="col-span-1 border border-border bg-card rounded-xl p-6 shadow-sm">
          <div className="mb-6 flex items-center justify-between">
            <div>
              <h3 className="text-lg font-semibold text-foreground tracking-tight">Active LLM Routing</h3>
              <p className="text-sm text-muted-foreground mt-0.5">Distribution of requests sent to specific LLMs.</p>
            </div>
            <Network className="w-5 h-5 text-muted-foreground opacity-50" />
          </div>
          
          <div className="h-[300px] w-full">
            {modelData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={modelData} layout="vertical" margin={{ top: 5, right: 30, left: 10, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" horizontal={false} />
                  <XAxis type="number" stroke="var(--muted-foreground)" fontSize={12} tickLine={false} axisLine={false} />
                  <YAxis dataKey="name" type="category" stroke="var(--muted-foreground)" fontSize={11} width={120} tickLine={false} axisLine={false} />
                  <RechartsTooltip 
                    cursor={{ fill: 'rgba(255,255,255,0.05)' }}
                    contentStyle={{ 
                      backgroundColor: 'var(--card)',
                      borderColor: 'rgba(255, 255, 255, 0.1)',
                      borderRadius: '8px',
                      color: 'var(--foreground)'
                    }}
                  />
                  <Bar dataKey="value" name="Interactions" fill="#38BDF8" radius={[0, 4, 4, 0]} barSize={30}>
                    {modelData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ) : (
               <div className="h-full flex items-center justify-center border border-dashed border-border/50 rounded-lg bg-background/50">
                <p className="text-muted-foreground text-sm">No routing telemetry recorded yet.</p>
              </div>
            )}
          </div>
        </div>

        {/* Security / Severity Chart */}
        <div className="col-span-1 border border-border bg-card rounded-xl p-6 shadow-sm">
          <div className="mb-6 flex items-center justify-between">
            <div>
              <h3 className="text-lg font-semibold text-foreground tracking-tight">Guardrail Triggers</h3>
              <p className="text-sm text-muted-foreground mt-0.5">Breakdown of blocked AI payloads by severity level.</p>
            </div>
            <ShieldCheck className="w-5 h-5 text-muted-foreground opacity-50" />
          </div>
          
          <div className="h-[300px] w-full">
            {securityData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={securityData}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={105}
                    paddingAngle={5}
                    dataKey="value"
                    stroke="var(--card)"
                    strokeWidth={3}
                  >
                    {securityData.map((entry, index) => {
                      // Custom semantic colors for Security severity
                      const colorMap: Record<string, string> = {
                        "CRITICAL": "#E63946", // Crimson
                        "WARNING": "#F4A261",  // Amber
                        "UNKNOWN": "#6C5CE7"   // Violet
                      };
                      return <Cell key={`cell-${index}`} fill={colorMap[entry.name] || COLORS[index % COLORS.length]} />;
                    })}
                  </Pie>
                  <RechartsTooltip 
                    contentStyle={{ 
                      backgroundColor: 'var(--card)',
                      borderColor: 'rgba(255, 255, 255, 0.1)',
                      borderRadius: '8px',
                      color: 'var(--foreground)',
                      boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)'
                    }}
                  />
                  <Legend 
                    verticalAlign="bottom" 
                    height={36} 
                    iconType="circle"
                    formatter={(value) => <span className="text-foreground text-sm font-medium ml-1.5">{value}</span>}
                  />
                </PieChart>
              </ResponsiveContainer>
            ) : (
                <div className="h-full flex flex-col space-y-3 items-center justify-center border border-dashed border-border/50 rounded-lg bg-background/50">
                  <ShieldCheck className="w-8 h-8 text-success opacity-50" />
                  <p className="text-muted-foreground text-sm">No security infractions detected.</p>
                </div>
            )}
          </div>
        </div>

      </div>
    </div>
  );
}
