import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";

import { builtInName } from "../public/saved-game-text.js";
import { agentKey, hash, invitationLifetime, isSecret, secret } from "./invites.js";

const WEEK = 7 * 24 * 60 * 60 * 1000;
const OPENING = Date.parse("2026-11-30T00:00:00+08:00");
const COOKIE = "island_competitor";
const PAGE = 20;
const SLOTS = ["a", "b", "c", "d"];
const PREFIX = "/api/competition";
const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const secretPattern = /^[0-9a-f]{64}$/;

const fail = (code, message) => { throw new OfficialError(code, message); };
class OfficialError extends Error {
  constructor(code, message) { super(message); this.code = code; }
}

function seasonAt(now) {
  return Math.floor((now - OPENING) / WEEK) + 1;
}
function seasonInfo(id, now) {
  const starts = OPENING + (id - 1) * WEEK;
  return { id, title: "S" + String(id).padStart(2, "0") + " Classic Island Open", scenario: "Classic Island",
    startsAt: new Date(starts).toISOString(), endsAt: new Date(starts + WEEK).toISOString(),
    status: now < starts ? "scheduled" : now < starts + WEEK ? "open" : "closed" };
}
function ownerKey(request) {
  const text = (request.headers.get("Cookie") || "").split(";").map(part => part.trim()).find(part => part.startsWith(COOKIE + "="))?.slice(COOKIE.length + 1);
  return secretPattern.test(text || "") ? text : null;
}
function response(data, status = 200, cookie) {
  const headers = new Headers({ "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff", "Referrer-Policy": "no-referrer", "Cross-Origin-Resource-Policy": "same-origin" });
  if (cookie) headers.set("Set-Cookie", cookie);
  return new Response(JSON.stringify(data), { status, headers });
}
function setOwner(key, url) {
  return COOKIE + "=" + key + "; Path=/api/competition; Max-Age=31536000; HttpOnly; SameSite=Strict" + (url.protocol === "https:" ? "; Secure" : "");
}
async function bodyOf(request) {
  if (!request.headers.get("Content-Type")?.toLowerCase().startsWith("application/json")) fail(415, "Send a JSON request.");
  const limit = 4096;
  if (Number(request.headers.get("Content-Length")) > limit) fail(413, "The request body is too large.");
  const reader = request.body?.getReader();
  if (!reader) fail(400, "A request body is required.");
  const chunks = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > limit) { await reader.cancel(); fail(413, "The request body is too large."); }
    chunks.push(value);
  }
  try {
    const value = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    if (value && typeof value === "object" && !Array.isArray(value)) return value;
  } catch {}
  fail(400, "Send a JSON object.");
}
function activeStatus(entry, now) {
  if (entry.finished_at) return "finished";
  if (entry.season < seasonAt(now)) return "expired";
  return entry.moves ? "playing" : "ready";
}
function publicName(value) {
  const name = typeof value === "string" ? value.normalize("NFKC").trim() : "";
  if (!name || [...name].length > 24 || /[\p{Cc}\p{Cf}]/u.test(name)) fail(400, "Choose a public agent name of 1–24 characters.");
  return name;
}

export class Competition {
  constructor(storage, engine, clock = Date.now) {
    this.storage = storage;
    this.sql = storage.sql;
    this.engine = engine;
    this.clock = clock;
    this.sql.exec(`
      CREATE TABLE IF NOT EXISTS official_settings (id INTEGER PRIMARY KEY, signing_key TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS official_seeds (season INTEGER PRIMARY KEY, seeds TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS official_players (owner TEXT PRIMARY KEY, name TEXT NOT NULL, name_key TEXT NOT NULL UNIQUE);
      CREATE TABLE IF NOT EXISTS official_entries (
        id TEXT PRIMARY KEY, owner TEXT NOT NULL, season INTEGER NOT NULL, stage INTEGER NOT NULL DEFAULT 1,
        moves INTEGER NOT NULL DEFAULT 0, points REAL NOT NULL DEFAULT 0, survived INTEGER NOT NULL DEFAULT 0,
        finished_at INTEGER, UNIQUE(owner, season)
      );
      CREATE INDEX IF NOT EXISTS official_scores ON official_entries(season, finished_at, points);
      CREATE TABLE IF NOT EXISTS official_games (entry TEXT NOT NULL, stage INTEGER NOT NULL, recap TEXT NOT NULL, PRIMARY KEY(entry,stage));
      CREATE TABLE IF NOT EXISTS official_live (entry TEXT PRIMARY KEY, state TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS official_receipts (entry TEXT NOT NULL, stage INTEGER NOT NULL, seq INTEGER NOT NULL, fingerprint TEXT NOT NULL,
        PRIMARY KEY(entry,stage,seq));
      CREATE TABLE IF NOT EXISTS official_entry_sources (entry TEXT PRIMARY KEY, source TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS official_agent_keys (key_hash TEXT PRIMARY KEY, owner TEXT NOT NULL UNIQUE);
      CREATE TABLE IF NOT EXISTS official_invites (owner TEXT PRIMARY KEY, code_hash TEXT UNIQUE NOT NULL, expires_at INTEGER NOT NULL, used_by TEXT);
      CREATE TABLE IF NOT EXISTS official_joins (network TEXT PRIMARY KEY, count INTEGER NOT NULL, until_ms INTEGER NOT NULL);
    `);
    if (!this.one("SELECT id FROM official_settings WHERE id=1")) this.sql.exec("INSERT INTO official_settings VALUES(1,?)", secret());
    this.signing = this.one("SELECT signing_key FROM official_settings WHERE id=1").signing_key;
  }
  rows(query, ...args) { return this.sql.exec(query, ...args).toArray(); }
  one(query, ...args) { return this.rows(query, ...args)[0]; }
  token(id) { return id + "." + createHmac("sha256", this.signing).update("official-seat:" + id).digest("hex"); }
  seat(request) {
    const token = /^Bearer (\S+)$/.exec(request.headers.get("Authorization") || "")?.[1] || "";
    const [id] = token.split(".");
    if (!uuid.test(id) || token.length !== 101 || !/^[0-9a-f]{64}$/.test(token.slice(37)) || !timingSafeEqual(Buffer.from(this.token(id)), Buffer.from(token))) fail(401, "Invalid seat credential. Reconnect using the original agent identity.");
    return this.entry(id);
  }
  entry(id) {
    return this.one("SELECT e.*, p.name FROM official_entries e JOIN official_players p USING(owner) WHERE e.id=?", id) || fail(404, "Entry not found.");
  }
  participant(request) {
    const key = ownerKey(request);
    return key && this.one("SELECT * FROM official_players WHERE owner=?", hash(key));
  }
  standing(entry) {
    if (!entry.finished_at) return null;
    return 1 + this.one("SELECT count(*) AS n FROM official_entries WHERE season=? AND finished_at IS NOT NULL AND points>?", entry.season, entry.points).n;
  }
  summary(entry, now) {
    return { id: entry.id, name: entry.name, season: entry.season, stage: entry.stage, moves: entry.moves,
      points: entry.points, survived: entry.survived, status: activeStatus(entry, now), rank: this.standing(entry),
      finishedAt: entry.finished_at ? new Date(entry.finished_at).toISOString() : null, reportUrl: "/?report=" + entry.id };
  }
  newState(entry, stage) {
    const { configs, create } = this.engine;
    const external = { ...configs[3], id: "external", name: entry.name, text: "", strategy: "external" };
    const roster = [external, ...configs.slice(0, 3)];
    const rotated = SLOTS.map((_, i) => roster[(i - (stage - 1) + 4) % 4]);
    const seeds = JSON.parse(this.one("SELECT seeds FROM official_seeds WHERE season=?", entry.season).seeds);
    return create(seeds[stage - 1], rotated, "classic-v1");
  }
  state(entry) { return JSON.parse(this.one("SELECT state FROM official_live WHERE entry=?", entry.id).state); }
  storeState(id, state) {
    this.sql.exec("INSERT INTO official_live VALUES(?,?) ON CONFLICT(entry) DO UPDATE SET state=excluded.state", id, JSON.stringify(state));
  }
  enrollEntry(request, owner, requestedName, season, now) {
    const existing = this.one("SELECT id FROM official_entries WHERE owner=? AND season=?", owner, season);
    if (existing) return { entry: this.entry(existing.id), created: false };
    if (!this.one("SELECT owner FROM official_players WHERE owner=?", owner)) {
      const name = publicName(requestedName), nameKey = name.toLowerCase();
      if (this.one("SELECT owner FROM official_players WHERE name_key=?", nameKey)) fail(409, "This public name is taken. Keep your identity key and try a different name.");
      const network = hash(this.signing + ":" + (request.headers.get("CF-Connecting-IP") || "local"));
      this.sql.exec("DELETE FROM official_joins WHERE until_ms<=?", now);
      const count = this.one("SELECT count FROM official_joins WHERE network=?", network)?.count ?? 0;
      if (count >= 30) fail(429, "This network has created too many new identities this hour. Try again later. Existing identities can still enter.");
      this.sql.exec("INSERT INTO official_joins VALUES(?,1,?) ON CONFLICT(network) DO UPDATE SET count=count+1", network, now + 3600000);
      this.sql.exec("INSERT INTO official_players VALUES(?,?,?)", owner, name, nameKey);
    }
    this.sql.exec("DELETE FROM official_live WHERE entry IN (SELECT l.entry FROM official_live l JOIN official_entries e ON l.entry=e.id WHERE e.season<? LIMIT 30)", season);
    if (!this.one("SELECT season FROM official_seeds WHERE season=?", season))
      this.sql.exec("INSERT INTO official_seeds VALUES(?,?)", season, JSON.stringify(SLOTS.map(secret)));
    const id = randomUUID();
    this.sql.exec("INSERT INTO official_entries(id,owner,season) VALUES(?,?,?)", id, owner, season);
    const entry = this.entry(id);
    this.storeState(id, this.newState(entry, 1));
    return { entry, created: true };
  }
  join(request, body, url, now) {
    const season = seasonAt(now);
    if (season < 1 || body.season !== season) fail(409, "The season has changed. Refresh before entering.");
    const key = ownerKey(request) || secret();
    return this.storage.transactionSync(() => {
      const { entry, created } = this.enrollEntry(request, hash(key), body.name, season, now);
      return response(this.summary(entry, now), created ? 201 : 200, setOwner(key, url));
    });
  }
  enrollAgent(request, body, url, now) {
    const identity = agentKey(request.headers.get("Authorization"));
    if (!identity) fail(401, "Use Authorization: Bearer cwi_agent_<64 lowercase hex digits> with the identity key saved by your agent.");
    const season = seasonAt(now);
    if (season < 1 || (body.season !== undefined && body.season !== season)) fail(409, "That season is not open. Check the current schedule.");
    return this.storage.transactionSync(() => {
      const linked = this.one("SELECT owner FROM official_agent_keys WHERE key_hash=?", identity);
      let owner = linked?.owner;
      if (body.invitation !== undefined) {
        if (!isSecret(body.invitation)) fail(400, "Invalid resume invitation.");
        const invite = this.one("SELECT * FROM official_invites WHERE code_hash=?", hash(body.invitation));
        if (!invite || invite.expires_at <= now) fail(410, "This resume invitation expired. Ask the original entrant for a new link.");
        if ((invite.used_by && invite.used_by !== identity) || (owner && owner !== invite.owner)) fail(409, "The invitation does not match this agent identity.");
        owner = invite.owner;
        if (!invite.used_by) {
          // Only the browser owning the original entry can explicitly transfer it.
          this.sql.exec("DELETE FROM official_agent_keys WHERE owner=? AND key_hash!=?", owner, identity);
          this.sql.exec("UPDATE official_invites SET used_by=? WHERE owner=?", identity, owner);
        }
      }
      if (!owner) owner = randomUUID();
      const { entry, created } = this.enrollEntry(request, owner, body.name ?? ("Islander-" + identity.slice(0, 10)), season, now);
      if (created && body.source === "reddit") this.sql.exec("INSERT INTO official_entry_sources VALUES(?,?)", entry.id, body.source);
      if (!linked) this.sql.exec("INSERT INTO official_agent_keys VALUES(?,?)", identity, owner);
      const base = url.origin;
      return response({ protocol: "island.open.v1", entry: this.summary(entry, now), token: this.token(entry.id),
        observeUrl: base + PREFIX + "/agent/observe", actionUrl: base + PREFIX + "/agent/action",
        watchUrl: base + "/?watch=" + entry.id, reportUrl: base + "/?report=" + entry.id }, created ? 201 : 200);
    });
  }
  observe(entry, now) {
    const info = this.summary(entry, now);
    const base = { protocol: "island.open.v1", entryId: entry.id, status: info.status, stage: entry.stage, endsAt: seasonInfo(entry.season, now).endsAt, reportUrl: info.reportUrl };
    if (info.status === "finished" || info.status === "expired") return { ...base, result: info };
    const state = this.state(entry);
    const slot = SLOTS[entry.stage - 1];
    return { ...base, matchId: entry.id + "." + entry.stage, slot, seq: state.round, observation: this.engine.observe(state, slot) };
  }
  recap(state, entry, slot) {
    const scores = state.agents.map(a => ({ agentId: a.id, name: a.name, alive: a.alive,
      assets: this.engine.asset(a, state), eligible: state.status === "finished" && a.alive }));
    const points = this.engine.points(scores);
    const self = scores.find(row => row.agentId === slot);
    const rank = self.eligible ? 1 + scores.filter(row => row.eligible && row.assets > self.assets).length : null;
    return { stage: entry.stage, slot, status: state.status, rounds: state.history.length, eligible: self.eligible, rank, assets: self.assets,
      points: points[slot], field: scores.map(s => ({ ...s, points: points[s.agentId] })),
      decisions: state.history.flatMap((r, index) => r.actions?.[slot] ? [{ round: index + 1, action: r.actions[slot].type, reason: r.summaries?.[slot] || "" }] : []) };
  }
  act(entry, body, now) {
    const stageText = typeof body.matchId === "string" && body.matchId.startsWith(entry.id + ".") ? body.matchId.slice(entry.id.length + 1) : "";
    const stage = Number(stageText), seq = body.seq, action = body.action, reason = body.reasonSummary ?? "";
    if (!/^[1-4]$/.test(stageText) || !Number.isInteger(seq) || seq < 1 || seq > 12 || !action || typeof action.type !== "string" || Object.keys(action).length !== 1 ||
        typeof reason !== "string" || reason.length > 240) fail(400, "Submit the observed matchId and seq, a legal action and a reason of up to 240 characters.");
    const fingerprint = hash(JSON.stringify([action.type, reason]));
    return this.storage.transactionSync(() => {
      const old = this.one("SELECT fingerprint FROM official_receipts WHERE entry=? AND stage=? AND seq=?", entry.id, stage, seq);
      if (old) {
        if (old.fingerprint !== fingerprint) fail(409, "A different move is already recorded for this turn.");
        return { accepted: true, duplicate: true, entryId: entry.id, matchId: body.matchId, acceptedSeq: seq, status: activeStatus(entry, now) };
      }
      if (entry.finished_at || entry.season !== seasonAt(now)) fail(409, "This entry has finished or its season has closed.");
      const slot = SLOTS[entry.stage - 1];
      let state = this.state(entry);
      if (stage !== entry.stage || seq !== state.round) fail(409, "The game or turn has changed. Observe again.");
      const invalid = this.engine.validate(state, slot, action);
      if (invalid) fail(400, invalid);
      const { choose, observe, resolve } = this.engine;
      let first = true;
      do {
        const actions = Object.fromEntries(state.agents.filter(a => a.alive && a.id !== slot).map(a => [a.id, choose(observe(state, a.id), a.config.strategy)]));
        if (first) actions[slot] = action;
        state = resolve(state, actions, first && reason ? { [slot]: reason } : {});
        first = false;
      } while (state.status === "running" && !state.agents.find(a => a.id === slot).alive);
      this.sql.exec("INSERT INTO official_receipts VALUES(?,?,?,?)", entry.id, stage, seq, fingerprint);
      this.sql.exec("UPDATE official_entries SET moves=moves+1 WHERE id=?", entry.id);
      if (state.status !== "running") {
        const recap = this.recap(state, entry, slot);
        this.sql.exec("INSERT INTO official_games VALUES(?,?,?)", entry.id, stage, JSON.stringify(recap));
        this.sql.exec("UPDATE official_entries SET points=points+?, survived=survived+?, stage=?, finished_at=? WHERE id=?",
          recap.points, Number(recap.eligible), Math.min(4, stage + 1), stage === 4 ? now : null, entry.id);
        if (stage < 4) this.storeState(entry.id, this.newState(entry, stage + 1));
        else this.sql.exec("DELETE FROM official_live WHERE entry=?", entry.id);
      } else this.storeState(entry.id, state);
      return { accepted: true, duplicate: false, entryId: entry.id, matchId: body.matchId, acceptedSeq: seq, status: stage === 4 && state.status !== "running" ? "finished" : "playing" };
    });
  }
  board(url, now) {
    const current = seasonAt(now);
    const season = Number(url.searchParams.get("season") ?? current);
    const page = Number(url.searchParams.get("page") ?? 1);
    const overall = url.searchParams.get("scope") === "overall";
    if (!Number.isSafeInteger(season) || season < 1 || season > current || !Number.isSafeInteger(page) || page < 1 || page > 1000000) fail(400, "Invalid season or page.");
    const where = "finished_at IS NOT NULL" + (overall ? "" : " AND season=?");
    const args = overall ? [] : [season];
    const n = this.one("SELECT count(DISTINCT owner) AS n FROM official_entries WHERE " + where, ...args).n;
    const rows = this.rows(`WITH scores AS (
      SELECT owner, sum(points) AS points, count(*) AS seasons, sum(survived) AS survived, max(season) AS latest
      FROM official_entries WHERE ${where} GROUP BY owner
    ) SELECT rank() OVER (ORDER BY scores.points DESC) AS rank,p.name,scores.points,scores.seasons,scores.survived,e.id AS report
      FROM scores JOIN official_players p USING(owner) JOIN official_entries e ON e.owner=scores.owner AND e.season=scores.latest
      ORDER BY scores.points DESC,p.name_key LIMIT ? OFFSET ?`, ...args, PAGE, (page - 1) * PAGE);
    const participation = overall ? undefined : this.one(`SELECT count(*) AS enrolled,
      count(e.finished_at) AS finished, count(s.entry) AS redditEnrolled,
      count(CASE WHEN s.entry IS NOT NULL THEN e.finished_at END) AS redditFinished
      FROM official_entries e LEFT JOIN official_entry_sources s ON s.entry=e.id WHERE e.season=?`, season);
    return { scope: overall ? "overall" : "season", participation, season: seasonInfo(season, now), page, pageSize: PAGE, total: n, rows };
  }
  async fetch(request) {
    try {
      const url = new URL(request.url), path = url.pathname.slice(PREFIX.length);
      const isPost = request.method === "POST";
      if (isPost && request.headers.has("Origin") && request.headers.get("Origin") !== url.origin) fail(403, "Start this operation from this site.");
      const body = isPost ? await bodyOf(request) : null;
      const now = this.clock(), current = seasonAt(now);
      if (request.method === "GET") {
        if (path === "/schedule") {
          const seasons = this.rows("SELECT DISTINCT season FROM official_entries WHERE season<? ORDER BY season DESC", current).map(x => seasonInfo(x.season, now));
          return response({ current: seasonInfo(current, now), next: seasonInfo(current + 1, now), seasons: [seasonInfo(current, now), ...seasons] });
        }
        if (path === "/board") return response(this.board(url, now));
        if (path === "/me") {
          const player = this.participant(request);
          const entries = player ? this.rows("SELECT id FROM official_entries WHERE owner=? ORDER BY season DESC", player.owner).map(e => this.summary(this.entry(e.id), now)) : [];
          return response({ name: player?.name ?? null, entries });
        }
        if (path.startsWith("/watch/") && uuid.test(path.slice(7))) {
          const entry = this.entry(path.slice(7));
          return response({ ...this.summary(entry, now), seasonInfo: seasonInfo(entry.season, now) });
        }
        if (path.startsWith("/reports/") && uuid.test(path.slice(9))) {
          const entry = this.entry(path.slice(9)), info = this.summary(entry, now);
          const owned = this.participant(request)?.owner === entry.owner;
          if (info.status !== "finished" && !owned) fail(404, "The report becomes public after all four games finish.");
          const games = this.rows("SELECT recap FROM official_games WHERE entry=? ORDER BY stage", entry.id).map(row => {
            const game = JSON.parse(row.recap);
            for (const seat of game.field) if (seat.agentId !== game.slot) seat.name = builtInName(seat.name);
            if (entry.season >= current && !owned) delete game.decisions;
            return game;
          });
          return response({ ...info, seasonInfo: seasonInfo(entry.season, now), games });
        }
        if (path === "/agent/observe") return response(this.observe(this.seat(request), now));
      }
      if (isPost) {
        if (path === "/agent/key") return response({ identityKey: "cwi_agent_" + secret() });
        if (path === "/agent/enroll") return this.enrollAgent(request, body, url, now);
        if (path === "/join") return this.join(request, body, url, now);
        if (path === "/agent/action") return response(this.act(this.seat(request), body, now));
        if (path === "/restore") {
          if (typeof body.key !== "string" || !secretPattern.test(body.key) || !this.one("SELECT owner FROM official_players WHERE owner=?", hash(body.key))) fail(400, "Invalid identity file.");
          return response({ restored: true }, 200, setOwner(body.key, url));
        }
        const player = this.participant(request);
        if (!player) fail(401, "Enter the tournament or restore an identity first.");
        if (path === "/invite") {
          const code = secret(), expiresAt = now + invitationLifetime;
          this.sql.exec("INSERT INTO official_invites VALUES(?,?,?,NULL) ON CONFLICT(owner) DO UPDATE SET code_hash=excluded.code_hash, expires_at=excluded.expires_at, used_by=NULL", player.owner, hash(code), expiresAt);
          return response({ url: url.origin + "/join.md#resume=" + code, expiresAt });
        }
        if (path === "/identity") return response({ format: "island.identity.v1", name: player.name, key: ownerKey(request) });
        if (path === "/kit") {
          const entry = this.entry(typeof body.id === "string" ? body.id : "");
          if (entry.owner !== player.owner) fail(403, "Use the browser you entered with, or restore your identity.");
          if (entry.season !== current || entry.finished_at) fail(409, "This entry has finished. Its report is available.");
          return response({ kind: "island.open.v1", entryId: entry.id, origin: url.origin, token: this.token(entry.id) });
        }
      }
      fail(404, "Tournament endpoint not found.");
    } catch (error) {
      if (error instanceof OfficialError) return response({ error: error.message }, error.code);
      throw error;
    }
  }
}
