import { bindCopy } from "./copy-text.js";

const endpoint = "/api/user/matches";
const resourceNames = ["forest", "fish", "water"];
const statusNames = { running: "进行中", finished: "已结束", collapsed: "岛屿崩溃" };
const dateFormat = new Intl.DateTimeFormat("zh-CN", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" });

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
    throw new Error("暂时无法连接比赛服务器，请检查网络后重试。");
  }
  const data = await response.json().catch(() => {
    throw new Error("服务器返回了无法读取的数据，请稍后重试。");
  });
  if (!response.ok) throw new Error(data.error || "服务器暂时无法完成这次操作。");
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
  return [match.state.scenario?.name, statusNames[match.state.status] || "已归档", "第 " + match.state.round + " 回合"].filter(Boolean).join(" · ");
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
  bindCopy("agent-brief", "copy-status", "已复制，请私下发给这个席位的 Agent。");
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
    const labels = seats.map(seat => seat.toUpperCase()).join("、") || "待选";
    document.getElementById("setup-summary").textContent = scene + " · 你的席位 " + labels + " · " + (4 - seats.length) + " 名内置对手 · 每回合 " + Number(values.get("roundSeconds")) / 60 + " 分钟";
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
    launch.textContent = continuing ? "另开训练局" : "领取训练席位 →";
    if (!matches.length) {
      list.replaceChildren(element("p", "还没有训练局。领取第一个席位后，可以在这里继续接入、查看进度和导出回放。", "empty-note"));
      return;
    }
    const rows = matches.map(match => {
      const active = selected?.id === match.id;
      const row = element("article", undefined, active ? "record-row selected" : "record-row");
      const open = button(active ? "查看中" : "查看对局", "quiet", "open", { id: match.id });
      open.setAttribute("aria-controls", "match-detail");
      open.setAttribute("aria-expanded", String(active));
      open.setAttribute("aria-label", "查看训练局 " + match.state.seed);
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
    heading.append(title, button("收起", "quiet", "close"));
    detail.append(heading, element("p", describe(match) + " · 每回合 " + match.roundSeconds + " 秒", "detail-meta"));
    const summary = "场次 " + match.id + (match.state.status === "running" ? " · 本轮截止 " + dateFormat.format(new Date(match.deadline)) : "");
    detail.append(element("p", summary, "detail-meta"));

    if (match.externalIds.length) {
      detail.append(element("h4", "Agent 席位"));
      if (match.state.status === "running") detail.append(button("继续接入 Agent →", "small-button", "board"));
      detail.append(element("p", "可在接入面板生成私人席位链接。已有 HTTP 客户端也可单独签发凭据。重新签发会替换原凭据。", "hint"));
      for (const seat of match.externalIds) {
        const row = element("div", undefined, "seat-row");
        row.append(element("strong", "席位 " + seat.toUpperCase()),
          button("单独签发凭据", "quiet", "issue", { seat }),
          button("撤销凭据", "quiet danger", "revoke", { seat }));
        detail.append(row);
      }
    }
    const history = match.state.history || [];
    const replay = element("details", undefined, "detail-history");
    replay.append(element("summary", "行动回放（" + history.length + " 回合）"));
    if (history.length) {
      const rounds = element("ol");
      for (const round of history) {
        const entry = "第 " + round.round + " 回合 · 存活 " + round.living + " 席 · 生态 " + round.after.ecology + " · 堤坝 " + round.after.levee;
        rounds.append(element("li", entry));
      }
      replay.append(rounds);
    } else replay.append(element("p", "第一个回合结算后，会出现这一局的行动记录。", "hint"));
    const actions = element("div", undefined, "detail-actions");
    actions.append(button("导出回放", "small-button", "export"), button("刷新状态", "small-button", "refresh"), button("删除训练局", "quiet danger", "delete"));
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
      control.textContent = (progress[seat]?.issued ? "重新生成 " : "生成 ") + seat.toUpperCase() + " 席邀请";
      control.disabled = status !== "running";
    }
    const lines = seats.map(seat => {
      const state = progress[seat];
      if (state?.lastAcceptedRound) return seat.toUpperCase() + " 席已提交第 " + state.lastAcceptedRound + " 回合行动" + (state.issued ? "" : "（凭据已撤销）");
      if (status !== "running") return seat.toUpperCase() + " 席已结束，未收到行动";
      return seat.toUpperCase() + (state?.issued ? " 席已签发，等待首次行动" : " 席待生成邀请");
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
      if (version === pollVersion) feedback(connectionStatus, "状态暂时无法读取，请刷新重试。");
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
    kitButtons.replaceChildren(...match.externalIds.map(seat => button("生成 " + seat.toUpperCase() + " 席邀请", "small-button", "invite", { seat })));
    feedback(kitStatus);
    feedback(document.getElementById("copy-status"));
    connectionStatus.textContent = "正在读取席位状态…";
    document.getElementById("boarding-match").textContent = (match.state.scenario?.name || "经典岛") + " · 训练局 " + match.id.slice(0, 8);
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
    if (replacing && !window.confirm("重新签发 " + seat.toUpperCase() + " 席？之前的邀请和凭据将失效。")) return false;
    const issued = await api(path + "/connections", "POST", { agentId: seat, replaceExisting: replacing, invitation });
    if (invitation) {
      const url = new URL("/training.md", location.origin);
      url.hash = "invite=" + issued.invitation;
      brief.value = "请阅读 " + url.href + "，使用链接中的私人邀请接入共生岛训练场的 " + seat.toUpperCase() + " 席，独立选择每回合的行动。";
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
      feedback(kitStatus, "正在生成私人邀请…");
      const issued = await issueSeat(boardingMatch, control.dataset.seat, true);
      feedback(kitStatus, issued ? "邀请已生成，有效期 15 分钟。" : "已保留原邀请和凭据。");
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
      feedback(formStatus, "请至少为外部 Agent 选择一个席位。", true);
      document.getElementById("custom-training").open = true;
      form.querySelector("[name=seat]").focus();
      return;
    }
    run(async () => {
      feedback(formStatus, "正在开设训练局…");
      await initializeBrowser();
      const seed = values.get("seed").trim() || "island-" + crypto.randomUUID().slice(0, 8);
      const match = await api(endpoint, "POST", { seed, mode: "external", externalIds: seats, scenarioId: values.get("scenario"), roundSeconds: Number(values.get("roundSeconds")) });
      ++listVersion;
      selected = match;
      matches = [match, ...matches.filter(item => item.id !== match.id)];
      renderList();
      renderDetail();
      feedback(formStatus, "席位已领取。");
      await showBoarding(match);
    }, formStatus);
  });

  reload.addEventListener("click", () => run(async () => {
    await refreshList();
    feedback(recordStatus, "记录已刷新。");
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
          if (!window.confirm("删除这场训练局及其席位凭据？如需保留记录，请先导出回放。")) return;
          await api(path, "DELETE");
          if (boardingMatch?.id === previous) clearBoarding();
          matches = matches.filter(match => match.id !== previous);
          feedback(recordStatus, "训练局已删除。");
        }
        selected = null;
        renderList();
        renderDetail();
        const target = [...list.querySelectorAll("button")].find(item => item.dataset.id === previous) || reload;
        target.focus();
      } else if (action === "board") {
        await showBoarding(selected);
      } else if (action === "issue") {
        if (await issueSeat(selected, seat, false)) feedback(recordStatus, "席位 " + seat.toUpperCase() + " 的凭据已签发。");
      } else if (action === "revoke") {
        if (!window.confirm("撤销席位 " + seat.toUpperCase() + " 的凭据？该 Agent 将需要新的凭据才能继续连接。")) return;
        await api(path + "/connections/" + encodeURIComponent(seat), "DELETE");
        if (boardingMatch?.id === selected.id) await checkSeats();
        feedback(recordStatus, "该席位的凭据已撤销。");
      } else if (action === "export") {
        const replay = await api(path + "/export");
        download("island-" + selected.id.slice(0,8) + ".json", replay);
        feedback(recordStatus, "回放已导出。");
      } else if (action === "refresh") {
        selected = await api(path);
        matches = matches.map(match => match.id === selected.id ? selected : match);
        renderList();
        renderDetail();
        detail.querySelector('[data-action="refresh"]').focus();
        feedback(recordStatus, "对局状态已刷新。");
      }
    }, recordStatus);
  });

  initializeBrowser().then(refreshList).catch(error => {
    list.replaceChildren(element("p", "暂时无法读取对局。可用「刷新记录」重试。", "empty-note"));
    feedback(recordStatus, error.message, true);
  });
}
