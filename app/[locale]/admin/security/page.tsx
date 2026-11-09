
import React from 'react';
import { verifyAdminRole } from '@/lib/admin-guard';
import { 
  ShieldAlert, 
  Search, 
  Lock, 
  Activity, 
  Eye, 
  Clock 
} from 'lucide-react';

async function getAuditLogs() {
  return [
    { id: 'log_1', user: 'Admin User', action: 'Changed User Role', target: 'Ivan Ivanov', time: '2026-11-09 10:15', severity: 'medium' },
    { id: 'log_2', user: 'System', action: 'API Key Rotated', target: 'OpenAI', time: '2026-11-09 09:00', severity: 'low' },
    { id: 'log_3', user: 'Admin User', action: 'Suspended Account', target: 'John Doe', time: '2026-11-08 15:30', severity: 'high' },
    { id: 'log_4', user: 'System', action: 'Rate Limit Triggered', target: 'User #452', time: '2026-11-08 12:10', severity: 'low' },
  ];
}

export default async function AdminSecurityPage() {
  await verifyAdminRole();
  const logs = await getAuditLogs();

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">Security & Audit Center</h2>
          <p className="text-muted-foreground">Immutable event logs and platform security monitoring.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="p-6 rounded-xl border bg-card shadow-sm space-y-2">
          <p className="text-sm font-medium text-muted-foreground flex items-center gap-2">
            <Lock className="w-4 h-4" /> Auth Events
          </p>
          <p className="text-2xl font-bold">1,240</p>
        </div>
        <div className="p-6 rounded-xl border bg-card shadow-sm space-y-2">
          <p className="text-sm font-medium text-muted-foreground flex items-center gap-2">
            <ShieldAlert className="w-4 h-4" /> Security Incidents
          </p>
          <p className="text-2xl font-bold text-success">0</p>
        </div>
        <div className="p-6 rounded-xl border bg-card shadow-sm space-y-2">
          <p className="text-sm font-medium text-muted-foreground flex items-center gap-2">
            <Activity className="w-4 h-4" /> Audit Log Size
</p>
          <p className="text-2xl font-bold">45.2k events</p>
        </div>
      </div>

      <div className="rounded-xl border bg-card shadow-sm overflow-hidden">
        <div className="p-4 border-b bg-muted/30 flex items-center justify-between">
          <h3 className="font-semibold text-sm">Event Log</h3>
          <div className="relative w-64">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3 h-3 text-muted-foreground" />
            <input 
              type="text" 
              placeholder="Search events..." 
              className="w-full pl-9 pr-4 py-1 text-xs rounded-md border bg-card focus:outline-none focus:ring-1 focus:ring-primary/20"
            />
          </div>
        </div>
        <table className="w-full text-sm text-left">
          <thead className="bg-muted/50 border-b text-muted-foreground font-medium">
            <tr className="text-xs">
              <th className="px-6 py-3">Time</th>
              <th className="px-6 py-3">Administrator</th>
              <th className="px-6 py-3">Action</th>
              <th className="px-6 py-3">Target</th>
              <th className="px-6 py-3">Severity</th>
              <th className="px-6 py-3 text-right">Details</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {logs.map((log) => (
              <tr key={log.id} className="hover:bg-muted/30 transition-colors">
                <td className="px-6 py-4 text-muted-foreground">
                  <div className="flex items-center gap-2">
                    <Clock className="w-3 h-3" /> {log.time}
                  </div>
                </td>
                <td className="px-6 py-4 font-medium">{log.user}</td>
                <td className="px-6 py-4">{log.action}</td>
                <td className="px-6 py-4">{log.target}</td>
                <td className="px-6 py-4">
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                    log.severity === 'high' ? 'bg-destructive/10 text-destructive' : 
                    log.severity === 'medium' ? 'bg-yellow-500/10 text-yellow-600' : 'bg-muted'
                  }`}>
                    {log.severity}
                  </span>
                </td>
                <td className="px-6 py-4 text-right">
                  <button className="p-2 hover:bg-muted rounded-lg transition-colors">
                    <Eye className="w-4 h-4 text-muted-foreground" />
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
