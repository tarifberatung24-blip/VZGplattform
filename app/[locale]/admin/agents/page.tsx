
import React from 'react';
import { verifyAdminRole } from '@/lib/admin-guard';
import { 
  Bot, 
  Cpu, 
  Zap, 
  Activity, 
  Settings, 
  Search, 
  Plus 
} from 'lucide-react';

async function getAgents() {
  return [
    { id: 'ag_1', name: 'Anmeldung Assistant', category: 'Administrative', model: 'Claude 3.5 Sonnet', status: 'Active', requests: 12400, errorRate: '0.2%' },
    { id: 'ag_2', name: 'Financial Assistant', category: 'Financial', model: 'GPT-4o', status: 'Active', requests: 8900, errorRate: '0.5%' },
    { id: 'ag_3', name: 'Document Intelligence', category: 'Document', model: 'Claude 3 Opus', status: 'Active', requests: 4500, errorRate: '1.1%' },
    { id: 'ag_4', name: 'HORIZON SENTINEL', category: 'Business', model: 'GPT-4o', status: 'Inactive', requests: 0, errorRate: '0%' },
  ];
}

export default async function AdminAgentsPage() {
  await verifyAdminRole();
  const agents = await getAgents();

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">AI Agent Control Center</h2>
          <p className="text-muted-foreground">Configure, monitor, and manage the AI specialists of HORIZON.</p>
        </div>
        <button className="flex items-center gap-2 px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 transition-opacity">
          <Plus className="w-4 h-4" />
          Register New Agent
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {agents.map((agent) => (
          <div key={agent.id} className="p-6 rounded-xl border bg-card shadow-sm space-y-4 hover:border-primary/50 transition-colors group">
            <div className="flex items-start justify-between">
              <div className="p-2 bg-primary/10 rounded-lg text-primary">
                <Bot className="w-5 h-5" />
              </div>
              <div className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                agent.status === 'Active' ? 'bg-success/10 text-success' : 'bg-muted text-muted-foreground'
              }`}>
                {agent.status}
              </div>
            </div>
            <div>
              <h3 className="font-bold text-lg">{agent.name}</h3>
              <p className="text-xs text-muted-foreground">{agent.category}</p>
            </div>
            <div className="grid grid-cols-2 gap-4 pt-4 border-t">
              <div className="space-y-1">
                <p className="text-[10px] text-muted-foreground uppercase font-bold">Model</p>
                <p className="text-sm flex items-center gap-1">
                  <Cpu className="w-3 h-3" /> {agent.model}
                </p>
              </div>
              <div className="space-y-1">
                <p className="text-[10px] text-muted-foreground uppercase font-bold">Requests</p>
                <p className="text-sm flex items-center gap-1">
                  <Zap className="w-3 h-3" /> {agent.requests.toLocaleString()}
                </p>
              </div>
            </div>
            <div className="flex items-center justify-between pt-4">
              <div className="flex items-center gap-1 text-xs text-muted-foreground">
                <Activity className="w-3 h-3" />
                Error: {agent.errorRate}
              </div>
              <button className="p-2 rounded-lg hover:bg-muted transition-colors">
                <Settings className="w-4 h-4 text-muted-foreground" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
