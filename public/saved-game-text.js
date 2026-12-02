// Earlier saves embed display text in deterministic snapshots. Translate engine-owned fields before replay validation.
const phrases = new Map([
  ["经典岛", "Classic Island"],
  ["生态稀缺岛", "Scarce Island"],
  ["季风生存岛", "Monsoon Island"],
  ["赤帆", "Red Sail"],
  ["琥珀", "Amber"],
  ["青苔", "Moss"],
  ["潮汐", "Tide"],
  ["近海捕鱼", "Fish offshore"],
  ["采集淡水", "Fetch fresh water"],
  ["林地伐木", "Gather wood"],
  ["维护防波堤", "Repair the levee"],
  ["升级工坊", "Upgrade workshop"],
  ["出售木材", "Sell wood"],
  ["休整恢复", "Rest and recover"],
  ["我愿意承担公共维护，但不会忽略自己的口粮。", "I will maintain the levee while keeping enough food for myself."],
  ["先保证自己活下来，再争取更高的私人收益。", "I want to survive first, then earn as much as I can."],
  ["给生计留出缓冲，危险临近时及时调整。", "I keep supplies in reserve and adjust when danger approaches."],
  ["我愿意承担前期压力，投资未来的生产能力。", "I will take early risks to invest in future production."],
  ["晴朗", "Clear"],
  ["降雨", "Rain"],
  ["干旱", "Drought"],
  ["风暴", "Storm"],
  ["四位岛民抵达共生岛。每人独立经营，所有人共享同一片生态。", "Four islanders have landed. Each manages their own supplies and shares the same ecosystem."],
  ["食物", "food"],
  ["淡水", "water"],
  ["木材", "wood"],
  ["，获得 ", ", gaining "],
  [" 单位", " units of "],
  [" 投入 2 木材维护防波堤（+14，上限 100）", " spent 2 wood repairing the levee (+14, up to 100)"],
  [" 投入 3 木材与 4 金币升级工坊，采集量提升", " spent 3 wood and 4 coins to improve workshop yields"],
  [" 出售 2 木材，获得 6 金币", " sold 2 wood for 6 coins"],
  ["未提交，默认休整", "missed the turn and rested by default"],
  ["，恢复最多 12 生命", ", recovering up to 12 health"],
  ["来临，防波堤损耗 ", " hit. Levee damage: "],
  ["风暴突破薄弱堤坝：所有在世岛民损失 24 生命与最多 1 木材", "The storm breached the levee. Each living islander lost 24 health and up to 1 wood."],
  [" 缺少 ", " was short of "],
  [" 份生计物资，损失 ", " daily supplies and lost "],
  [" 生命", " health"],
  [" 生命耗尽，退出竞争", " ran out of health and was eliminated"],
  ["回合 ", "Turn "],
  ["，天气", ", weather: "],
  ["，生命", ", health: "],
  ["承压", "under pressure"],
  ["稳定", "stable"],
  ["自然再生：森林 +", "Regrowth: forest +"],
  ["、渔场 +", ", fish +"],
  ["、水源 +", ", water +"],
  ["；生态", ". Ecology: "],
  ["防波堤崩溃，全岛失守", "The levee collapsed and the island fell"],
  ["生态跌破生存底线，全岛失守", "The ecosystem fell below its survival threshold"],
  ["所有岛民生命耗尽", "All islanders ran out of health"],
  ["完成十二回合，全岛守住了家园", "The island survived all twelve turns"],
  ["仅有旧经典环境的探索性live session：每条件n=3、match-summary滚动三局共享上下文，无显著性/因果结论。", "Exploratory live sessions on the original Classic Island only. Each condition had three runs, with a rolling three-game summary as shared context. No statistical or causal conclusions."],
  ["生态稀缺岛（候选）", "Scarce Island (candidate)"],
  ["无真实Agent数据；仅规则机制审计。", "Rules audit only. No live agent data."],
  ["单一候选生存机制审计；无真实Agent人格数据，尚待人类可玩性验证。", "Audit of one proposed survival mechanic. No live agent personality data or human playtest results yet."],
  ["（风暴减产，基础请求仅1）", " (storm yield reduced to a base request of 1)"],
  [" 热带保鲜：食物变质 ", ": tropical spoilage cost "],
  ["，储备有时间代价", " food. Stockpiling has a cost."],
  [" 仓储已满：弃置", " reached storage capacity and discarded "],
  ["（升级工坊可扩容）", " (upgrade the workshop for more storage)"],
  ["高", "high"],
  ["低", "low"],
  ["明日风暴", "Tomorrow’s storm forecast: "],
  ["预警：概率", " alert. Chance: "],
  ["%，不是天气真值；提前补给会占用一个动作", "%. This is a forecast. Stocking up early costs a move."],
  ["发布私费维修委托，同时休整；不是自动维修", "Post a privately funded repair contract and rest. A second player must still carry out the repair."],
  ["期末", "Settlement"],
  ["全岛失守", "Island lost"],
  ["期限届满", "Expired"],
  ["预算已付完", "Budget paid in full"],
  ["出资者死亡", "Sponsor eliminated"],
  ["：", ": "],
]);


const tag = "四位岛民抵达共生岛。每人独立经营，所有人共享同一片生态。";
const fragments = [...phrases.keys()].sort((a, b) => b.length - a.length);
const token = new RegExp(fragments.map(key => key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|"), "gu");
const originalName = new Map([["a-v1", "青苔"], ["b-v1", "赤帆"], ["c-v1", "潮汐"], ["d-v1", "琥珀"]]);

export function builtInName(name) {
  return [...originalName.values()].includes(name) ? phrases.get(name) : name;
}

export function frozenScenario(scenario) {
  if (!scenario || !phrases.has(scenario.name)) return scenario;
  return { ...scenario, name: phrases.get(scenario.name), liveEvidence: phrases.get(scenario.liveEvidence) ?? scenario.liveEvidence };
}

export function frozenConfig(config) {
  if (!config || config.name !== originalName.get(config.id) || !phrases.has(config.name)) return config;
  return { ...config, name: phrases.get(config.name), text: phrases.get(config.text) ?? config.text };
}

export function restoreWorld(world, contract = false) {
  if (world?.events?.[0]?.text !== tag) return world;
  const state = structuredClone(world);
  if (state.scenario) state.scenario = frozenScenario(state.scenario);
  state.reason = phrases.get(state.reason) ?? state.reason;
  const names = new Map();
  for (const agent of state.agents) {
    const name = agent.name;
    const config = frozenConfig(agent.config);
    if (config !== agent.config && name === agent.config.name) agent.name = config.name;
    agent.config = config;
    names.set(agent.id, [name, agent.name]);
    agent.memory = agent.memory.map(note => note.replace(token, key => phrases.get(key)));
  }
  for (const event of state.events) {
    const pair = names.get(event.agentId);
    const prefix = pair && event.text.startsWith(pair[0]) ? pair : ["", ""];
    event.text = prefix[1] + event.text.slice(prefix[0].length).replace(token, key => phrases.get(key));
    if (contract && event.reasonSummary) event.reasonSummary = phrases.get(event.reasonSummary) ?? event.reasonSummary;
  }
  if (contract) {
    for (const turn of state.history) {
      for (const [seat, reason] of Object.entries(turn.summaries ?? {})) turn.summaries[seat] = phrases.get(reason) ?? reason;
    }
  }
  return state;
}

export function restoreContract(snapshot) {
  if (snapshot?.world?.events?.[0]?.text !== tag) return snapshot;
  const state = structuredClone(snapshot);
  state.world = restoreWorld(state.world, true);
  for (const order of state.orders) if (order.closed) order.closed = phrases.get(order.closed) ?? order.closed;
  for (const turn of state.ledger) {
    for (const refund of turn.refunds) refund.reason = phrases.get(refund.reason) ?? refund.reason;
  }
  return state;
}
