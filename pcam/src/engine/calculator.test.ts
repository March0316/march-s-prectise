import { describe, it, expect } from 'vitest'
import {
  scoreToGPA,
  gpaToScore,
  calculateAcademic,
  calculateQuality,
  calculateInnovation,
  calculateTotal,
} from './calculator'
import type { Course, QualityScore, InnovationItem } from '@/types'
import { DEFAULT_RULES, type RulesConfig } from '@/config/rules'

const course = (over: Partial<Course> = {}): Course => ({
  id: Math.random().toString(36).slice(2),
  yearId: 'y1',
  name: '测试课程',
  credits: 3,
  score: 80,
  gradePoint: null,
  nature: '必修',
  included: true,
  ...over,
})

describe('绩点换算', () => {
  it('百分制转绩点：标准区间', () => {
    expect(scoreToGPA(100)).toBe(5.0)
    expect(scoreToGPA(99)).toBe(5.0)
    expect(scoreToGPA(96)).toBe(4.8)
    expect(scoreToGPA(90)).toBe(4.3)
    expect(scoreToGPA(85)).toBe(3.6)
    expect(scoreToGPA(80)).toBe(3.0)
    expect(scoreToGPA(60)).toBe(1.0)
  })

  it('区间边界正确', () => {
    expect(scoreToGPA(92)).toBe(4.3)
    expect(scoreToGPA(93)).toBe(4.6)
    expect(scoreToGPA(77)).toBe(2.6)
    expect(scoreToGPA(78)).toBe(3.0)
  })

  it('低于 60 分绩点为 0', () => {
    expect(scoreToGPA(59)).toBe(0)
    expect(scoreToGPA(0)).toBe(0)
  })

  it('绩点转百分制：取区间中值', () => {
    expect(gpaToScore(3.0)).toBe(79)  // 78-80 中值
    expect(gpaToScore(5.0)).toBe(99.5) // 99-100 中值
    expect(gpaToScore(1.0)).toBe(60)
  })

  it('非标准绩点取最接近档位', () => {
    expect(gpaToScore(3.2)).toBe(82)  // 3.2 离 3.3 更近，取 81-83 中值
    expect(gpaToScore(0)).toBe(0)
  })
})

describe('学业考评', () => {
  it('按学分加权平均', () => {
    const courses = [
      course({ name: 'A', credits: 3, score: 90 }),
      course({ name: 'B', credits: 2, score: 80 }),
    ]
    // (90*3 + 80*2) / 5 = 86
    expect(calculateAcademic(courses).score).toBe(86)
  })

  it('只有绩点时反查百分制', () => {
    const courses = [course({ credits: 4, score: null, gradePoint: 3.0 })]
    expect(calculateAcademic(courses).score).toBe(79)
  })

  it('忽略未计入的课程', () => {
    const courses = [
      course({ credits: 3, score: 90, included: true }),
      course({ credits: 3, score: 10, included: false }),
    ]
    expect(calculateAcademic(courses).score).toBe(90)
    expect(calculateAcademic(courses).courseCount).toBe(1)
  })

  it('忽略无成绩课程', () => {
    const courses = [
      course({ credits: 3, score: 90 }),
      course({ credits: 2, score: null, gradePoint: null }),
    ]
    expect(calculateAcademic(courses).score).toBe(90)
    expect(calculateAcademic(courses).courseCount).toBe(1)
  })

  it('空课程返回 0', () => {
    expect(calculateAcademic([]).score).toBe(0)
  })
})

describe('基本素质', () => {
  const quality = (over: Partial<QualityScore> = {}): QualityScore => ({
    id: 'q1',
    yearId: 'y1',
    selfReview: 10,
    peerReview: 40,
    counselorReview: 30,
    adjustments: [],
    ...over,
  })

  it('满分 80 基础分', () => {
    expect(calculateQuality(quality()).score).toBe(80)
  })

  it('加分与扣分', () => {
    const q = quality({
      adjustments: [
        { id: '1', type: 'bonus', reason: '志愿服务', score: 0.3 },
        { id: '2', type: 'deduction', reason: '迟到', score: 1 },
      ],
    })
    // 80 + 0.3 - 1 = 79.3
    expect(calculateQuality(q).score).toBe(79.3)
  })

  it('加分累计上限 20', () => {
    const q = quality({
      adjustments: [
        { id: '1', type: 'bonus', reason: 'A', score: 15 },
        { id: '2', type: 'bonus', reason: 'B', score: 15 },
      ],
    })
    // 80 + 20 = 100
    expect(calculateQuality(q).score).toBe(100)
    expect(calculateQuality(q).bonus).toBe(20)
  })

  it('扣分扣至 0 为止', () => {
    const q = quality({
      adjustments: [{ id: '1', type: 'deduction', reason: '记过', score: 200 }],
    })
    expect(calculateQuality(q).score).toBe(0)
  })

  it('未定义返回 0', () => {
    expect(calculateQuality(undefined).score).toBe(0)
  })
})

describe('创新实践', () => {
  const item = (over: Partial<InnovationItem> = {}): InnovationItem => ({
    id: Math.random().toString(36).slice(2),
    yearId: 'y1',
    category: 'professional',
    subType: '职业比赛',
    name: '测试',
    level: '国家级',
    score: 5,
    ...over,
  })

  it('各类别分别累计', () => {
    const items = [
      item({ category: 'professional', score: 10 }),
      item({ category: 'academic', score: 20 }),
    ]
    const r = calculateInnovation(items)
    expect(r.breakdown.professional).toBe(10)
    expect(r.breakdown.academic).toBe(20)
    expect(r.score).toBe(30)
  })

  it('各类别封顶', () => {
    const items = [
      item({ category: 'professional', score: 20 }),  // 封顶 15
      item({ category: 'academic', score: 50 }),      // 封顶 40
      item({ category: 'entrepreneur', score: 30 }),  // 封顶 15
      item({ category: 'artsSports', score: 30 }),    // 封顶 15
      item({ category: 'socialWork', score: 30 }),    // 封顶 15
    ]
    const r = calculateInnovation(items)
    expect(r.breakdown.professional).toBe(15)
    expect(r.breakdown.academic).toBe(40)
    expect(r.breakdown.entrepreneur).toBe(15)
    expect(r.breakdown.artsSports).toBe(15)
    expect(r.breakdown.socialWork).toBe(15)
    expect(r.score).toBe(100) // 满分
  })

  it('忽略负数分数', () => {
    const r = calculateInnovation([item({ score: -5 })])
    expect(r.score).toBe(0)
  })
})

describe('综测总分', () => {
  it('完整计算流程', () => {
    const courses = [
      course({ credits: 4, score: 90 }),
      course({ credits: 3, score: 80 }),
    ]
    // 学业 = (90*4 + 80*3)/7 = 85.71
    const quality: QualityScore = {
      id: 'q1', yearId: 'y1', selfReview: 10, peerReview: 40, counselorReview: 30,
      adjustments: [],
    }
    // 素质 = 80
    const innovations = [item({ category: 'academic', score: 20 })]
    // 创新 = 20
    const r = calculateTotal({ yearId: 'y1', courses, quality, innovations })
    // 基础 = 80*0.25 + 85.71*0.75 = 20 + 64.2825 = 84.28（rounded）
    // 折算 = 20*0.2 = 4
    // 总分 = 88.28
    expect(r.academicScore).toBe(85.71)
    expect(r.qualityScore).toBe(80)
    expect(r.innovationScore).toBe(20)
    expect(r.baseScore).toBe(84.28)
    expect(r.innovationConverted).toBe(4)
    expect(r.totalScore).toBe(88.28)
  })
})

describe('自定义规则', () => {
  it('自定义绩点表生效', () => {
    const rules: RulesConfig = JSON.parse(JSON.stringify(DEFAULT_RULES))
    rules.gpaMap = [{ min: 90, max: 100, gpa: 4.0 }]
    expect(scoreToGPA(95, rules)).toBe(4.0)
    expect(scoreToGPA(80, rules)).toBe(0) // 新表里没有 80 分档位
  })

  it('自定义权重生效', () => {
    const rules: RulesConfig = JSON.parse(JSON.stringify(DEFAULT_RULES))
    rules.weights = { quality: 0.5, academic: 0.5, innovation: 0.1 }
    const r = calculateTotal({
      yearId: 'y1',
      courses: [course({ credits: 3, score: 80 })],
      quality: {
        id: 'q1', yearId: 'y1', selfReview: 10, peerReview: 40, counselorReview: 30, adjustments: [],
      },
      innovations: [],
      rules,
    })
    // 基础 = 80*0.5 + 80*0.5 = 80
    expect(r.baseScore).toBe(80)
  })

  it('自定义创新上限生效', () => {
    const rules: RulesConfig = JSON.parse(JSON.stringify(DEFAULT_RULES))
    rules.innovationCaps = { professional: 5, academic: 5, entrepreneur: 5, artsSports: 5, socialWork: 5 }
    const result = calculateInnovation([
      item({ category: 'professional', score: 20 }),
    ], rules)
    expect(result.breakdown.professional).toBe(5)
  })

  it('自定义加分上限生效', () => {
    const rules: RulesConfig = JSON.parse(JSON.stringify(DEFAULT_RULES))
    rules.qualityParts.bonusCap = 5
    const q: QualityScore = {
      id: 'q1', yearId: 'y1', selfReview: 10, peerReview: 40, counselorReview: 30,
      adjustments: [{ id: '1', type: 'bonus', reason: 'A', score: 15 }],
    }
    expect(calculateQuality(q, rules).bonus).toBe(5)
  })
})

// 复用创新测试的工厂函数
function item(over: Partial<InnovationItem> = {}): InnovationItem {
  return {
    id: 'i1', yearId: 'y1', category: 'professional', subType: '职业比赛',
    name: '测试', level: '国家级', score: 5, ...over,
  }
}
