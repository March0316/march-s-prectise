import { useEffect, useState } from 'react'
import {
  Card, InputNumber, Button, Space, Typography, message, List, Select,
  Popconfirm, Row, Col, Statistic, Alert,
} from 'antd'
import { PlusOutlined, DeleteOutlined } from '@ant-design/icons'
import { useLiveQuery } from 'dexie-react-hooks'
import { useYear } from '@/App'
import { qualityRepo, uid } from '@/db/repository'
import { calculateQuality } from '@/engine/calculator'
import { QUALITY_PARTS, AWARD_PRESETS } from '@/config/rules'
import type { QualityScore, QualityAdjustment } from '@/types'

const { Text } = Typography

export default function Quality() {
  const { currentYearId } = useYear()
  const stored = useLiveQuery(
    () => (currentYearId ? qualityRepo.byYear(currentYearId) : Promise.resolve(undefined)),
    [currentYearId],
  )

  const [draft, setDraft] = useState<QualityScore>({
    id: '', yearId: '', selfReview: 0, peerReview: 0, counselorReview: 0, adjustments: [],
  })

  useEffect(() => {
    if (stored) {
      setDraft(stored)
    } else if (currentYearId) {
      setDraft({
        id: uid(), yearId: currentYearId,
        selfReview: 0, peerReview: 0, counselorReview: 0, adjustments: [],
      })
    }
  }, [stored, currentYearId])

  const result = calculateQuality(draft)

  const update = (patch: Partial<QualityScore>) => setDraft((d) => ({ ...d, ...patch }))

  const addAdjustment = (type: 'bonus' | 'deduction') => {
    const adjustment: QualityAdjustment = {
      id: uid(), type, reason: '', score: 0,
    }
    update({ adjustments: [...draft.adjustments, adjustment] })
  }

  const updateAdjustment = (id: string, patch: Partial<QualityAdjustment>) => {
    update({
      adjustments: draft.adjustments.map((a) => (a.id === id ? { ...a, ...patch } : a)),
    })
  }

  const handleSave = async () => {
    await qualityRepo.save(draft)
    message.success('基本素质已保存')
  }

  return (
    <div className="page">
      <div className="page-header">
        <h1 className="page-title">基本素质考评</h1>
        <Button type="primary" onClick={handleSave}>
          保存
        </Button>
      </div>

      <Alert
        type="info"
        showIcon
        message="计分规则"
        description="基本素质 = 自评(0-10) + 互评(0-40) + 辅导员(0-30) + 加分 − 扣分，封顶 100。个人单机版请手动填写三项汇总结果。"
        style={{ marginBottom: 16 }}
      />

      <Row gutter={16} style={{ marginBottom: 16 }}>
        <Col span={8}>
          <Card>
            <Statistic
              title="学生自评"
              value={draft.selfReview}
              suffix={`/ ${QUALITY_PARTS.selfReviewMax}`}
              precision={1}
            />
            <InputNumber
              min={0}
              max={QUALITY_PARTS.selfReviewMax}
              step={0.5}
              value={draft.selfReview}
              onChange={(v) => update({ selfReview: v ?? 0 })}
              style={{ width: '100%', marginTop: 8 }}
            />
          </Card>
        </Col>
        <Col span={8}>
          <Card>
            <Statistic
              title="学生互评"
              value={draft.peerReview}
              suffix={`/ ${QUALITY_PARTS.peerReviewMax}`}
              precision={1}
            />
            <InputNumber
              min={0}
              max={QUALITY_PARTS.peerReviewMax}
              step={0.5}
              value={draft.peerReview}
              onChange={(v) => update({ peerReview: v ?? 0 })}
              style={{ width: '100%', marginTop: 8 }}
            />
          </Card>
        </Col>
        <Col span={8}>
          <Card>
            <Statistic
              title="辅导员考评"
              value={draft.counselorReview}
              suffix={`/ ${QUALITY_PARTS.counselorReviewMax}`}
              precision={1}
            />
            <InputNumber
              min={0}
              max={QUALITY_PARTS.counselorReviewMax}
              step={0.5}
              value={draft.counselorReview}
              onChange={(v) => update({ counselorReview: v ?? 0 })}
              style={{ width: '100%', marginTop: 8 }}
            />
          </Card>
        </Col>
      </Row>

      <Card
        title="加分 / 扣分条目"
        extra={
          <Space>
            <Button size="small" icon={<PlusOutlined />} onClick={() => addAdjustment('bonus')}>
              加分
            </Button>
            <Button size="small" danger icon={<PlusOutlined />} onClick={() => addAdjustment('deduction')}>
              扣分
            </Button>
          </Space>
        }
      >
        <List
          dataSource={draft.adjustments}
          locale={{ emptyText: '暂无加减分条目' }}
          renderItem={(a) => (
            <List.Item
              actions={[
                <Popconfirm
                  key="del"
                  title="删除该条目？"
                  onConfirm={() =>
                    update({ adjustments: draft.adjustments.filter((x) => x.id !== a.id) })
                  }
                >
                  <Button type="text" size="small" danger icon={<DeleteOutlined />} />
                </Popconfirm>,
              ]}
            >
              <Space wrap>
                <Select
                  value={a.type}
                  size="small"
                  style={{ width: 75 }}
                  onChange={(v) => updateAdjustment(a.id, { type: v })}
                  options={[
                    { value: 'bonus', label: '加分' },
                    { value: 'deduction', label: '扣分' },
                  ]}
                />
                <Select
                  value={a.reason || undefined}
                  placeholder="选择或输入原因"
                  size="small"
                  style={{ width: 200 }}
                  showSearch
                  allowClear
                  onChange={(v) => {
                    const score = AWARD_PRESETS.volunteer?.[v] ?? a.score
                    updateAdjustment(a.id, { reason: v, score })
                  }}
                  options={[
                    { value: '社会公益和志愿服务（有证明）', label: '社会公益和志愿服务（有证明）+0.3' },
                    { value: '学校/学院重大活动', label: '学校/学院重大活动 +0.3' },
                    { value: '寝室卫生检查年级前10%', label: '寝室卫生年级前10% +0.5' },
                    { value: '年级通报批评', label: '年级通报批评 −4' },
                    { value: '学院通报批评', label: '学院通报批评 −8' },
                    { value: '学校通报批评', label: '学校通报批评 −12' },
                    { value: '活动迟到/早退/缺席', label: '活动迟到/早退/缺席 −1' },
                  ]}
                />
                <InputNumber
                  value={a.score}
                  size="small"
                  min={0}
                  step={0.1}
                  style={{ width: 80 }}
                  addonAfter="分"
                  onChange={(v) => updateAdjustment(a.id, { score: v ?? 0 })}
                />
              </Space>
            </List.Item>
          )}
        />
        <div style={{ marginTop: 16, textAlign: 'right' }}>
          <Space size="large">
            <Text>加分合计：<Text strong type="success">{result.bonus}</Text></Text>
            <Text>扣分合计：<Text strong type="danger">{result.deduction}</Text></Text>
            <Text>基本素质分：<Text strong style={{ color: '#2f54eb', fontSize: 18 }}>{result.score}</Text></Text>
          </Space>
        </div>
      </Card>
    </div>
  )
}
