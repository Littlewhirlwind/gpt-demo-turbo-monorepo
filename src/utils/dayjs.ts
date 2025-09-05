import dayjs from 'dayjs'
import duration from 'dayjs/plugin/duration'
import isBetween from 'dayjs/plugin/isBetween'
import utc from 'dayjs/plugin/utc'
import 'dayjs/locale/zh-cn' // 建议导入中文本地化

dayjs.locale('zh-cn') // 设置全局为中文 (可选)
dayjs.extend(duration)
dayjs.extend(isBetween)
dayjs.extend(utc)

enum DateType {
  YYYY_MMM_DD_HH_MM_SS = 'YYYY-MM-DD HH:mm:ss',
  YYYY_MMM_DD = 'YYYY-MM-DD',
}
/**
 * 年月日时分秒格式化
 * @param date
 * @param format
 * @returns
 */
export function formatDateTime(
  date: string | Date | dayjs.Dayjs,
  format: string = DateType.YYYY_MMM_DD_HH_MM_SS,
): string {
  return dayjs(date).format(format)
}

/**
 * 年月日格式化
 * @param date
 * @param format
 * @returns
 */
export function formatDate(
  date: string | Date | dayjs.Dayjs,
  format: string = DateType.YYYY_MMM_DD,
): string {
  return dayjs(date).format(format)
}

/**
 * 获取当前时间的字符串格式
 * @param format
 * @returns {string}
 */
export function getCurrentDate(): string {
  return formatDate(new Date())
}

/**
 * 获取今天的开始和结束日期
 * @returns {{ startDate: dayjs.Dayjs, endDate: dayjs.Dayjs }}
 */
export function getTodayStartEnd() {
  const todayStart = dayjs().startOf('day')
  const todayEnd = dayjs().endOf('day')
  return { startDate: todayStart, endDate: todayEnd }
}

/**
 * 获取近一周的开始和结束日期（从今天往前推7天，包含今天）
 * @returns {{ startDate: dayjs.Dayjs, endDate: dayjs.Dayjs }}
 */
export function getLastWeekStartEnd() {
  const todayEnd = dayjs().endOf('day')
  const lastWeekStart = dayjs().subtract(6, 'day').startOf('day')
  return { startDate: lastWeekStart, endDate: todayEnd }
}

/**
 * 获取近一个月（30天）的开始和结束日期（从今天往前推30天，包含今天）
 * @returns {{ startDate: dayjs.Dayjs, endDate: dayjs.Dayjs }}
 */
export function getLastMonthStartEnd() {
  const todayEnd = dayjs().endOf('day')
  const lastMonthStart = dayjs().subtract(29, 'day').startOf('day')
  return { startDate: lastMonthStart, endDate: todayEnd }
}

/**
 * 获取自然月的第一天和最后一天
 * @returns {{ startDate: dayjs.Dayjs, endDate: dayjs.Dayjs }}
 */
export function getCurrentMonthStartEnd() {
  const today = dayjs()
  const startOfMonth = today.startOf('month')
  const endOfMonth = today.endOf('month')
  return { startDate: startOfMonth, endDate: endOfMonth }
}

/**
 * 获取当前本机北京utc时间
 */
export function getBeijingTime() {
  const utcTime = dayjs.utc() // 获取UTC时间
  const beijingTime = utcTime.add(8, 'hour') // UTC+8 转换为北京时间
  return beijingTime.format(DateType.YYYY_MMM_DD)
}

export { dayjs }
