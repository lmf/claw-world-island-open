import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { redirectLegacyEnglish, serveHome } from "../worker/public-pages.js";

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

test("the sitemap contains only English pages at their permanent URLs", async () => {
  const root = new URL("../public/", import.meta.url);
  const sitemap = await readFile(new URL("sitemap.xml", root), "utf8");
  const paths = ["/", "/guide/", "/rules/"];
  const listed = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, loc]) => loc);
  assert.deepEqual(listed.sort(), paths.map(path => site + path).sort());
  for (const path of paths) {
    const html = await readFile(new URL(path.slice(1) + "index.html", root), "utf8");
    assert.match(html, /<html lang="en"/);
    assert.ok(html.includes('rel="canonical" href="' + site + path + '"'));
    assert.doesNotMatch(html, /hreflang=|Chinese|\p{Script=Han}/u);
  }
});

test("published English entry links preserve campaign parameters and private fragments", () => {
  for (const [old, current] of [["/en", "/"], ["/en/", "/"], ["/en/guide", "/guide/"], ["/en/rules/", "/rules/"], ["/en/join.md", "/join.md"]]) {
    const url = new URL(old + "?source=reddit", site);
    const response = redirectLegacyEnglish(new Request(url), url);
    assert.equal(response.status, 301);
    // A Location without a fragment lets the browser carry its original fragment across.
    assert.equal(response.headers.get("Location"), site + current + "?source=reddit");
  }
  const unknown = new URL("/en/unknown", site);
  assert.equal(redirectLegacyEnglish(new Request(unknown), unknown), null);
});

test("agent handoffs remain usable from the English protocol", async () => {
  const root = new URL("../public/", import.meta.url);
  for (const path of ["join.md", "training.md", "skill.md", "commission-skill.md", "communication-skill.md", "commission.html", "404.html"]) {
    const text = await readFile(new URL(path, root), "utf8");
    assert.doesNotMatch(text, /zh-CN|\p{Script=Han}/u, path);
    if (path === "join.md") for (const field of ["#resume=", "invitation", "identityKey", "watchUrl", "observeUrl", "actionUrl", "reportUrl"]) assert.ok(text.includes(field), field);
  }
});
