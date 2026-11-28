/**
 * 综测规则配置
 * 所有档位分值集中在此，学院规则调整时只改这里，不改计算代码
 * 依据：综测文件2024计信.pdf
 */

/** 5 分制绩点换算：百分制 → 绩点（西南大学官方图，已确认） */
export const GPA_MAP: Array<{ min: number; max: number; gpa: number }> = [
  { min: 99, max: 100, gpa: 5.0 },
  { min: 96, max: 98, gpa: 4.8 },
  { min: 93, max: 95, gpa: 4.6 },
  { min: 90, max: 92, gpa: 4.3 },
  { min: 87, max: 89, gpa: 4.0 },
  { min: 84, max: 86, gpa: 3.6 },
  { min: 81, max: 83, gpa: 3.3 },
  { min: 78, max: 80, gpa: 3.0 },
  { min: 75, max: 77, gpa: 2.6 },
  { min: 72, max: 74, gpa: 2.3 },
  { min: 69, max: 71, gpa: 2.0 },
  { min: 67, max: 68, gpa: 1.8 },
  { min: 65, max: 66, gpa: 1.6 },
  { min: 63, max: 64, gpa: 1.4 },
  { min: 61, max: 62, gpa: 1.2 },
  { min: 60, max: 60, gpa: 1.0 },
]

/** 权重 */
export const WEIGHTS = {
  quality: 0.25,      // 基本素质
  academic: 0.75,     // 学业
  innovation: 0.20,   // 创新实践折算
} as const

/** 基本素质构成 */
export const QUALITY_PARTS = {
  selfReviewMax: 10,
  peerReviewMax: 40,
  counselorReviewMax: 30,
  /** 加分累计上限 */
  bonusCap: 20,
} as const

/** 创新实践五大类上限 */
export const INNOVATION_CAPS = {
  professional: 15,
  academic: 40,
  entrepreneur: 15,
  artsSports: 15,
  socialWork: 15,
} as const

/** 各类别中文名 */
export const INNOVATION_LABELS: Record<keyof typeof INNOVATION_CAPS, string> = {
  professional: '专业技能',
  academic: '学术科技',
  entrepreneur: '创新创业',
  artsSports: '文艺体育',
  socialWork: '社会工作',
}

/**
 * 档位分值表（供录入时下拉选择自动填分）
 * 未穷尽全部细则，P1 阶段可扩展为可视化配置页面
 */
export const AWARD_PRESETS: Record<string, Record<string, number>> = {
  // 社会公益与志愿服务
  volunteer: { '每次（有证明）': 0.3 },
  // 专业技能 - 职业比赛
  professionalCompetition: {
    '国家级特等': 15, '国家级一等': 14, '国家级二等': 12, '国家级三等': 10, '国家级单项': 5,
    '省市级一等': 8, '省市级二等': 5, '省市级三等': 3, '省市级单项': 2,
    '校级一等': 5, '校级二等': 4, '校级三等': 3, '校级单项': 1,
    '校职能部门级一等': 3, '校职能部门级二等': 2, '校职能部门级三等': 1, '校职能部门级单项': 0.5,
    '院级一等': 2, '院级二等': 1, '院级三等': 0.5,
  },
  // 文艺体育
  artsSports: {
    '国家级特等': 15, '国家级一等': 13, '国家级二等': 10, '国家级三等': 8, '国家级单项': 5,
    '省市级一等': 10, '省市级二等': 8, '省市级三等': 5,
    '校级一等': 5, '校级二等': 4, '校级三等': 3,
    '校职能部门级一等': 3, '校职能部门级二等': 2, '校职能部门级三等': 1,
    '院级一等': 2, '院级二等': 1, '院级三等': 0.5,
  },
  // 学术论文
  paper: { 'T级': 30, 'A1级': 20, 'A2级': 15, 'B级': 10 },
  // 创新创业项目
  innovationProject: { '国家级': 8, '省市级': 5, '校级': 3, '校级培育': 1 },
  // 创新创业成果
  innovationResult: { '国家发明专利': 5, '实用新型/外观设计专利': 2, '软件著作权': 1 },
  // 创业实体
  startup: { '成立公司并运营': 5 },
  // 学生工作任职
  studentWork: {
    '校学生会主席团': 12, '院学生会主席团': 10, '校/院部门负责人': 8,
    '班长/团支书': 6, '委员/工作人员': 3, '寝室长（可累加）': 1,
  },
}
