/**
 * Lazy Campus 成绩 JSON 解析
 * 把校园 API 返回的 Grade[] 转成 PCAM 的 Course[]
 * API Key 不进入前端，由本地脚本 scripts/sync-grades.mjs 处理
 */
import { uid } from '@/db/repository'
import type { Course } from '@/types'

interface LazyGrade {
  courseName?: string
  credits?: number
  finalScore?: number | string | null
  calculationScore?: number | null
  gradePoint?: number | null
  courseNature?: string
  gradeNature?: string
  academicYear?: string
  term?: number
}

/**
 * 解析 sync-grades.mjs 生成的 JSON
 * 支持两种格式：
 * 1. { success: true, data: { items: Grade[] } }  —— API 原始响应
 * 2. Grade[]  —— 脚本提取后的数组
 */
export function parseLazyCampusGrades(jsonText: string, yearId: string): Promise<Course[]> {
  return Promise.resolve().then(() => {
    const raw = JSON.parse(jsonText)
    let grades: LazyGrade[]
    if (Array.isArray(raw)) {
      grades = raw
    } else if (raw?.data?.items && Array.isArray(raw.data.items)) {
      grades = raw.data.items
    } else {
      throw new Error('JSON 格式不符：需要 Grade 数组或含 data.items 的响应')
    }

    const courses: Course[] = []
    for (const g of grades) {
      const name = String(g.courseName ?? '').trim()
      if (!name) continue

      // 百分制成绩：finalScore 可能是数字、等级或文字状态，只取数字
      let score: number | null = null
      if (typeof g.finalScore === 'number' && !Number.isNaN(g.finalScore)) {
        score = g.finalScore
      } else if (typeof g.finalScore === 'string') {
        const n = Number(g.finalScore)
        if (!Number.isNaN(n) && g.finalScore.trim() !== '') score = n
      }
      // 非数值成绩（优/良/缓考）用 calculationScore 降级
      if (score === null && typeof g.calculationScore === 'number') {
        score = g.calculationScore
      }

      const gp = typeof g.gradePoint === 'number' && !Number.isNaN(g.gradePoint)
        ? g.gradePoint
        : null

      // 课程性质映射
      const natureRaw = String(g.courseNature ?? '')
      let nature: Course['nature'] = '必修'
      if (natureRaw.includes('选修')) nature = '选修'
      else if (natureRaw.includes('实践')) nature = '实践'

      courses.push({
        id: uid(),
        yearId,
        name,
        credits: typeof g.credits === 'number' ? g.credits : 0,
        score,
        gradePoint: gp,
        nature,
        // 必修/实践默认计入，选修默认不计入（需人工确认）
        included: nature !== '选修',
        term: g.term,
        remark: [
          g.gradeNature && g.gradeNature !== '正常考试' ? g.gradeNature : '',
          typeof g.finalScore === 'string' && Number.isNaN(Number(g.finalScore))
            ? `原成绩：${g.finalScore}`
            : '',
        ].filter(Boolean).join(' / ') || undefined,
      })
    }

    if (courses.length === 0) {
      throw new Error('未解析到有效成绩记录')
    }
    return courses
  })
}
