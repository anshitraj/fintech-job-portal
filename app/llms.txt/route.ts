import { siteOrigin } from "../../lib/emails";
export const dynamic = "force-dynamic";
export function GET() {
  const origin = siteOrigin() || "";
  return new Response(
    [
      "# fintech.jobs",
      "",
      "Global finance, payments, banking and crypto jobs from employer hiring boards.",
      "",
      "## Public pages",
      "",
      "- [Company directory](" + origin + "/companies) — Explore fintech employers, YC batches, reported funding and hiring scores.",
      "- [Search jobs](" + origin + "/jobs) — Browse for free and apply on employer sites.",
      "- [How it works](" + origin + "/#faq) — Job sources, matching, currencies and applications.",
      "- [Plans](" + origin + "/pricing) — Paid resume and application tools.",
      "- [Current job and company pages](" + origin + "/sitemap.xml)",
      "",
      "Check the employer page before applying. First seen is when we discovered an opening. Posted is the employer’s date.",
    ].join("\n"),
    { headers: { "Content-Type": "text/plain; charset=utf-8" } },
  );
}
