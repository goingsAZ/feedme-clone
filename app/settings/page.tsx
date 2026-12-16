import { redirect } from "next/navigation";

import { createClient } from "@/lib/supabase/server";
import { ProfileForm } from "@/components/profile-form";

export default async function SettingsPage() {
  const supabase = await createClient();
  // Authorize from the server-verified user, not from client state.
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) redirect("/auth/login?next=/settings");

  const { data: profile } = await supabase
    .from("profiles")
    .select("email, display_name")
    .eq("id", userData.user.id)
    .single();

  return (
    <main className="mx-auto flex w-full max-w-180 flex-1 flex-col gap-6 px-4 py-4 text-sm break-keep">
      <ProfileForm
        email={profile?.email ?? userData.user.email ?? ""}
        displayName={profile?.display_name ?? ""}
        userId={userData.user.id}
      />
    </main>
  );
}
