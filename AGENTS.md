# Working on GitHub Desktop

Follow the repository's [contribution guidance](.github/CONTRIBUTING.md)
and [development instructions](.github/copilot-instructions.md).
These instructions supplement those guides; they do not change contribution
eligibility or merge requirements.

## Ant Design

UI 开发遵循 [DESIGN.md](./DESIGN.md)。项目使用 React 19、Ant Design 6 和 Rsbuild，不再引入其他组件库，也不要再写全局样式体系。

- 主题 token 统一在 [antd-theme.ts](./app/src/ui/lib/antd-theme.ts) 里通过 `ConfigProvider` 配置，颜色、间距、圆角、字号都取 antd token，不要再新增 CSS 变量。
- 全局只保留 [app.css](./app/src/ui/styles/app.css) 里 Electron 窗口与原生 `<dialog>` 必需的基础规则，其余外观全部交给 antd 组件。
- 新代码直接从 `antd` 导入组件。老代码里的 `app/src/ui/lib/antd-ui` 是迁移期间保留的兼容层（内部同样是 antd 组件），改动到相关文件时顺手换成 antd 原生写法。
- 布局用 antd 的 `Flex`、`Space`、`Typography` 与内联样式，不要再引用已经删除的 SCSS 类名。
- 联网查询组件文档可使用项目的 `antd` MCP（`.mcp.json` 里配置为 `npx -y @ant-design/cli mcp`），或查阅 [Ant Design 文档](https://ant.design/docs/react/introduce-cn)。
- 修改共享控件后运行 `npm run typecheck` 和 `npm run compile:prod`。
