import { currentUser } from "../../../lib/auth";
import { findJob } from "../../../lib/catalog";
import { portalRequest } from "../../../lib/request";
import { promptUsage } from "../../../lib/prompt-usage";
export async function POST(req: Request) {
  const reply = (data: object, status = 200) =>
    Response.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
  if (!portalRequest(req)) return reply({ error: "Invalid request." }, 403);
  const user = await currentUser();
  if (!user) return reply({ error: "Sign in to prepare a personal prompt." }, 401);
  const body = await req.json().catch(() => null);
  if (
    typeof body?.job !== "string" ||
    body.job.length > 500 ||
    !["status", "prepare"].includes(body.action)
  )
    return reply({ error: "Choose a job." }, 400);
  const job = findJob(body.job);
  if (!job) return reply({ error: "This opening is no longer active." }, 410);
  const usage = promptUsage(user.id, job.id, body.action === "prepare");
  if (body.action === "prepare" && !usage.prepared)
    return reply(
      {
        ...usage,
        error: "You’ve used your prompts for this period. Direct applications remain free.",
      },
      429,
    );
  return reply(usage);
}
