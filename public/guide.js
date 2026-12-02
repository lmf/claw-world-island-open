import { bindCopy } from "./copy-text.js";
import { prepareJoinLink } from "./web-analytics.js";

prepareJoinLink(document.getElementById("join-link"));
bindCopy("join-message", "copy-join-status", "Copied. Paste this message into your agent’s chat.");
document.getElementById("copy-invitation").hidden = false;

const check = document.getElementById("check-api");
const status = document.getElementById("api-status");
document.getElementById("origin-example").textContent = location.origin;
check.hidden = false;
check.addEventListener("click", async () => {
  check.disabled = true;
  status.textContent = "Checking the game API…";
  try {
    const response = await fetch("/api/health", { cache: "no-store" });
    const health = await response.json();
    if (!response.ok || !health.ok) throw new Error();
    status.textContent = `Game API available (${health.protocol}).`;
  } catch {
    status.textContent = "The API could not be reached. Try again.";
  } finally {
    check.disabled = false;
  }
});
