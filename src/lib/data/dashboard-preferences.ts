import "server-only";
import { createClient } from "@/lib/supabase/server";

export async function getDashboardLayout(userId: string): Promise<unknown> {
  const supabase = await createClient();
  const { data } = await supabase.from("dashboard_preferences").select("layout").eq("user_id", userId).maybeSingle();
  return data?.layout;
}
