import { theme, type ConfigProviderProps, type ThemeConfig } from 'antd'
import type { CSSProperties } from 'react'
import zhCN from 'antd/locale/zh_CN'

const fontFamily = "system-ui, 'Segoe UI', 'Microsoft YaHei UI', sans-serif"
const ink = '#242c30'
const muted = '#556266'
const accent = '#10645f'
const accentHover = '#16746d'
const accentPressed = '#0b4e4b'
const selection = '#dceeea'
const hover = '#eaeeee'
const pressed = '#dce2e2'
const border = '#c5cdce'
const borderHover = '#879598'
const paper = '#ffffff'
const panel = '#f5f6f6'

// 桌面窗口与挂在 body 上的浮层共用 ConfigProvider 生成的主题。
export const desktopThemeClass = 'desktop-theme'

export const antdTheme: ThemeConfig = {
  hashed: false,
  cssVar: { key: desktopThemeClass },
  token: {
    colorPrimary: accent,
    colorPrimaryHover: accentHover,
    colorPrimaryActive: accentPressed,
    colorPrimaryText: accent,
    colorPrimaryTextHover: accentHover,
    colorPrimaryTextActive: accentPressed,
    colorPrimaryBorder: '#34817b',
    colorPrimaryBorderHover: accentHover,
    colorPrimaryBg: selection,
    colorPrimaryBgHover: '#cde6e1',
    colorLink: accent,
    colorLinkHover: accentHover,
    colorLinkActive: accentPressed,
    colorInfo: '#346c98',

    // Git 差异的行底色和行内高亮需要与选中态区分开。
    colorSuccess: '#1a7f37',
    colorSuccessBg: '#e4f7ec',
    colorSuccessBorder: '#91d6ac',
    colorWarning: '#915c05',
    colorError: '#bd303c',
    colorErrorBg: '#fff0ef',
    colorErrorBorder: '#f4a3a4',

    colorTextBase: ink,
    colorText: ink,
    colorTextSecondary: muted,
    colorTextTertiary: '#697579',
    colorTextQuaternary: '#96a1a3',
    colorTextPlaceholder: '#697579',
    colorTextDescription: muted,
    colorTextDisabled: '#879194',

    colorBgLayout: panel,
    colorBgContainer: paper,
    colorBgElevated: paper,
    colorBgSpotlight: ink,
    colorBgContainerDisabled: '#eff1f1',
    colorBgMask: 'rgba(23, 32, 34, 0.26)',
    colorBorder: border,
    colorBorderSecondary: '#dde2e2',
    colorBorderDisabled: '#d8dede',
    colorFill: pressed,
    colorFillSecondary: '#e0e6e6',
    colorFillTertiary: hover,
    colorFillQuaternary: panel,
    colorBgTextHover: hover,
    colorBgTextActive: pressed,

    fontSize: 12,
    fontFamily,
    fontSizeSM: 12,
    borderRadius: 4,
    borderRadiusSM: 3,
    borderRadiusXS: 2,
    borderRadiusLG: 6,
    lineWidthFocus: 2,
    controlOutlineWidth: 1,
    controlInteractiveSize: 14,
    // 保持虚拟列表、工具栏和 Monaco 行高的测量基准不变。
    controlHeight: 30,
    controlHeightSM: 24,
    controlHeightLG: 36,

    motion: false,
    boxShadow:
      '0 10px 32px rgba(23, 32, 34, 0.16), 0 2px 6px rgba(23, 32, 34, 0.08)',
    boxShadowSecondary:
      '0 4px 14px rgba(23, 32, 34, 0.12), 0 1px 3px rgba(23, 32, 34, 0.08)',
    boxShadowTertiary: 'none',
  },
  components: {
    Button: {
      fontWeight: 500,
      defaultShadow: 'none',
      primaryShadow: 'none',
      dangerShadow: 'none',
      defaultHoverBg: panel,
      defaultHoverColor: ink,
      defaultHoverBorderColor: borderHover,
      defaultActiveBg: pressed,
      defaultActiveColor: ink,
      defaultActiveBorderColor: borderHover,
      textHoverBg: hover,
      paddingInline: 12,
      paddingInlineSM: 7,
      iconGap: 6,
    },
    Segmented: {
      trackPadding: 0,
      trackBg: hover,
      itemHoverBg: pressed,
      itemSelectedColor: paper,
      itemSelectedBg: '#3f5053',
    },
    Input: {
      paddingInline: 8,
      hoverBorderColor: borderHover,
      activeBorderColor: accent,
      activeShadow: 'none',
      errorActiveShadow: 'none',
      warningActiveShadow: 'none',
    },
    Select: {
      hoverBorderColor: borderHover,
      activeBorderColor: accent,
      activeOutlineColor: 'transparent',
      optionSelectedColor: accentPressed,
      optionSelectedBg: selection,
      optionActiveBg: hover,
    },
    Checkbox: {
      borderRadiusSM: 2,
      colorBorder: borderHover,
    },
    Radio: {
      colorBorder: borderHover,
    },
    Tabs: {
      itemColor: muted,
      itemHoverColor: ink,
      itemSelectedColor: accent,
      verticalItemPadding: '7px 14px',
      verticalItemMargin: '4px 0 0',
      horizontalItemGutter: 20,
      horizontalItemPadding: '8px 0',
    },
    Form: {
      itemMarginBottom: 14,
      verticalLabelPadding: '0 0 4px',
    },
    Modal: {
      titleFontSize: 14,
    },
    Tooltip: {
      borderRadius: 3,
      controlHeight: 24,
    },
  },
}

export const desktopConfigProviderProps: ConfigProviderProps = {
  theme: antdTheme,
  locale: zhCN,
  button: { autoInsertSpace: false },
  wave: { disabled: true },
  // 浮层挂在弹窗外壳上以避开内容区裁剪，不能继承其默认的 pointer-events: none。
  modal: { style: { pointerEvents: 'auto' } },
  getPopupContainer: triggerNode =>
    triggerNode?.closest('.ant-modal') ?? document.body,
}

// 类组件使用与根 ConfigProvider 相同的浅色主题。
export const desktopToken = theme.getDesignToken(antdTheme)

/** Shared spacing for the content rendered inside ModalHost. */
export const dialogStyles = {
  header: {
    alignItems: 'center',
    gap: desktopToken.marginXS,
    padding: `${desktopToken.paddingSM}px ${desktopToken.paddingLG}px`,
    background: desktopToken.colorBgElevated,
  },
  heading: {
    margin: 0,
    flex: '1 1 auto',
    fontSize: desktopToken.fontSizeHeading5,
    fontWeight: desktopToken.fontWeightStrong,
  },
  body: {
    gap: desktopToken.marginSM,
    padding: desktopToken.paddingLG,
    paddingTop: desktopToken.paddingXS,
    overflow: 'auto',
  },
  footer: {
    alignItems: 'center',
    justifyContent: 'flex-end',
    flexWrap: 'wrap',
    gap: desktopToken.marginXS,
    padding: `${desktopToken.paddingSM}px ${desktopToken.paddingLG}px`,
    background: desktopToken.colorBgLayout,
    borderTop: `${desktopToken.lineWidth}px solid ${desktopToken.colorBorderSecondary}`,
  },
} satisfies Record<string, CSSProperties>

export const formStyles = {
  fieldset: { border: 0, margin: 0, padding: 0, minWidth: 0 },
  legend: {
    padding: 0,
    marginBottom: desktopToken.marginXS,
    fontWeight: desktopToken.fontWeightStrong,
    fontSize: desktopToken.fontSize,
    color: desktopToken.colorTextSecondary,
  },
  item: { flex: '1 1 auto', minWidth: 0, marginBottom: 0 },
  label: { fontWeight: 500, color: desktopToken.colorText },
} satisfies Record<string, CSSProperties>

// 仅为分隔条启用按钮的颜色过渡，按下拖动时仍使用主色。
export const resizeHandleTheme: ThemeConfig = {
  token: { motion: true },
  components: { Button: { textHoverBg: desktopToken.colorPrimaryBgHover } },
}

// 高缩放时先收紧上下留白，保留输入框和按钮的可点击区域。
export function getPanelPaddingBlock(max = desktopToken.paddingXS) {
  return `clamp(${desktopToken.paddingXXS}px, 5vh - ${desktopToken.padding}px, ${max}px)`
}
