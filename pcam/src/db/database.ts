import Dexie, { type EntityTable } from 'dexie'
import type {
  AcademicYear,
  Course,
  QualityScore,
  InnovationItem,
  CalculationResult,
} from '@/types'
import type { RulesConfig } from '@/config/rules'

interface RulesRecord extends RulesConfig {
  id: string
}

/** PCAM 本地数据库（IndexedDB） */
class PCAMDatabase extends Dexie {
  years!: EntityTable<AcademicYear, 'id'>
  courses!: EntityTable<Course, 'id'>
  quality!: EntityTable<QualityScore, 'id'>
  innovations!: EntityTable<InnovationItem, 'id'>
  results!: EntityTable<CalculationResult, 'id'>
  rules!: EntityTable<RulesRecord, 'id'>

  constructor() {
    super('PCAM')
    this.version(1).stores({
      years: 'id, label, createdAt',
      courses: 'id, yearId, name, nature, included',
      quality: 'id, yearId',
      innovations: 'id, yearId, category, subType',
      results: 'id, yearId, calculatedAt',
    })
    this.version(2).stores({
      rules: 'id',
    })
  }
}

export const db = new PCAMDatabase()

/** 生成唯一 ID */
export function uid(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`
}
