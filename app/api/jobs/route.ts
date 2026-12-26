import { list, report } from "../../../lib/catalog";
export const dynamic = "force-dynamic";
export function GET() {
  return Response.json({ jobs: list(), report: report() }, { headers: { "Cache-Control": "no-store" } });
}
