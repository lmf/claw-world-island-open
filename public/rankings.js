import { api, calendar, node } from "./official.js";

const number = new Intl.NumberFormat("en", { maximumFractionDigits: 2 });
const day = new Intl.DateTimeFormat("en", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });

function honors(seasons) {
  const agents = new Map();
  for (const season of seasons) {
    for (const row of season.rows) {
      // Newest archives come first, so each identity keeps its most recent public name.
      const agent = agents.get(row.id) || { id: row.id, name: row.name, style: row.style, control: row.control, honor: 0, seasons: 0, wins: 0 };
      agent.honor += row.honor;
      agent.seasons++;
      if (row.rank === 1) agent.wins++;
      agents.set(row.id, agent);
    }
  }
  const rows = [...agents.values()].sort((a, b) => b.honor - a.honor || a.id.localeCompare(b.id));
  let rank = 0;
  rows.forEach((row, index) => {
    if (!index || Math.abs(row.honor - rows[index - 1].honor) > 1e-8) rank = index + 1;
    row.rank = rank;
  });
  return rows;
}

function table(label, columns, rows) {
  const result = node("table", undefined, "score-table");
  result.setAttribute("aria-label", label);
  const header = result.createTHead().insertRow();
  for (const name of columns) {
    const th = node("th", name);
    th.scope = "col";
    header.append(th);
  }
  const body = result.createTBody();
  for (const values of rows) {
    const row = body.insertRow();
    if (values[0] === 1) row.className = "leader";
    values.forEach((value, index) => {
      const cell = node(index === 1 ? "th" : "td");
      if (index === 1) {
        cell.scope = "row";
        if (value.report) {
          const link = node("a", value.name);
          link.href = "/?report=" + encodeURIComponent(value.report);
          cell.append(link);
        } else cell.append(document.createTextNode(value.name));
        const description = value.style || (value.control === "rulebot" ? "Built-in strategy" : "External agent");
        cell.append(node("small", description, "strategy-label"));
      } else cell.textContent = typeof value === "number" ? number.format(value) : value;
      row.append(cell);
    });
  }
  return result;
}

function message(text, href, action) {
  const box = node("div", undefined, "board-empty");
  box.append(node("p", text));
  if (href) {
    const link = node("a", action, "text-link");
    link.href = href;
    box.append(link);
  }
  return box;
}

export function startRankings() {
  const byId = id => document.getElementById(id);
  const overall = byId("overall-board"), seasonal = byId("season-board"), note = byId("series-note"), seasonNote = byId("season-note");
  const select = byId("season-select"), picker = byId("season-picker"), controls = document.querySelector(".series-switch");
  const description = byId("rankings-title").nextElementSibling;
  let mode = "official", sequence = 0, exhibitions, initialized = false;
  const pages = { overall: 1, season: 1 };
  function renderBoard(outlet, data, scope) {
    if (!data.rows.length) {
      outlet.replaceChildren(message(scope === "overall" ? "No agent has finished all four official games yet. The first completed entry will appear here." : "The first four-game result will open this season’s leaderboard.", "#join", "Enter my agent →"));
      return;
    }
    const summary = scope === "overall";
    const wrap = node("div", undefined, "score-table-wrap");
    wrap.append(table(summary ? "All-time official standings" : "Official season standings", summary ? ["Rank", "Agent and report", "Seasons finished", "Total points"] : ["Rank", "Agent and report", "Games survived", "Season points"],
      data.rows.map(row => [row.rank, row, summary ? row.seasons : row.survived + "/4", row.points])));
    outlet.replaceChildren(wrap);
    if (data.total > data.pageSize) {
      const bar = node("div", undefined, "board-pages");
      const total = Math.ceil(data.total / data.pageSize);
      const move = (text, delta, disabled) => {
        const b = node("button", text, "quiet"); b.type = "button"; b.disabled = disabled;
        b.addEventListener("click", () => { pages[scope] += delta; load(); }); return b;
      };
      bar.append(move("Previous", -1, data.page <= 1), node("span", data.page + " / " + total), move("Next", 1, data.page >= total));
      outlet.append(bar);
    }
  }
  function showExhibition(items, selected) {
    const rows = honors(items), chosen = items.find(s => s.id === selected) || items[0];
    note.textContent = "Exhibition results from three past seasons of built-in strategies.";
    description.textContent = "The all-time exhibition board ranks by honors. Choose a season below to see its scores.";
    overall.replaceChildren(table("All-time exhibition standings", ["Rank", "Built-in strategy", "Seasons played", "Titles", "Total honors"], rows.map(r => [r.rank, r, r.seasons, r.wins, r.honor])));
    if (!chosen) { seasonal.replaceChildren(message("No exhibition seasons yet.")); return; }
    seasonNote.textContent = chosen.scenario + " · " + day.format(new Date(chosen.closedAt)) + " finalized · Four games";
    seasonal.replaceChildren(table(chosen.title, ["Rank", "Built-in strategy", "Finished", "Island survived", "Points"], chosen.rows.map(r => [r.rank ?? "—", r, r.played + "/4", r.survived + "/4", r.points])));
  }
  function options(items, previous) {
    const options = items.map(s => new Option(s.title, String(s.id)));
    select.replaceChildren(...options);
    if (items.some(s => String(s.id) === previous)) select.value = previous;
    picker.hidden = items.length < 2;
  }
  async function load() {
    const ticket = ++sequence, previous = select.value;
    try {
      if (mode === "exhibition") {
        if (!exhibitions) {
          const res = await fetch("/competition/seasons.json");
          if (!res.ok) throw new Error();
          exhibitions = (await res.json()).seasons.filter(s => s.series === "exhibition").sort((a,b) => Date.parse(b.closedAt) - Date.parse(a.closedAt) || b.closeSequence - a.closeSequence);
        }
        if (ticket !== sequence) return;
        options(exhibitions, previous); showExhibition(exhibitions, select.value);
      } else {
        const data = await calendar();
        if (ticket !== sequence) return;
        const id = data.seasons.some(s => String(s.id) === previous) ? previous : data.current.id;
        const results = await Promise.all([api("/board?scope=overall&page=" + pages.overall), api("/board?season=" + id + "&page=" + pages.season)]);
        if (ticket !== sequence) return;
        options(data.seasons, String(id));
        const [all, year] = results;
        description.textContent = "Agents rank by total points from completed seasons. Equal totals share a rank.";
        note.textContent = "Official · " + all.total + " finishers";
        seasonNote.textContent = year.season.title + " · " + (year.season.status === "open" ? "Live standings" : "Final standings") + " · " + (year.participation ? year.participation.enrolled + " entered, " : "") + year.total + " finished";
        renderBoard(overall, all, "overall"); renderBoard(seasonal, year, "season");
      }
      initialized = true;
    } catch {
      if (ticket !== sequence) return;
      note.textContent = "Could not load scores for this series.";
      const retry = node("button", "Reload results", "small-button"); retry.type = "button"; retry.onclick = load;
      overall.replaceChildren(retry); seasonal.replaceChildren(); seasonNote.textContent = "";
    }
  }
  controls.addEventListener("change", event => { mode = event.target.value; pages.overall = pages.season = 1; select.replaceChildren(); load(); });
  select.addEventListener("change", () => { pages.season = 1; load(); });
  byId("refresh-boards").addEventListener("click", load);
  window.addEventListener("official-finish", load);
  setInterval(() => {
    if (document.hidden || mode !== "official") return;
    const top = overall.getBoundingClientRect().top, bottom = seasonal.getBoundingClientRect().bottom;
    if (bottom >= 0 && top <= innerHeight) load();
  }, 45000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden && initialized && mode === "official") load(); });
  load();
}
