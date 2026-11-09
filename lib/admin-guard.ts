
import { createClient } from '@/lib/supabase/server';
import { redirect } from 'next/navigation';

export async function verifyAdminRole(requiredRole: 'super_admin' | 'platform_admin' = 'platform_admin') {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    redirect('/auth/login');
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .single();

  if (!profile || (profile.role !== 'super_admin' && profile.role !== requiredRole)) {
    // If not admin, redirect to dashboard or a forbidden page
    redirect('/dashboard');
  }

  return profile;
}
