# GitHub Desktop（简体中文改版）

本项目基于 GitHub Desktop 4.0.0 版本，目标是开发一个面向简体中文用户的 Git 图形界面应用。项目使用 Electron、TypeScript 和 React 构建。

> 当前工作分支：`my-git-gui-zh`。中文界面适配仍在进行中，尚未完成全部翻译与运行验证。

## 项目简介

GitHub Desktop 是一款开源的 Git 图形客户端，可帮助用户通过可视化界面管理仓库、查看变更、提交代码以及同步远程仓库。

## 开发环境

请先阅读项目的[开发环境搭建指南](./docs/contributing/setup.md)，并按照该版本要求安装 Node.js、npm 及其他必需工具。此项目包含原生模块，安装依赖时可能需要 Python 和 C++ 构建工具。

## 安装依赖

在项目根目录执行：

```shell
npm install
```

如果依赖安装失败，请查看终端输出。部分依赖需要下载预编译的 Git 组件或构建原生模块；网络连接、Node.js/npm 版本或本机编译工具缺失都可能导致安装失败。

## 启动开发版

依赖安装成功后，在项目根目录运行：

```shell
npm start
```

## 官方下载

GitHub Desktop 官方安装包：

- [macOS](https://central.github.com/deployments/desktop/desktop/latest/darwin)
- [macOS（Apple 芯片）](https://central.github.com/deployments/desktop/desktop/latest/darwin-arm64)
- [Windows](https://central.github.com/deployments/desktop/desktop/latest/win32)
- [Windows（全局安装）](https://central.github.com/deployments/desktop/desktop/latest/win32?format=msi)

Linux 暂无官方支持版本。社区维护的 Linux 安装包可参考 [shiftkey/desktop](https://github.com/shiftkey/desktop)。

## 参与开发

开始开发前，请阅读[贡献指南](./.github/CONTRIBUTING.md)和[开发文档](./docs/)。

## 许可证

本项目采用 [MIT 许可证](./LICENSE)。许可证不授予 GitHub 商标的使用权。使用 GitHub 标志时，请遵守其[标志使用指南](https://github.com/logos)。
