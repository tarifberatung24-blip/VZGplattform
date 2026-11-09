
import React from 'react';
import { verifyAdminRole } from '@/lib/admin-guard';
import { 
  CreditCard, 
  TrendingUp, 
  RefreshCw, 
  CheckCircle2, 
  XCircle 
} from 'lucide-react';

async function getSubscriptions() {
  // Real implementation would fetch from Supabase/Stripe
  return [
    { id: 'sub_1', user: 'Ivan Ivanov', plan: 'Premium', status: 'Active', nextBilling: '2026-12-15', amount: '29.99', currency: 'EUR' },
    { id: 'sub_2', user: 'Maria Petrova', plan: 'Free', status: 'Active', nextBilling: 'N/A', amount: '0.00', currency: 'EUR' },
    { id: 'sub_3', user: 'Admin User', plan: 'Enterprise', status: 'Active', nextBilling: '2027-01-01', amount: '199.99', currency: 'EUR' },
    { id: 'sub_4', user: 'John Doe', plan: 'Horizon One', status: 'Past Due', nextBilling: '2026-11-01', amount: '14.99', currency: 'EUR' },
  ];
}

export default async function AdminSubscriptionsPage() {
  await verifyAdminRole();
  const subs = await getSubscriptions();

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">Subscription & Access Manager</h2>
          <p className="text-muted-foreground">Manage plan entitlements, billing cycles, and manual grants.</p>
        </div>
        <button className="flex items-center gap-2 px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 transition-opacity">
          <TrendingUp className="w-4 h-4" />
          Create Custom Plan
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="p-6 rounded-xl border bg-card shadow-sm space-y-2">
          <p className="text-sm font-medium text-muted-foreground flex items-center gap-2">
            <CreditCard className="w-4 h-4" /> Active Subscriptions
          </p>
          <p className="text-2xl font-bold">450</p>
        </div>
        <div className="p-6 rounded-xl border bg-card shadow-sm space-y-2">
          <p className="text-sm font-medium text-muted-foreground flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4" /> Successful Payments (Last 30d)
          </p>
          <p className="text-2xl font-bold">412</p>
        </div>
        <div className="p-6 rounded-xl border bg-card shadow-sm space-y-2">
          <p className="text-sm font-medium text-muted-foreground flex items-center gap-2">
            <XCircle className="w-4 h-4 text-destructive" /> Failed Payments
          </p>
          <p className="text-2xl font-bold text-destructive">38</p>
        </div>
      </div>

      <div className="rounded-xl border bg-card shadow-sm overflow-hidden">
        <table className="w-full text-sm text-left">
          <thead className="bg-muted/50 border-b text-muted-foreground font-medium">
            <tr className="text-xs">
              <th className="px-6 py-3">Customer</th>
              <th className="px-6 py-3">Plan</th>
              <th className="px-6 py-3">Status</th>
              <th className="px-6 py-3">Next Billing</th>
              <th className="px-6 py-3">Amount</th>
              <th className="px-6 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {subs.map((sub) => (
              <tr key={sub.id} className="hover:bg-muted/30 transition-colors">
                <td className="px-6 py-4 font-medium">{sub.user}</td>
                <td className="px-6 py-4">{sub.plan}</td>
                <td className="px-6 py-4">
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                    sub.status === 'Active' ? 'bg-success/10 text-success' : 'bg-destructive/10 text-destructive'
                  }`}>
                    {sub.status}
                  </span>
                </td>
                <td className="px-6 py-4 text-muted-foreground">{sub.nextBilling}</td>
                <td className="px-6 py-4">{sub.amount} {sub.currency}</td>
                <td className="px-6 py-4 text-right">
                  <button className="flex items-center gap-1 px-2 py-1 rounded-md border bg-card text-xs hover:bg-accent transition-colors">
                    <RefreshCw className="w-3 h-3" />
                    Sync
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
