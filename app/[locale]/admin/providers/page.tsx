
import React from 'react';
import { verifyAdminRole } from '@/lib/admin-guard';
import { 
  Cpu, 
  CheckCircle2, 
  AlertTriangle, 
  Key, 
  RefreshCw, 
  Shield 
} from 'lucide-react';

async function getProviders() {
  return [
    { name: 'OpenAI', status: 'Online', latency: '120ms', modelCount: 12, auth: 'API Key', health: 'Healthy' },
    { name: 'Anthropic', status: 'Online', latency: '310ms', modelCount: 4, auth: 'API Key', health: 'Degraded' },
    { name: 'OpenRouter', status: 'Online', latency: '450ms', modelCount: 100+, auth: 'API Key', health: 'Healthy' },
    { name: 'Ollama', status: 'Offline', latency: 'N/A', modelCount: 5, auth: 'Local', health: 'Critical' },
  ];
}

export default async function AdminProvidersPage() {
  await verifyAdminRole();
  const providers = await getProviders();

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">AI Provider Registry</h2>
          <p className="text-muted-foreground">Manage API credentials and connectivity for all AI backends.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {providers.map((provider) => (
          <div key={provider.name} className="p-6 rounded-xl border bg-card shadow-sm space-y-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-muted rounded-lg">
                  <Cpu className="w-5 h-5 text-muted-foreground" />
                </div>
                <h3 className="font-bold text-lg">{provider.name}</h3>
              </div>
              <div className={`flex items-center gap-1 px-2 py-1 rounded-full text-[10px] font-bold uppercase ${
                provider.status === 'Online' ? 'bg-success/10 text-success' : 'bg-destructive/10 text-destructive'
              }`}>
                {provider.status === 'Online' ? <CheckCircle2 className="w-3 h-3" /> : <AlertTriangle className="w-3 h-3" />}
                {provider.status}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 py-4 border-y">
              <div className="space-y-1">
                <p className="text-[10px] text-muted-foreground uppercase font-bold">Latency</p>
                <p className="text-sm font-medium">{provider.latency}</p>
              </div>
              <div className="space-y-1">
                <p className="text-[10px] text-muted-foreground uppercase font-bold">Models</p>
                <p className="text-sm font-medium">{provider.modelCount}</p>
              </div>
              <div className="space-y-1">
                <p className="text-[10px] text-muted-foreground uppercase font-bold">Auth Method</p>
                <p className="text-sm font-medium flex items-center gap-1">
                  <Key className="w-3 h-3" /> {provider.auth}
                </p>
              </div>
              <div className="space-y-1">
                <p className="text-[10px] text-muted-foreground uppercase font-bold">Health Status</p>
                <p className={`text-sm font-medium ${
                  provider.health === 'Healthy' ? 'text-success' : 'text-yellow-500'
                }`}>{provider.health}</p>
              </div>
            </div>

            <div className="flex items-center justify-between gap-3">
              <button className="flex-1 flex items-center justify-center gap-2 px-3 py-2 rounded-lg border bg-card text-xs font-medium hover:bg-accent transition-colors">
                <RefreshCw className="w-3 h-3" />
                Test Connection
              </button>
              <button className="flex-1 flex items-center justify-center gap-2 px-3 py-2 rounded-lg border bg-card text-xs font-medium hover:bg-accent transition-colors">
                <Shield className="w-3 h-3" />
                Rotate Key
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
