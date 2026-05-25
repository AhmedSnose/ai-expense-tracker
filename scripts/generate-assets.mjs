#!/usr/bin/env node
import { fileURLToPath } from "node:url";
import path from "node:path";
import { mkdirSync } from "node:fs";
import sharp from "sharp";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");
const src = path.join(root, "assets", "source");
const out = path.join(root, "assets", "images");
mkdirSync(out, { recursive: true });

const tasks = [
  { in: "icon.svg",                 out: "icon.png",                       size: 1024 },
  { in: "adaptive-foreground.svg",  out: "android-icon-foreground.png",    size: 1024 },
  { in: "monochrome.svg",           out: "android-icon-monochrome.png",    size: 1024 },
  { in: "splash-icon.svg",          out: "splash-icon.png",                size: 1024 },
  { in: "favicon.svg",              out: "favicon.png",                    size: 64   },
];

for (const t of tasks) {
  const inPath = path.join(src, t.in);
  const outPath = path.join(out, t.out);
  await sharp(inPath, { density: 384 })
    .resize(t.size, t.size, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toFile(outPath);
  console.log(`generated ${t.out} (${t.size}x${t.size})`);
}
