import { useEffect, useState } from 'react'
import {
  Card, Table, Button, Input, InputNumber, Select, Space, Typography,
  message, Popconfirm, Alert, Tag, Row, Col, Progress,
} from 'antd'
import type { ColumnsType } from 'antd/es/table'
import { PlusOutlined, DeleteOutlined } from '@ant-design/icons'
import { useLiveQuery } from 'dexie-react-hooks'
import { useYear } from '@/App'
import { innovationRepo, uid, rulesRepo } from '@/db/repository'
import { calculateInnovation } from '@/engine/calculator'
import { INNOVATION_CAPS, INNOVATION_LABELS, DEFAULT_RULES } from '@/config/rules'
import type { RulesConfig } from '@/config/rules'
import type { InnovationItem, InnovationCategory } from '@/types'

const { Text } = Typography

const CATEGORY_OPTIONS = (Object.keys(INNOVATION_CAPS) as InnovationCategory[]).map((k) => ({
  value: k,
  label: INNOVATION_LABELS[k],
}))

const SUB_TYPES: Record<InnovationCategory, string[]> = {
  professional: ['职业比赛', '职业资格'],
  academic: ['学科竞赛', '学术论文'],
  entrepreneur: ['创新创业项目', '创新成果', '创业实体', '创新创业竞赛'],
  artsSports: ['文艺活动', '体育竞赛', '广播体操/队列训练'],
  socialWork: ['学生工作任职', '集体荣誉', '社会实践'],
}

export default function Innovation() {
  const { currentYearId } = useYear()
  const [draft, setDraft] = useState<InnovationItem[]>([])
  const [rules, setRules] = useState<RulesConfig>(DEFAULT_RULES)
  const data = useLiveQuery(
    () => (currentYearId ? innovationRepo.byYear(currentYearId) : Promise.resolve([])),
    [currentYearId],
    [],
  )

  useEffect(() => setDraft(data), [data])
  useEffect(() => { rulesRepo.current().then(setRules) }, [])

  const result = calculateInnovation(draft, rules)

  const update = (id: string, patch: Partial<InnovationItem>) => {
    setDraft((prev) => prev.map((i) => (i.id === id ? { ...i, ...patch } : i)))
  }

  const handleAdd = () => {
    if (!currentYearId) return
    setDraft((prev) => [
      ...prev,
      {
        id: uid(), yearId: currentYearId, category: 'professional',
        subType: '职业比赛', name: '', level: '', score: 0,
      },
    ])
  }

  const handleSave = async () => {
    // 检查各类是否超限
    for (const [cat, cap] of Object.entries(rules.innovationCaps)) {
      if (result.breakdown[cat as InnovationCategory] > cap) {
        message.error(`${INNOVATION_LABELS[cat as InnovationCategory]} 累计超过 ${cap} 分，请调整`)
        return
      }
    }
    await innovationRepo.saveAll(draft)
    message.success('创新实践已保存')
  }

  const handleRemove = (id: string) => {
    setDraft((prev) => prev.filter((i) => i.id !== id))
    innovationRepo.remove(id)
  }

  // 根据类别和子类给出档位预设
  const getPresets = (category: InnovationCategory, subType: string): Record<string, number> => {
    const p = rules.awardPresets
    if (category === 'professional' && subType === '职业比赛') return p.professionalCompetition ?? {}
    if (category === 'academic' && subType === '学术论文') return p.paper ?? {}
    if (category === 'entrepreneur' && subType === '创新创业项目') return p.innovationProject ?? {}
    if (category === 'entrepreneur' && subType === '创新成果') return p.innovationResult ?? {}
    if (category === 'entrepreneur' && subType === '创业实体') return p.startup ?? {}
    if (category === 'socialWork' && subType === '学生工作任职') return p.studentWork ?? {}
    if (category === 'artsSports') return p.artsSports ?? {}
    return {}
  }

  const columns: ColumnsType<InnovationItem> = [
    {
      title: '类别',
      dataIndex: 'category',
      key: 'category',
      width: 120,
      render: (v: InnovationCategory, record) => (
        <Select
          value={v}
          size="small"
          variant="borderless"
          style={{ width: 110 }}
          onChange={(val) =>
            update(record.id, { category: val, subType: SUB_TYPES[val][0], award: undefined })
          }
          options={CATEGORY_OPTIONS}
        />
      ),
    },
    {
      title: '子类',
      dataIndex: 'subType',
      key: 'subType',
      width: 130,
      render: (v: string, record) => (
        <Select
          value={v}
          size="small"
          variant="borderless"
          style={{ width: 120 }}
          onChange={(val) => update(record.id, { subType: val, award: undefined })}
          options={SUB_TYPES[record.category].map((s) => ({ value: s, label: s }))}
        />
      ),
    },
    {
      title: '名称 / 奖项',
      dataIndex: 'name',
      key: 'name',
      render: (v: string, record) => (
        <Input
          value={v}
          placeholder="填写比赛/证书/项目名称"
          size="small"
          variant="borderless"
          onChange={(e) => update(record.id, { name: e.target.value })}
        />
      ),
    },
    {
      title: '档位（选填）',
      dataIndex: 'award',
      key: 'award',
      width: 160,
      render: (_: string, record) => {
        const presets = getPresets(record.category, record.subType)
        const keys = Object.keys(presets)
        if (keys.length === 0) return <Text type="secondary">—</Text>
        return (
          <Select
            value={record.award || undefined}
            placeholder="选档位自动填分"
            size="small"
            variant="borderless"
            style={{ width: 150 }}
            onChange={(v) => update(record.id, { award: v, score: presets[v] ?? 0 })}
            options={keys.map((k) => ({ value: k, label: `${k} (${presets[k]})` }))}
          />
        )
      },
    },
    {
      title: '分值',
      dataIndex: 'score',
      key: 'score',
      width: 90,
      render: (v: number, record) => (
        <InputNumber
          value={v}
          size="small"
          variant="borderless"
          min={0}
          max={40}
          step={0.5}
          style={{ width: 75 }}
          onChange={(val) => update(record.id, { score: val ?? 0 })}
        />
      ),
    },
    {
      title: '操作',
      key: 'action',
      width: 50,
      render: (_: unknown, record) => (
        <Popconfirm title="删除？" onConfirm={() => handleRemove(record.id)}>
          <Button type="text" size="small" danger icon={<DeleteOutlined />} />
        </Popconfirm>
      ),
    },
  ]

  return (
    <div className="page">
      <div className="page-header">
        <h1 className="page-title">创新实践能力考评</h1>
        <Space>
          <Button icon={<PlusOutlined />} onClick={handleAdd}>
            添加条目
          </Button>
          <Button type="primary" onClick={handleSave}>
            保存
          </Button>
        </Space>
      </div>

      <Alert
        type="info"
        showIcon
        message="五大类上限"
        description="专业技能 15 + 学术科技 40 + 创新创业 15 + 文艺体育 15 + 社会工作 15 = 满分 100，折算 20% 后计入综测总分。"
        style={{ marginBottom: 16 }}
      />

      <Row gutter={[12, 12]} style={{ marginBottom: 16 }}>
        {(Object.keys(INNOVATION_CAPS) as InnovationCategory[]).map((cat) => {
          const value = result.breakdown[cat]
          const cap = rules.innovationCaps[cat]
          const pct = Math.round((value / cap) * 100)
          return (
            <Col span={8} key={cat}>
              <Card size="small">
                <Text>{INNOVATION_LABELS[cat]}</Text>
                <Progress
                  percent={Math.min(pct, 100)}
                  size="small"
                  strokeColor={pct > 100 ? '#ff4d4f' : '#2f54eb'}
                />
                <Text type="secondary">
                  {value} / {cap}
                  {pct > 100 && <Tag color="error" style={{ marginLeft: 8 }}>超限</Tag>}
                </Text>
              </Card>
            </Col>
          )
        })}
      </Row>

      <Card>
        <Table
          rowKey="id"
          columns={columns}
          dataSource={draft}
          pagination={false}
          size="small"
          locale={{ emptyText: '暂无条目，点击「添加条目」开始' }}
          summary={() => (
            <Table.Summary fixed>
              <Table.Summary.Row>
                <Table.Summary.Cell index={0} colSpan={4}>
                  <Text strong>创新实践分（百分制，上限 100）</Text>
                </Table.Summary.Cell>
                <Table.Summary.Cell index={4}>
                  <Text strong style={{ color: '#2f54eb', fontSize: 18 }}>
                    {result.score}
                  </Text>
                </Table.Summary.Cell>
                <Table.Summary.Cell index={5} />
              </Table.Summary.Row>
            </Table.Summary>
          )}
        />
      </Card>
    </div>
  )
}
