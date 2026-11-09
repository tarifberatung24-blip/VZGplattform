
import React from 'react';
import { verifyAdminRole } from '@/lib/admin-guard';
import { 
  FileText, 
  Search, 
  Filter, 
  MoreVertical, 
  Clock, 
  CheckCircle2, 
  AlertCircle,
  Archive
} from 'lucide-react';
import { completeCaseAction } from '@/app/actions/admin/cases';

async function getCases() {
  return [
    { id: 'case_1', user: 'Ivan Ivanov', subject: 'Kindergeld Application', status: 'Processing', priority: 'Medium', created: '2026-11-05' },
    { id: 'case_2', user: 'Maria Petrova', subject: 'Tax Return 2025', status: 'Review', priority: 'High', created: '2026-11-07' },
    { id: 'case_3', user: 'Admin User', subject: 'Residence Permit', status: 'Completed', priority: 'Low', created: '2026-10-20' },
    { id: 'case_4', user: 'John Doe', subject: 'Health Insurance Change', status: 'Error', priority: 'Medium', created: '2026-11-08' },
  ];
}

export default async function AdminCasesPage() {
  await verifyAdminRole();
  const cases = await getCases();

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">Cases & Document Management</h2>
          <p className="text-muted-foreground">Overview of all active processing workflows and document extractions.</p>
        </div>
      </div>

      <div className="flex items-center gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <input 
            type="text" 
            placeholder="Search cases by ID, user or subject..." 
            className="w-full pl-10 pr-4 py-2 rounded-lg border bg-card text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
          />
        </div>
        <button className="flex items-center gap-2 px-3 py-2 rounded-lg border bg-card text-sm font-medium hover:bg-accent transition-colors">
          <Filter className="w-4 h-4" />
          Filter Status
        </button>
      </div>

      <div className="rounded-xl border bg-card shadow-sm overflow-hidden">
        <table className="w-full text-sm text-left">
          <thead className="bg-muted/50 border-b text-muted-foreground font-medium">
                      <tr className="text-xs">
                        <th className="px-6 py-3">Case ID</th>
                        <th className="px-6 py-3">User</th>
                        <th className="px-6 py-3">Subject</th>
                        <th className="px-6 py-3">Horizon Status</th>
                        <th className="px-6 py-3">Priority</th>
                        <th className="px-6 py-3">Created</th>
                        <th className="px-6 py-3 text-right">Actions</th>
                      </tr>
                    </thead>
          <tbody className="divide-y">
            {cases.map((c) => (
              <tr key={c.id} className="hover:bg-muted/30 transition-colors">
                <td className="px-6 py-4 font-mono text-xs text-muted-foreground">{c.id}</td>
                <td className="px-6 py-4 font-medium">{c.user}</td>
                <td className="px-6 py-4">{c.subject}</td>
                <td className="px-6 py-4">
                  <div className="flex items-center gap-1.5">
                    {c.status === 'Completed' && <CheckCircle2 className="w-3 h-3 text-success" />}
                    {c.status === 'Error' && <AlertCircle className="w-3 h-3 text-destructive" />}
                    {c.status === 'Processing' && <Clock className="w-3 h-3 text-yellow-500" />}
                    <span className={`text-xs font-medium ${
                      c.status === 'Completed' ? 'text-success' : 
                      c.status === 'Error' ? 'text-destructive' : 'text-muted-foreground'
                    }`}>
                      {c.status}
                    </span>
                  </div>
                </td>
                <td className="px-6 py-4">
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                    c.priority === 'High' ? 'bg-destructive/10 text-destructive' : 
                    c.priority === 'Medium' ? 'bg-yellow-500/10 text-yellow-600' : 'bg-muted'
                  }`}>
                    {c.priority}
                  </span>
                </td>
                <td className="px-6 py-4 text-muted-foreground">{c.created}</td>
                <td className="px-6 py-4 text-right">
                  <div className="flex justify-end gap-2">
                    {c.status !== 'completed' && (
                      <form action={async (formData) => { 'use server'; await completeCaseAction(c.id); }}>
                        <button type="submit" className="p-2 hover:bg-success/10 hover:text-success rounded-lg transition-colors text-muted-foreground" title="Archive Case">
                          <Archive className="w-4 h-4" />
                        </button>
                      </form>
                    )}
                    <button className="p-2 hover:bg-muted rounded-lg transition-colors">
                      <MoreVertical className="w-4 h-4 text-muted-foreground" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
