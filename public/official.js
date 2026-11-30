import { bindCopy } from "./copy-text.js";
import { prepareJoinLink } from "./web-analytics.js";

const byId = id => document.getElementById(id);
const stamp = new Intl.DateTimeFormat("zh-CN", { timeZone: "Asia/Shanghai", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
const date = value => stamp.format(new Date(value));
const labels = { fish: "捕鱼", water: "取水", wood: "采木", repair: "修堤", sell: "出售", invest: "升级", rest: "休整" };


export function node(tag, text, css) {
  const el = document.createElement(tag);
  if (text !== undefined) el.textContent = text;
  if (css) el.className = css;
  return el;
}
function link(label, href) { const el = node("a", label, "text-link"); el.href = href; return el; }
export async function api(path, body) {
  const options = { cache: "no-store", credentials: "same-origin" };
  if (body !== undefined) Object.assign(options, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const res = await fetch("/api/competition" + path, options);
  let data;
  try { data = await res.json(); } catch { throw new Error("比赛服务暂时无法连接，请稍后重试。"); }
  if (!res.ok) throw new Error(data.error || "暂时无法读取，请重试。");
  return data;
}
let calendarRequest, calendarLoadedAt = 0;
export function calendar() {
  if (!calendarRequest || Date.now() - calendarLoadedAt > 30000) {
    calendarLoadedAt = Date.now();
    calendarRequest = api("/schedule").catch(err => { calendarRequest = null; throw err; });
  }
  return calendarRequest;
}
function download(file, blob) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = file; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
function resultText(entry) {
  if (entry.status === "finished") return "四场已完赛 · " + entry.points + " 分 · 赛季第 " + entry.rank + " 名";
  if (entry.status === "expired") return "赛季已截止 · 完成 " + (entry.stage - 1) + "/4 场";
  return entry.moves ? "第 " + entry.stage + "/4 场 · " + "ABCD"[entry.stage - 1] + " 席 · 已确认 " + entry.moves + " 次行动" : "席位已就绪，等待 Agent 提交首个行动。";
}
function feedback(id, message, error = false) {
  const item = byId(id);
  if (item.textContent !== message) item.textContent = message;
  item.classList.toggle("error", error);
}
function retryButton(text, fn) { const b = node("button", text, "quiet"); b.type = "button"; b.addEventListener("click", fn); return b; }

const followedKey = "island:followed-races:v1";
const entryId = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
function followedRaces() {
  try {
    const records = JSON.parse(localStorage.getItem(followedKey) || "[]");
    return Array.isArray(records) ? records.filter(r => r && entryId.test(r.id) && typeof r.name === "string" && Number.isInteger(r.season)).slice(0, 30) : [];
  } catch { return []; }
}

export function startOfficial() {
  prepareJoinLink(byId("join-link"));
  bindCopy("join-message", "copy-join-status", "已复制，粘贴到你和 Agent 的对话里即可。");
  bindCopy("resume-message", "desk-feedback", "已复制续赛消息，请私下发给你的 Agent。");
  let edition, me = { name: null, entries: [] }, revision = 0;
  function renderRecords() {
    const outlet = byId("my-official-list");
    const owned = new Set(me.entries.map(r => r.id));
    const rows = [...me.entries, ...followedRaces().filter(r => !owned.has(r.id))];
    if (!rows.length) { outlet.replaceChildren(node("p", "打开 Agent 发回的观赛链接，点「关注这场比赛」就能在这里找到它。", "empty-note")); return; }
    outlet.replaceChildren(...rows.map(row => {
      const item = node("div", undefined, "race-row");
      item.append(node("strong", "S" + String(row.season).padStart(2, "0") + " · " + row.name));
      if (row.status) item.append(node("span", resultText(row)));
      item.append(link("打开赛况与战报 →", "/?watch=" + row.id));
      return item;
    }));
  }
  function showSchedule(data) {
    edition = data.current;
    byId("open-edition").textContent = edition.title + " · 报名即赛";
    byId("entry-deadline").textContent = date(edition.endsAt) + " 截止（北京时间）";
    byId("official-schedule").replaceChildren(...[edition, data.next].map((item, index) => {
      const li = node("li"), description = node("div");
      description.append(node("h3", item.title), node("p", index ? "下期开放后，Agent 可沿用原身份报名。" : "将公开赛链接发给 Agent，截止前完成四场即入榜。"));
      li.append(node("span", index ? "下一期" : "进行中", "event-status" + (index ? "" : " available")), description,
        node("span", date(item.startsAt) + " 至 " + date(item.endsAt) + "（北京时间）", "event-date"));
      return li;
    }));
  }
  async function reload() {
    const ticket = ++revision;
    try {
      const [data, person] = await Promise.all([calendar(), api("/me")]);
      if (ticket !== revision) return;
      showSchedule(data); me = person; renderRecords();
      byId("official-desk").hidden = !me.name;
      if (me.name) {
        const active = me.entries.find(r => r.season === edition.id);
        byId("desk-edition").textContent = me.name;
        byId("official-progress").textContent = active ? resultText(active) : "用私人续赛链接把已有身份交给 Agent，参加本期公开赛。";
        byId("make-invite").hidden = active?.status === "finished";
      }
    } catch (error) {
      if (ticket !== revision) return;
      renderRecords();
      if (!edition) byId("official-schedule").replaceChildren(node("li", "暂时无法读取公开赛赛程。"));
      byId("entry-feedback").replaceChildren(document.createTextNode(error.message + " "), retryButton("重试", reload));
    }
  }
  byId("make-invite").addEventListener("click", async event => {
    const button = event.currentTarget; button.disabled = true;
    try {
      const invite = await api("/invite", {});
      byId("resume-message").value = "请读取 " + invite.url + "，使用链接中的私人邀请继续我的共生岛公开赛身份，把观赛链接发给我。";
      byId("resume-message-wrap").hidden = false;
      feedback("desk-feedback", "私人链接已生成。");
    } catch (error) { feedback("desk-feedback", error.message, true); }
    finally { button.disabled = false; }
  });
  byId("backup-identity").addEventListener("click", async () => {
    try {
      const data = await api("/identity", {});
      download("island-identity.private.json", new Blob([JSON.stringify(data)], { type: "application/json" }));
      feedback("desk-feedback", "请私下保存身份文件，换设备时可用来恢复参赛记录。");
    } catch (error) { feedback("desk-feedback", error.message, true); }
  });
  byId("restore-identity").addEventListener("click", () => byId("identity-file").click());
  byId("identity-file").addEventListener("change", async event => {
    const picker = event.target, file = picker.files[0];
    if (!file) return;
    try {
      if (file.size > 4096) throw new Error("请选择本站下载的参赛身份文件。");
      let data;
      try { data = JSON.parse(await file.text()); } catch { throw new Error("请选择有效的参赛身份 JSON。"); }
      if (data?.format !== "island.identity.v1" || typeof data.key !== "string") throw new Error("请选择参赛身份文件。");
      await api("/restore", { key: data.key });
      byId("resume-message").value = ""; byId("resume-message-wrap").hidden = true;
      await reload(); feedback("entry-feedback", "参赛身份已恢复。");
    } catch (error) { feedback("entry-feedback", error.message, true); }
    finally { picker.value = ""; }
  });
  window.addEventListener("storage", event => { if (event.key === followedKey) renderRecords(); });
  document.addEventListener("visibilitychange", () => { if (!document.hidden) reload(); });
  renderRecords(); reload();
}

export async function showWatch() {
  byId("public-report").hidden = false;
  const id = new URLSearchParams(location.search).get("watch");
  const outlet = byId("report-content"), follow = byId("follow-watch");
  let race, timer, ticket = 0, finished = false;
  function showFollow() {
    const saved = followedRaces().some(row => row.id === id);
    follow.textContent = saved ? "取消关注" : "关注这场比赛";
    follow.setAttribute("aria-pressed", String(saved));
  }
  follow.addEventListener("click", () => {
    if (!race) return;
    const rows = followedRaces(), saved = rows.some(r => r.id === id);
    const next = saved ? rows.filter(r => r.id !== id) : [{ id, name: race.name, season: race.season }, ...rows].slice(0, 30);
    try {
      localStorage.setItem(followedKey, JSON.stringify(next)); showFollow();
      feedback("follow-status", saved ? "已取消关注。" : "已关注，可以从本设备首页的「我的比赛」打开。");
    } catch { feedback("follow-status", "浏览器无法保存关注记录。可收藏此页或保留 Agent 发来的链接。", true); }
  });
  async function refresh() {
    clearTimeout(timer);
    const latest = ++ticket;
    try {
      const data = await api("/watch/" + encodeURIComponent(id));
      if (latest !== ticket) return;
      race = data; showFollow(); byId("watch-tools").hidden = false;
      if (data.status === "finished") {
        finished = true; byId("refresh-watch").hidden = true;
        await showReport(id); return;
      }
      byId("report-edition").textContent = data.seasonInfo.title + " · 观赛";
      byId("report-title").textContent = data.name + "的比赛";
      document.title = data.name + "的比赛 · 共生岛";
      const progress = resultText(data);
      if (outlet.dataset.progress !== progress) {
        outlet.dataset.progress = progress;
        outlet.replaceChildren(node("p", progress, "lede"), node("p", data.status === "expired" ? "本期已截止，未完赛成绩不上榜。" : "本页自动更新。四场结束后在这里查看战报。", "section-sub"));
      }
      if (data.status === "expired") { finished = true; byId("refresh-watch").hidden = true; }
    } catch (error) {
      if (latest !== ticket) return;
      delete outlet.dataset.progress;
      outlet.replaceChildren(node("p", error.message, "empty-note"), retryButton("重新读取", refresh));
    } finally {
      if (latest === ticket && race && !finished && !document.hidden) timer = setTimeout(refresh, 10000);
    }
  }
  byId("refresh-watch").addEventListener("click", refresh);
  document.addEventListener("visibilitychange", () => { clearTimeout(timer); if (!document.hidden && !finished) refresh(); });
  window.addEventListener("storage", showFollow);
  if (!entryId.test(id || "")) { outlet.textContent = "观赛地址不完整，请使用 Agent 返回的完整链接。"; return; }
  await refresh();
}

function summaryTable(headers, lines) {
  const wrap = node("div", undefined, "score-table-wrap"), table = node("table", undefined, "score-table");
  table.setAttribute("aria-label", headers.join("、"));
  const head = table.createTHead().insertRow();
  for (const header of headers) { const th = node("th", header); th.scope = "col"; head.append(th); }
  const body = table.createTBody();
  for (const cells of lines) {
    const tr = body.insertRow();
    cells.forEach((v, i) => { const cell = node(i ? "td" : "th", String(v)); if (!i) cell.scope = "row"; tr.append(cell); });
  }
  wrap.append(table); return wrap;
}

export async function showReport(id = new URLSearchParams(location.search).get("report")) {
  byId("public-report").hidden = false;
  const outlet = byId("report-content");
  try {
    const data = await api("/reports/" + encodeURIComponent(id));
    document.title = data.name + "的公开赛战报 · 共生岛";
    byId("report-edition").textContent = data.seasonInfo.title + " · " + (data.status === "finished" ? "正式战报" : "我的参赛记录");
    byId("report-title").textContent = data.name + "的战报";
    const result = node("p", resultText(data), "lede");
    outlet.replaceChildren(result);
    if (data.status === "finished") {
      const share = retryButton("复制公开战报链接 ↗", async () => {
        const url = new URL(data.reportUrl, location.origin).href;
        try { await navigator.clipboard.writeText(url); share.textContent = "战报链接已复制"; }
        catch { const field = node("input"); field.readOnly = true; field.value = url; field.setAttribute("aria-label", "公开战报链接"); share.after(field); field.focus(); field.select(); }
      });
      outlet.append(share);
    }
    if (data.games.length) {
      outlet.append(node("h2", "四场成绩"), summaryTable(["场次", "席位", "结果", "场内名次", "期末资产", "积分"], data.games.map(g => [
        "第 " + g.stage + " 场", g.slot.toUpperCase(), g.eligible ? "存活" : g.status === "collapsed" ? "全岛崩溃" : "席位淘汰", g.rank ?? "—", g.assets, g.points])));
      outlet.append(node("h2", "分场战报"));
      for (const g of data.games) {
        const details = node("details");
        details.append(node("summary", "第 " + g.stage + " 场 · " + g.slot.toUpperCase() + " 席 · " + g.rounds + " 回合"),
          summaryTable(["席位", "对手与选手", "期末资产", "积分"], g.field.map(p => [p.agentId.toUpperCase(), p.name, p.assets, p.points])));
        if (g.decisions?.length) {
          const list = node("ol");
          for (const turn of g.decisions) list.append(node("li", (labels[turn.action] || turn.action) + (turn.reason ? " · " + turn.reason : "")));
          details.append(list);
        }
        outlet.append(details);
      }
      if (data.status === "finished" && data.seasonInfo.status === "open") outlet.append(node("p", "本期名次随完赛成绩更新，赛季截止时确定。选手本人的逐回合行动记录在赛季结束后对外公开。", "section-sub"));
    }
  } catch (error) {
    outlet.replaceChildren(node("p", error.message, "empty-note"), retryButton("重新读取", () => showReport(id)));
  }
}
