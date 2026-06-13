# 使用指南

一个 Claude Code 插件，封装
[VoltAgent/awesome-design-md](https://github.com/VoltAgent/awesome-design-md)
（MIT 协议，73 个精心策划的品牌设计系统），让你通过智能推荐将
`DESIGN.md` 应用于项目。

## 快速开始（30 秒）

在项目根目录，对 agent 说：

```text
/design-md
```

插件会根据可检测到的项目上下文，推荐最多 4 个设计。确认首选后，
选中的 `DESIGN.md` 会被复制到项目根目录的 `design-md/<slug>/DESIGN.md`。

然后在浏览器中打开 `design-md/<slug>/preview.html`，即可看到该设计
用示例内容渲染的效果。

## 安装

### 前置条件

- 支持 `claude plugin` CLI 的 Claude Code 版本（marketplace / install 命令随近期版本提供）
- 能访问 `github.com` 的网络

### 从公开市场安装（推荐普通用户）

```bash
claude plugin marketplace add Univora/awesome-design-md-plugin
claude plugin install design-md@awesome-design-md-plugin
```

然后在你的项目根目录运行 `/design-md` 即可。

### 从本地克隆安装（开发用）

```bash
git clone https://github.com/Univora/awesome-design-md-plugin.git
cd awesome-design-md-plugin
claude plugin marketplace add ./
claude plugin install design-md@awesome-design-md-plugin
```

本地开发和公开安装共用同一个市场名（`awesome-design-md-plugin`）。Claude Code 不允许重名市场，所以在 dev 和 public 之间切换时，需要先 `claude plugin marketplace remove awesome-design-md-plugin` 再 add。

### 验证

```bash
claude plugin list
```

列表中应出现 `design-md`。

## 命令列表

所有命令均为 Claude Code 内的斜杠命令。

| 命令 | 作用 |
|---|---|
| `/design-md` | 检测项目上下文，推荐最多 4 个设计，确认后安装首选。 |
| `/design-md:list` | 列出所有捆绑的设计（名称、分类、标签）。 |
| `/design-md:info <slug>` | 显示某个设计的完整 frontmatter + 设计令牌的扁平列表（CSS 变量）。 |
| `/design-md:switch <slug>` | 替换当前已安装的设计。若已安装文件的 sha256 与上游一致，则为 no-op。 |
| `/design-md:remove <slug>` | 删除 `design-md/<slug>/` 目录，并从项目 AGENTS.md 中移除对应条目。 |
| `/design-md:update` | 拉取上游最新内容，重新生成本地快照，并告诉你哪些已安装的设计发生了变化。 |

参数提示：`info` / `switch` / `remove` 需要 `<slug>`。其余 3 个不接受参数。

## 示例

获取推荐并应用：

```text
/design-md
```

列出所有设计：

```text
/design-md:list
```

应用前查看某个设计的设计令牌：

```text
/design-md:info linear
```

从一个设计切换到另一个：

```text
/design-md:switch stripe
```

移除当前已安装的设计：

```text
/design-md:remove linear
```

拉取上游更新（每周自动同步也会执行）：

```text
/design-md:update
```

## DESIGN.md 是怎么生成的

上游的 `DESIGN.md` 文件采用手工策划、散文为主、YAML frontmatter
的形态。当插件推荐某个设计时，agent 会在当前会话中直接读取该
`DESIGN.md` —— 设计本身就是*上下文*，不是生成产物。插件的职责是：

1. 挑选合适的设计（recommender）
2. 把源文件复制到你的项目中（file-manager）
3. 跟踪安装内容与版本（state-store）

LLM 不会改写设计令牌。你拿到的是上游原样内容，外加每条设计的
`NOTICE` 归属文件。

## 更新上游内容

插件在 `sources/upstream/awesome-design-md/` 下捆绑一份上游快照。
每周 GitHub Actions 工作流会跑 `pnpm sync`，如果目录有变化就开
一个标题为 `chore(sync): upstream update YYYY-MM-DD` 的 PR。

本地运行同步：

```bash
GITHUB_TOKEN=<你的 token> pnpm sync
```

无 token 时脚本进入离线模式，仅报告现有缓存。线上工作流拥有 token
并以在线模式运行。

## 故障排查

### "Design not found: <slug>"

你输入的 slug 在捆绑的目录中找不到。运行 `/design-md:list` 查看
可用的 slug。

### "Local copy of <slug> has been edited"

你手动修改了 `design-md/<slug>/DESIGN.md`。插件拒绝覆盖本地编辑，
以防数据丢失。强制替换为上游版本：

```text
/design-md:switch <slug>     # 确认后覆盖
```

或者在编辑器中手动解决 diff 后再重新运行。

### "INSTALL_CONFLICT"

你的项目已经安装了一个设计。用 `/design-md:switch` 替换它，或者
先 `/design-md:remove` 重头来过。

### Sync 报 "OFFLINE_NO_CACHE"

你在全新 clone 上跑了 `pnpm sync`，既没设 `GITHUB_TOKEN` 也没有
捆绑快照。每周同步工作流会填充缓存；本地开发时要么设置
`GITHUB_TOKEN`，要么用一个已经有快照的 clone。

## 归属机制

插件是一个轻量级的再分发层。每个捆绑的设计在它的目录中都有一个
`NOTICE` 文件，归功于上游 `VoltAgent/awesome-design-md` 仓库以及
该设计自己的归属行。仓库根的 `NOTICE` 链接上游 LICENSE（MIT）。

插件从不修改上游内容。我们原样再分发 `.md`、`.css`、`.html` 文件。
完整归属链见 `LICENSE` 和 `NOTICE`。

## 另见

- [ARCHITECTURE.md](ARCHITECTURE.md) — 5 层架构、数据流、MIT 合规模型。
- `commands/*.md` — 每个命令在会话内行为的真实来源。
- `docs/superpowers/specs/2026-06-11-awesome-design-md-plugin-design.md` — 完整设计 spec。
