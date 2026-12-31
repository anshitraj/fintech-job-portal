import { portalRequest } from "../../../lib/request";
import { currentUser } from "../../../lib/auth";
import { membership, consume, remaining, reserveAI } from "../../../lib/membership";
import { showSummary, formatOf } from "../../../lib/resume-design";
import { readResume } from "../../../lib/resume";
import { pageLimit } from "../../../lib/resume-playbook";
import { rework, suggestCuts } from "../../../lib/rework";
import { typesetter } from "../../../lib/pdf.mjs";
import { findJob } from "../../../lib/catalog";
import { vertexConfig } from "../../../lib/vertex";
import { tailorWithGemini } from "../../../lib/ai-tailor";
export async function POST(req: Request) {
  const fail = (error: string, status: number) => Response.json({ error }, { status });
  if (!portalRequest(req)) return fail("Invalid request.", 403);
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
  const includeSummary = showSummary(body.level, body.includeSummary);
  if (!includeSummary) cv.summary = "";
  if (body.action === "tailor" || body.action === "tailor-ai") {
    const ids: unknown = body.targets ?? [];
    if (
      !Array.isArray(ids) ||
      ids.length > 2 ||
      ids.some((id) => typeof id !== "string") ||
      new Set([body.job, ...ids]).size !== ids.length + 1
    )
      return fail("Choose up to three different jobs.", 400);
    const primary = typeof body.job === "string" && findJob(body.job);
    if (!primary) return fail("This role is unavailable. Choose another job.", 410);
    const others = ids.map((id) => findJob(id)).filter((j) => j !== undefined);
    if (others.length !== ids.length)
      return fail("A comparison role has closed. Remove it and try again.", 410);
    const job = {
      ...primary,
      skills: [primary.skills, ...others.map((j) => j.title + " " + j.skills)].join(" "),
      comparisons: others,
    };
    if (body.action === "tailor-ai") {
      const config = vertexConfig();
      if (!config)
        return fail("AI tailoring is unavailable. You can still use basic tailoring.", 503);
      if (![primary, ...others].every((j) => j.description?.trim()))
        return fail("This posting has no job description. Choose another job.", 422);
      const finish = reserveAI(user.id, plan.tier);
      if (!finish)
        return fail("A review is running or your limit has been reached. Try again later.", 429);
      let result;
      try {
        result = await tailorWithGemini(cv, job, config, fetch, includeSummary);
        const proposed = rework(result.draft, job, true, includeSummary);
        if (includeSummary && result.draft.summary !== cv.summary)
          proposed.summary = result.draft.summary;
        const ordered = readResume(proposed);
        if (ordered) result.draft = ordered;
      } catch {
        finish(false);
        return fail(
          "Gemini couldn’t provide a usable review. No rework used. Retry or choose basic tailoring.",
          502,
        );
      }
      const changed = JSON.stringify(cv) !== JSON.stringify(result.draft);
      finish(changed);
      return Response.json(
        { ...result, remaining: remaining(user.id, plan.tier) },
        { headers: { "Cache-Control": "private, no-store" } },
      );
    }
    const draft = readResume(rework(cv, job, true, includeSummary));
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
      const pages = pageLimit(body.level, body.pages);
      const engine = typesetter(
        body.level === "student" ? "education" : "experience",
        formatOf(body.format),
        includeSummary,
      );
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
          "X-Resume-Fill": String(fit.fill),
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
