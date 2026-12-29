import { profileType } from "./resume-design.ts";
import { bullet } from "./resume.ts";
type Run = { str: string; transform: number[]; width: number; height: number };

// A PDF can emit a separate text run for each font, letter or right-aligned date.
export function pageText(runs: Run[]) {
  const rows: Run[][] = [];
  for (const item of runs
    .filter((i) => i.str.trim())
    .sort((a, b) => b.transform[5] - a.transform[5])) {
    const last = rows.at(-1);
    if (
      last &&
      Math.abs(last[0].transform[5] - item.transform[5]) <= Math.max(2, item.height * 0.23)
    )
      last.push(item);
    else rows.push([item]);
  }
  const lines: string[] = [];
  let indent: number | undefined;
  for (const row of rows) {
    let line = "",
      right = 0;
    for (const item of row.sort((a, b) => a.transform[4] - b.transform[4])) {
      const gap = item.transform[4] - right,
        em = Math.max(6, item.height);
      const join = gap > em * 2 ? " | " : gap > em * 0.12 ? " " : "";
      line += (line ? join : "") + item.str;
      right = item.transform[4] + item.width;
    }
    const text = line.trim().replace(/[ \t]+/g, " ");
    const x = row[0].transform[4];
    if (
      indent !== undefined &&
      x > indent + 4 &&
      x < indent + 36 &&
      !bullet.test(text) &&
      !text.includes("|")
    ) {
      lines[lines.length - 1] += " " + text;
      continue;
    }
    indent = bullet.test(text) ? x : undefined;
    lines.push(text);
  }
  return lines.join("\n");
}
// Some PDF editors append an annotation layer or sidebar after the main
// column. Let the applicant decide where that text belongs.
export function pageParts(runs: Run[], height: number) {
  const items = runs.filter((i) => i.str.trim());
  const split = items.findIndex(
    (item, i) =>
      i > 6 &&
      items.length - i >= 4 &&
      item.transform[5] - items[i - 1].transform[5] > height * 0.58,
  );
  if (split < 0) return { text: pageText(items), extra: "" };
  return { text: pageText(items.slice(0, split)), extra: pageText(items.slice(split)) };
}
export type SourceText = { text: string; extra: string };

// Word uses leading tabs for indentation, and internal ones to align dates.
export function wordLine(text: string) {
  return text
    .split("\n")
    .map((line) => line.trim().replace(/\s*\t[ \t]*/g, " | "))
    .join("\n")
    .trim();
}
async function docxText(data: Uint8Array) {
  const { Unzip, UnzipInflate } = await import("fflate");
  const files = new Map<string, string>();
  let length = 0;
  const stream = new Unzip((file) => {
    if (!["word/document.xml", "word/_rels/document.xml.rels"].includes(file.name)) return;
    if (files.has(file.name) || (file.originalSize ?? 0) > limit)
      throw Error("Invalid Word document");
    const decoder = new TextDecoder();
    let body = "";
    file.ondata = (err, chunk, final) => {
      if (err) throw err;
      length += chunk.length;
      if (length > limit) throw Error("Document too large");
      body += decoder.decode(chunk, { stream: !final });
      if (final) files.set(file.name, body);
    };
    file.start();
  });
  const limit = 4 * 1024 * 1024;
  stream.register(UnzipInflate);
  for (let i = 0; i < data.length; i += 4096)
    stream.push(data.subarray(i, i + 4096), i + 4096 >= data.length);
  const src = files.get("word/document.xml");
  if (!src) throw Error("Missing document");
  const rels = files.get("word/_rels/document.xml.rels") || "";
  if (/<!DOCTYPE|<!ENTITY/i.test(rels)) throw Error("Unexpected XML declaration");
  const profiles = new Map<string, string>();
  if (rels) {
    const xml = new DOMParser().parseFromString(rels, "application/xml");
    for (const rel of Array.from(xml.getElementsByTagNameNS("*", "Relationship"))) {
      const target = rel.getAttribute("Target") || "";
      if (profileType(target)) profiles.set(rel.getAttribute("Id") || "", target);
    }
  }
  if (/<!DOCTYPE|<!ENTITY/i.test(src)) throw Error("Unexpected XML declaration");
  const doc = new DOMParser().parseFromString(src, "application/xml");
  if (doc.querySelector("parsererror")) throw Error("Invalid document");
  for (const node of Array.from(doc.getElementsByTagNameNS("*", "hyperlink"))) {
    const target = profiles.get(node.getAttribute("r:id") || "");
    const label = node.getElementsByTagNameNS("*", "t")[0];
    if (
      target &&
      label &&
      /^(?:github|linkedin)(?: profile)?$/i.test(node.textContent?.trim() || "")
    ) {
      label.textContent = target;
      for (const extra of Array.from(node.getElementsByTagNameNS("*", "t")).slice(1))
        extra.textContent = "";
    }
  }
  return Array.from(doc.getElementsByTagNameNS("*", "p"))
    .map((p) => {
      const line = wordLine(
        Array.from(p.getElementsByTagNameNS("*", "*"))
          .map((el) => {
            switch (el.localName) {
              case "t":
                return el.textContent;
              case "tab":
                return el.parentElement?.localName === "r" ? "\t" : "";
              case "br":
                return "\n";
              default:
                return "";
            }
          })
          .join(""),
      );
      const list =
        p.getElementsByTagNameNS("*", "numPr").length ||
        p.getElementsByTagNameNS("*", "pStyle")[0]?.getAttribute("w:val")?.startsWith("ListBullet");
      return line && list && !bullet.test(line) ? "• " + line : line;
    })
    .join("\n")
    .trim();
}
export async function readDocument(file: File): Promise<SourceText> {
  if (file.size > 10 * 1024 * 1024) throw Error("Choose a file under 10 MB.");
  const data = new Uint8Array(await file.arrayBuffer());
  if (/\.docx$/i.test(file.name)) return { text: await docxText(data), extra: "" };
  const pdf = await import("pdfjs-dist");
  pdf.GlobalWorkerOptions.workerSrc = "/api/pdf-worker";
  const task = pdf.getDocument({ data, useSystemFonts: true });
  try {
    const doc = await task.promise;
    if (doc.numPages > 12) throw Error("Use at most 12 pages.");
    const pages = [];
    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i);
      const { items } = await page.getTextContent();
      const parts = pageParts(
        items.filter((item) => "str" in item),
        page.getViewport({ scale: 1 }).height,
      );
      if (i === 1) {
        const annotations = await page.getAnnotations();
        const height = page.getViewport({ scale: 1 }).height;
        for (const a of annotations) {
          if (
            a.subtype !== "Link" ||
            typeof a.url !== "string" ||
            !profileType(a.url) ||
            !(a.rect?.[1] > height * 0.7)
          )
            continue;
          const kind = profileType(a.url);
          const lines = parts.text.split("\n");
          for (let n = 0; n < Math.min(lines.length, 6); n++) {
            if (/^(?:summary|experience|education|projects|skills)$/i.test(lines[n].trim())) break;
            const parts = lines[n].split(/(\s*[|•·]\s*)/);
            lines[n] = parts
              .map((part) => (part.trim().toLowerCase() === kind ? a.url : part))
              .join("");
          }
          parts.text = lines.join("\n");
        }
      }
      pages.push(parts);
    }
    if (pages.some((page) => !page.text)) throw Error("One or more pages have no text.");
    return {
      text: pages.map((p) => p.text).join("\n"),
      extra: pages
        .map((p) => p.extra)
        .filter(Boolean)
        .join("\n"),
    };
  } finally {
    await task.destroy();
  }
}
