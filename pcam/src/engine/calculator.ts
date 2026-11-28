/**
 * 综测计算引擎
 * 纯函数，无副作用，便于单元测试
 * 规则依据：综测文件2024计信.pdf
 */
import {
  DEFAULT_RULES,
  type RulesConfig,
} from '@/config/rules'
import type {
  Course,
  QualityScore,
  InnovationItem,
  CalculationResult,
  InnovationCategory,
} from '@/types'

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))
const round2 = (v: number) => Math.round(v * 100) / 100

/**
 * 百分制成绩 → 5 分制绩点
 */
export function scoreToGPA(score: number, rules: RulesConfig = DEFAULT_RULES): number {
  const row = rules.gpaMap.find((r) => score >= r.min && score <= r.max)
  return row ? row.gpa : 0
}

/**
 * 绩点 → 百分制（反向查表，取区间中值近似）
 * 仅当数据源只提供绩点时使用
 */
export function gpaToScore(gpa: number, rules: RulesConfig = DEFAULT_RULES): number {
  const rows = [...rules.gpaMap].sort((a, b) => a.gpa - b.gpa)
  const row = rows.find((r) => Math.abs(r.gpa - gpa) < 1e-6)
  if (row) return (row.min + row.max) / 2
  // 非标准绩点：找最接近的
  if (gpa <= 0) return 0
  if (gpa >= 5) return 99.5
  let nearest = rows[0]
  for (const r of rows) {
    if (Math.abs(r.gpa - gpa) < Math.abs(nearest.gpa - gpa)) nearest = r
  }
  return (nearest.min + nearest.max) / 2
}

/**
 * 学业考评 = Σ(课程百分制成绩 × 学分) / Σ学分
 * - 只计入 included=true 的课程
 * - 优先使用 score（百分制原成绩）；无 score 时用 gradePoint 反查
 * - 没有有效成绩的课程跳过
 */
export function calculateAcademic(courses: Course[], rules: RulesConfig = DEFAULT_RULES): {
  score: number
  courseCount: number
  details: Array<{ name: string; credits: number; score: number }>
} {
  const valid = courses.filter((c) => c.included && c.credits > 0)
  let weighted = 0
  let totalCredits = 0
  const details: Array<{ name: string; credits: number; score: number }> = []

  for (const c of valid) {
    let s: number | null = null
    if (c.score !== null && !Number.isNaN(c.score)) {
      s = clamp(c.score, 0, 100)
    } else if (c.gradePoint !== null && !Number.isNaN(c.gradePoint)) {
      s = clamp(gpaToScore(c.gradePoint, rules), 0, 100)
    }
    if (s === null) continue
    weighted += s * c.credits
    totalCredits += c.credits
    details.push({ name: c.name, credits: c.credits, score: round2(s) })
  }

  return {
    score: totalCredits > 0 ? round2(weighted / totalCredits) : 0,
    courseCount: details.length,
    details,
  }
}

/**
 * 基本素质 = 自评 + 互评 + 辅导员 + 加分 − 扣分
 * 封顶 100，下限 0
 */
export function calculateQuality(q: QualityScore | undefined, rules: RulesConfig = DEFAULT_RULES): {
  score: number
  bonus: number
  deduction: number
  breakdown: { self: number; peer: number; counselor: number }
} {
  if (!q) {
    return {
      score: 0, bonus: 0, deduction: 0,
      breakdown: { self: 0, peer: 0, counselor: 0 },
    }
  }
  const self = clamp(q.selfReview, 0, rules.qualityParts.selfReviewMax)
  const peer = clamp(q.peerReview, 0, rules.qualityParts.peerReviewMax)
  const counselor = clamp(q.counselorReview, 0, rules.qualityParts.counselorReviewMax)
  const bonusSum = q.adjustments
    .filter((a) => a.type === 'bonus')
    .reduce((sum, a) => sum + a.score, 0)
  const deductionSum = q.adjustments
    .filter((a) => a.type === 'deduction')
    .reduce((sum, a) => sum + a.score, 0)
  // 加分累计不超过 20
  const bonus = clamp(bonusSum, 0, rules.qualityParts.bonusCap)
  const raw = self + peer + counselor + bonus - deductionSum
  return {
    score: round2(clamp(raw, 0, 100)),
    bonus: round2(bonus),
    deduction: round2(deductionSum),
    breakdown: { self, peer, counselor },
  }
}

/** 创新实践五大类分别累计，各类封顶 */
export function calculateInnovation(items: InnovationItem[], rules: RulesConfig = DEFAULT_RULES): {
  score: number
  breakdown: Record<InnovationCategory, number>
} {
  const breakdown = {} as Record<InnovationCategory, number>
  for (const key of Object.keys(rules.innovationCaps) as InnovationCategory[]) {
    breakdown[key] = 0
  }
  for (const item of items) {
    if (!(item.category in rules.innovationCaps)) continue
    breakdown[item.category] += Math.max(0, item.score)
  }
  for (const key of Object.keys(breakdown) as InnovationCategory[]) {
    breakdown[key] = round2(Math.min(breakdown[key], rules.innovationCaps[key]))
  }
  const total = (Object.values(breakdown) as number[]).reduce((a, b) => a + b, 0)
  return { score: round2(Math.min(total, 100)), breakdown }
}

/**
 * 综测总分计算
 * 基础分 = 素质×0.25 + 学业×0.75
 * 创新折算 = 创新×0.20
 * 总分 = 基础分 + 创新折算
 */
export function calculateTotal(params: {
  yearId: string
  courses: Course[]
  quality: QualityScore | undefined
  innovations: InnovationItem[]
  rules?: RulesConfig
}): CalculationResult {
  const rules = params.rules ?? DEFAULT_RULES
  const academic = calculateAcademic(params.courses, rules)
  const quality = calculateQuality(params.quality, rules)
  const innovation = calculateInnovation(params.innovations, rules)
  const base = quality.score * rules.weights.quality + academic.score * rules.weights.academic
  const converted = innovation.score * rules.weights.innovation
  return {
    id: `${params.yearId}-${Date.now().toString(36)}`,
    yearId: params.yearId,
    calculatedAt: Date.now(),
    academicScore: academic.score,
    qualityScore: quality.score,
    innovationScore: innovation.score,
    baseScore: round2(base),
    innovationConverted: round2(converted),
    totalScore: round2(base + converted),
    innovationBreakdown: innovation.breakdown,
    courseCount: academic.courseCount,
  }
}
