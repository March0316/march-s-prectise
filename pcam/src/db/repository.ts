/**
 * 数据访问层（Repository 模式）
 * v0.1 基于 Dexie/IndexedDB；v1.0 多用户时可替换为 HTTP 实现，
 * 上层组件和计算引擎无需改动。
 */
import { db, uid } from './database'
export { uid }
import type {
  AcademicYear,
  Course,
  QualityScore,
  InnovationItem,
  CalculationResult,
} from '@/types'
import { DEFAULT_RULES, type RulesConfig } from '@/config/rules'

export const yearRepo = {
  async all(): Promise<AcademicYear[]> {
    return db.years.orderBy('createdAt').toArray()
  },
  async add(label: string): Promise<string> {
    const id = uid()
    await db.years.add({ id, label, createdAt: Date.now() })
    return id
  },
  async remove(id: string): Promise<void> {
    await db.transaction('rw', db.years, db.courses, db.quality, db.innovations, db.results, async () => {
      await db.courses.where('yearId').equals(id).delete()
      await db.quality.where('yearId').equals(id).delete()
      await db.innovations.where('yearId').equals(id).delete()
      await db.results.where('yearId').equals(id).delete()
      await db.years.delete(id)
    })
  },
}

export const courseRepo = {
  async byYear(yearId: string): Promise<Course[]> {
    return db.courses.where('yearId').equals(yearId).toArray()
  },
  async save(course: Course): Promise<void> {
    await db.courses.put(course)
  },
  async saveAll(courses: Course[]): Promise<void> {
    await db.courses.bulkPut(courses)
  },
  async remove(id: string): Promise<void> {
    await db.courses.delete(id)
  },
}

export const qualityRepo = {
  async byYear(yearId: string): Promise<QualityScore | undefined> {
    return db.quality.where('yearId').equals(yearId).first()
  },
  async save(score: QualityScore): Promise<void> {
    await db.quality.put(score)
  },
}

export const innovationRepo = {
  async byYear(yearId: string): Promise<InnovationItem[]> {
    return db.innovations.where('yearId').equals(yearId).toArray()
  },
  async save(item: InnovationItem): Promise<void> {
    await db.innovations.put(item)
  },
  async saveAll(items: InnovationItem[]): Promise<void> {
    await db.innovations.bulkPut(items)
  },
  async remove(id: string): Promise<void> {
    await db.innovations.delete(id)
  },
}

export const resultRepo = {
  async byYear(yearId: string): Promise<CalculationResult | undefined> {
    return db.results.where('yearId').equals(yearId).last()
  },
  async save(result: CalculationResult): Promise<void> {
    await db.results.put(result)
  },
  async history(yearId: string): Promise<CalculationResult[]> {
    return db.results.where('yearId').equals(yearId).reverse().sortBy('calculatedAt')
  },
}

export const rulesRepo = {
  /** 获取当前规则，没有则写入默认规则 */
  async current(): Promise<RulesConfig> {
    const row = await db.rules.toArray()
    if (row.length > 0) {
      const { id: _id, ...rules } = row[0]
      return rules as RulesConfig
    }
    await db.rules.put({ id: 'default', ...DEFAULT_RULES, updatedAt: Date.now() })
    return DEFAULT_RULES
  },
  async save(rules: RulesConfig): Promise<void> {
    await db.rules.put({ id: 'default', ...rules, updatedAt: Date.now() })
  },
  async reset(): Promise<void> {
    await db.rules.clear()
  },
}

/** 导出整库 JSON（数据备份） */
export async function exportAll(): Promise<string> {
  const data = {
    version: 2,
    exportedAt: new Date().toISOString(),
    years: await db.years.toArray(),
    courses: await db.courses.toArray(),
    quality: await db.quality.toArray(),
    innovations: await db.innovations.toArray(),
    results: await db.results.toArray(),
    rules: await db.rules.toArray(),
  }
  return JSON.stringify(data, null, 2)
}

/** 从 JSON 恢复整库 */
export async function importAll(json: string): Promise<void> {
  const data = JSON.parse(json)
  await db.transaction('rw', [db.years, db.courses, db.quality, db.innovations, db.results, db.rules], async () => {
    await Promise.all([
      db.years.clear(), db.courses.clear(), db.quality.clear(),
      db.innovations.clear(), db.results.clear(), db.rules.clear(),
    ])
    await db.years.bulkAdd(data.years ?? [])
    await db.courses.bulkAdd(data.courses ?? [])
    await db.quality.bulkAdd(data.quality ?? [])
    await db.innovations.bulkAdd(data.innovations ?? [])
    await db.results.bulkAdd(data.results ?? [])
    if (data.rules?.length) await db.rules.bulkAdd(data.rules)
  })
}
