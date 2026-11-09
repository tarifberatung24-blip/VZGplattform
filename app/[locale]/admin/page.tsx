
import React from 'react';
import { 
  Users, 
  CreditCard, 
  Zap, 
  TrendingUp, 
  AlertCircle, 
  ArrowUpRight, 
  ArrowDownRight 
} from 'lucide-react';

async function getAdminMetrics() {
  // In a real implementation, these would be database queries
  // e.g., supabase.from('profiles').select('*', { count: 'exact' })
  return {
    totalUsers: 1240,
    activeSubscriptions: 450,
    mrr: 12500,
    aiRequests: 85000,
    systemHealth: '99.9%',
    failedPayments: 12,
  };
}

export default async function AdminDashboardPage() {
  const metrics = await getAdminMetrics();

  const statCards = [
    { label: 'Total Users', value: metrics.totalUsers, icon: Users, trend: '+12%', trendUp: true },
    { label: 'Active Subs', value: metrics.activeSubscriptions, icon: CreditCard, trend: '+5%', trendUp: true },
    { label: 'MRR', value: `$${metrics.mrr.toLocaleString()}`, icon: TrendingUp, trend: '+8%', trendUp: true },
    { label: 'AI Requests', value: metrics.aiRequests.toLocaleString(), icon: Zap, trend: '+24%', trendUp: true },
  ];

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-3xl font-bold tracking-tight">Command Center</h2>
        <p className="text-muted-foreground">Real-time platform intelligence and operational overview.</p>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((stat) => (
          <div key={stat.label} className="p-6 rounded-xl border bg-card shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <div className="p-2 bg-muted rounded-lg">
                <stat.icon className="w-5 h-5 text-muted-foreground" />
              </div>
              <div className={`flex items-center text-xs font-medium ${stat.trendUp ? 'text-success' : 'text-destructive'}`}>
                {stat.trend}
                {stat.trendUp ? <ArrowUpRight className="w-3 h-3 ml-1" /> : <ArrowDownRight className="w-3 h-3 ml-1" />}
              </div>
            </div>
            <div className="space-y-1">
              <p className="text-sm font-medium text-muted-foreground">{stat.label}</p>
              <p className="text-2xl font-bold">{stat.value}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* System Health Card */}
        <div className="lg:col-span-1 p-6 rounded-xl border bg-card shadow-sm space-y-6">
          <h3 className="font-semibold flex items-center gap-2">
            <Zap className="w-4 h-4 text-primary" />
            System Health
          </h3>
          <div className="space-y-4">
            <div className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
              <span className="text-sm">API Availability</span>
              <span className="text-sm font-bold text-success">{metrics.systemHealth}</span>
            </div>
            <div className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
              <span className="text-sm">Avg. Latency</span>
              <span className="text-sm font-bold">240ms</span>
            </div>
            <div className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
              <span className="text-sm">Error Rate</span>
              <span className="text-sm font-bold text-destructive">0.04%</span>
            </div>
          </div>
        </div>

        {/* Alerts/Incident Card */}
        <div className="lg:col-span-2 p-6 rounded-xl border bg-card shadow-sm space-y-6">
          <h3 className="font-semibold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-destructive" />
            Operational Alerts
          </h3>
          <div className="space-y-3">
            <div className="p-4 rounded-lg border-l-4 border-l-destructive bg-destructive/5 flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-destructive mt-0.5" />
              <div>
                <p className="text-sm font-medium">Payment failure spike detected</p>
                <p className="text-xs text-muted-foreground">12 failed transactions in the last hour for EU customers.</p>
              </div>
            </div>
            <div className="p-4 rounded-lg border-l-4 border-l-yellow-500 bg-yellow-500/5 flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-yellow-500 mt-0.5" />
              <div>
                <p className="text-sm font-medium">Anthropic API Latency increase</p>
                <p className="text-xs text-muted-foreground">Claude 3.5 Sonnet is responding 20% slower than average.</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
