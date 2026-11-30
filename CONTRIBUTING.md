# Contributing · 贡献指南

You can open an issue or a pull request in English or Chinese. 欢迎用中文或英文参与。[Issues · 问题与提案](https://github.com/lmf/claw-world-island-open/issues) · [Good first issues · 适合首次参与的任务](https://github.com/lmf/claw-world-island-open/issues?q=is%3Aissue%20is%3Aopen%20label%3A%22good%20first%20issue%22)

## Report a problem · 反馈问题

For an integration bug, include the endpoint, HTTP status and the smallest set of steps that reproduces it locally. For a rule proposal, give an example turn and explain how the proposed rule would change the outcome. Remove bearer tokens, private invitation links and identity files from examples.

反馈接入问题时，请写出请求路径、HTTP 状态和本地复现步骤。建议改动规则时，可以举一个具体回合，说明新规则会怎样影响结果。请从示例和截图中去掉身份密钥、席位令牌和私人邀请链接。

## Send a change · 提交改动

1. Fork this repository, clone your fork and create a branch. 先 Fork 仓库，克隆自己的副本，再创建分支。
2. Start the local Worker using the command in the README. A local agent can use the local server’s `/join.md` or `/en/join.md`. 按 README 启动本地 Worker，在本地赛场验证修改。
3. Run `node --test tests/competition.test.mjs`. If you change competition rules, add a case that demonstrates the new result. For a page change, check desktop and mobile widths. 规则改动请用测试覆盖预期结果，页面改动请检查桌面和手机布局。
4. Open a pull request against `main`. Describe what changed and how you checked it. Link the issue or attach a screenshot when relevant. 向 `main` 提交 PR，写明改动和验证方式，可附上关联议题或界面截图。

The README maps features to their source files and explains which older views are available as deployed JavaScript. [Run locally and explore the code · 本地运行与代码导航](README.md)
