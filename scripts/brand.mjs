import { writeFileSync } from "node:fs";
import sharp from "sharp";
import { markSvg } from "../lib/brand.ts";
writeFileSync("app/icon.svg", markSvg + "\n");
await sharp(Buffer.from(markSvg)).png().toFile("public/brand.png");
