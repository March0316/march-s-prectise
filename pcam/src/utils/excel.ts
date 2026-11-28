/**
 * Excel 导入导出工具
 * 课程成绩模板 → 批量导入；综测结果 → 多 sheet 工作簿
 */
import * as XLSX from 'xlsx'
import type {
  Course, CalculationResult, InnovationItem, QualityScore,
} from '@/types'
import { INNOVATION_LABELS } from '@/config/rules'
import { uid } from '@/db/repository'

/** 导入模板的列名 */
const COURSE_HEADERS = ['课程名称', '学分', '百分制成绩', '绩点（5分制）', '课程性质', '计入综测']

/** 下载课程成绩导入模板 */
export function downloadCourseTemplate() {
  const ws = XLSX.utils.aoa_to_sheet([
    COURSE_HEADERS,
    ['高等数学', 4, 90, '', '必修', '是'],
    ['大学英语', 3, '', 4.3, '必修', '是'],
  ])
  ws['!cols'] = [{ wch: 20 }, { wch: 8 }, { wch: 12 }, { wch: 14 }, { wch: 10 }, { wch: 10 }]
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, '课程成绩')
  XLSX.writeFile(wb, 'PCAM-课程成绩导入模板.xlsx')
}

/** 解析 Excel 为课程预览数据（不入库） */
export function parseCourses(file: File, yearId: string): Promise<Course[]> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target?.result as ArrayBuffer)
        const wb = XLSX.read(data, { type: 'array' })
        const ws = wb.Sheets[wb.SheetNames[0]]
        const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, { defval: '' })
        const courses: Course[] = rows
          .map((row) => {
            const name = String(row['课程名称'] ?? '').trim()
            if (!name) return null
            const credits = Number(row['学分']) || 0
            const scoreRaw = row['百分制成绩']
            const gpaRaw = row['绩点（5分制）']
            const score = scoreRaw === '' || scoreRaw === null || scoreRaw === undefined
              ? null
              : Number(scoreRaw)
            const gradePoint = gpaRaw === '' || gpaRaw === null || gpaRaw === undefined
              ? null
              : Number(gpaRaw)
            const natureRaw = String(row['课程性质'] ?? '必修').trim()
            const nature = (['必修', '选修', '实践'].includes(natureRaw)
              ? natureRaw
              : '必修') as Course['nature']
            const includedRaw = String(row['计入综测'] ?? '是').trim()
            return {
              id: uid(),
              yearId,
              name,
              credits,
              score: score !== null && !Number.isNaN(score) ? score : null,
              gradePoint: gradePoint !== null && !Number.isNaN(gradePoint) ? gradePoint : null,
              nature,
              included: includedRaw !== '否' && includedRaw !== 'false',
            }
          })
          .filter((c): c is Course => c !== null)
        resolve(courses)
      } catch (err) {
        reject(err)
      }
    }
    reader.onerror = () => reject(reader.error)
    reader.readAsArrayBuffer(file)
  })
}

/** 导出综测表（多 sheet） */
export function exportReport(params: {
  yearLabel: string
  result: CalculationResult
  courses: Course[]
  quality: QualityScore | undefined
  innovations: InnovationItem[]
}) {
  const { yearLabel, result, courses, quality, innovations } = params
  const wb = XLSX.utils.book_new()

  // Sheet 1: 综测汇总
  const summaryAoa: (string | number)[][] = [
    ['PCAM 个人综测汇总表'],
    ['学年', yearLabel],
    ['计算时间', new Date(result.calculatedAt).toLocaleString('zh-CN')],
    [],
    ['项目', '得分', '权重', '折算分'],
    ['基本素质', result.qualityScore, 0.25, +(result.qualityScore * 0.25).toFixed(2)],
    ['学业考评', result.academicScore, 0.75, +(result.academicScore * 0.75).toFixed(2)],
    ['基础分', result.baseScore, '', ''],
    ['创新实践（百分制）', result.innovationScore, 0.20, result.innovationConverted],
    [],
    ['综测总分', result.totalScore],
  ]
  const ws1 = XLSX.utils.aoa_to_sheet(summaryAoa)
  ws1['!cols'] = [{ wch: 22 }, { wch: 14 }, { wch: 10 }, { wch: 12 }]
  XLSX.utils.book_append_sheet(wb, ws1, '综测汇总')

  // Sheet 2: 创新实践明细
  const innoAoa: (string | number)[][] = [
    ['类别', '子类', '名称', '级别', '分值'],
    ...innovations.map((i) => [
      INNOVATION_LABELS[i.category], i.subType, i.name, i.level, i.score,
    ]),
    [],
    ['类别小计'],
    ...(Object.keys(result.innovationBreakdown) as Array<keyof typeof result.innovationBreakdown>)
      .map((k) => [INNOVATION_LABELS[k], result.innovationBreakdown[k]]),
  ]
  const ws2 = XLSX.utils.aoa_to_sheet(innoAoa)
  ws2['!cols'] = [{ wch: 14 }, { wch: 18 }, { wch: 30 }, { wch: 14 }, { wch: 10 }]
  XLSX.utils.book_append_sheet(wb, ws2, '创新实践明细')

  // Sheet 3: 课程明细
  const courseAoa: (string | number)[][] = [
    ['课程名称', '学分', '百分制成绩', '绩点', '课程性质', '计入综测'],
    ...courses.map((c) => [
      c.name, c.credits, c.score ?? '', c.gradePoint ?? '', c.nature, c.included ? '是' : '否',
    ]),
  ]
  const ws3 = XLSX.utils.aoa_to_sheet(courseAoa)
  ws3['!cols'] = [{ wch: 24 }, { wch: 8 }, { wch: 12 }, { wch: 10 }, { wch: 10 }, { wch: 10 }]
  XLSX.utils.book_append_sheet(wb, ws3, '课程明细')

  // Sheet 4: 基本素质明细
  const q = quality
  const qualityAoa: (string | number)[][] = [
    ['项目', '分值'],
    ['学生自评', q?.selfReview ?? 0],
    ['学生互评', q?.peerReview ?? 0],
    ['辅导员考评', q?.counselorReview ?? 0],
    [],
    ['加减分条目', '类型', '原因', '分值'],
    ...(q?.adjustments ?? []).map((a) => [
      '', a.type === 'bonus' ? '加分' : '扣分', a.reason, a.score,
    ]),
  ]
  const ws4 = XLSX.utils.aoa_to_sheet(qualityAoa)
  ws4['!cols'] = [{ wch: 16 }, { wch: 10 }, { wch: 30 }, { wch: 10 }]
  XLSX.utils.book_append_sheet(wb, ws4, '基本素质明细')

  XLSX.writeFile(wb, `PCAM-综测表-${yearLabel}.xlsx`)
}
