
import React from 'react';
import { verifyAdminRole } from '@/lib/admin-guard';
import { 
  BarChart3, 
  TrendingUp, 
  Zap, 
  DollarSign, 
  Calendar 
} from 'lucide-react';

async function getUsageData() {
  return {
    totalTokens: 150000000,
    estCost: 420.50,
    peakUsage: 'Oct 12, 2026',
    topModel: 'Claude 3.5 Sonnet',
    dailyTrend: [
      { date: 'Oct 1', tokens: 400000 },
      { date: 'Oct 2', tokens: 450000 },
      { date: 'Oct 3', tokens: 300000 },
      { date: 'Oct 4', tokens: 600000 },
      { date: 'Oct 5', tokens: 500000 },
    ],
  };
}

export default async function AdminUsagePage() {
  await verifyAdminRole();
  const data = await getUsageData();

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">AI Usage & Cost Analytics</h2>
          <p className="text-muted-foreground">Observability into token consumption and infrastructure expenditure.</p>
        </div>
        <div className="flex items-center gap-3">
          <button className="flex items-center gap-2 px-3 py-2 rounded-lg border bg-card text-sm font-medium hover:bg-accent transition-colors">
            <Calendar className="w-4 h-4" />
            Last 30 Days
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="p-6 rounded-xl border bg-card shadow-sm space-y-2">
          <p className="text-sm font-medium text-muted-foreground flex items-center gap-2">
            <Zap className="w-4 h-4" /> Total Tokens
          </p>
          <p className="text-2xl font-bold">{data.totalTokens.toLocaleString()}</p>
          <p className="text-xs text-success font-medium flex items-center gap-1">
            <TrendingUp className="w-3 h-3" /> +14% from last month
          </p>
        </div>
        <div className="p-6 rounded-xl border bg-card shadow-sm space-y-2">
          <p className="text-sm font-medium text-muted-foreground flex items-center gap-2">
            <DollarSign className="w-4 h-4" /> Estimated Cost
          </p>
          <p className="text-2xl font-bold">${data.estCost.toFixed(2)}</p>
          <p className="text-xs text-muted-foreground font-medium">Based on current provider pricing</p>
        </div>
        <div className="p-6 rounded-xl border bg-card shadow-sm space-y-2">
          <p className="text-sm font-medium text-muted-foreground flex items-center gap-2">
            <BarChart3 className="w-4 h-4" /> Primary Model
          </p>
          <p className="text-2xl font-bold">{data.topModel}</p>
          <p className="text-xs text-muted-foreground font-medium">Handles 62% of all traffic</p>
        </div>
      </div>

      <div className="p-8 rounded-xl border bg-card shadow-sm space-y-6">
        <h3 className="font-semibold">Token Consumption Trend</h3>
        <div className="h-64 w-full bg-muted/30 rounded-lg flex items-end justify-between px-4 pb-4 gap-2">
          {data.dailyTrend.map((day) => (
            <div key={day.date} className="flex-1 flex flex-col items-center gap-2 group">
              <div 
                className="w-full bg-primary rounded-t-sm transition-all group-hover:bg-primary/80" 
                style={{ height: `${(day.tokens / 600000) * 100}%` }}
              />
              <span className="text-[10px] text-muted-foreground">{day.date}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
