import { useState } from 'react'
import {
  Card, Button, Row, Col, Statistic, Table, message, Space, Typography, Alert, Divider,
} from 'antd'
import { Radar, RadarChart, PolarGrid, PolarAngleAxis, ResponsiveContainer } from 'recharts'
import { useLiveQuery } from 'dexie-react-hooks'
import { useYear } from '@/App'
import {
  courseRepo, qualityRepo, innovationRepo, resultRepo, rulesRepo,
} from '@/db/repository'
import { calculateTotal, calculateAcademic, calculateQuality } from '@/engine/calculator'
import { INNOVATION_LABELS } from '@/config/rules'
import { exportReport } from '@/utils/excel'
import type { CalculationResult, InnovationCategory } from '@/types'

const { Text } = Typography

export default function Overview() {
  const { currentYear, currentYearId } = useYear()
  const [result, setResult] = useState<CalculationResult | null>(null)

  const courses = useLiveQuery(
    () => (currentYearId ? courseRepo.byYear(currentYearId) : Promise.resolve([])),
    [currentYearId], [],
  )
  const quality = useLiveQuery(
    () => (currentYearId ? qualityRepo.byYear(currentYearId) : Promise.resolve(undefined)),
    [currentYearId],
  )
  const innovations = useLiveQuery(
    () => (currentYearId ? innovationRepo.byYear(currentYearId) : Promise.resolve([])),
    [currentYearId], [],
  )
  const history = useLiveQuery(
    () => (currentYearId ? resultRepo.history(currentYearId) : Promise.resolve([])),
    [currentYearId], [],
  )

  const handleCalculate = async () => {
    if (!currentYearId) return
    const rules = await rulesRepo.current()
    const r = calculateTotal({ yearId: currentYearId, courses, quality, innovations, rules })
    await resultRepo.save(r)
    setResult(r)
    message.success('计算完成，已保存快照')
  }

  const display = result ?? history[0]
  const academic = calculateAcademic(courses)
  const qualityDetail = calculateQuality(quality)

  const handleExport = () => {
    if (!display) {
      message.warning('请先计算一次综测成绩')
      return
    }
    exportReport({
      yearLabel: currentYear?.label ?? '未知学年',
      result: display,
      courses,
      quality,
      innovations,
    })
    message.success('综测表已导出')
  }

  const radarData = display
    ? (Object.keys(display.innovationBreakdown) as InnovationCategory[]).map((cat) => ({
        subject: INNOVATION_LABELS[cat],
        score: display.innovationBreakdown[cat],
        full: { professional: 15, academic: 40, entrepreneur: 15, artsSports: 15, socialWork: 15 }[cat],
      }))
    : []

  return (
    <div className="page">
      <div className="page-header">
        <h1 className="page-title">结果总览 · {currentYear?.label ?? ''}</h1>
        <Space>
          <Button onClick={handleExport}>导出综测表</Button>
          <Button type="primary" onClick={handleCalculate}>
            重新计算
          </Button>
        </Space>
      </div>

      {!display && (
        <Alert
          type="info"
          showIcon
          message="还没有计算结果"
          description="请先录入课程成绩、基本素质和创新实践，然后点击「重新计算」。"
          style={{ marginBottom: 16 }}
        />
      )}

      {display && (
        <>
          <Row gutter={16} style={{ marginBottom: 16 }}>
            <Col span={6}>
              <Card className="stat-card">
                <div className="stat-value">{display.totalScore.toFixed(2)}</div>
                <div className="stat-label">综测总分</div>
              </Card>
            </Col>
            <Col span={6}>
              <Card className="stat-card">
                <div className="stat-value">{display.academicScore.toFixed(2)}</div>
                <div className="stat-label">学业考评</div>
              </Card>
            </Col>
            <Col span={6}>
              <Card className="stat-card">
                <div className="stat-value">{display.qualityScore.toFixed(2)}</div>
                <div className="stat-label">基本素质</div>
              </Card>
            </Col>
            <Col span={6}>
              <Card className="stat-card">
                <div className="stat-value">{display.innovationScore.toFixed(2)}</div>
                <div className="stat-label">创新实践（百分制）</div>
              </Card>
            </Col>
          </Row>

          <Row gutter={16} style={{ marginBottom: 16 }}>
            <Col span={12}>
              <Card title="创新实践五大类分布">
                <ResponsiveContainer width="100%" height={260}>
                  <RadarChart data={radarData}>
                    <PolarGrid />
                    <PolarAngleAxis dataKey="subject" />
                    <Radar
                      name="得分"
                      dataKey="score"
                      stroke="#2f54eb"
                      fill="#2f54eb"
                      fillOpacity={0.4}
                    />
                  </RadarChart>
                </ResponsiveContainer>
              </Card>
            </Col>
            <Col span={12}>
              <Card title="计算过程">
                <div style={{ lineHeight: 2 }}>
                  <div>
                    <Text>基础分 = 基本素质 × 25% + 学业 × 75%</Text>
                    <br />
                    <Text type="secondary">
                      = {display.qualityScore} × 0.25 + {display.academicScore} × 0.75 ={' '}
                      <Text strong>{display.baseScore}</Text>
                    </Text>
                  </div>
                  <Divider style={{ margin: '8px 0' }} />
                  <div>
                    <Text>创新折算 = 创新实践 × 20%</Text>
                    <br />
                    <Text type="secondary">
                      = {display.innovationScore} × 0.20 ={' '}
                      <Text strong>{display.innovationConverted}</Text>
                    </Text>
                  </div>
                  <Divider style={{ margin: '8px 0' }} />
                  <div>
                    <Text strong style={{ fontSize: 16 }}>
                      综测总分 = {display.baseScore} + {display.innovationConverted} ={' '}
                      <Text style={{ color: '#2f54eb' }}>{display.totalScore}</Text>
                    </Text>
                  </div>
                  <div style={{ marginTop: 12 }}>
                    <Text type="secondary">
                      参与计算课程 {display.courseCount} 门 · 计算时间{' '}
                      {new Date(display.calculatedAt).toLocaleString('zh-CN')}
                    </Text>
                  </div>
                </div>
              </Card>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={12}>
              <Card title="学业分明细">
                <Table
                  size="small"
                  pagination={false}
                  dataSource={academic.details}
                  rowKey="name"
                  columns={[
                    { title: '课程', dataIndex: 'name' },
                    { title: '学分', dataIndex: 'credits', width: 70 },
                    { title: '成绩', dataIndex: 'score', width: 70 },
                  ]}
                />
              </Card>
            </Col>
            <Col span={12}>
              <Card title="基本素质明细">
                <Space direction="vertical" style={{ width: '100%' }}>
                  <Statistic
                    title="自评 / 互评 / 辅导员"
                    value={`${qualityDetail.breakdown.self} / ${qualityDetail.breakdown.peer} / ${qualityDetail.breakdown.counselor}`}
                  />
                  <Statistic title="加分合计" value={qualityDetail.bonus} />
                  <Statistic title="扣分合计" value={qualityDetail.deduction} />
                  <Statistic title="基本素质分" value={qualityDetail.score} />
                </Space>
              </Card>
            </Col>
          </Row>

          {history.length > 1 && (
            <Card title="历史快照" style={{ marginTop: 16 }}>
              <Table
                size="small"
                pagination={false}
                dataSource={history}
                rowKey="id"
                columns={[
                  {
                    title: '计算时间',
                    dataIndex: 'calculatedAt',
                    render: (v: number) => new Date(v).toLocaleString('zh-CN'),
                  },
                  { title: '学业', dataIndex: 'academicScore' },
                  { title: '素质', dataIndex: 'qualityScore' },
                  { title: '创新', dataIndex: 'innovationScore' },
                  { title: '总分', dataIndex: 'totalScore' },
                ]}
              />
            </Card>
          )}
        </>
      )}
    </div>
  )
}
