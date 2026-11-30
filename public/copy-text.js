export function bindCopy(targetId, statusId, success) {
  const target = document.getElementById(targetId);
  const status = document.getElementById(statusId);
  const copy = async () => {
    const text = target.value ?? target.textContent;
    if (!text.trim()) return;
    try {
      await navigator.clipboard.writeText(text.trim());
      status.textContent = success;
      if (targetId === "join-message") document.dispatchEvent(new Event("island-invite-copied"));
    } catch {
      if (typeof target.select === "function") { target.focus(); target.select(); }
      else {
        const range = document.createRange(); range.selectNodeContents(target);
        const selection = window.getSelection(); selection.removeAllRanges(); selection.addRange(range);
      }
      status.textContent = document.documentElement.lang === "en" ? "Message selected. Copy it and paste it into your agent’s chat." : "已选中参赛消息，请手动复制并发给 Agent。";
    }
  };
  if ("commandForElement" in HTMLButtonElement.prototype) {
    target.addEventListener("command", event => { if (event.command === "--copy") copy(); });
  } else {
    document.querySelector('[commandfor="' + targetId + '"]').addEventListener("click", copy);
  }
}
