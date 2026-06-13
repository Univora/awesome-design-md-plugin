# awesome-design-md-plugin

> 一个 Claude Code 插件，封装上游的
> [VoltAgent/awesome-design-md](https://github.com/VoltAgent/awesome-design-md) 语料库
> （MIT 协议，73 个精心策划的品牌设计系统），让你通过智能推荐将 `DESIGN.md` 应用于项目。

## 快速开始

在项目根目录，对 agent 说：

```text
/design-md
```

插件会自动识别项目类型、推荐最多 4 个设计，并在你确认首选后，将该设计的
`DESIGN.md`、`tokens.css`、`preview.html` 复制到 `design-md/<slug>/`。
在浏览器中打开 `design-md/<slug>/preview.html`，即可看到该设计用示例内容
渲染的效果。

## 命令

| 命令 | 作用 |
|---|---|
| `/design-md` | 检测、推荐、安装首选。 |
| `/design-md:list` | 列出所有捆绑的设计。 |
| `/design-md:info <slug>` | 显示某个设计的 frontmatter 与设计令牌。 |
| `/design-md:switch <slug>` | 替换当前安装的设计。 |
| `/design-md:remove <slug>` | 移除当前安装的设计。 |
| `/design-md:update` | 拉取上游最新快照。 |

## 文档

- [docs/USAGE.md](docs/USAGE.md) — 完整使用指南（English）
- [docs/USAGE.zh-CN.md](docs/USAGE.zh-CN.md) — 完整使用指南（简体中文）
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — 5 层架构、数据流、MIT 合规模型

## 归属

本插件是上游
[VoltAgent/awesome-design-md](https://github.com/VoltAgent/awesome-design-md)
的轻量再分发层。每个捆绑的设计在其目录中都有一个 `NOTICE` 文件；仓库根的
`NOTICE` 链接上游 `LICENSE`。设计内容不会被修改。

## 协议

MIT —— 详见 [`LICENSE`](LICENSE) 与 [`NOTICE`](NOTICE)。
