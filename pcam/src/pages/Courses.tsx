import { useEffect, useState } from 'react'
import {
  Card, Table, Button, Input, InputNumber, Select, Space, Typography, message, Popconfirm, Alert, Tag,
} from 'antd'
import type { ColumnsType } from 'antd/es/table'
import { PlusOutlined, DeleteOutlined } from '@ant-design/icons'
import { useLiveQuery } from 'dexie-react-hooks'
import { useYear } from '@/App'
import { courseRepo, uid } from '@/db/repository'
import { scoreToGPA } from '@/engine/calculator'
import { calculateAcademic } from '@/engine/calculator'
import type { Course, CourseNature } from '@/types'

const { Text } = Typography

export default function Courses() {
  const { currentYearId } = useYear()
  const [draft, setDraft] = useState<Course[]>([])
  const data = useLiveQuery(
    () => (currentYearId ? courseRepo.byYear(currentYearId) : Promise.resolve([])),
    [currentYearId],
    [],
  )

  useEffect(() => setDraft(data), [data])

  const academic = calculateAcademic(draft)

  const update = (id: string, patch: Partial<Course>) => {
    setDraft((prev) => prev.map((c) => (c.id === id ? { ...c, ...patch } : c)))
  }

  const handleSave = async () => {
    await courseRepo.saveAll(draft)
    message.success('课程成绩已保存')
  }

  const handleAdd = () => {
    if (!currentYearId) return
    setDraft((prev) => [
      ...prev,
      {
        id: uid(), yearId: currentYearId, name: '', credits: 3,
        score: null, gradePoint: null, nature: '必修', included: true,
      },
    ])
  }

  const handleRemove = (id: string) => {
    setDraft((prev) => prev.filter((c) => c.id !== id))
    courseRepo.remove(id)
  }

  const columns: ColumnsType<Course> = [
    {
      title: '课程名称',
      dataIndex: 'name',
      key: 'name',
      width: 200,
      render: (v: string, record) => (
        <Input
          value={v}
          placeholder="输入课程名"
          onChange={(e) => update(record.id, { name: e.target.value })}
          size="small"
          variant="borderless"
        />
      ),
    },
    {
      title: '学分',
      dataIndex: 'credits',
      key: 'credits',
      width: 90,
      render: (v: number, record) => (
        <InputNumber
          value={v}
          min={0}
          max={20}
          step={0.5}
          size="small"
          variant="borderless"
          style={{ width: 70 }}
          onChange={(val) => update(record.id, { credits: val ?? 0 })}
        />
      ),
    },
    {
      title: '百分制成绩',
      dataIndex: 'score',
      key: 'score',
      width: 120,
      render: (v: number | null, record) => (
        <InputNumber
          value={v ?? undefined}
          placeholder="优先填"
          min={0}
          max={100}
          size="small"
          variant="borderless"
          style={{ width: 95 }}
          onChange={(val) =>
            update(record.id, { score: val ?? null, gradePoint: null })
          }
        />
      ),
    },
    {
      title: '绩点（无成绩时填）',
      dataIndex: 'gradePoint',
      key: 'gradePoint',
      width: 130,
      render: (v: number | null, record) => (
        <InputNumber
          value={v ?? undefined}
          placeholder="5分制"
          min={0}
          max={5}
          step={0.1}
          size="small"
          variant="borderless"
          style={{ width: 95 }}
          onChange={(val) =>
            update(record.id, { gradePoint: val ?? null, score: null })
          }
        />
      ),
    },
    {
      title: '换算绩点',
      key: 'gpa',
      width: 90,
      render: (_: unknown, record) => {
        if (record.score !== null) {
          return <Tag color="blue">{scoreToGPA(record.score).toFixed(1)}</Tag>
        }
        return <Text type="secondary">—</Text>
      },
    },
    {
      title: '课程性质',
      dataIndex: 'nature',
      key: 'nature',
      width: 110,
      render: (v: CourseNature, record) => (
        <Select
          value={v}
          size="small"
          variant="borderless"
          style={{ width: 90 }}
          onChange={(val) => update(record.id, { nature: val })}
          options={[
            { value: '必修', label: '必修' },
            { value: '选修', label: '选修' },
            { value: '实践', label: '实践' },
          ]}
        />
      ),
    },
    {
      title: '计入综测',
      dataIndex: 'included',
      key: 'included',
      width: 90,
      render: (v: boolean, record) => (
        <Select
          value={v}
          size="small"
          variant="borderless"
          style={{ width: 75 }}
          onChange={(val) => update(record.id, { included: val })}
          options={[
            { value: true, label: '是' },
            { value: false, label: '否' },
          ]}
        />
      ),
    },
    {
      title: '操作',
      key: 'action',
      width: 60,
      render: (_: unknown, record) => (
        <Popconfirm title="删除该课程？" onConfirm={() => handleRemove(record.id)}>
          <Button type="text" size="small" danger icon={<DeleteOutlined />} />
        </Popconfirm>
      ),
    },
  ]

  return (
    <div className="page">
      <div className="page-header">
        <h1 className="page-title">课程成绩</h1>
        <Space>
          <Button icon={<PlusOutlined />} onClick={handleAdd}>
            添加课程
          </Button>
          <Button type="primary" onClick={handleSave}>
            保存
          </Button>
        </Space>
      </div>

      <Alert
        type="info"
        showIcon
        message="填写说明"
        description="优先填百分制原成绩（综测用百分制加权）；若只有绩点，填绩点即可自动反查。专业选修课是否计入需按学院规则人工判断（80% 以上学生选修的可计入）。"
        style={{ marginBottom: 16 }}
      />

      <Card>
        <Table
          rowKey="id"
          columns={columns}
          dataSource={draft}
          pagination={false}
          size="small"
          locale={{ emptyText: '暂无课程，点击「添加课程」开始' }}
          summary={() => (
            <Table.Summary fixed>
              <Table.Summary.Row>
                <Table.Summary.Cell index={0}>
                  <Text strong>学业考评</Text>
                </Table.Summary.Cell>
                <Table.Summary.Cell index={1} colSpan={3}>
                  <Text type="secondary">
                    共 {academic.courseCount} 门课程参与计算
                  </Text>
                </Table.Summary.Cell>
                <Table.Summary.Cell index={4} colSpan={4}>
                  <Text strong style={{ color: '#2f54eb', fontSize: 18 }}>
                    {academic.score.toFixed(2)}
                  </Text>
                </Table.Summary.Cell>
              </Table.Summary.Row>
            </Table.Summary>
          )}
        />
      </Card>
    </div>
  )
}
