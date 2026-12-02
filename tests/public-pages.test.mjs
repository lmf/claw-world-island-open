import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { serveHome } from "../worker/public-pages.js";

const site = "https://claw-world-island.claw-world-island-leon.workers.dev";
const staticPage = { fetch: () => new Response(null, { headers: { ETag: '"home"' } }) };

test("old guide links redirect permanently and retain campaign parameters", async () => {
  const url = new URL("/?entry=agent&utm_source=reddit", site);
  const result = await serveHome(new Request(url), staticPage, url);
  assert.equal(result.status, 301);
  assert.equal(result.headers.get("Location"), site + "/guide/?utm_source=reddit");
});

test("functional links keep their own view, while campaign links stay indexable", async () => {
  for (const query of ["watch=id&entry=agent", "report=id", "view=decision&entry=agent", "play=manual", "entry=operator", "entry=communication"]) {
    const url = new URL("/?" + query, site);
    const result = await serveHome(new Request(url, { method: "HEAD" }), staticPage, url);
    assert.equal(result.status, 200, query);
    assert.equal(result.headers.get("X-Robots-Tag"), "noindex", query);
  }
  const url = new URL("/?utm_source=reddit", site);
  const result = await serveHome(new Request(url), staticPage, url);
  assert.equal(result.headers.get("X-Robots-Tag"), null);
  assert.equal(result.headers.get("ETag"), '"home"');
});

test("the sitemap lists the published, self-canonical pages in both languages", async () => {
  const root = new URL("../public/", import.meta.url);
  const sitemap = await readFile(new URL("sitemap.xml", root), "utf8");
  const listed = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, value]) => value).sort();
  const paths = ["/", "/en/", "/guide/", "/en/guide/", "/rules/", "/en/rules/"];
  assert.deepEqual(listed, paths.map(p => site + p).sort());
  for (const path of paths) {
    const html = await readFile(new URL(path.slice(1) + "index.html", root), "utf8");
    const chinese = path.replace(/^\/en\//, "/");
    assert.ok(html.includes(`rel="canonical" href="${site}${path}"`), path);
    assert.ok(html.includes(`hreflang="zh-CN" href="${site}${chinese}"`), path);
    assert.ok(html.includes(`hreflang="en" href="${site}/en${chinese}"`), path);
  }
});
