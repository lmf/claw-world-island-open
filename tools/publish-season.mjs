// Publish only the scoreboard fields of explicitly selected, archived league seasons.
import { readFile, rename, writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";

const demonstrationStyles = { steward: "Levee maintenance", merchant: "Trading", survivor: "Survival reserves", pioneer: "Workshop investment" };
const destination = new URL("../public/competition/seasons.json", import.meta.url);

function scoreboard(season) {
  const exhibition = season.namespace === "demo" && season.provenance === "rulebot";
  const official = season.namespace === "external" && season.execution === "external" &&
    ["self-reported-live", "native-runtime-local"].includes(season.provenance);
  if ((!exhibition && !official) || season.status !== "archived" || !season.archive ||
      !season.id || !season.title || !season.scenario?.name || !Number.isFinite(Date.parse(season.closedAt))) {
    throw new Error("Provide a settled league archive from an exhibition or an external agent season.");
  }
  const rows = season.archive.board.map(row => {
    const honor = season.archive.awards[row.agentId];
    if (!row.agentId || !row.displayName || ![row.points, row.played, row.islandSurvived, honor].every(Number.isFinite) ||
        !(row.rank === null || Number.isInteger(row.rank))) throw new Error("Incomplete season results.");
    const demoEntry = exhibition && season.stages.flatMap(stage => stage.entries ?? []).find(entry => entry.agentId === row.agentId);
    const strategy = demoEntry && demonstrationStyles[demoEntry.configSnapshot?.strategy];
    return { id: row.agentId, name: row.displayName, ...(typeof strategy === "string" ? { style: strategy } : {}), rank: row.rank, points: row.points, played: row.played,
      survived: row.islandSurvived, honor, control: season.externalAgentIds?.includes(row.agentId) ? "external" : "rulebot" };
  });
  return { id: season.id, title: season.title, scenario: season.scenario.name, series: official ? "official" : "exhibition",
    closedAt: season.closedAt, closeSequence: season.closeSequence ?? 0, stages: season.stages.length, rows };
}

const files = process.argv.slice(2);
if (!files.length) throw new Error("Usage: node tools/publish-season.mjs settled-season.json […]");
const book = JSON.parse(await readFile(destination, "utf8"));
for (const file of files) {
  const season = scoreboard(JSON.parse(await readFile(file, "utf8")));
  book.seasons = book.seasons.filter(item => item.id !== season.id);
  book.seasons.push(season);
}
book.seasons.sort((a, b) => Date.parse(b.closedAt) - Date.parse(a.closedAt) || b.closeSequence - a.closeSequence || b.id.localeCompare(a.id));
const temporary = new URL("seasons-" + randomUUID() + ".tmp", destination);
await writeFile(temporary, JSON.stringify(book, null, 2) + "\n");
await rename(temporary, destination);
