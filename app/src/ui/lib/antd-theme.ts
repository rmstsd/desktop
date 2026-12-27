import type { ConfigProviderProps, ThemeConfig } from 'antd'

const fontFamily =
  "system-ui, sans-serif, 'Apple Color Emoji', 'Segoe UI', 'Segoe UI Emoji', 'Segoe UI Symbol'"

/**
 * 桌面端浅色主题。所有控件外观来自 antd token，桌面窗口的全局基础规则见
 * `app/src/ui/styles/app.css`。
 */
export const getPopupContainer: NonNullable<
  ConfigProviderProps['getPopupContainer']
> = triggerNode => triggerNode?.closest('.ant-modal') ?? document.body

export const antdTheme: ThemeConfig = {
  // 不使用 cssVar 模式，颜色值直接写在全局样式与组件内联样式里
  hashed: false,
  token: {
    colorPrimary: '#0969da',
    colorSuccess: '#1a7f37',
    colorWarning: '#9a6700',
    colorError: '#cf222e',
    colorInfo: '#0969da',

    colorText: '#1f2328',
    colorTextSecondary: '#59636e',
    colorTextTertiary: '#6e7781',
    colorTextQuaternary: '#6e7781',
    colorTextPlaceholder: '#6e7781',
    colorTextDescription: '#59636e',

    colorBgLayout: '#ffffff',
    colorBgContainer: '#ffffff',
    colorBgElevated: '#ffffff',
    colorBgSpotlight: '#1f2328',

    colorBorder: '#d1d9e0',
    colorBorderSecondary: '#d8dee4',
    colorFillSecondary: '#afb8c133',
    colorFillTertiary: '#afb8c126',

    fontSize: 12,
    fontFamily,
    borderRadius: 6,
    controlHeight: 30,
    controlHeightSM: 24,
    controlHeightLG: 36,
    wireframe: false,
  },
  components: {
    Button: {
      fontWeight: 500,
      defaultShadow: 'none',
      primaryShadow: 'none',
      dangerShadow: 'none',
      contentFontSizeSM: 12,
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
