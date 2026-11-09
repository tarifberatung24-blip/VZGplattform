<<<<<<< HEAD
import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { AdminUsersView } from "@/components/admin/users-view"
import { getAdmin } from "@/lib/admin/access"
import { loadAdminUsers } from "@/lib/admin/journey"

export const dynamic = "force-dynamic"
export const metadata: Metadata = { robots: { index: false, follow: false } }

type Props = { params: Promise<{ locale: string }> }

export default async function AdminUsersPage({ params }: Props) {
  const { locale } = await params
  if (locale !== "bg" && locale !== "de") notFound()
  const admin = await getAdmin()
  if (!admin) notFound()
  const { rows, error } = await loadAdminUsers(admin)
  return <AdminUsersView locale={locale} rows={rows} error={error} />
=======

import React from 'react';
import { verifyAdminRole } from '@/lib/admin-guard';
import { 
  Search, 
  Filter, 
  MoreVertical, 
  UserPlus, 
  Mail, 
  Calendar, 
  ShieldCheck, 
  CreditCard 
} from 'lucide-react';

async function getUsers() {
  // Mock data for now; would be a Supabase call:
  // const { data } = await supabase.from('profiles').select('*');
  return [
    { id: '1', name: 'Ivan Ivanov', email: 'ivan@example.bg', role: 'user', plan: 'Premium', joined: '2024-01-15', status: 'Active' },
    { id: '2', name: 'Maria Petrova', email: 'maria@example.bg', role: 'user', plan: 'Free', joined: '2024-02-10', status: 'Active' },
    { id: '3', name: 'Admin User', email: 'admin@horizon.vzg', role: 'platform_admin', plan: 'Enterprise', joined: '2023-12-01', status: 'Active' },
    { id: '4', name: 'John Doe', email: 'john@example.com', role: 'user', plan: 'Horizon One', joined: '2024-03-05', status: 'Suspended' },
  ];
}

export default async function AdminUsersPage() {
  await verifyAdminRole();
  const users = await getUsers();

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">User Management</h2>
          <p className="text-muted-foreground">Manage platform access, roles, and account statuses.</p>
        </div>
        <button className="flex items-center gap-2 px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 transition-opacity">
          <UserPlus className="w-4 h-4" />
          Add User
        </button>
      </div>

      {/* Filters */}
      <div className="flex items-center gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <input 
            type="text" 
            placeholder="Search users by name, email or ID..." 
            className="w-full pl-10 pr-4 py-2 rounded-lg border bg-card text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
          />
        </div>
        <button className="flex items-center gap-2 px-3 py-2 rounded-lg border bg-card text-sm font-medium hover:bg-accent transition-colors">
          <Filter className="w-4 h-4" />
          Filters
        </button>
      </div>

      {/* Users Table */}
      <div className="rounded-xl border bg-card shadow-sm overflow-hidden">
        <table className="w-full text-sm text-left">
          <thead className="bg-muted/50 border-b text-muted-foreground font-medium">
            <tr>
              <th className="px-6 py-3">User</th>
              <th className="px-6 py-3">Role</th>
              <th className="px-6 py-3">Plan</th>
              <th className="px-6 py-3">Joined</th>
              <th className="px-6 py-3">Status</th>
              <th className="px-6 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {users.map((user) => (
              <tr key={user.id} className="hover:bg-muted/30 transition-colors">
                <td className="px-6 py-4">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center text-xs font-bold">
                      {user.name.substring(0, 2).toUpperCase()}
                    </div>
                    <div>
                      <p className="font-medium">{user.name}</p>
                      <p className="text-xs text-muted-foreground flex items-center gap-1">
                        <Mail className="w-3 h-3" /> {user.email}
                      </p>
                    </div>
                  </div>
                </td>
                <td className="px-6 py-4">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="w-3 h-3 text-muted-foreground" />
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                      user.role === 'user' ? 'bg-muted' : 'bg-primary/10 text-primary'
                    }`}>
                      {user.role}
                    </span>
                  </div>
                </td>
                <td className="px-6 py-4">
                  <div className="flex items-center gap-2">
                    <CreditCard className="w-3 h-3 text-muted-foreground" />
                    <span>{user.plan}</span>
                  </div>
                </td>
                <td className="px-6 py-4 text-muted-foreground">
                  <div className="flex items-center gap-2">
                    <Calendar className="w-3 h-3" /> {user.joined}
                  </div>
                </td>
                <td className="px-6 py-4">
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                    user.status === 'Active' ? 'bg-success/10 text-success' : 'bg-destructive/10 text-destructive'
                  }`}>
                    {user.status}
                  </span>
                </td>
                <td className="px-6 py-4 text-right">
                  <button className="p-2 hover:bg-muted rounded-lg transition-colors">
                    <MoreVertical className="w-4 h-4 text-muted-foreground" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
>>>>>>> cursor/anspruch-eligibility-engine
}
