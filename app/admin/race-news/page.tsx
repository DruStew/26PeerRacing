import { CopyEmailsButton } from "@/components/admin/CopyEmailsButton";
import { requireAdmin } from "@/lib/admin/require-admin";
import { createServiceRoleSupabaseClient } from "@/lib/supabase/service-role";

export const dynamic = "force-dynamic";

type Signup = { email: string; created_at: string };

const PAGE = 1000;

async function loadSignups(): Promise<Signup[]> {
  const service = createServiceRoleSupabaseClient();
  if (!service) throw new Error("Service role is not configured.");
  const all: Signup[] = [];
  for (;;) {
    const { data, error } = await service
      .from("race_news_signups")
      .select("email,created_at")
      .order("created_at", { ascending: false })
      .order("id")
      .range(all.length, all.length + PAGE - 1);
    if (error) throw new Error(error.message);
    all.push(...((data ?? []) as Signup[]));
    if (!data || data.length < PAGE) return all;
  }
}

export default async function AdminRaceNewsPage() {
  await requireAdmin("/admin/race-news");
  const signups = await loadSignups();

  return (
    <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-12">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#1E3A5F]/60">Admin</p>
      <h1 className="font-display mt-2 text-3xl font-bold tracking-tight text-[#1E3A5F] sm:text-4xl">
        Race news list
      </h1>
      <p className="mt-3 max-w-2xl text-pretty text-[#1E3A5F]/75">
        People who left their email on the home page to hear when the first race is set.
      </p>

      <div className="mt-8 flex flex-wrap items-center gap-4">
        <p className="font-display text-2xl font-bold text-[#1E3A5F]">
          {signups.length.toLocaleString("en-US")} {signups.length === 1 ? "person" : "people"}
        </p>
        {signups.length > 0 ? <CopyEmailsButton emails={signups.map((s) => s.email)} /> : null}
      </div>

      {signups.length === 0 ? (
        <p className="mt-6 text-sm text-[#1E3A5F]/65">No sign-ups yet.</p>
      ) : (
        <ul className="mt-6 divide-y divide-[#1E3A5F]/10 rounded-xl border border-[#1E3A5F]/10">
          {signups.map((s) => (
            <li key={s.email} className="flex flex-wrap justify-between gap-x-6 gap-y-1 px-4 py-3 text-sm">
              <span className="min-w-0 break-all font-medium text-[#1E3A5F]">{s.email}</span>
              <span className="text-[#1E3A5F]/65">
                {new Date(s.created_at).toLocaleDateString("en-US", {
                  month: "short",
                  day: "numeric",
                  year: "numeric",
                  timeZone: "America/Chicago",
                })}
              </span>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
