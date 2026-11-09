
import React from 'react';
import { verifyAdminRole } from '@/lib/admin-guard';
import { 
  Globe, 
  Plus, 
  Settings, 
  Eye, 
  CheckCircle2, 
  Clock 
} from 'lucide-react';

async function getServices() {
  return [
    { id: 's1', name: 'Wohnsitzanmeldung', category: 'Admin', status: 'Active', reqDocs: 3, processingTime: '3-5 days' },
    { id: 's2', name: 'Abmeldung / Ummeldung', category: 'Admin', status: 'Active', reqDocs: 2, processingTime: '2-4 days' },
    { id: 's3', name: 'Steuererklärung', category: 'Financial', status: 'Active', reqDocs: 8, processingTime: '14-30 days' },
    { id: 's4', name: 'Krankenkassenwechsel', category: 'Financial', status: 'Maintenance', reqDocs: 2, processingTime: '7-10 days' },
    { id: 's5', name: 'Gewerbeanmeldung', category: 'Business', status: 'Active', reqDocs: 4, processingTime: '5-7 days' },
  ];
}

export default async function AdminServicesPage() {
  await verifyAdminRole();
  const services = await getServices();

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">Service Center Admin</h2>
          <p className="text-muted-foreground">Manage the public service catalog, requirements, and availability.</p>
        </div>
        <button className="flex items-center gap-2 px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 transition-opacity">
          <Plus className="w-4 h-4" />
          Add New Service
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {services.map((service) => (
          <div key={service.id} className="p-6 rounded-xl border bg-card shadow-sm space-y-4 hover:border-primary/50 transition-colors">
            <div className="flex items-start justify-between">
              <div className="p-2 bg-muted rounded-lg text-muted-foreground">
                <Globe className="w-5 h-5" />
              </div>
              <div className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                service.status === 'Active' ? 'bg-success/10 text-success' : 'bg-yellow-500/10 text-yellow-600'
              }`}>
                {service.status}
              </div>
            </div>
            <div>
              <h3 className="font-bold text-lg">{service.name}</h3>
              <p className="text-xs text-muted-foreground">{service.category}</p>
            </div>
            <div className="grid grid-cols-2 gap-4 pt-4 border-t">
              <div className="space-y-1">
                <p className="text-[10px] text-muted-foreground uppercase font-bold">Required Docs</p>
                <p className="text-sm font-medium flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3" /> {service.reqDocs}
                </p>
              </div>
              <div className="space-y-1">
                <p className="text-[10px] text-muted-foreground uppercase font-bold">Avg. Time</p>
                <p className="text-sm font-medium flex items-center gap-1">
                  <Clock className="w-3 h-3" /> {service.processingTime}
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 pt-4">
              <button className="p-2 rounded-lg hover:bg-muted transition-colors" title="Preview">
                <Eye className="w-4 h-4 text-muted-foreground" />
              </button>
              <button className="p-2 rounded-lg hover:bg-muted transition-colors" title="Configure">
                <Settings className="w-4 h-4 text-muted-foreground" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
