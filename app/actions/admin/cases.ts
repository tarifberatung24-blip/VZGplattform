
"use server"

import { createClient } from '@/lib/supabase/server';
import { revalidatePath } from 'next/cache';

export async function completeCaseAction(caseId: string) {
  const supabase = await createClient();
  
  // We call the API route that implements CaseEngineRepository.applyAction
  // This ensures the logic remains central and audited.
  const response = await fetch(`${process.env.NEXT_PUBLIC_SITE_URL}/api/office/cases/${caseId}/workflow`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'complete' }),
  });

  if (response.status === 200) {
    revalidatePath('/admin/cases');
    return { success: true, message: 'Case completed and archived successfully.' };
  }

  if (response.status === 409) {
    return { success: false, message: 'Conflict: Case is already in a final state.' };
  }

  if (response.status === 404) {
    return { success: false, message: 'Case not found or unauthorized.' };
  }

  return { success: false, message: 'An unexpected error occurred.' };
}
