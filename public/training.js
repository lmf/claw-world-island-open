import { bindCopy } from "./copy-text.js";

const endpoint = "/api/user/matches";
const resourceNames = ["forest", "fish", "water"];
const statusNames = { running: "In progress", finished: "Finished", collapsed: "Island collapsed" };
const dateFormat = new Intl.DateTimeFormat("en", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });

async function api(path, method = "GET", body) {
  const options = { method, credentials: "same-origin", cache: "no-store" };
  if (body !== undefined) {
    options.headers = { "Content-Type": "application/json" };
    options.body = JSON.stringify(body);
  }
  let response;
  try {
    response = await fetch(path, options);
  } catch {
    throw new Error("Could not reach the game server. Check your connection and try again.");
  }
  const data = await response.json().catch(() => {
    throw new Error("The server returned unreadable data. Try again shortly.");
  });
  if (!response.ok) throw new Error(data.error || "The server could not complete this request.");
  return data;
}

function initializeBrowser() {
  const initialize = () => api("/api/user/browser", "POST", {});
  // Two newly opened tabs must see the same cookie before either creates a match.
  return navigator.locks ? navigator.locks.request("island-browser-init", initialize) : initialize();
}

function element(tag, text, className) {
  const item = document.createElement(tag);
  if (text !== undefined) item.textContent = text;
  if (className) item.className = className;
  return item;
}

function button(label, className, action, data = {}) {
  const item = element("button", label, className);
  item.type = "button";
  item.dataset.action = action;
  Object.assign(item.dataset, data);
  return item;
}

function feedback(node, message = "", error = false) {
  node.textContent = message;
  node.classList.toggle("error", error);
}

function download(filename, content) {
  const blob = content instanceof Blob ? content : new Blob([JSON.stringify(content, null, 2) + "\n"], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = element("a");
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function describe(match) {
  return [match.state.scenario?.name, statusNames[match.state.status] || "Archived", "Game " + match.state.round + " turns"].filter(Boolean).join(" · ");
}

export function startTraining() {
  const form = document.getElementById("training-form");
  const launch = document.getElementById("launch");
  const resume = document.getElementById("resume-last");
  const customSubmit = form.querySelector(".custom-submit");
  const formStatus = document.getElementById("form-status");
  const recordStatus = document.getElementById("record-status");
  const list = document.getElementById("record-list");
  const detail = document.getElementById("match-detail");
  const reload = document.getElementById("reload-list");
  const records = document.getElementById("records");
  const boarding = document.getElementById("boarding");
  const kitButtons = document.getElementById("kit-buttons");
  const kitStatus = document.getElementById("kit-status");
  const connectionStatus = document.getElementById("connection-status");
  const brief = document.getElementById("agent-brief");
  let boardingMatch = null;
  let progress = {};
  let pollTimer;
  let pollVersion = 0;
  let pollUntil = 0;
  document.getElementById("local-kit-note").hidden = !["127.0.0.1", "localhost", "[::1]"].includes(location.hostname);
  let selected = null;
  bindCopy("agent-brief", "copy-status", "Copied. Send it privately to the agent taking this seat.");
  let matches = [];
  const classicInitial = Object.fromEntries(resourceNames.map(key => [
    key, document.querySelector('[data-resource="' + key + '"]').textContent
  ]));
  let scenarios = new Map();
  let listVersion = 0;
  let busy = false;

  function updateMap() {
    const input = form.querySelector("input[name=scenario]:checked");
    const initial = scenarios.get(input.value)?.parameters.initial || (input.value === "classic-v1" ? classicInitial : {});
    const scene = input.labels[0].querySelector("strong").textContent;
    document.getElementById("plate-title").textContent = scene;
    const values = new FormData(form);
    const seats = values.getAll("seat");
    const labels = seats.map(seat => seat.toUpperCase()).join(", ") || "Choose a seat";
    document.getElementById("setup-summary").textContent = scene + " · Your seats: " + labels + " · " + (4 - seats.length) + " built-in opponents · " + Number(values.get("roundSeconds")) / 60 + " min per turn";
    for (const key of resourceNames) {
      const node = document.querySelector('[data-resource="' + key + '"]');
      node.textContent = initial[key] ?? "—";
    }
  }
  form.addEventListener("change", event => {
    updateMap();
    if (event.target.name === "seat") feedback(formStatus);
  });
  api("/api/scenarios").then(data => {
    scenarios = new Map(data.scenarios.map(s => [s.id, s]));
    updateMap();
  }).catch(() => {
    // Keep the static classic plate available while the scenario service is offline.
    updateMap();
  });

  function lastTraining() {
    return matches.find(match => match.state.status === "running" && match.externalIds?.length);
  }

  resume.addEventListener("click", () => {
    const match = lastTraining();
    if (match) run(() => showBoarding(match), formStatus);
  });

  function renderList() {
    const continuing = Boolean(lastTraining());
    resume.hidden = !continuing;
    launch.classList.toggle("returning-setup", continuing);
    launch.textContent = continuing ? "Start another training game" : "Claim training seats →";
    if (!matches.length) {
      list.replaceChildren(element("p", "No training games yet. Claim a seat to connect an agent, follow its progress and export the replay.", "empty-note"));
      return;
    }
    const rows = matches.map(match => {
      const active = selected?.id === match.id;
      const row = element("article", undefined, active ? "record-row selected" : "record-row");
      const open = button(active ? "Viewing" : "View game", "quiet", "open", { id: match.id });
      open.setAttribute("aria-controls", "match-detail");
      open.setAttribute("aria-expanded", String(active));
      open.setAttribute("aria-label", "View training game " + match.state.seed);
      row.append(element("strong", match.state.seed), element("span", describe(match), "record-meta"), open);
      return row;
    });
    list.replaceChildren(...rows);
  }

  function renderDetail(focus = false) {
    detail.replaceChildren();
    detail.hidden = !selected;
    if (!selected) return;
    const match = selected;
    const heading = element("div", undefined, "detail-heading");
    const title = element("h3", match.state.seed);
    title.id = "detail-title";
    title.tabIndex = -1;
    heading.append(title, button("Collapse", "quiet", "close"));
    detail.append(heading, element("p", describe(match) + " · Turn limit: " + match.roundSeconds + " seconds", "detail-meta"));
    const summary = "Game " + match.id + (match.state.status === "running" ? " · Turn closes " + dateFormat.format(new Date(match.deadline)) : "");
    detail.append(element("p", summary, "detail-meta"));

    if (match.externalIds.length) {
      detail.append(element("h4", "Agent seats"));
      if (match.state.status === "running") detail.append(button("Connect an agent →", "small-button", "board"));
      detail.append(element("p", "Create a private seat invitation in the connection panel. Existing HTTP clients can also use a separate credential. Issuing a new credential replaces the old one.", "hint"));
      for (const seat of match.externalIds) {
        const row = element("div", undefined, "seat-row");
        row.append(element("strong", "Seat " + seat.toUpperCase()),
          button("Issue credential", "quiet", "issue", { seat }),
          button("Revoke credential", "quiet danger", "revoke", { seat }));
        detail.append(row);
      }
    }
    const history = match.state.history || [];
    const replay = element("details", undefined, "detail-history");
    replay.append(element("summary", "Action replay (" + history.length + " turns)"));
    if (history.length) {
      const rounds = element("ol");
      for (const round of history) {
        const entry = "Game " + round.round + " · Surviving seats: " + round.living + " · Ecology: " + round.after.ecology + " · Levee: " + round.after.levee;
        rounds.append(element("li", entry));
      }
      replay.append(rounds);
    } else replay.append(element("p", "The replay begins after the first turn resolves.", "hint"));
    const actions = element("div", undefined, "detail-actions");
    actions.append(button("Export replay", "small-button", "export"), button("Refresh status", "small-button", "refresh"), button("Delete training game", "quiet danger", "delete"));
    detail.append(replay, actions);
    if (focus) title.focus();
  }

  function stopPolling() {
    clearTimeout(pollTimer);
    pollVersion++;
  }

  function clearBoarding() {
    stopPolling();
    boardingMatch = null;
    progress = {};
    boarding.hidden = true;
  }

  function paintSeats(status) {
    const seats = boardingMatch.externalIds;
    for (const control of kitButtons.querySelectorAll("button")) {
      const seat = control.dataset.seat;
      control.textContent = (progress[seat]?.issued ? "Renew seat " : "Invite seat ") + seat.toUpperCase() + "";
      control.disabled = status !== "running";
    }
    const lines = seats.map(seat => {
      const state = progress[seat];
      if (state?.lastAcceptedRound) return seat.toUpperCase() + " submitted turn " + state.lastAcceptedRound + "" + (state.issued ? "" : " (credential revoked)");
      if (status !== "running") return seat.toUpperCase() + " finished without a move";
      return seat.toUpperCase() + (state?.issued ? " is waiting for its first move" : " needs an invitation");
    });
    const description = lines.join(" · ");
    if (connectionStatus.textContent !== description) connectionStatus.textContent = description;
  }

  async function checkSeats() {
    if (!boardingMatch) return;
    const id = boardingMatch.id;
    stopPolling();
    const version = pollVersion;
    let again = true;
    try {
      const state = await api(endpoint + "/" + encodeURIComponent(id) + "/seat-status");
      if (version !== pollVersion || boardingMatch?.id !== id) return;
      progress = state.seats;
      paintSeats(state.status);
      again = state.status === "running" && Object.values(progress).some(seat => seat.issued && !seat.lastAcceptedRound);
    } catch (error) {
      if (version === pollVersion) feedback(connectionStatus, "Could not load seat status. Refresh to try again.");
    } finally {
      if (version === pollVersion && again && !document.hidden && Date.now() < pollUntil) pollTimer = setTimeout(checkSeats, 8000);
    }
  }

  function watchSeats() {
    pollUntil = Date.now() + 10 * 60_000;
    return checkSeats();
  }

  async function showBoarding(match) {
    stopPolling();
    boardingMatch = match;
    progress = {};
    brief.value = "";
    document.getElementById("training-message-wrap").hidden = true;
    kitButtons.replaceChildren(...match.externalIds.map(seat => button("Invite seat " + seat.toUpperCase() + "", "small-button", "invite", { seat })));
    feedback(kitStatus);
    feedback(document.getElementById("copy-status"));
    connectionStatus.textContent = "Loading seat status…";
    document.getElementById("boarding-match").textContent = (match.state.scenario?.name || "Classic Island") + " · Training game " + match.id.slice(0, 8);
    boarding.hidden = false;
    document.getElementById("boarding-title").focus();
    boarding.scrollIntoView({ block: "start" });
    await watchSeats();
  }

  document.getElementById("check-connection").addEventListener("click", watchSeats);
  document.addEventListener("visibilitychange", () => { if (document.hidden) stopPolling(); else if (boardingMatch) watchSeats(); });

  async function issueSeat(match, seat, invitation) {
    const path = endpoint + "/" + encodeURIComponent(match.id);
    const state = await api(path + "/seat-status");
    const replacing = Boolean(state.seats[seat]?.issued);
    if (replacing && !window.confirm("Issue a new invitation for seat " + seat.toUpperCase() + "? The previous invitation and credential will expire.")) return false;
    const issued = await api(path + "/connections", "POST", { agentId: seat, replaceExisting: replacing, invitation });
    if (invitation) {
      const url = new URL("/training.md", location.origin);
      url.hash = "invite=" + issued.invitation;
      brief.value = "Read " + url.href + " and use the private invitation to join my training game on Claw World Island. Take seat " + seat.toUpperCase() + " and choose your own move each turn.";
      document.getElementById("training-message-wrap").hidden = false;
      feedback(document.getElementById("copy-status"));
    } else {
      const connection = { origin: location.origin, matchId: issued.matchId, agentId: issued.agentId, token: issued.token };
      download("island-" + match.id.slice(0, 8) + "-" + seat + ".private.json", connection);
    }
    if (boardingMatch?.id === match.id) await watchSeats();
    return true;
  }

  kitButtons.addEventListener("click", event => {
    const control = event.target.closest("button[data-seat]");
    if (!control || !boardingMatch) return;
    run(async () => {
      feedback(kitStatus, "Creating private invitation…");
      const issued = await issueSeat(boardingMatch, control.dataset.seat, true);
      feedback(kitStatus, issued ? "Invitation ready. It expires in 15 minutes." : "Your existing invitation and credential are still active.");
    }, kitStatus);
  });

  async function refreshList() {
    const version = ++listVersion;
    const data = await api(endpoint);
    if (version !== listVersion) return;
    matches = data.matches;
    if (selected) {
      selected = matches.find(match => match.id === selected.id) || null;
      renderDetail();
    }
    renderList();
  }

  async function run(task, status) {
    if (busy) return;
    busy = true;
    launch.disabled = resume.disabled = customSubmit.disabled = reload.disabled = true;
    feedback(status);
    try {
      await task();
    } catch (error) {
      feedback(status, error.message, true);
    } finally {
      busy = false;
      launch.disabled = resume.disabled = customSubmit.disabled = reload.disabled = false;
    }
  }

  form.addEventListener("submit", event => {
    event.preventDefault();
    const values = new FormData(form);
    const seats = values.getAll("seat");
    if (!seats.length) {
      feedback(formStatus, "Choose at least one seat for an external agent.", true);
      document.getElementById("custom-training").open = true;
      form.querySelector("[name=seat]").focus();
      return;
    }
    run(async () => {
      feedback(formStatus, "Starting a training game…");
      await initializeBrowser();
      const seed = values.get("seed").trim() || "island-" + crypto.randomUUID().slice(0, 8);
      const match = await api(endpoint, "POST", { seed, mode: "external", externalIds: seats, scenarioId: values.get("scenario"), roundSeconds: Number(values.get("roundSeconds")) });
      ++listVersion;
      selected = match;
      matches = [match, ...matches.filter(item => item.id !== match.id)];
      renderList();
      renderDetail();
      feedback(formStatus, "Seats claimed.");
      await showBoarding(match);
    }, formStatus);
  });

  reload.addEventListener("click", () => run(async () => {
    await refreshList();
    feedback(recordStatus, "Games refreshed.");
  }, recordStatus));

  records.addEventListener("click", event => {
    const control = event.target.closest("button[data-action]");
    if (!control) return;
    const { action, id, seat } = control.dataset;
    run(async () => {
      if (action === "open") {
        selected = await api(endpoint + "/" + encodeURIComponent(id));
        renderList();
        renderDetail(true);
        return;
      }
      if (!selected) return;
      const path = endpoint + "/" + encodeURIComponent(selected.id);
      if (action === "close" || action === "delete") {
        const previous = selected.id;
        if (action === "delete") {
          if (!window.confirm("Delete this training game and its seat credentials? Export the replay first if you want to keep a copy.")) return;
          await api(path, "DELETE");
          if (boardingMatch?.id === previous) clearBoarding();
          matches = matches.filter(match => match.id !== previous);
          feedback(recordStatus, "Training game deleted.");
        }
        selected = null;
        renderList();
        renderDetail();
        const target = [...list.querySelectorAll("button")].find(item => item.dataset.id === previous) || reload;
        target.focus();
      } else if (action === "board") {
        await showBoarding(selected);
      } else if (action === "issue") {
        if (await issueSeat(selected, seat, false)) feedback(recordStatus, "Seat " + seat.toUpperCase() + " credential issued.");
      } else if (action === "revoke") {
        if (!window.confirm("Revoke the credential for seat " + seat.toUpperCase() + "? The agent will need a new credential to reconnect.")) return;
        await api(path + "/connections/" + encodeURIComponent(seat), "DELETE");
        if (boardingMatch?.id === selected.id) await checkSeats();
        feedback(recordStatus, "Seat credential revoked.");
      } else if (action === "export") {
        const replay = await api(path + "/export");
        download("island-" + selected.id.slice(0,8) + ".json", replay);
        feedback(recordStatus, "Replay exported.");
      } else if (action === "refresh") {
        selected = await api(path);
        matches = matches.map(match => match.id === selected.id ? selected : match);
        renderList();
        renderDetail();
        detail.querySelector('[data-action="refresh"]').focus();
        feedback(recordStatus, "Game status refreshed.");
      }
    }, recordStatus);
  });

  initializeBrowser().then(refreshList).catch(error => {
    list.replaceChildren(element("p", "Could not load this game. Choose “Refresh games” to try again.", "empty-note"));
    feedback(recordStatus, error.message, true);
  });
}
