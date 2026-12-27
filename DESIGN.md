# GitHub Desktop 界面规范

基于 [HeroUI v3 官方设计规范](https://heroui.com/react/DESIGN.md)，适配桌面端浅色主题。主题变量在 [heroui.css](./app/styles/heroui.css) 的 `@layer theme` 中以 `oklch` 色彩空间统一定义，组件定制置于 `@layer components`。

## 颜色与层级

工作区使用 `--background`，面板和卡片使用 `--surface` / `--surface-secondary`，弹层使用 `--overlay`，遮罩使用 `--backdrop`。标题和正文使用相应的前景色，提示文字用 `--muted`，边框与分隔线用 `--border` 和 `--separator`。主操作与焦点环使用 `--accent` 与 `--focus`。成功、警告和危险状态使用 `--success`、`--warning`、`--danger` 及其对应的 `-soft` / `-foreground` 语义色。阴影令牌保持有效阴影值（不设为 `none`），以保证与 Tailwind / HeroUI 焦点环组合正常。差异视图保留 Git 增删行配色。

## 控件与布局

业务界面直接从 `@heroui/react` 对应的组件入口导入控件，使用组件的组合 API 和主题变量。共享模块只复用业务逻辑和桌面行为，避免再为通用控件增加一层项目封装，也不使用未分层的传统样式覆盖 HeroUI 的状态与变体。

- 一个操作区只突出一个主要操作：常规确认使用 `primary`，破坏性操作（删除、丢弃、重置、强制覆盖等）使用 `danger` 并将取消设为默认提交项；次级操作使用 `secondary`，图标和行内操作使用紧凑的 `ghost` 按钮。保留焦点环、按下微缩、悬停、禁用与混合选中状态。
- HeroUI 控件内部按 4px 间距排列，字段圆角 8px（`--field-radius`），表面与浮层圆角 10px（`--radius`）。桌面分栏沿用现有 10px 间距变量，虚拟列表的行高应与测量值一致。
- 选项标签应可点击，错误和说明紧靠相应字段。支持键盘导航、自动聚焦、表单提交、Esc 关闭和恢复焦点。
- 弹窗使用 HeroUI 的标题、正文和页脚，保留 Electron 对原生对话框的焦点与窗口管理。浮层必须位于当前打开的对话框内。
- 在窄窗口和高缩放下检查文字换行、滚动边界、操作区可见性和列表高度。尊重系统减少动态效果设置（`prefers-reduced-motion`）。
