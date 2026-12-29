import { redirect } from "next/navigation";
import { currentUser } from "../../lib/auth";
import { membership, remaining } from "../../lib/membership";
import { findJob } from "../../lib/catalog";
import { vertexConfig } from "../../lib/vertex";
import { Studio } from "../../components/Studio";
export const metadata = { title: "Resume studio | Fintech Jobs", robots: { index: false } };
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ job?: string; auto?: string }>;
}) {
  const user = await currentUser();
  if (!user) redirect("/signin");
  const query = await searchParams;
  const job = typeof query.job === "string" ? findJob(query.job) : undefined;
  const plan = membership(user.id);
  return (
    <Studio
      id={user.id}
      name={user.name}
      email={user.email}
      auto={query.auto === "1"}
      unavailable={!!query.job && !job}
      job={
        job
          ? {
              id: job.id,
              title: job.title,
              description: job.description,
              skills: job.skills.replace(/\bgo\b/gi, "golang"),
              url: job.url,
              company: job.company,
            }
          : undefined
      }
      ai={!!(plan && job?.description?.trim() && vertexConfig())}
      tier={plan?.tier}
      until={plan?.until}
      billing={!!plan?.subscription}
      count={plan ? remaining(user.id, plan.tier) : 0}
    />
  );
}
