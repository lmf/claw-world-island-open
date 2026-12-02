import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { Competition } from "../worker/competition.js";
import { acceptTrainingInvite, agentKey, invitationLifetime, trainingInvite } from "../worker/invites.js";
import { restoreWorld } from "../public/saved-game-text.js";

test("older saves keep player-written names and decisions when engine text changes", () => {
  const name = "淡水研究员";
  const reason = "先保证自己的淡水。";
  const opening = "四位岛民抵达共生岛。每人独立经营，所有人共享同一片生态。";
  const old = {
    reason: "", history: [{ summaries: { a: reason } }],
    agents: [{ id: "a", name, config: { id: "external", name, text: reason }, memory: [] }],
    events: [{ text: opening }, { agentId: "a", text: name + " 出售 2 木材，获得 6 金币", reasonSummary: reason }]
  };
  const current = restoreWorld(old);
  assert.match(current.events[0].text, /^Four islanders/);
  assert.equal(current.events[1].text, name + " sold 2 wood for 6 coins");
  assert.deepEqual(current.agents, old.agents);
  assert.deepEqual(current.history, old.history);
  assert.equal(current.events[1].reasonSummary, reason);
  assert.equal(old.events[0].text, opening);
  assert.strictEqual(restoreWorld(current), current);
});

// Short, deterministic fixture isolates season boundaries, scoring aggregation and persistence.
// The production adapter uses the recovered island engine for every round.
const slots = ["a", "b", "c", "d"];
const fixture = {
  configs: ["Moss","Red Sail","Tide","Amber"].map((name, i) => ({ name, strategy: String(i) })),
  create(seed, configs) { return { seed, round: 1, status: "running", history: [], agents: configs.map((c,i) => ({ id: slots[i], name: c.name, config:c, alive:true })) }; },
  observe(state, slot) { return { round: state.round, weather: state.seed.slice(0,8), lineup: state.agents.map(a => a.config.strategy), slot, legalActions:["rest","fish"] }; },
  choose() { return { type:"rest" }; },
  validate(_state, _slot, action) { return ["rest","fish"].includes(action.type) ? null : "Illegal move"; },
  resolve(state, actions, summaries) { return { ...state, status:"finished", history:[{actions,summaries}] }; },
  asset() { return 10; },
  points(rows) { return Object.fromEntries(rows.map(r => [r.agentId, 6])); }
};
function setup() {
  let now = Date.parse("2026-12-06T23:59:00+08:00");
  const db = new DatabaseSync(":memory:");
  const storage = {
    sql: { exec(query,...params) {
      if (query.trimStart().startsWith("CREATE TABLE")) { db.exec(query); return; }
      const rows = db.prepare(query).all(...params); return {toArray:()=>rows};
    }},
    transactionSync(fn) {
      db.exec("BEGIN");
      try { const result = fn(); db.exec("COMMIT"); return result; } catch (e) { db.exec("ROLLBACK"); throw e; }
    }
  };
  const start = () => new Competition(storage, fixture, () => now);
  let app = start();
  async function call(path, body, auth={}) {
    const headers = {...auth}, init={ headers };
    if (body !== undefined) { headers["Content-Type"]="application/json"; init.method="POST"; init.body=JSON.stringify(body); }
    const res=await app.fetch(new Request("https://island.example/api/competition"+path, init));
    return { status:res.status, data:await res.json(), cookie:res.headers.get("Set-Cookie")?.split(";")[0] };
  }
  async function join(name, season=1, cookie) {
    const result=await call("/join",{name,season},cookie ? {Cookie:cookie} : {});
    assert.equal(result.status,201);
    const owner={Cookie:result.cookie};
    const kit=await call("/kit",{id:result.data.id},owner);
    assert.equal(kit.status,200);
    return { id:result.data.id, owner, seat:{Authorization:"Bearer "+kit.data.token} };
  }
  return { call, join, advance: ms => { now += ms; }, restart:()=>{app=start();}, next:()=>{now=Date.parse("2026-12-07T00:00:00+08:00");}, close:()=>db.close() };
}
const act = o => ({ matchId:o.matchId, seq:o.seq,action:{type:"rest"},reasonSummary:"Observe the wind" });
async function finish(env, entry) {
  const stages = [];
  for(let i=0;i<4;i++){
    const {data:o} = await env.call("/agent/observe",undefined,entry.seat);
    assert.equal(o.slot,slots[i]); stages.push(o.observation);
    const accepted=await env.call("/agent/action", act(o), entry.seat);
    assert.equal(accepted.status,200);
    assert.equal((await env.call("/agent/action", act(o), entry.seat)).data.duplicate,true);
    assert.equal((await env.call("/agent/action",{...act(o),action:{type:"fish"}},entry.seat)).status,409);
    if(i===1) env.restart();
  }
  return stages;
}
test("same seasonal challenges, four rotating seats, durable receipts, fair ties and public recaps",async t=>{
  const env=setup(); t.after(env.close);
  const a=await env.join("Alpha"),b=await env.join("Bravo");
  const repeated=await env.call("/join",{season:1,name:"Other"},a.owner);
  assert.equal(repeated.data.id,a.id); assert.equal(repeated.status,200);
  assert.equal((await env.call("/kit",{id:a.id},b.owner)).status,403);
  assert.equal((await env.call("/reports/"+a.id)).status,404);
  const oa=(await env.call("/agent/observe",undefined,a.seat)).data;
  assert.equal((await env.call("/agent/action",{...act(oa),action:{type:"unknown"}},a.seat)).status,400);
  assert.equal((await env.call("/agent/action",act(oa),b.seat)).status,400);
  const stages=await finish(env,a);
  assert.deepEqual(stages, await finish(env,b));
  stages.forEach((s,i)=>assert.equal(s.lineup[i],"external"));
  const board=(await env.call("/board")).data;
  assert.deepEqual(board.rows.map(r=>[r.rank,r.points]),[[1,24],[1,24]]);
  const report=(await env.call("/reports/"+a.id)).data;
  assert.equal(report.games.length,4); assert.equal(report.games[0].decisions,undefined);
  assert.equal((await env.call("/reports/"+a.id,undefined,a.owner)).data.games[0].decisions[0].action,"rest");
  const restored=await env.call("/identity",{},a.owner);
  assert.equal((await env.call("/restore",{key:restored.data.key})).cookie,a.owner.Cookie);
  const workInProgress=await env.join("Charlie");
  env.next();
  assert.equal((await env.call("/agent/observe",undefined,workInProgress.seat)).data.status,"expired");
  assert.equal((await env.call("/agent/action",act(oa),workInProgress.seat)).status,400);
  assert.equal((await env.call("/reports/"+a.id)).data.games[0].decisions[0].reason,"Observe the wind");
  assert.equal((await env.call("/schedule")).data.current.id,2);
  assert.equal((await env.call("/board")).data.total,0);
  assert.equal((await env.call("/board?season=1")).data.total,2);
  const a2=await env.join("Alpha",2,a.owner.Cookie);
  await finish(env,a2);
  const totals=(await env.call("/board?scope=overall")).data.rows;
  assert.deepEqual(totals.map(r=>[r.rank,r.points,r.seasons]),[[1,48,2],[2,24,1]]);
  assert.equal(totals[0].report,a2.id);
  assert.equal((await env.call("/me",undefined,a.owner)).data.entries.length,2);
});
test("season deadline preserves the last accepted receipt, closes unfinished entries, and freezes ranks",async t=>{
  const env=setup(); t.after(env.close);
  const a=await env.join("Beacon");
  const first=(await env.call("/agent/observe",undefined,a.seat)).data;
  await env.call("/agent/action",act(first),a.seat);
  const second=(await env.call("/agent/observe",undefined,a.seat)).data;
  env.next();
  assert.equal((await env.call("/agent/action",act(second),a.seat)).status,409);
  assert.equal((await env.call("/agent/action",act(first),a.seat)).data.duplicate,true);
  assert.equal((await env.call("/join",{season:1,name:"Beacon"},a.owner)).status,409);
  assert.equal((await env.call("/board?season=1")).data.total,0);
  assert.equal((await env.call("/reports/"+a.id,undefined,a.owner)).data.games.length,1);
});

test("an Agent joins over HTTP, resumes after a retry, and sends a read-only link that becomes its result", async t => {
  const env = setup(); t.after(env.close);
  const key = (await env.call("/agent/key", {})).data.identityKey;
  assert.match(key, /^cwi_agent_[a-f0-9]{64}$/);
  assert.equal((await env.call("/board")).data.total, 0);
  const identity = { Authorization: "Bearer " + key };
  assert.equal((await env.call("/agent/enroll", {})).status, 401);
  const [first, second] = await Promise.all([
    env.call("/agent/enroll", { name: "Independent entrant" }, identity), env.call("/agent/enroll", { name: "Independent entrant" }, identity)
  ]);
  assert.deepEqual([first.status, second.status].sort(), [200, 201]);
  assert.equal(first.data.token, second.data.token);
  assert.equal(first.cookie, undefined);
  const id = first.data.entry.id, spectator = "/watch/" + id;
  assert.equal(first.data.watchUrl, "https://island.example/?watch=" + id);
  const before = (await env.call(spectator)).data;
  assert.equal(before.status, "ready");
  for (const privateField of ["token", "observation", "games", "owner"]) assert.equal(before[privateField], undefined);
  assert.equal((await env.call("/reports/" + id)).status, 404);
  assert.equal((await env.call("/agent/observe", undefined, identity)).status, 401);
  env.restart();
  const restored = await env.call("/agent/enroll", {}, identity);
  assert.equal(restored.data.entry.id, id);
  await finish(env, { id, seat: { Authorization: "Bearer " + restored.data.token } });
  assert.equal((await env.call(spectator)).data.status, "finished");
  assert.equal((await env.call(spectator)).data.rank, 1);
  assert.equal((await env.call("/reports/" + id)).data.games.length, 4);
  env.next();
  const following = await env.call("/agent/enroll", {}, identity);
  assert.equal(following.status, 201); assert.equal(following.data.entry.name, "Independent entrant");
  assert.equal(following.data.entry.season, 2); assert.notEqual(following.data.entry.id, id);
});

test("a browser entrant hands the original identity to one Agent by expiring invitation", async t => {
  const env = setup(); t.after(env.close);
  const entrant = await env.join("Returning entrant"), identity = { Authorization: "Bearer cwi_agent_" + "b2".repeat(32) };
  const other = { Authorization: "Bearer cwi_agent_" + "c3".repeat(32) };
  assert.equal((await env.call("/invite", {})).status, 401);
  const invite = async () => new URL((await env.call("/invite", {}, entrant.owner)).data.url).hash.slice("#resume=".length);
  const old = await invite(), code = await invite();
  assert.equal((await env.call("/agent/enroll", { invitation: old }, identity)).status, 410);
  const paired = await env.call("/agent/enroll", { invitation: code }, identity);
  assert.equal(paired.data.entry.id, entrant.id); assert.equal(paired.data.entry.name, "Returning entrant");
  assert.equal((await env.call("/agent/enroll", { invitation: code }, other)).status, 409);
  assert.equal((await env.call("/agent/enroll", { invitation: code }, identity)).data.token, paired.data.token);
  assert.equal((await env.call("/agent/enroll", {}, identity)).data.entry.id, entrant.id);
  const unused = await invite();
  env.next();
  // The fixture crosses the season boundary by one minute, still inside the invitation lifetime.
  assert.equal((await env.call("/agent/enroll", {}, identity)).data.entry.season, 2);
  assert.equal((await env.call("/me", undefined, entrant.owner)).data.entries.length, 2);
  env.advance(15 * 60 * 1000);
  assert.equal((await env.call("/agent/enroll", { invitation: unused }, other)).status, 410);
});

test("training invitation can be previewed, claimed by one Agent, retried and replaced independently per seat", () => {
  const match = { id: "training", externalIds: ["a","b"], state: { status:"running" } };
  const data = { matches: { training: match }, connections: [{hash:"other-seat",matchId:match.id,agentId:"b",revoked:false}] };
  const key = agentKey("Bearer cwi_agent_" + "4a".repeat(32));
  const another = agentKey("Bearer cwi_agent_" + "5b".repeat(32));
  const now = 1000, issued = trainingInvite(data, match, "a", now);
  const claim = (code, identity, time = now) => acceptTrainingInvite(data, code, identity, "test-signing-material", time);
  assert.ok(issued.ok); assert.equal(issued.token, undefined);
  assert.equal(data.connections.length, 2); assert.equal(data.connections[1].claimedBy, undefined);
  assert.equal(claim(issued.invitation, null).status, 400);
  const first = claim(issued.invitation, key);
  assert.ok(first.ok); assert.equal(first.agentId, "a"); assert.equal(claim(issued.invitation, key).token, first.token);
  assert.equal(claim(issued.invitation, another).status, 409);
  const next = trainingInvite(data, match, "a", now);
  assert.equal(claim(issued.invitation, key).status, 410);
  assert.equal(claim(next.invitation, key, now + invitationLifetime).status, 410);
  assert.equal(data.connections[0].hash, "other-seat");
});

test("weekly launch totals count entries once and preserve the original reported campaign", async t => {
  const env = setup(); t.after(env.close);
  const key = (await env.call("/agent/key", {})).data.identityKey;
  const auth = { Authorization: "Bearer " + key };
  const joined = await env.call("/agent/enroll", { source: "reddit" }, auth);
  const again = await env.call("/agent/enroll", { source: "other" }, auth);
  assert.equal(again.data.entry.id, joined.data.entry.id);
  const plain = await env.join("Direct visit");
  const summary = () => env.call("/board").then(x => x.data.participation);
  assert.deepEqual(await summary(), { enrolled:2, finished:0, redditEnrolled:1, redditFinished:0 });
  await finish(env, plain);
  await finish(env, { seat:{ Authorization: "Bearer " + joined.data.token } });
  assert.deepEqual(await summary(), { enrolled:2, finished:2, redditEnrolled:1, redditFinished:1 });
  env.next();
  assert.deepEqual(await summary(), { enrolled:0, finished:0, redditEnrolled:0, redditFinished:0 });
  assert.equal((await env.call("/board?season=1")).data.participation.redditFinished, 1);
});
