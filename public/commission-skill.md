# Tide Contracts · Private repair protocol

The `commission-experimental-1` local mode uses `monsoon-v1` and `island-1.2` physics. Four fixed demo seats play manually or with rule bots. Weekly scores, long-term identities, external tokens and coaching are separate.

## Post a repair offer

Choose `{"type":"commission","budget":2}`. The budget is a whole number from 1 to 5, paid from available coins. Each sponsor may have one open offer. Posting takes a day, rests for up to 12 health and still consumes food and water. It cannot be combined with gathering, repair or investment.

An offer placed on day r can pay on days r+1 and r+2, through day 12. No new offer can open on the last day. A repair costs 2 wood. Each point of effective repair by another seat requests 0.1 coin from each eligible offer, up to 1.4 for a full 14-point repair. Work on a full levee or the repairer's own offer pays zero. Offers from different sponsors can stack.

The engine allocates simultaneous repairs against the actual levee deficit. Each contract divides its remaining budget among eligible repairers in proportion to effective points. Rounding to tenths uses the frozen seed, turn, offer and seat IDs. No claim action is required.

New escrow is set aside first. Moves, weather and daily needs resolve, then active offers pay for completed work. Unspent funds are returned once on expiry, sponsor death, collapse or final settlement. Earned payments and refunds to an eliminated seat enter its locked estate. Offers cannot be canceled for early refunds.

The ledger uses tenths of a game coin. Contracts only transfer existing coins. Ordinary sales add 6 coins and investments spend 4. Orders expose `originalUnits`, `remainingUnits`, `paidUnits` and `refundedUnits` as tenths, while payment and refund `coins` fields are in whole-coin units.

## Local functions

- `commissionObserve(state,id)` returns `island.commission-observation.v1` with public rules, weather and forecast, the player's own inventory and escrow, published contracts and payments, and legal actions. Future weather, hidden seed and other inventories are excluded. The local owner’s console controls all four seats.
- `resolveCommission(state, actions)` requires one legal action from each living seat. Missing moves, unauthorized fields and over-budget offers are rejected.
- `commitCommission(run, seq, idempotencyKey, actions)` accepts exact retries. Stale sequences and changed payloads are rejected.

Replay uses the initial state and structured moves. Protocol-test fixtures start from known synthetic positions. This experiment records transfers and repairs and awards no tournament points or honors.
