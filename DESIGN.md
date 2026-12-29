# GitHub Desktop 界面规范

基于 [Ant Design 6](https://ant.design/docs/react/introduce-cn) 的设计规范，适配桌面端浅色主题。主题值由 [antd-theme.ts](./app/src/ui/lib/antd-theme.ts) 统一定义，通过 `ConfigProvider` 注入；全局只保留窗口必需的基础规则 [app.css](./app/src/ui/styles/app.css)。

## 颜色与层级

内容区用白底，工具栏和侧栏用浅灰底，正文用石墨色。主要操作和键盘焦点用深青色，列表选中行用浅青底。控件采用小圆角和细边框，阴影只用于浮层，按钮不使用水波纹效果。

颜色一律使用 antd token：主色 `colorPrimary`，正文 `colorText`，次要文字 `colorTextSecondary`，背景 `colorBgLayout` / `colorBgContainer`，浮层 `colorBgElevated`，分隔线 `colorBorderSecondary`，语义状态用 `colorSuccess` / `colorWarning` / `colorError`。在 `cssVar` 模式下可直接用 `var(--ant-color-*)`。差异视图保留 Git 增删行配色。

## 控件与布局

业务界面直接从 `antd` 导入控件，使用组件自身的属性与 token，不再建桌面样式体系。

- 一个操作区只突出一个主要操作（`type="primary"`）。次级按钮用默认按钮，图标操作使用 `type="text"`。保留 antd 自带的焦点环、悬停、按下与禁用状态。
- 布局使用 `Flex`、`Space`、`Row`/`Col` 与必要的内联样式，不要依赖已删除的 SCSS 类名。虚拟列表的行高应与测量值一致。
- 页面主体、分栏、工具栏和操作区等布局容器都要有稳定的语义化类名，包括原生 `div` 和渲染为 `div` 的布局组件。用小写连字符写明业务和用途，如 `workspace-navigation`、`file-preview-toolbar`。状态类按需追加，避免只用 `row`、`wrapper` 或 `active`。无需为这些类名新增样式。
- 字号走 antd 的 `fontSize` 阶梯，正文保持 12px；不要自行缩放 rem。
- 表单使用 `Form` / `Form.Item`，选项标签应可点击，错误和说明紧靠相应字段。支持键盘导航、自动聚焦、表单提交、Esc 关闭和恢复焦点。
- 弹窗统一使用 antd 的 `Modal`：`ModalHost` 负责挂载 `Modal` 并处理焦点、快捷键与 Electron 窗口相关的关闭规则，内部结构用 antd 排版组件；浮层通过 `ConfigProvider` 的 `getPopupContainer` 挂在当前弹窗内。
- 在窄窗口和高缩放下检查文字换行、滚动边界、操作区可见性和列表高度。尊重系统减少动态效果设置。
