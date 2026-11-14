import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"

export async function DELETE() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ code: "AUTHENTICATION_REQUIRED" }, { status: 401 })

  const { error } = await supabase
    .from("user_email_connections")
    .delete()
    .eq("user_id", user.id)
    .eq("provider", "google")

  if (error) return NextResponse.json({ code: "EMAIL_DISCONNECT_FAILED" }, { status: 503 })
  return NextResponse.json({ status: "disconnected" })
}
