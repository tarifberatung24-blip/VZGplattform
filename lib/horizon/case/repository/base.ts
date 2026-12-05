import type { SupabaseClient } from "@supabase/supabase-js"
import type { Database } from "@/lib/office/supabase/database"

export class RepositoryCore {
  constructor(protected readonly client: SupabaseClient<Database>, protected readonly userId: string) {}
}
