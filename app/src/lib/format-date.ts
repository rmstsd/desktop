import dayjs from 'dayjs'

/** 日期时间输入控件和只读文本共用的格式。 */
export const dateTimeFormat = 'YYYY-MM-DD HH:mm'

/** 界面中的时间统一按本地时区显示，精确到分钟。 */
export function formatDate(date: Date): string {
  const value = dayjs(date)
  return value.isValid() ? value.format(dateTimeFormat) : '—'
}
