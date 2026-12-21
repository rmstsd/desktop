# Working on GitHub Desktop

Follow the repository's [contribution guidance](.github/CONTRIBUTING.md)
and [development instructions](.github/copilot-instructions.md).
These instructions supplement those guides; they do not change contribution
eligibility or merge requirements.

## HeroUI React

UI 开发遵循 [DESIGN.md](./DESIGN.md)。项目使用 React 19、HeroUI v3、Tailwind CSS 4 和 Rsbuild。使用组件前先读 [本地文档索引](./app/node_modules/@heroui/react/docs/llms.txt) 和对应的 `components/<name>.md`。以安装版本为准，不引入 v2 的 Provider。

- 组件与组合方式参见 [heroui-react](./.agents/skills/heroui-react/SKILL.md)，主题定制参见 [heroui-theming](./.agents/skills/heroui-theming/SKILL.md)。
- 从项目根目录运行 `node .agents/skills/heroui-react/scripts/get_component_docs.mjs Button` 或 `node .agents/skills/heroui-theming/scripts/list_tokens.mjs` 可离线查询。
- 联网查询可使用项目的 `heroui-react` MCP，或查阅官方 [React 索引](https://heroui.com/react/llms.txt)、[组件文档](https://heroui.com/react/llms-components.txt)、[组合示例](https://heroui.com/react/llms-patterns.txt) 和 [完整文档](https://heroui.com/react/llms-full.txt)。
- 优先复用 `app/src/ui/lib` 和 `app/src/ui/dialog` 中的桌面组件。修改共享控件后运行 `npm run typecheck`、`npm test -- app/test/unit/ui` 和 `npm run compile:prod`。
