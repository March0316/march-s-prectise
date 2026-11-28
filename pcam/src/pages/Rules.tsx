import { useEffect, useState } from 'react'
import {
  Card, Button, InputNumber, Table, Tabs, Space, Typography, message,
  Popconfirm, Alert, Row, Col, Statistic,
} from 'antd'
import type { ColumnsType } from 'antd/es/table'
import { PlusOutlined, DeleteOutlined, RestOutlined, SaveOutlined } from '@ant-design/icons'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/db/database'
import { rulesRepo } from '@/db/repository'
import {
  DEFAULT_RULES, INNOVATION_LABELS, AWARD_PRESET_LABELS,
  type RulesConfig, type GpaRange,
} from '@/config/rules'

const { Text } = Typography

/** 深拷贝，避免直接改 state 引用 */
const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v))

export default function Rules() {
  const stored = useLiveQuery(() => db.rules.toArray(), [], [])
  const [draft, setDraft] = useState<RulesConfig>(clone(DEFAULT_RULES))

  useEffect(() => {
    if (stored.length > 0) {
      const { id: _id, ...rules } = stored[0]
      setDraft(rules as RulesConfig)
    }
  }, [stored])

  const update = (patch: Partial<RulesConfig>) => setDraft((d) => ({ ...d, ...patch }))

  const handleSave = async () => {
    // 基础校验
    const sum = draft.weights.quality + draft.weights.academic
    if (Math.abs(sum - 1) > 0.001) {
      message.error('基本素质 + 学业的权重之和应为 1（创新实践单独折算）')
      return
    }
    await rulesRepo.save(draft)
    message.success('规则已保存，重新计算后生效')
  }

  const handleReset = async () => {
    await rulesRepo.reset()
    setDraft(clone(DEFAULT_RULES))
    message.success('已恢复默认规则')
  }

  // 绩点表列
  const gpaColumns: ColumnsType<GpaRange> = [
    {
      title: '最低分', dataIndex: 'min', width: 120,
      render: (v: number, r) => (
        <InputNumber value={v} size="small" min={0} max={100} onChange={(val) => {
          const next = draft.gpaMap.map((x) => x === r ? { ...x, min: val ?? 0 } : x)
          update({ gpaMap: next })
        }} />
      ),
    },
    {
      title: '最高分', dataIndex: 'max', width: 120,
      render: (v: number, r) => (
        <InputNumber value={v} size="small" min={0} max={100} onChange={(val) => {
          const next = draft.gpaMap.map((x) => x === r ? { ...x, max: val ?? 0 } : x)
          update({ gpaMap: next })
        }} />
      ),
    },
    {
      title: '绩点', dataIndex: 'gpa', width: 120,
      render: (v: number, r) => (
        <InputNumber value={v} size="small" min={0} max={5} step={0.1} onChange={(val) => {
          const next = draft.gpaMap.map((x) => x === r ? { ...x, gpa: val ?? 0 } : x)
          update({ gpaMap: next })
        }} />
      ),
    },
    {
      title: '操作', width: 70,
      render: (_: unknown, r) => (
        <Popconfirm title="删除该区间？" onConfirm={() => update({
          gpaMap: draft.gpaMap.filter((x) => x !== r),
        })}>
          <Button type="text" size="small" danger icon={<DeleteOutlined />} />
        </Popconfirm>
      ),
    },
  ]

  return (
    <div className="page">
      <div className="page-header">
        <h1 className="page-title">规则配置</h1>
        <Space>
          <Popconfirm title="恢复为学院 2024 默认规则？" onConfirm={handleReset}>
            <Button icon={<RestOutlined />}>恢复默认</Button>
          </Popconfirm>
          <Button type="primary" icon={<SaveOutlined />} onClick={handleSave}>
            保存规则
          </Button>
        </Space>
      </div>

      <Alert
        type="warning"
        showIcon
        message="修改规则会影响计算结果"
        description="保存后请到「结果总览」点击「重新计算」生成新快照。历史快照不会被修改。"
        style={{ marginBottom: 16 }}
      />

      <Tabs
        items={[
          {
            key: 'gpa',
            label: '绩点换算表',
            children: (
              <Card
                title="百分制成绩 → 5 分制绩点"
                extra={
                  <Button
                    size="small"
                    icon={<PlusOutlined />}
                    onClick={() => update({
                      gpaMap: [...draft.gpaMap, { min: 0, max: 0, gpa: 0 }],
                    })}
                  >
                    添加区间
                  </Button>
                }
              >
                <Table
                  rowKey={(_, i) => String(i)}
                  columns={gpaColumns}
                  dataSource={draft.gpaMap}
                  pagination={false}
                  size="small"
                />
              </Card>
            ),
          },
          {
            key: 'weights',
            label: '权重与上限',
            children: (
              <Row gutter={16}>
                <Col span={12}>
                  <Card title="总分权重">
                    <Space direction="vertical" style={{ width: '100%' }} size="middle">
                      <div>
                        <Text>基本素质权重</Text>
                        <InputNumber
                          value={draft.weights.quality}
                          min={0} max={1} step={0.05}
                          style={{ width: 120, marginLeft: 16 }}
                          onChange={(v) => update({
                            weights: { ...draft.weights, quality: v ?? 0 },
                          })}
                        />
                      </div>
                      <div>
                        <Text>学业权重</Text>
                        <InputNumber
                          value={draft.weights.academic}
                          min={0} max={1} step={0.05}
                          style={{ width: 120, marginLeft: 16 }}
                          onChange={(v) => update({
                            weights: { ...draft.weights, academic: v ?? 0 },
                          })}
                        />
                      </div>
                      <div>
                        <Text>创新实践折算</Text>
                        <InputNumber
                          value={draft.weights.innovation}
                          min={0} max={1} step={0.05}
                          style={{ width: 120, marginLeft: 16 }}
                          onChange={(v) => update({
                            weights: { ...draft.weights, innovation: v ?? 0 },
                          })}
                        />
                      </div>
                      <Statistic
                        title="素质 + 学业（应为 1）"
                        value={+(draft.weights.quality + draft.weights.academic).toFixed(2)}
                      />
                    </Space>
                  </Card>
                </Col>
                <Col span={12}>
                  <Card title="基本素质构成">
                    <Space direction="vertical" style={{ width: '100%' }} size="middle">
                      {([
                        ['selfReviewMax', '自评满分'],
                        ['peerReviewMax', '互评满分'],
                        ['counselorReviewMax', '辅导员满分'],
                        ['bonusCap', '加分累计上限'],
                      ] as const).map(([key, label]) => (
                        <div key={key}>
                          <Text>{label}</Text>
                          <InputNumber
                            value={draft.qualityParts[key]}
                            min={0} max={100}
                            style={{ width: 120, marginLeft: 16 }}
                            onChange={(v) => update({
                              qualityParts: { ...draft.qualityParts, [key]: v ?? 0 },
                            })}
                          />
                        </div>
                      ))}
                    </Space>
                  </Card>
                  <Card title="创新实践五大类上限" style={{ marginTop: 16 }}>
                    <Space direction="vertical" style={{ width: '100%' }} size="middle">
                      {(Object.keys(draft.innovationCaps) as Array<keyof typeof draft.innovationCaps>)
                        .map((key) => (
                          <div key={key}>
                            <Text>{INNOVATION_LABELS[key]}</Text>
                            <InputNumber
                              value={draft.innovationCaps[key]}
                              min={0} max={100}
                              style={{ width: 120, marginLeft: 16 }}
                              onChange={(v) => update({
                                innovationCaps: { ...draft.innovationCaps, [key]: v ?? 0 },
                              })}
                            />
                          </div>
                        ))}
                    </Space>
                  </Card>
                </Col>
              </Row>
            ),
          },
          {
            key: 'awards',
            label: '档位分值',
            children: (
              <Card title="录入时下拉选择的档位分值">
                {Object.entries(draft.awardPresets).map(([presetKey, entries]) => (
                  <div key={presetKey} style={{ marginBottom: 24 }}>
                    <Text strong>{AWARD_PRESET_LABELS[presetKey] ?? presetKey}</Text>
                    <Table
                      rowKey="name"
                      size="small"
                      pagination={false}
                      style={{ marginTop: 8 }}
                      dataSource={Object.entries(entries).map(([name, score]) => ({ name, score }))}
                      columns={[
                        { title: '档位', dataIndex: 'name' },
                        {
                          title: '分值', dataIndex: 'score', width: 140,
                          render: (v: number, r: { name: string }) => (
                            <InputNumber
                              value={v}
                              size="small"
                              min={0}
                              max={100}
                              step={0.1}
                              onChange={(val) => {
                                const next = clone(draft.awardPresets)
                                next[presetKey][r.name] = val ?? 0
                                update({ awardPresets: next })
                              }}
                            />
                          ),
                        },
                        {
                          title: '操作', width: 60,
                          render: (_: unknown, r: { name: string }) => (
                            <Button
                              type="text"
                              size="small"
                              danger
                              icon={<DeleteOutlined />}
                              onClick={() => {
                                const next = clone(draft.awardPresets)
                                delete next[presetKey][r.name]
                                update({ awardPresets: next })
                              }}
                            />
                          ),
                        },
                      ]}
                    />
                    <Button
                      size="small"
                      icon={<PlusOutlined />}
                      style={{ marginTop: 8 }}
                      onClick={() => {
                        const next = clone(draft.awardPresets)
                        next[presetKey][`自定义档位 ${Object.keys(next[presetKey]).length + 1}`] = 0
                        update({ awardPresets: next })
                      }}
                    >
                      添加档位
                    </Button>
                  </div>
                ))}
              </Card>
            ),
          },
        ]}
      />
    </div>
  )
}
