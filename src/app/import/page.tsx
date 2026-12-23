import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import SetupNotice from "@/components/SetupNotice";
import ImportClient from "@/components/ImportClient";

export const dynamic = "force-dynamic";
export const preferredRegion = "icn1";

export default async function ImportPage() {
  const supabase = await createClient();
  if (!supabase) return <SetupNotice />;

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/import");

  return <ImportClient userId={user.id} />;
}
