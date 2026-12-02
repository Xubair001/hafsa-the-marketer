/**
 * Freezes the running shop into plain files that static hosting (GitHub Pages) can serve.
 *
 * Needs the API and a production build of the website (built with NEXT_PUBLIC_PREVIEW=true and the
 * same NEXT_PUBLIC_BASE_PATH / NEXT_PUBLIC_SITE_URL) to be running. Every address in the sitemap is
 * saved as an HTML file, the batches that infinite scrolling loads are saved as JSON, and the
 * stylesheets, scripts and product photos are copied next to them.
 *
 *   node scripts/preview/snapshot.mjs
 */
import { cp, mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const frontendDir = path.resolve(here, "../..");

const WEBSITE = process.env.PREVIEW_WEBSITE_URL ?? "http://localhost:3010";
const API = process.env.PREVIEW_API_URL ?? "http://localhost:8010";
const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "").replace(/\/$/, "");
const MEDIA_DIR = path.resolve(frontendDir, process.env.PREVIEW_MEDIA_DIR ?? "../backend/media");
const OUT = path.resolve(frontendDir, process.env.PREVIEW_OUT_DIR ?? "preview-out");
const PAGE_SIZE = 12; // must match LISTING_PAGE_SIZE in the website

async function get(url) {
  const response = await fetch(url);
  return response;
}

async function save(file, content) {
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, content);
}

async function pool(items, size, task) {
  const queue = [...items];
  await Promise.all(
    Array.from({ length: size }, async () => {
      for (let item = queue.shift(); item !== undefined; item = queue.shift()) await task(item);
    }),
  );
}

// 1. Every page that should exist is listed in the sitemap.
const sitemap = await (await get(`${WEBSITE}${BASE_PATH}/sitemap.xml`)).text();
const paths = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)]
  .map((match) => match[1].replace(SITE_URL, "").replace(/\/$/, "") || "/")
  .filter((route) => !route.startsWith("/admin"));
console.log(`Saving ${paths.length} pages`);

await pool(paths, 6, async (route) => {
  const response = await get(`${WEBSITE}${BASE_PATH}${route === "/" ? "" : route}`);
  if (!response.ok) throw new Error(`${route} returned ${response.status}`);
  await save(path.join(OUT, route, "index.html"), await response.text());
});

// 2. The "not found" page, which GitHub Pages shows for any unknown address.
const missing = await get(`${WEBSITE}${BASE_PATH}/this-page-does-not-exist`);
await save(path.join(OUT, "404.html"), await missing.text());

// 3. Files at the root of the site: icons, manifest, crawler files, share images.
const rootFiles = ["robots.txt", "sitemap.xml", "manifest.webmanifest", "favicon.ico", "icon.png", "apple-icon.png", "opengraph-image.png", "twitter-image.png"];
for (const name of rootFiles) {
  const response = await get(`${WEBSITE}${BASE_PATH}/${name}`);
  if (response.ok) await save(path.join(OUT, name), Buffer.from(await response.arrayBuffer()));
  else console.warn(`Skipped /${name} (${response.status})`);
}

// 4. The batches infinite scrolling asks for, saved as files (the preview has no API).
const collectionSlugs = paths.filter((route) => route.startsWith("/collections/")).map((route) => route.slice("/collections/".length));
const lists = [
  ...collectionSlugs.map((slug) => ({ category: slug === "all" ? undefined : slug, ordering: undefined })),
  { category: undefined, ordering: "-newest" }, // the endless list on the home page
];
for (const { category, ordering } of lists) {
  for (let page = 2; ; page += 1) {
    const params = new URLSearchParams({ page_size: String(PAGE_SIZE), page: String(page) });
    if (category) params.set("category", category);
    if (ordering) params.set("ordering", ordering);
    const response = await get(`${API}/api/v1/products/?${params}`);
    if (response.status === 404) break;
    if (!response.ok) throw new Error(`Products API returned ${response.status}`);
    const batch = await response.json();
    await save(path.join(OUT, "preview-data", `${category ?? "all"}__${ordering ?? "default"}__${page}.json`), JSON.stringify(batch));
    if (!batch.next) break;
  }
}

// 5. Stylesheets, scripts, fonts, icons and product photos.
await cp(path.join(frontendDir, ".next/static"), path.join(OUT, "_next/static"), { recursive: true });
await cp(path.join(frontendDir, "public"), OUT, { recursive: true });
await cp(MEDIA_DIR, path.join(OUT, "media"), { recursive: true });
await save(path.join(OUT, ".nojekyll"), ""); // GitHub Pages must not skip the _next folder

// 6. Product photos came from the API as absolute addresses; point them at the copies in this site.
const mediaUrl = /http:(?:\\?\/){2}localhost:8010(?:\\?\/)media(?:\\?\/)/g;
async function rewrite(directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const file = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      if (entry.name !== "media" && entry.name !== "_next") await rewrite(file);
    } else if (/\.(html|json|txt|xml|webmanifest)$/.test(entry.name)) {
      const text = await readFile(file, "utf8");
      const updated = text.replace(mediaUrl, (found) => (found.includes("\\") ? `${BASE_PATH.replaceAll("/", "\\/")}\\/media\\/` : `${BASE_PATH}/media/`));
      if (updated !== text) await writeFile(file, updated);
    }
  }
}
await rewrite(OUT);
console.log(`Done: ${OUT}`);
