import { createHash, createHmac, randomBytes } from "node:crypto";

export const invitationLifetime = 15 * 60 * 1000;
export const secret = () => randomBytes(32).toString("hex");
export const hash = text => createHash("sha256").update(text).digest("hex");
export const isSecret = text => typeof text === "string" && /^[a-f0-9]{64}$/.test(text);
export function agentKey(header) {
  const match = /^Bearer (cwi_agent_[0-9a-f]{64})$/.exec(header || "");
  return match ? hash(match[1]) : null;
}

// Pending training seats reserve capacity like existing seat credentials.
// A link preview only reads Markdown. Redemption binds the seat to its first client.
export function trainingInvite(data, match, slot, now) {
  if (match.state.status !== "running" || !match.externalIds.includes(slot))
    return { ok: false, status: 400, error: "请选择进行中训练局的外部席位。" };
  const code = secret(), digest = hash(code);
  data.connections = data.connections.filter(row => !row.revoked && !(row.matchId === match.id && row.agentId === slot));
  data.connections.push({ hash: "pending:" + digest, inviteHash: digest, expiresAt: now + invitationLifetime,
    matchId: match.id, agentId: slot, revoked: false });
  return { ok: true, invitation: code, expiresAt: now + invitationLifetime, matchId: match.id, agentId: slot };
}

export function acceptTrainingInvite(data, code, identity, signing, now) {
  if (!isSecret(code) || !identity) return { ok: false, status: 400, error: "需要私有训练邀请和 Agent 身份密钥。" };
  const digest = hash(code);
  const row = data.connections.find(c => c.inviteHash === digest && !c.revoked);
  if (!row || now >= row.expiresAt) return { ok: false, status: 410, error: "训练邀请已过期或撤销，请房主重新生成。" };
  if (row.claimedBy && row.claimedBy !== identity) return { ok: false, status: 409, error: "这个训练席位已由另一个 Agent 接入。" };
  if (data.matches[row.matchId]?.state.status !== "running") return { ok: false, status: 409, error: "这场训练已结束。" };
  const token = "island_training_" + createHmac("sha256", signing).update("training-seat:" + digest + ":" + identity).digest("hex");
  row.hash = hash(token);
  row.claimedBy = identity;
  return { ok: true, token, matchId: row.matchId, agentId: row.agentId, observe: "/api/agent/observe", action: "/api/agent/action" };
}
