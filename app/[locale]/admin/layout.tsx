
import React from 'react';
import Link from 'next/link';
import { verifyAdminRole } from '@/lib/admin-guard';
import { 
  LayoutDashboard, 
  Users, 
  CreditCard, 
  Bot, 
  Cpu, 
  BarChart3, 
  Settings, 
  ShieldAlert, 
  FileText, 
  Globe, 
  Bell 
} from 'lucide-react';

export default async function AdminLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  
  // Verify admin access
  await verifyAdminRole();

  const navItems = [
    { name: 'Command Center', icon: LayoutDashboard, href: `/${locale}/admin` },
    { name: 'User Management', icon: Users, href: `/${locale}/admin/users` },
    { name: 'Subscriptions', icon: CreditCard, href: `/${locale}/admin/subscriptions` },
    { name: 'AI Agents', icon: Bot, href: `/${locale}/admin/agents` },
    { name: 'AI Providers', icon: Cpu, href: `/${locale}/admin/providers` },
    { name: 'AI Usage', icon: BarChart3, href: `/${locale}/admin/usage` },
    { name: 'Service Center', icon: Globe, href: `/${locale}/admin/services` },
    { name: 'Cases & Docs', icon: FileText, href: `/${locale}/admin/cases` },
    { name: 'Security & Audit', icon: ShieldAlert, href: `/${locale}/admin/security` },
    { name: 'Settings', icon: Settings, href: `/${locale}/admin/settings` },
  ];

  return (
    <div className="flex h-screen bg-background text-foreground">
      {/* Sidebar */}
      <aside className="w-64 border-r bg-card flex flex-col">
        <div className="p-6 flex items-center gap-3 border-b">
          <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center text-primary-foreground font-bold">H</div>
          <span className="font-semibold text-lg tracking-tight">HORIZON ADMIN</span>
        </div>
        
        <nav className="flex-1 overflow-y-auto p-4 space-y-1">
          {navItems.map((item) => (
            <Link 
              key={item.name} 
              href={item.href}
              className="flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors hover:bg-accent hover:text-accent-foreground group"
            >
              <item.icon className="w-4 h-4 text-muted-foreground group-hover:text-foreground" />
              {item.name}
            </Link>
          ))}
        </nav>

        <div className="p-4 border-t">
          <div className="flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium opacity-70">
            <Bell className="w-4 h-4" />
            <span>Notifications</span>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto relative">
        <header className="h-16 border-b bg-card/50 backdrop-blur-md sticky top-0 z-10 flex items-center justify-between px-8">
          <h1 className="text-sm font-medium text-muted-foreground">
            Admin / {navItems.find(i => i.href.includes('/admin'))?.name || 'Dashboard'}
          </h1>
          <div className="flex items-center gap-4">
            <div className="text-xs font-medium px-2 py-1 rounded bg-success/10 text-success border border-success/20">
              System Healthy
            </div>
            <div className="w-8 h-8 rounded-full bg-muted border border-border" />
          </div>
        </header>
        <div className="p-8">
          {children}
        </div>
      </main>
    </div>
  );
}
