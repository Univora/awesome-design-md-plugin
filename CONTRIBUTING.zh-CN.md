# 贡献指南

感谢关注 `awesome-design-md-plugin`。这是一个 Claude Code 插件，封装上游的
[VoltAgent/awesome-design-md](https://github.com/VoltAgent/awesome-design-md)
语料库（MIT）。绝大多数贡献可以归入三类 —— 找到你这次改动所属的那一类即可。

> English: [CONTRIBUTING.md](./CONTRIBUTING.md)

## 准备环境

```bash
git clone https://github.com/<you>/awesome-design-md-plugin
cd awesome-design-md-plugin
pnpm install
pnpm test            # 所有测试应通过
```

需要 Node 20+。插件通过 `tsx` 运行，无构建步骤。

## 改动应该提到哪里

| 你想做... | 提到哪里 |
|---|---|
| 新增或修改某个 *设计*（调色板、字体、品牌） | 上游 —— 对 [VoltAgent/awesome-design-md](https://github.com/VoltAgent/awesome-design-md) 提 PR。每周同步工作流会拉取进来。 |
| 修复插件自身的 bug | 本仓库。参见 [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) 的 5 层地图。 |
| 改进推荐打分、同步、命令、CI | 本仓库。 |
| 直接修改 `sources/upstream/awesome-design-md/<slug>/...` | **不要** —— 这是上游内容的原样再分发。下一次 `pnpm sync` 会把改动覆盖掉。 |

## 三条原则

1. **TDD**。每个行为变更都要附带 Vitest 测试。RED → GREEN → REFACTOR。
   推送前跑一遍 `pnpm test`。
2. **Conventional Commits**。`feat:`、`fix:`、`docs:`、`chore:`、`refactor:`、
   `test:`、`ci:`、`perf:` —— release-please 根据提交标题计算版本号。
   破坏性变更用 `feat!:` 并在 body 里说明。
3. **不要随便加依赖**。插件表面积很小。如果需要新增库，请在 PR 描述里说清理由。

## 本地校验

提 PR 之前，跑一遍 CI 同样的检查：

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm verify:attribution        # 每个设计的 NOTICE 文件存在
pnpm verify:upstream-fresh     # 上游快照 ≤ 21 天
pnpm verify:bundle-size        # 快照体积没膨胀超过 20%
```

## PR 风格

- 标题遵循 Conventional Commits。
- Body 回答：*改了什么*、*为什么*、*如何验证*。
- 一个 PR 只做一件事。顺手的重构请单独开 PR。
- 如果实现的是已规划的工作，请链接 spec 章节
  （`docs/superpowers/specs/...`）。

## 报 bug

提 issue。包含复现步骤、期望 vs. 实际、插件版本
（`git log -1 --format=%h`）、Node 版本。

## 安全问题

安全问题**不要公开提 issue** —— 见 [SECURITY.md](SECURITY.md)。

## 行为准则

本项目遵循
[Contributor Covenant v2.1](./CODE_OF_CONDUCT.md)。
