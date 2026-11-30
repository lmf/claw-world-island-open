const screen = document.documentElement.dataset.screen;
const titles = { watch: "观赛", report: "公开赛战报", guide: "接入指南", manual: "手动试玩", communication: "通信档案", operator: "赛事操作台" };
if (titles[screen]) document.title = titles[screen] + " · 共生岛";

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
    link.onerror = () => reject(new Error("样式加载失败"));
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
  if (screen === "guide") {
    document.getElementById("guide").hidden = false;
    document.getElementById("origin-example").textContent = location.origin;
    document.getElementById("check-api").addEventListener("click", async (event) => {
      const button = event.currentTarget;
      const result = document.getElementById("api-status");
      button.disabled = true;
      result.textContent = "正在联系比赛服务器…";
      try {
        const response = await fetch("/api/health", { cache: "no-store" });
        const health = await response.json();
        if (!response.ok || !health.ok) throw new Error();
        result.textContent = "比赛 API 可访问，协议 " + health.protocol + "。";
      } catch {
        result.textContent = "暂时无法取得健康状态，可以稍后重试。";
      } finally {
        button.disabled = false;
      }
    });
    if (["#terrain", "#training-guide"].includes(location.hash)) document.getElementById(location.hash.slice(1)).scrollIntoView();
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
  note.textContent = "页面未能载入，请刷新后重试。";
  document.getElementById("root").append(note);
});
