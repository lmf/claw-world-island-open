const legacyEnglishPaths = new Map([
  ["/en", "/"], ["/en/", "/"], ["/en/index.html", "/"],
  ["/en/guide", "/guide/"], ["/en/guide/", "/guide/"], ["/en/guide/index.html", "/guide/"],
  ["/en/rules", "/rules/"], ["/en/rules/", "/rules/"], ["/en/rules/index.html", "/rules/"],
  ["/en/join.md", "/join.md"]
]);

export function redirectLegacyEnglish(request, url) {
  const path = legacyEnglishPaths.get(url.pathname);
  if (!path || !["GET", "HEAD"].includes(request.method)) return null;
  const canonical = new URL(url);
  canonical.pathname = path;
  return Response.redirect(canonical, 301);
}

function homeView(query) {
  if (query.has("watch")) return "watch";
  if (query.has("report")) return "report";
  const entry = query.get("entry");
  const decision = query.get("view") === "decision";
  if (entry === "communication" && !decision) return "communication";
  if (query.get("play") === "manual") return "manual";
  if (decision || entry === "operator") return "operator";
  return entry === "agent" ? "guide" : "home";
}

// The original spectator, play and operator links all use the homepage path.
export async function serveHome(request, assets, url) {
  const view = homeView(url.searchParams);
  if (view === "guide") {
    url.pathname = "/guide/";
    url.searchParams.delete("entry");
    return Response.redirect(url, 301);
  }

  const asset = await assets.fetch(request);
  if (view === "home") return asset;
  const response = new Response(asset.body, asset);
  response.headers.set("X-Robots-Tag", "noindex");
  response.headers.set("Cache-Control", "private, no-store");
  response.headers.delete("ETag");
  response.headers.delete("Content-Length");
  if (request.method === "HEAD" || !response.ok) return response;

  return new HTMLRewriter()
    .on("html", { element(el) { el.setAttribute("data-screen", view); } })
    .on("[data-home-meta]", { element(el) { el.remove(); } })
    .transform(response);
}
