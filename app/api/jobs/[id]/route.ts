import { hiringScore, profiles } from "../../../../lib/companies";
import { findJob, hiringStats } from "../../../../lib/catalog";
import { database } from "../../../../lib/database.mjs";
import { clean } from "../../../../lib/normalize.mjs";
import { sources, endpoint } from "../../../../lib/sources.mjs";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const job = findJob(id);
  if (!job) return Response.json({ error: "This opening is no longer listed." }, { status: 404 });
  const [key, code] = id.split(":");
  const source = sources.find((s) => s.key === key);
  const closed = () => {
    database().prepare("DELETE FROM jobs WHERE id=? AND checked=?").run(id, job.checked);
    return Response.json({ error: "This opening has closed. Try another job." }, { status: 410 });
  };
  // Recheck individual public postings, using the board identifier from the catalog.
  if (source) {
    const url = endpoint(source)?.split("?")[0];
    const { provider } = source;
    const detail =
      provider === "a" && new URL(job.url).hostname === "jobs.ashbyhq.com"
        ? job.url
        : provider === "l"
          ? url + "/" + code + "?mode=json"
          : provider === "s" || provider === "g"
            ? url + "/" + code
            : undefined;
    if (detail && (provider === "s" || Date.now() - job.checked > 180000)) {
      try {
        const result = await fetch(detail, {
          cache: "no-store",
          signal: AbortSignal.timeout(4500),
          redirect: "manual",
        });
        if (result.status === 404 || result.status === 410) return closed();
        if (result.ok && provider === "s") {
          const data = await result.json();
          const parts = data.jobAd?.sections;
          job.description = [
            "jobDescription",
            "qualifications",
            "companyDescription",
            "additionalInformation",
          ]
            .map((k) => clean(parts?.[k]?.text || ""))
            .filter(Boolean)
            .join("\n\n");
          if (data.postingUrl?.startsWith("https://")) job.url = data.postingUrl;
        } else if (result.ok && provider === "g") {
          const data = await result.json();
          if (Date.parse(data.application_deadline) <= Date.now()) return closed();
        } else {
          await result.body?.cancel();
        }
      } catch {
        /* Keep the last feed confirmation time when a provider times out. */
      }
    }
  }
  const profile = profiles.get(job.company);
  const score = hiringScore(hiringStats(job.company)[0]);
  return Response.json(
    { ...job, hiringScore: score?.value, batch: profile?.batch, round: profile?.round },
    { headers: { "Cache-Control": "no-store" } },
  );
}
