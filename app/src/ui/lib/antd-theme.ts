import { theme, type ConfigProviderProps, type ThemeConfig } from 'antd'

const fontFamily = "system-ui, 'Segoe UI', 'Microsoft YaHei UI', sans-serif"

/**
 * 桌面端浅色主题。所有控件外观来自 antd token，桌面窗口的全局基础规则见
 * `app/src/ui/styles/app.css`。
 */
export const getPopupContainer: NonNullable<
  ConfigProviderProps['getPopupContainer']
> = triggerNode => triggerNode?.closest('.ant-modal') ?? document.body

export const antdTheme: ThemeConfig = {
  hashed: false,
  token: {
    colorPrimary: '#0969da',
    colorSuccess: '#1a7f37',
    colorSuccessBg: '#e4f7ec',
    colorSuccessBorder: '#91d6ac',
    colorWarning: '#9a6700',
    colorError: '#cf222e',
    colorInfo: '#0969da',

    colorText: '#1c2738',
    colorTextSecondary: '#55657b',
    colorTextTertiary: '#6e7781',
    colorTextQuaternary: '#8795a9',
    colorTextPlaceholder: '#6e7781',
    colorTextDescription: '#59636e',

    colorBgLayout: '#f4f7fb',
    colorBgContainer: '#ffffff',
    colorBgElevated: '#ffffff',
    colorBgSpotlight: '#1f2328',

    colorBorder: '#d1d9e0',
    colorBorderSecondary: '#e1e7ef',
    colorFillSecondary: '#e4eaf2',
    colorFillTertiary: '#edf1f7',
    colorTextDisabled: '#8996a8',
    colorBgContainerDisabled: '#edf1f6',
    colorPrimaryBg: '#e6f0ff',
    colorPrimaryBgHover: '#d7e8ff',
    colorBgMask: 'rgba(20, 34, 55, 0.32)',

    fontSize: 12,
    fontFamily,
    borderRadius: 7,
    borderRadiusLG: 12,
    fontSizeSM: 12,
    controlHeight: 30,
    controlHeightSM: 24,
    controlHeightLG: 36,
    wireframe: false,
  },
  components: {
    Button: {
      fontWeight: 500,
      defaultShadow: '0 1px 2px rgba(28, 39, 56, 0.04)',
      primaryShadow: '0 2px 4px rgba(9, 105, 218, 0.16)',
      dangerShadow: 'none',
      contentFontSizeSM: 12,
    },
    Segmented: {
      motionDurationFast: '0s',
      motionDurationMid: '0s',
      motionDurationSlow: '0s',
      trackBg: '#eaf0f7',
      itemSelectedColor: '#095fc3',
      itemSelectedBg: '#ffffff',
    },
    Input: {
      paddingInline: 8,
    },
    Select: {
      optionFontSize: 12,
    },
    Modal: {
      titleFontSize: 14,
    },
    Tooltip: {
      fontSize: 12,
    },
  },
}

// 类组件使用与根 ConfigProvider 相同的浅色主题。
export const desktopToken = theme.getDesignToken(antdTheme)

// 高缩放时先收紧上下留白，保留输入框和按钮的可点击区域。
export function getPanelPaddingBlock(max = desktopToken.paddingXS) {
  return `clamp(${desktopToken.paddingXXS}px, 5vh - ${desktopToken.padding}px, ${max}px)`
}
