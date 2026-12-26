import { readFile } from "node:fs/promises";
import path from "node:path";
export async function GET() {
  const file = await readFile(
    path.join(process.cwd(), "node_modules/pdfjs-dist/build/pdf.worker.min.mjs"),
  );
  return new Response(file, {
    headers: { "Content-Type": "text/javascript", "Cache-Control": "public, max-age=86400" },
  });
}
