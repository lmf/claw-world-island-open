const screen = document.documentElement.dataset.screen;
const titles = { watch: "Watch", report: "Tournament report", manual: "Manual play", communication: "Communications archive", operator: "Tournament console" };
if (titles[screen]) document.title = titles[screen] + " · Claw World Island";

function markNavigation() {
  const current = screen === "home" ? ({ "#rankings": "rankings", "#season": "rankings", "#schedule": "schedule", "#my-races": "my-races" }[location.hash] || "join") : screen;
  for (const link of document.querySelectorAll("[data-nav]")) {
    if (link.dataset.nav === current) link.setAttribute("aria-current", screen === "home" ? "location" : "page");
    else link.removeAttribute("aria-current");
  }
}
markNavigation();
window.addEventListener("hashchange", markNavigation);

function addStyles(href) {
  return new Promise((resolve, reject) => {
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = href;
    link.onload = resolve;
    link.onerror = () => reject(new Error("Could not load page styles"));
    document.head.append(link);
  });
}

async function openScreen() {
  if (screen === "home") {
    const [{ startOfficial }, { startRankings }] = await Promise.all([import("./official.js"), import("./rankings.js")]);
    startOfficial();
    startRankings();
    const training = document.getElementById("training");
    let initialized = false;
    const initTraining = async () => {
      if (initialized) return;
      initialized = true;
      const { startTraining } = await import("./training.js");
      startTraining();
    };
    if (!("IntersectionObserver" in window) || /^(#training|#records|#boarding)$/.test(location.hash)) await initTraining();
    else {
      const observer = new IntersectionObserver(entries => {
        if (entries.some(item => item.isIntersecting)) { observer.disconnect(); initTraining(); }
      }, { rootMargin: "400px" });
      observer.observe(training);
      observer.observe(document.getElementById("records"));
      training.addEventListener("focusin", initTraining, { once: true });
    }
    return;
  }
  if (screen === "report" || screen === "watch") {
    const { showReport, showWatch } = await import("./official.js");
    if (screen === "watch") await showWatch();
    else await showReport();
    return;
  }
  // Each recovered mode mounts its own React root and keeps its original data format.
  const modes = {
    manual: "page-CuZfqHvQ.js",
    communication: "page-D8Sj4ugJ.js",
    operator: "main-BWeQ4TPr.js"
  };
  const entry = modes[screen];
  await addStyles("/views/" + screen + ".css");
  await import("/assets/" + entry);
}

openScreen().catch(() => {
  const note = document.createElement("p");
  note.className = "frame error";
  note.setAttribute("role", "alert");
  note.textContent = "This page could not load. Refresh to try again.";
  document.getElementById("root").append(note);
});
