"use client";

import React from 'react';
import { TelemetryData } from '@/app/admin-dashboard/ai-management/page';
import { 
  PieChart, 
  Pie, 
  Cell, 
  ResponsiveContainer, 
  Tooltip as RechartsTooltip,
  Legend
} from 'recharts';
import { Activity, Zap, ShieldAlert, DollarSign, BrainCircuit } from 'lucide-react';

export function TelemetryCharts({ data }: { data: TelemetryData }) {
  const { overview, intents } = data;

  // Transform intent mapping into a structured array for Recharts
  const pieData = Object.entries(intents).map(([name, value]) => ({
    name: name.replace('_agent', '').replace('_', ' ').toUpperCase(),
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
            <p className="text-xs text-muted-foreground mt-1">SLA Target &lt; 800ms</p>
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
        
        {/* Extensibility Area for future charts */}
        <div className="col-span-1 border border-border/40 bg-background/30 rounded-xl p-6 border-dashed flex items-center justify-center">
            <div className="text-center text-muted-foreground max-w-sm">
                <div className="w-12 h-12 bg-muted rounded-full flex items-center justify-center mx-auto mb-4 border border-border/50">
                  <Activity className="w-5 h-5 opacity-40" />
                </div>
                <p className="text-sm font-semibold text-foreground tracking-tight">Time-Series Aggregations Unlocked</p>
                <p className="text-xs text-muted-foreground mt-2 leading-relaxed">
                  Design capacity reserved. Connect the Time-Scale DB to stream historical latency graphs, token density maps, and model execution times here.
                </p>
            </div>
        </div>

      </div>
    </div>
  );
}
