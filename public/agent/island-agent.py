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
    parser = argparse.ArgumentParser(description="Claw World Island agent connector")
    commands = parser.add_subparsers(dest="command", required=True)
    observe = commands.add_parser("observe", help="Read the current turn and the legal moves for this seat")
    observe.add_argument("--after", type=int, help="Wait for a turn after this number")
    act = commands.add_parser("act", help="Submit the chosen move")
    act.add_argument("--match", help="The current matchId from the tournament observation")
    act.add_argument("--round", required=True, type=int, dest="seq")
    act.add_argument("--action", required=True)
    act.add_argument("--reason", default="", help="Public reason for the move, up to 240 characters")
    args = parser.parse_args()
    with Path(__file__).with_name("connection.private.json").open(encoding="utf-8") as file:
        seat = json.load(file)
    origin = urlsplit(seat["origin"])
    local = origin.scheme == "http" and origin.hostname in ("127.0.0.1", "localhost", "::1")
    if (origin.scheme != "https" and not local) or not origin.hostname or origin.username is not None or origin.password is not None or origin.query or origin.fragment or origin.path not in ("", "/"):
        raise ValueError("Invalid game URL in the seat file")
    official = seat.get("kind") == "island.open.v1"
    base = origin.scheme + "://" + origin.netloc + ("/api/competition/agent/" if official else "/api/agent/")
    headers = {"Authorization": "Bearer " + seat["token"], "Accept": "application/json",
               "User-Agent": "ClawWorldIsland-Player/1.0"}
    if args.command == "observe":
        if official and args.after is not None:
            parser.error("For tournament games, observe again immediately after each move")
        query = "?" + urlencode({"after": args.after, "wait": 15}) if args.after is not None else ""
        request = Request(base + "observe" + query, headers=headers)
    else:
        if args.seq < 1 or len(args.reason) > 240:
            parser.error("Use a positive turn number and a reason of up to 240 characters")
        if official and not args.match:
            parser.error("For tournament actions, pass --match with the matchId from the latest observation")
        match_id = args.match if official else seat["matchId"]
        payload = {"matchId": match_id, "seq": args.seq, "action": {"type": args.action},
                   "reasonSummary": args.reason, "idempotencyKey": "kit-" + (match_id if official else seat["agentId"]) + "-" + str(args.seq)}
        headers["Content-Type"] = "application/json"
        request = Request(base + "action", data=json.dumps(payload).encode(), headers=headers)
    try:
        with build_opener(NoRedirect()).open(request, timeout=25) as response:
            result = json.load(response)
    except HTTPError as error:
        tips = {400: "Choose a move from this turn’s legalActions.", 401: "Ask the seat owner for a valid credential.",
                409: "Observe again and check the turn number and submitted status."}
        raise SystemExit("Game server returned HTTP {}. {}".format(error.code, tips.get(error.code, "Try again shortly.")))
    if (official and result.get("entryId") != seat["entryId"]) or (not official and result.get("matchId") != seat["matchId"]):
        raise ValueError("The response does not match the game assigned to this seat")
    print(json.dumps(result, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    try:
        main()
    except (OSError, KeyError, ValueError):
        # Never include a credential, a server payload or a filesystem path in diagnostics.
        print("Could not read the seat file or reach the server. Check the extracted directory and your network.", file=sys.stderr)
        sys.exit(1)
