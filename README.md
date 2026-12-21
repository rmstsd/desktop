# GitHub Desktop（简体中文改版）

本项目基于 GitHub Desktop 4.0.0 版本，目标是开发一个面向简体中文用户的 Git 图形界面应用。项目使用 Electron、TypeScript 和 React 构建。

> 当前工作分支：`my-git-gui-zh`。中文界面适配仍在进行中，尚未完成全部翻译与运行验证。

## 项目简介

GitHub Desktop 是一款开源的 Git 图形客户端，可帮助用户通过可视化界面管理仓库、查看变更、提交代码以及同步远程仓库。

## 开发环境

请先安装与 `.nvmrc` 匹配的 Node.js 和 npm。此项目包含原生模块，安装依赖时可能需要 Python 和 C++ 构建工具。

## 安装依赖

在项目根目录执行：

```shell
npm install
```

如果依赖安装失败，请查看终端输出。部分依赖需要下载预编译的 Git 组件或构建原生模块；网络连接、Node.js/npm 版本或本机编译工具缺失都可能导致安装失败。

## 启动开发版

首次启动前，在项目根目录构建开发版并启动应用。

```shell
npm run build:dev
npm start
```

之后运行 `npm start` 即可。Rsbuild 在本机 3000 端口提供渲染进程的脚本和样式，支持热更新。主进程、崩溃页面、命令行入口或语法高亮 Worker 改动后，请关闭开发版并重新运行 `npm run build:dev`。

## HeroUI 与 AI 开发工具

项目使用 HeroUI v3 和 Tailwind CSS 4。颜色、字体和间距的使用约定见 [DESIGN.md](./DESIGN.md)，共享控件位于 [app/src/ui/lib](./app/src/ui/lib)，主题入口为 [app/styles/heroui.css](./app/styles/heroui.css)。

仓库内提供 HeroUI React 和主题两个 Agent Skills。安装依赖后，可从根目录查询与当前安装版本一致的组件文档和主题变量。

```shell
node .agents/skills/heroui-react/scripts/get_component_docs.mjs Select
node .agents/skills/heroui-theming/scripts/list_tokens.mjs
```

Codex、VS Code 和支持 `.mcp.json` 的客户端可通过项目配置加载 `heroui-react` MCP 服务。首次配置后重新加载工作区即可。这些工具供开发时查阅文档，桌面应用运行时无需启动 MCP 服务。

## 构建与检查

Rsbuild 使用 Rspack 和 SWC 编译五个入口。编译和类型检查可以分别运行。

| 命令 | 用途 |
| --- | --- |
| `npm run typecheck` | 检查应用、语法高亮 Worker 和构建脚本的 TypeScript 类型 |
| `npm run compile:dev` | 编译开发版到 `out/`，不打包 |
| `npm run build:prod` | 构建可独立运行的正式版，生成 `dist/renderer.report.html` 分析报告 |
| `npm run package` | 基于上一步的正式版生成安装包 |

## Windows x64 安装

下载并运行 [GitHubDesktopSetup-x64.exe](https://github.com/rmstsd/desktop/releases/latest/download/GitHubDesktopSetup-x64.exe)，即可为当前用户安装。安装后可通过「帮助 → 检查更新」手动检查新版本。

## 官方下载

GitHub Desktop 官方安装包：

- [macOS](https://central.github.com/deployments/desktop/desktop/latest/darwin)
- [macOS（Apple 芯片）](https://central.github.com/deployments/desktop/desktop/latest/darwin-arm64)
- [Windows](https://central.github.com/deployments/desktop/desktop/latest/win32)

Linux 暂无官方支持版本。社区维护的 Linux 安装包可参考 [shiftkey/desktop](https://github.com/shiftkey/desktop)。

## 参与开发

开始开发前，请阅读[贡献指南](./.github/CONTRIBUTING.md)。

## 许可证

本项目采用 [MIT 许可证](./LICENSE)。许可证不授予 GitHub 商标的使用权。使用 GitHub 标志时，请遵守其[标志使用指南](https://github.com/logos)。
