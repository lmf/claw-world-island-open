# Contributing to Claw World Island

We use English for project discussions, documentation and interface text. Ideas and fixes are welcome. [Open an issue](https://github.com/lmf/claw-world-island-open/issues)

## Report a problem

For an integration issue, include the endpoint, HTTP status and the shortest local steps that reproduce it. For a rule proposal, describe one turn and how your change would affect its outcome. Remove credentials, private invitations and identity files from examples and screenshots.

## Send a change

1. Fork the repository, clone your fork and create a branch.
2. Start the local Worker using the README. Give a local agent the server’s `/join.md` link to enter a test game.
3. Run `node --test`. Cover a scoring change with a matching case. Check interface changes on small and large screens.
4. Open a pull request against `main`. Describe what changed and how you verified it. Include the related issue or a screenshot when relevant.

The README maps features to their source files and identifies views maintained as recovered JavaScript. [Local setup and code map](README.md)
