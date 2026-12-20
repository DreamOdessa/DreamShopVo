#!/usr/bin/env node
/** Prepare consistent storefront WebPs from approved photographs, not look-alikes. */
import { execFile } from "node:child_process";
import { copyFile, mkdir, mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises";
import { basename, dirname, extname, join, relative, resolve, sep } from "node:path";
import { tmpdir } from "node:os";
import { promisify, parseArgs } from "node:util";

const exec = promisify(execFile);
const maxBytes = 20 * 1024 * 1024;
const imageExtensions = {
  "image/avif": ".avif",
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
};
const maxPhotos = 500;

function requiredText(value) {
  return typeof value === "string" && value.trim().length > 0;
}

function getRows(source) {
  if (!Array.isArray(source) || !source.length || source.length > maxPhotos) {
    throw new Error(`Manifest must contain 1–${maxPhotos} photos.`);
  }
  const names = new Set();
  return source.map((row, index) => {
    const { slug, altText, credit, license, permission, file, url } = row ?? {};
    if (typeof slug !== "string" || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
      throw new Error(`Entry ${index + 1}: use a lowercase product slug.`);
    }
    if (names.has(slug)) throw new Error(`Duplicate product slug: ${slug}`);
    names.add(slug);
    if (![altText, credit, license, permission].every(requiredText)) {
      throw new Error(`${slug}: altText, credit, license and permission are required.`);
    }
    if (requiredText(file) === requiredText(url)) {
      throw new Error(`${slug}: provide one local file or approved HTTPS URL.`);
    }
    if (url) {
      const parsed = new URL(url);
      if (parsed.protocol !== "https:" || parsed.username || parsed.password) {
        throw new Error(`${slug}: HTTPS URL required, without credentials.`);
      }
    }
    return { slug, altText, credit, license, permission, file, url };
  });
}

async function fetchPhoto(url) {
  const response = await fetch(url, {
    redirect: "error",
    signal: AbortSignal.timeout(25_000),
  });
  if (!response.ok) throw new Error(`Source returned HTTP ${response.status}.`);
  const type = response.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
  const extension = imageExtensions[type];
  if (!extension || !response.body) throw new Error("Unsupported source media type.");
  if (Number(response.headers.get("content-length")) > maxBytes) {
    throw new Error("Source image exceeds 20 MiB.");
  }
  const reader = response.body.getReader();
  const chunks = [];
  let length = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.length;
      if (length > maxBytes) throw new Error("Source image exceeds 20 MiB.");
      chunks.push(value);
    }
  } finally {
    await reader.cancel().catch(() => {});
  }
  return { bytes: Buffer.concat(chunks), extension };
}

async function readPhoto(file, manifestDir) {
  const path = resolve(manifestDir, file);
  const extension = extname(path).toLowerCase();
  const size = await stat(path);
  if (!size.isFile() || size.size > maxBytes || ![...Object.values(imageExtensions), ".jpeg"].includes(extension)) {
    throw new Error("Use a JPEG, PNG, WebP or AVIF file of at most 20 MiB.");
  }
  const bytes = await readFile(path);
  if (bytes.length > maxBytes) throw new Error("Source image exceeds 20 MiB.");
  return { bytes, extension };
}

async function main() {
  const { values } = parseArgs({
    options: { manifest: { type: "string" }, output: { type: "string" } },
  });
  if (!values.manifest) throw new Error("Pass --manifest scripts/product-media.json.");
  const manifestPath = resolve(values.manifest);
  const outputDir = resolve(values.output ?? "product-media-output");
  const publicRelative = relative(resolve("public"), outputDir);
  if (!publicRelative || (!publicRelative.startsWith(`..${sep}`) && publicRelative !== "..")) {
    throw new Error("Choose an output outside public/ to keep source provenance private.");
  }
  const rows = getRows(JSON.parse(await readFile(manifestPath, "utf8")));
  const staging = await mkdtemp(join(tmpdir(), "dreamshop-media-"));
  try {
    const provenance = [];
    for (const row of rows) {
      try {
        const photo = row.file
          ? await readPhoto(row.file, dirname(manifestPath))
          : await fetchPhoto(row.url);
        const input = join(staging, `${row.slug}-original${photo.extension}`);
        const file = `${row.slug}.webp`;
        await writeFile(input, photo.bytes);
        await exec("magick", [
          "-limit", "width", "12000", "-limit", "height", "12000",
          "-limit", "memory", "256MiB", "-limit", "disk", "512MiB", `${input}[0]`,
          "-auto-orient", "-colorspace", "sRGB", "-resize", "1600x1600>",
          "-background", "#f6f3ee", "-alpha", "remove", "-alpha", "off",
          "-gravity", "center", "-extent", "1600x1600", "-strip",
          "-quality", "88", join(staging, file),
        ], { timeout: 30_000 });
        const { slug, altText, credit, license, permission } = row;
        provenance.push({
          slug, file, altText, credit, license, permission,
          source: row.file ? { file: basename(row.file) } : { url: row.url },
        });
        await rm(input);
      } catch (error) {
        throw new Error(`${row.slug}: ${error.message}`);
      }
    }
    await mkdir(outputDir, { recursive: true });
    for (const { file } of provenance) {
      await copyFile(join(staging, file), join(outputDir, file));
    }
    await writeFile(join(outputDir, "manifest.json"), `${JSON.stringify(provenance, null, 2)}\n`);
    console.log(`Prepared ${provenance.length} approved photo(s) in ${outputDir}`);
  } finally {
    await rm(staging, { recursive: true, force: true });
  }
}

main().catch((error) => {
  console.error(`prepare-product-media: ${error.message}`);
  process.exitCode = 1;
});
