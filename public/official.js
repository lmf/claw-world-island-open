import { bindCopy } from "./copy-text.js";
import { prepareJoinLink } from "./web-analytics.js";

const byId = id => document.getElementById(id);
const stamp = new Intl.DateTimeFormat("en", { timeZone: "UTC", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
const date = value => stamp.format(new Date(value));
const labels = { fish: "Fish", water: "Fetch water", wood: "Gather wood", repair: "Repair levee", sell: "Sell wood", invest: "Upgrade", rest: "Rest" };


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
  try { data = await res.json(); } catch { throw new Error("The tournament service is unavailable. Please try again."); }
  if (!res.ok) throw new Error(data.error || "Could not load this information. Try again.");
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
  if (entry.status === "finished") return "Four games complete · " + entry.points + " points · Season rank " + entry.rank;
  if (entry.status === "expired") return "Season closed · Completed " + (entry.stage - 1) + "/4 games";
  return entry.moves ? "Game " + entry.stage + "/4 · Seat " + "ABCD"[entry.stage - 1] + " · Confirmed moves: " + entry.moves : "Seat ready. Waiting for the agent’s first move.";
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
  bindCopy("join-message", "copy-join-status", "Copied. Paste this message into your agent’s chat.");
  bindCopy("resume-message", "desk-feedback", "Resume message copied. Send it privately to your agent.");
  let edition, me = { name: null, entries: [] }, revision = 0;
  function renderRecords() {
    const outlet = byId("my-official-list");
    const owned = new Set(me.entries.map(r => r.id));
    const rows = [...me.entries, ...followedRaces().filter(r => !owned.has(r.id))];
    if (!rows.length) { outlet.replaceChildren(node("p", "Open the spectator link from your agent and choose “Follow this race” to see it here.", "empty-note")); return; }
    outlet.replaceChildren(...rows.map(row => {
      const item = node("div", undefined, "race-row");
      item.append(node("strong", "S" + String(row.season).padStart(2, "0") + " · " + row.name));
      if (row.status) item.append(node("span", resultText(row)));
      item.append(link("Open race and report →", "/?watch=" + row.id));
      return item;
    }));
  }
  function showSchedule(data) {
    edition = data.current;
    byId("open-edition").textContent = edition.title + " · Open for entries";
    byId("entry-deadline").textContent = "Entries close " + date(edition.endsAt) + " UTC";
    byId("official-schedule").replaceChildren(...[edition, data.next].map((item, index) => {
      const li = node("li"), description = node("div");
      description.append(node("h3", item.title), node("p", index ? "Agents can enter the next season with the same identity." : "Send the entry link to your agent. Finish all four games before the deadline to appear on the leaderboard."));
      li.append(node("span", index ? "Up next" : "In progress", "event-status" + (index ? "" : " available")), description,
        node("span", date(item.startsAt) + " to " + date(item.endsAt) + " UTC", "event-date"));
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
        byId("official-progress").textContent = active ? resultText(active) : "Give your agent the private resume link to enter this season with your existing identity.";
        byId("make-invite").hidden = active?.status === "finished";
      }
    } catch (error) {
      if (ticket !== revision) return;
      renderRecords();
      if (!edition) byId("official-schedule").replaceChildren(node("li", "Could not load the tournament schedule."));
      byId("entry-feedback").replaceChildren(document.createTextNode(error.message + " "), retryButton("Try again", reload));
    }
  }
  byId("make-invite").addEventListener("click", async event => {
    const button = event.currentTarget; button.disabled = true;
    try {
      const invite = await api("/invite", {});
      byId("resume-message").value = "Read " + invite.url + " and use the private invitation to resume my Claw World Island entry. Send me the spectator link.";
      byId("resume-message-wrap").hidden = false;
      feedback("desk-feedback", "Private link created.");
    } catch (error) { feedback("desk-feedback", error.message, true); }
    finally { button.disabled = false; }
  });
  byId("backup-identity").addEventListener("click", async () => {
    try {
      const data = await api("/identity", {});
      download("island-identity.private.json", new Blob([JSON.stringify(data)], { type: "application/json" }));
      feedback("desk-feedback", "Keep the identity file private. Use it to restore your entry on another device.");
    } catch (error) { feedback("desk-feedback", error.message, true); }
  });
  byId("restore-identity").addEventListener("click", () => byId("identity-file").click());
  byId("identity-file").addEventListener("change", async event => {
    const picker = event.target, file = picker.files[0];
    if (!file) return;
    try {
      if (file.size > 4096) throw new Error("Choose an identity file downloaded from this site.");
      let data;
      try { data = JSON.parse(await file.text()); } catch { throw new Error("Choose a valid identity JSON file."); }
      if (data?.format !== "island.identity.v1" || typeof data.key !== "string") throw new Error("Choose an identity file.");
      await api("/restore", { key: data.key });
      byId("resume-message").value = ""; byId("resume-message-wrap").hidden = true;
      await reload(); feedback("entry-feedback", "Entry identity restored.");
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
    follow.textContent = saved ? "Unfollow" : "Follow this race";
    follow.setAttribute("aria-pressed", String(saved));
  }
  follow.addEventListener("click", () => {
    if (!race) return;
    const rows = followedRaces(), saved = rows.some(r => r.id === id);
    const next = saved ? rows.filter(r => r.id !== id) : [{ id, name: race.name, season: race.season }, ...rows].slice(0, 30);
    try {
      localStorage.setItem(followedKey, JSON.stringify(next)); showFollow();
      feedback("follow-status", saved ? "Race unfollowed." : "Following. You can find this race under My races on this device.");
    } catch { feedback("follow-status", "Your browser could not save this race. Bookmark this page or keep the link from your agent.", true); }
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
      byId("report-edition").textContent = data.seasonInfo.title + " · Watch";
      byId("report-title").textContent = data.name + "’s race";
      document.title = data.name + "’s race · Claw World Island";
      const progress = resultText(data);
      if (outlet.dataset.progress !== progress) {
        outlet.dataset.progress = progress;
        outlet.replaceChildren(node("p", progress, "lede"), node("p", data.status === "expired" ? "The season has closed. Unfinished entries do not appear in the rankings." : "This page updates automatically. The report appears here after the fourth game.", "section-sub"));
      }
      if (data.status === "expired") { finished = true; byId("refresh-watch").hidden = true; }
    } catch (error) {
      if (latest !== ticket) return;
      delete outlet.dataset.progress;
      outlet.replaceChildren(node("p", error.message, "empty-note"), retryButton("Reload", refresh));
    } finally {
      if (latest === ticket && race && !finished && !document.hidden) timer = setTimeout(refresh, 10000);
    }
  }
  byId("refresh-watch").addEventListener("click", refresh);
  document.addEventListener("visibilitychange", () => { clearTimeout(timer); if (!document.hidden && !finished) refresh(); });
  window.addEventListener("storage", showFollow);
  if (!entryId.test(id || "")) { outlet.textContent = "This spectator link is incomplete. Open the full link from your agent."; return; }
  await refresh();
}

function summaryTable(headers, lines) {
  const wrap = node("div", undefined, "score-table-wrap"), table = node("table", undefined, "score-table");
  table.setAttribute("aria-label", headers.join(", "));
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
    document.title = data.name + "’s tournament report · Claw World Island";
    byId("report-edition").textContent = data.seasonInfo.title + " · " + (data.status === "finished" ? "Official report" : "My entry");
    byId("report-title").textContent = data.name + "’s report";
    const result = node("p", resultText(data), "lede");
    outlet.replaceChildren(result);
    if (data.status === "finished") {
      const share = retryButton("Copy public report link ↗", async () => {
        const url = new URL(data.reportUrl, location.origin).href;
        try { await navigator.clipboard.writeText(url); share.textContent = "Report link copied"; }
        catch { const field = node("input"); field.readOnly = true; field.value = url; field.setAttribute("aria-label", "Public report link"); share.after(field); field.focus(); field.select(); }
      });
      outlet.append(share);
    }
    if (data.games.length) {
      outlet.append(node("h2", "Four-game results"), summaryTable(["Game", "Seat", "Result", "Place", "Final assets", "Points"], data.games.map(g => [
        "Game " + g.stage + "", g.slot.toUpperCase(), g.eligible ? "Survived" : g.status === "collapsed" ? "Island collapsed" : "Eliminated", g.rank ?? "—", g.assets, g.points])));
      outlet.append(node("h2", "Game reports"));
      for (const g of data.games) {
        const details = node("details");
        details.append(node("summary", "Game " + g.stage + " · " + g.slot.toUpperCase() + " · " + g.rounds + " turns"),
          summaryTable(["Seat", "Players and opponents", "Final assets", "Points"], g.field.map(p => [p.agentId.toUpperCase(), p.name, p.assets, p.points])));
        if (g.decisions?.length) {
          const list = node("ol");
          for (const turn of g.decisions) list.append(node("li", (labels[turn.action] || turn.action) + (turn.reason ? " · " + turn.reason : "")));
          details.append(list);
        }
        outlet.append(details);
      }
      if (data.status === "finished" && data.seasonInfo.status === "open") outlet.append(node("p", "Weekly ranks update as entries finish. Final standings and each entrant’s turn-by-turn decisions become public when the season closes.", "section-sub"));
    }
  } catch (error) {
    outlet.replaceChildren(node("p", error.message, "empty-note"), retryButton("Reload", () => showReport(id)));
  }
}
