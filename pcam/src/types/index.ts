/**
 * PCAM 核心数据类型
 * 依据：综测文件2024计信.pdf（西南大学计算机与信息科学学院 软件学院）
 */

/** 学年，如 "2024-2025" */
export interface AcademicYear {
  id: string
  label: string
  createdAt: number
}

/** 课程性质 */
export type CourseNature = '必修' | '选修' | '实践'

/** 课程成绩记录 */
export interface Course {
  id: string
  yearId: string
  name: string
  credits: number
  /** 百分制原成绩（优先） */
  score: number | null
  /** 5 分制绩点（当只有绩点时使用） */
  gradePoint: number | null
  nature: CourseNature
  /** 是否计入综测（专业选修课需人工标记） */
  included: boolean
  /** 重修/补考取最新：同一课程名只保留最新一条 */
  term?: number
  remark?: string
}

/** 加减分类型 */
export type AdjustmentType = 'bonus' | 'deduction'

/** 基本素质中的加分/扣分条目 */
export interface QualityAdjustment {
  id: string
  type: AdjustmentType
  reason: string
  score: number
  /** 证明材料文件名（P1） */
  proof?: string
}

/** 基本素质考评 */
export interface QualityScore {
  id: string
  yearId: string
  /** 自评 0-10 */
  selfReview: number
  /** 互评 0-40 */
  peerReview: number
  /** 辅导员 0-30 */
  counselorReview: number
  adjustments: QualityAdjustment[]
}

/** 创新实践五大类 */
export type InnovationCategory =
  | 'professional'   // 专业技能 15
  | 'academic'       // 学术科技 40
  | 'entrepreneur'   // 创新创业 15
  | 'artsSports'     // 文艺体育 15
  | 'socialWork'     // 社会工作 15

/** 创新实践条目 */
export interface InnovationItem {
  id: string
  yearId: string
  category: InnovationCategory
  /** 子类：比赛/资格、竞赛/论文、项目/成果/实体、文艺/体育、任职/荣誉/实践 */
  subType: string
  name: string
  /** 级别：国家级/省市级/校级/院级等 */
  level: string
  /** 奖项等级：特等/一等/二等/三等/单项等 */
  award?: string
  score: number
  proof?: string
  remark?: string
}

/** 计算结果快照 */
export interface CalculationResult {
  id: string
  yearId: string
  calculatedAt: number
  /** 学业分（百分制） */
  academicScore: number
  /** 基本素质分（百分制） */
  qualityScore: number
  /** 创新实践分（百分制，上限 100） */
  innovationScore: number
  /** 基础分 = 素质×0.25 + 学业×0.75 */
  baseScore: number
  /** 创新实践折算分 = 创新×0.20 */
  innovationConverted: number
  /** 综测总分 = 基础分 + 折算分 */
  totalScore: number
  /** 五大类明细 */
  innovationBreakdown: Record<InnovationCategory, number>
  /** 参与计算的课程数 */
  courseCount: number
}
