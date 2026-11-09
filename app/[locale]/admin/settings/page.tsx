
import React from 'react';
import { verifyAdminRole } from '@/lib/admin-guard';
import { 
  Settings, 
  Globe, 
  Lock, 
  Bell, 
  Zap, 
  CheckCircle2 
} from 'lucide-react';

export default async function AdminSettingsPage() {
  await verifyAdminRole();

  const settingsSections = [
    { 
      title: 'General Platform', 
      icon: Globe, 
      fields: [
        { label: 'Platform Name', value: 'HORIZON by VZG', type: 'text' },
        { label: 'Maintenance Mode', value: 'Disabled', type: 'toggle' },
        { label: 'Registration Open', value: 'Enabled', type: 'toggle' },
      ] 
    },
    { 
      title: 'Security Policies', 
      icon: Lock, 
      fields: [
        { label: 'Require MFA for Admins', value: 'Enabled', type: 'toggle' },
        { label: 'Session Timeout (mins)', value: '60', type: 'number' },
        { label: 'API Rate Limit (req/min)', value: '1000', type: 'number' },
      ] 
    },
    { 
      title: 'AI Defaults', 
      icon: Zap, 
      fields: [
        { label: 'Default Model', value: 'Claude 3.5 Sonnet', type: 'select' },
        { label: 'Max Tokens per Request', value: '4096', type: 'number' },
        { label: 'Cross-Provider Fallback', value: 'Disabled', type: 'toggle' },
      ] 
    },
    { 
      title: 'Notifications', 
      icon: Bell, 
      fields: [
        { label: 'Email Alerts for Failed Payments', value: 'Enabled', type: 'toggle' },
        { label: 'System Health Notifications', value: 'Enabled', type: 'toggle' },
      ] 
    },
  ];

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">Platform Settings</h2>
          <p className="text-muted-foreground">Central configuration for the HORIZON ecosystem.</p>
        </div>
        <button className="flex items-center gap-2 px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 transition-opacity">
          <CheckCircle2 className="w-4 h-4" />
          Save Changes
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {settingsSections.map((section) => (
          <div key={section.title} className="p-6 rounded-xl border bg-card shadow-sm space-y-6">
            <div className="flex items-center gap-3 mb-4">
              <div className="p-2 bg-muted rounded-lg">
                <section.icon className="w-5 h-5 text-muted-foreground" />
              </div>
              <h3 className="font-bold text-lg">{section.title}</h3>
            </div>
            <div className="space-y-4">
              {section.fields.map((field) => (
                <div key={field.label} className="flex items-center justify-between py-2 border-b border-border/50 last:border-0">
                  <span className="text-sm font-medium text-muted-foreground">{field.label}</span>
                  {field.type === 'toggle' ? (
                    <div className="w-10 h-5 bg-primary/20 rounded-full relative cursor-pointer">
                      <div className="absolute right-1 top-1 w-3 h-3 bg-primary rounded-full" />
                    </div>
                  ) : (
                    <span className="text-sm font-bold">{field.value}</span>
                  )}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
