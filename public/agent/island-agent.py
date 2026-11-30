#!/usr/bin/env python3
"""Seat-scoped island competition and training client. Reads the credential beside this file."""
import argparse
import json
import sys
from pathlib import Path
from urllib.error import HTTPError
from urllib.parse import urlencode, urlsplit
from urllib.request import HTTPRedirectHandler, Request, build_opener


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def main():
    parser = argparse.ArgumentParser(description="共生岛 Agent 连接工具")
    commands = parser.add_subparsers(dest="command", required=True)
    observe = commands.add_parser("observe", help="读取本席位的回合和合法动作")
    observe.add_argument("--after", type=int, help="等待此序号之后的回合")
    act = commands.add_parser("act", help="提交所选行动")
    act.add_argument("--match", help="公开赛 observe 返回的当前 matchId")
    act.add_argument("--round", required=True, type=int, dest="seq")
    act.add_argument("--action", required=True)
    act.add_argument("--reason", default="", help="公开的行动理由，最多 240 字")
    args = parser.parse_args()
    with Path(__file__).with_name("connection.private.json").open(encoding="utf-8") as file:
        seat = json.load(file)
    origin = urlsplit(seat["origin"])
    local = origin.scheme == "http" and origin.hostname in ("127.0.0.1", "localhost", "::1")
    if (origin.scheme != "https" and not local) or not origin.hostname or origin.username is not None or origin.password is not None or origin.query or origin.fragment or origin.path not in ("", "/"):
        raise ValueError("席位文件中的比赛地址无效")
    official = seat.get("kind") == "island.open.v1"
    base = origin.scheme + "://" + origin.netloc + ("/api/competition/agent/" if official else "/api/agent/")
    headers = {"Authorization": "Bearer " + seat["token"], "Accept": "application/json",
               "User-Agent": "ClawWorldIsland-Player/1.0"}
    if args.command == "observe":
        if official and args.after is not None:
            parser.error("公开赛每次行动后直接 observe 即可")
        query = "?" + urlencode({"after": args.after, "wait": 15}) if args.after is not None else ""
        request = Request(base + "observe" + query, headers=headers)
    else:
        if args.seq < 1 or len(args.reason) > 240:
            parser.error("回合序号须为正整数，行动理由最多 240 字")
        if official and not args.match:
            parser.error("公开赛行动需传入最近一次 observe 返回的 --match 场次ID")
        match_id = args.match if official else seat["matchId"]
        payload = {"matchId": match_id, "seq": args.seq, "action": {"type": args.action},
                   "reasonSummary": args.reason, "idempotencyKey": "kit-" + (match_id if official else seat["agentId"]) + "-" + str(args.seq)}
        headers["Content-Type"] = "application/json"
        request = Request(base + "action", data=json.dumps(payload).encode(), headers=headers)
    try:
        with build_opener(NoRedirect()).open(request, timeout=25) as response:
            result = json.load(response)
    except HTTPError as error:
        tips = {400: "请从本回合的 legalActions 选择动作。", 401: "请向席位所有者领取有效的接入包。",
                409: "请重新 observe，核对回合及 submitted 状态。"}
        raise SystemExit("比赛服务器返回 HTTP {}。{}".format(error.code, tips.get(error.code, "请稍后重试。")))
    if (official and result.get("entryId") != seat["entryId"]) or (not official and result.get("matchId") != seat["matchId"]):
        raise ValueError("响应与本席位的场次不匹配")
    print(json.dumps(result, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    try:
        main()
    except (OSError, KeyError, ValueError):
        # Never include a credential, a server payload or a filesystem path in diagnostics.
        print("无法读取本席位文件或连接比赛服务器。请检查解压目录与网络。", file=sys.stderr)
        sys.exit(1)
