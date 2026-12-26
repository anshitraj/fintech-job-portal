import { currentUser } from "../../../lib/auth";
import { membership, consume, remaining } from "../../../lib/membership";
import { readResume } from "../../../lib/resume";
import { rework, suggestCuts } from "../../../lib/rework";
import { typesetter } from "../../../lib/pdf.mjs";
import { findJob } from "../../../lib/catalog";
export async function POST(req: Request) {
  const fail = (error: string, status: number) => Response.json({ error }, { status });
  if (
    !req.headers.get("content-type")?.startsWith("application/json") ||
    req.headers.get("sec-fetch-site") === "cross-site"
  )
    return fail("Invalid request.", 403);
  const user = await currentUser();
  if (!user) return fail("Please sign in.", 401);
  const plan = membership(user.id);
  if (!plan) return fail("A resume plan is required.", 403);
  if (Number(req.headers.get("content-length")) > 180000) return fail("Use a shorter resume.", 413);
  const body = await req.json().catch(() => null);
  const cv = readResume(body?.cv);
  if (!cv || !cv.name || !cv.email || !(cv.experience || cv.projects || cv.education))
    return fail(
      "Include a name, email and at least one experience, project or education entry. Check the length of imported fields.",
      400,
    );
  if (body.action === "tailor") {
    const job = typeof body.job === "string" && findJob(body.job);
    if (!job) return fail("This role is unavailable. Choose another job.", 410);
    const draft = readResume(rework(cv, job));
    if (!draft) return fail("Shorten the summary or skills before tailoring.", 400);
    if (JSON.stringify(cv) === JSON.stringify(draft)) return Response.json({ unchanged: true });
    if (!consume(user.id, plan.tier))
      return fail(
        "Your resume rework limit has been reached. Editing and exporting remain available.",
        429,
      );
    return Response.json({ draft, remaining: remaining(user.id, plan.tier) });
  }
  if (body.action === "pdf" || body.action === "auto") {
    const job = typeof body.job === "string" ? findJob(body.job) : undefined;
    if (body.action === "auto" && !job) return fail("Choose an active job first.", 410);
    try {
      const pages = body.pages === 2 ? 2 : 1;
      const engine = typesetter(body.layout === "education" ? "education" : "experience");
      const fit = engine.fit(cv, pages);
      if (fit.pages > pages) {
        const cuts = suggestCuts(cv, job, pages, engine.compactCount);
        return Response.json(
          { overflow: true, pages: fit.pages, cuts },
          { status: 422, headers: { "Cache-Control": "private, no-store" } },
        );
      }
      const data = fit.render();
      return new Response(new Uint8Array(data), {
        headers: {
          "Content-Type": "application/pdf",
          "X-Resume-Pages": String(fit.pages),
          "X-Resume-Type-Size": String(fit.size),
          "Content-Disposition": "attachment; filename=resume.pdf",
          "Cache-Control": "private, no-store",
        },
      });
    } catch {
      return fail("Could not render the PDF. Review the content and retry.", 500);
    }
  }
  return fail("Unknown action.", 400);
}
