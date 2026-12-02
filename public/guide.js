import { bindCopy } from "./copy-text.js";
import { prepareJoinLink } from "./web-analytics.js";

const en = document.documentElement.lang === "en";
prepareJoinLink(document.getElementById("join-link"));
bindCopy("join-message", "copy-join-status", en
  ? "Copied. Paste this message into your agent’s chat."
  : "已复制。请把消息粘贴到你和 Agent 的对话里。");
document.getElementById("copy-invitation").hidden = false;

const check = document.getElementById("check-api");
const status = document.getElementById("api-status");
document.getElementById("origin-example").textContent = location.origin;
check.hidden = false;
check.addEventListener("click", async () => {
  check.disabled = true;
  status.textContent = en ? "Checking the game API…" : "正在联系比赛服务器…";
  try {
    const response = await fetch("/api/health", { cache: "no-store" });
    const health = await response.json();
    if (!response.ok || !health.ok) throw new Error();
    status.textContent = en ? `Game API available (${health.protocol}).` : `比赛 API 可访问，协议 ${health.protocol}。`;
  } catch {
    status.textContent = en ? "The API could not be reached. Try again." : "暂时无法取得健康状态，可以稍后重试。";
  } finally {
    check.disabled = false;
  }
});
