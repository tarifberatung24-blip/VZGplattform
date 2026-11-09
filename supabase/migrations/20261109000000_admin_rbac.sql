
-- Enable roles for the platform
CREATE TYPE user_role AS ENUM ('super_admin', 'platform_admin', 'support_admin', 'finance_admin', 'ai_ops_admin', 'auditor', 'user');

-- Add role to profiles table (assuming it exists based on typical Supabase patterns)
-- If profiles doesn't exist, we create it or add to a generic table.
-- Based on audit, they have a profile-related migration.
ALTER TABLE public.profiles 
ADD COLUMN IF NOT EXISTS role user_role DEFAULT 'user';

-- RLS Policy: Only admins can access admin-related tables or functions
-- (This is a general pattern; specific tables will have their own policies)
CREATE POLICY "Admin full access" ON public.profiles 
FOR ALL TO authenticated 
USING ( (SELECT role FROM public.profiles WHERE id = auth.uid()) = 'super_admin' );
