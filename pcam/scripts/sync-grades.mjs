/**
 * Lazy Campus 成绩同步脚本
 *
 * 用法：
 *   export LAZYCAMPUS_API_KEY='你的应用密钥'   # Windows PowerShell: $env:LAZYCAMPUS_API_KEY='...'
 *   npm run sync:grades -- --year 2024 --term 1
 *
 * 输出：data/lazycampus-grades.json（已在 .gitignore 中排除）
 *
 * 安全说明：
 * - 密钥只从环境变量读取，不写入代码、配置或日志
 * - 脚本仅在本机运行，前端不直连校园 API
 * - 请勿将生成的 JSON 提交到公开仓库（含个人成绩）
 */
import { writeFile, mkdir } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(__dirname, '..')
const API = 'https://platform.lazycampus.com/v1/teaching/grades'

// 解析 --year / --term 参数
const args = process.argv.slice(2)
const getArg = (name) => {
  const i = args.indexOf(`--${name}`)
  return i >= 0 ? args[i + 1] : undefined
}
const year = getArg('year')
const term = getArg('term')

const key = process.env.LAZYCAMPUS_API_KEY
if (!key) {
  console.error('错误：未设置 LAZYCAMPUS_API_KEY 环境变量')
  console.error('Windows PowerShell: $env:LAZYCAMPUS_API_KEY="你的密钥"')
  console.error('Git Bash / macOS / Linux: export LAZYCAMPUS_API_KEY="你的密钥"')
  process.exit(1)
}

const url = new URL(API)
if (year) url.searchParams.set('academicYear', year)
if (term) url.searchParams.set('term', term)
url.searchParams.set('pageSize', '100')

console.log(`正在拉取成绩：${url.pathname}${url.search}`)

try {
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${key}` },
  })
  if (!res.ok) {
    const text = await res.text()
    console.error(`API 请求失败：HTTP ${res.status}`)
    console.error(text.slice(0, 500))
    process.exit(2)
  }
  const json = await res.json()
  if (!json.success) {
    console.error('API 返回失败：', JSON.stringify(json.error ?? json).slice(0, 500))
    process.exit(3)
  }

  const items = json.data?.items ?? []
  console.log(`拉取成功：${items.length} 条成绩记录`)

  const outDir = resolve(ROOT, 'data')
  await mkdir(outDir, { recursive: true })
  const outFile = resolve(outDir, 'lazycampus-grades.json')
  await writeFile(outFile, JSON.stringify(json, null, 2), 'utf-8')
  console.log(`已保存到：${outFile}`)
  console.log('现在打开平台 → 课程成绩 → 导入 → 校园 API 同步 → 选择该 JSON 文件')
} catch (err) {
  console.error('请求异常：', err.message)
  process.exit(4)
}
