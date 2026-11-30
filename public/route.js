// Select the recovered deep links before first paint.
(() => {
  const query = new URLSearchParams(location.search);
  const entry = query.get("entry");
  const decision = query.get("view") === "decision";
  let screen = "home";
  if (query.has("watch")) screen = "watch";
  else if (query.has("report")) screen = "report";
  else if (entry === "communication" && !decision) screen = "communication";
  else if (query.get("play") === "manual") screen = "manual";
  else if (decision || entry === "operator") screen = "operator";
  else if (entry === "agent") screen = "guide";
  document.documentElement.dataset.screen = screen;
})();
