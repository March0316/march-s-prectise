import { useEffect, useState } from 'react'
import {
  Card, Table, Button, Input, InputNumber, Select, Space, Typography, message,
  Popconfirm, Alert, Tag, Modal, Upload, Tabs, Divider,
} from 'antd'
import type { ColumnsType } from 'antd/es/table'
import { PlusOutlined, DeleteOutlined, UploadOutlined, DownloadOutlined, CloudSyncOutlined } from '@ant-design/icons'
import { useLiveQuery } from 'dexie-react-hooks'
import { useYear } from '@/App'
import { courseRepo, uid, rulesRepo } from '@/db/repository'
import { scoreToGPA } from '@/engine/calculator'
import { calculateAcademic } from '@/engine/calculator'
import { downloadCourseTemplate, parseCourses } from '@/utils/excel'
import { parseLazyCampusGrades } from '@/utils/lazycampus'
import type { Course, CourseNature } from '@/types'
import { DEFAULT_RULES } from '@/config/rules'

const { Text } = Typography

export default function Courses() {
  const { currentYearId } = useYear()
  const [draft, setDraft] = useState<Course[]>([])
  const [importOpen, setImportOpen] = useState(false)
  const [preview, setPreview] = useState<Course[]>([])
  const [rules, setRules] = useState(DEFAULT_RULES)
  const data = useLiveQuery(
    () => (currentYearId ? courseRepo.byYear(currentYearId) : Promise.resolve([])),
    [currentYearId],
    [],
  )

  useEffect(() => setDraft(data), [data])
  useEffect(() => { rulesRepo.current().then(setRules) }, [])

  const academic = calculateAcademic(draft, rules)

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

  // Excel 导入：预览
  const handleExcelFile = async (file: File) => {
    if (!currentYearId) return false
    try {
      const parsed = await parseCourses(file, currentYearId)
      if (parsed.length === 0) {
        message.warning('未读取到有效课程，请检查模板格式')
        return false
      }
      setPreview(parsed)
      message.success(`读取到 ${parsed.length} 门课程，请确认后导入`)
    } catch {
      message.error('Excel 解析失败，请检查文件')
    }
    return false // 阻止 Upload 自动上传
  }

  // 校园 API JSON 导入：预览
  const handleApiFile = async (file: File) => {
    if (!currentYearId) return false
    try {
      const parsed = await parseLazyCampusGrades(await file.text(), currentYearId)
      if (parsed.length === 0) {
        message.warning('未读取到有效成绩，请检查 JSON 文件')
        return false
      }
      setPreview(parsed)
      message.success(`读取到 ${parsed.length} 门成绩，请确认后导入`)
    } catch (err) {
      message.error(err instanceof Error ? err.message : 'JSON 解析失败')
    }
    return false
  }

  const confirmImport = async () => {
    // 追加到现有课程（不覆盖），重名课程保留用户确认
    const merged = [...draft, ...preview]
    setDraft(merged)
    await courseRepo.saveAll(preview)
    setPreview([])
    setImportOpen(false)
    message.success(`已导入 ${merged.length - draft.length} 门课程`)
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
          return <Tag color="blue">{scoreToGPA(record.score, rules).toFixed(1)}</Tag>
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
          <Button icon={<UploadOutlined />} onClick={() => setImportOpen(true)}>
            导入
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

      <Modal
        title="导入课程成绩"
        open={importOpen}
        onCancel={() => { setImportOpen(false); setPreview([]) }}
        footer={null}
        width={760}
      >
        <Tabs
          items={[
            {
              key: 'excel',
              label: 'Excel 导入',
              children: (
                <div>
                  <Alert
                    type="info"
                    showIcon
                    message="先下载模板，按格式填写后上传"
                    style={{ marginBottom: 12 }}
                  />
                  <Button
                    icon={<DownloadOutlined />}
                    onClick={downloadCourseTemplate}
                    style={{ marginBottom: 16 }}
                  >
                    下载导入模板
                  </Button>
                  <Upload
                    accept=".xlsx,.xls"
                    beforeUpload={handleExcelFile}
                    showUploadList={false}
                  >
                    <Button icon={<UploadOutlined />}>选择 Excel 文件</Button>
                  </Upload>
                </div>
              ),
            },
            {
              key: 'api',
              label: '校园 API 同步',
              children: (
                <div>
                  <Alert
                    type="info"
                    showIcon
                    message="使用 Lazy Campus 开放平台拉取的成绩"
                    description={
                      <div>
                        ① 在本地终端设置环境变量 LAZYCAMPUS_API_KEY（不会写入代码或仓库）<br />
                        ② 运行 <code>npm run sync:grades</code> 生成 JSON 文件<br />
                        ③ 在此上传生成的 JSON 文件<br />
                        详细说明见 <code>pcam/docs/校园API使用说明.md</code>
                      </div>
                    }
                    style={{ marginBottom: 16 }}
                  />
                  <Upload
                    accept=".json"
                    beforeUpload={handleApiFile}
                    showUploadList={false}
                  >
                    <Button icon={<CloudSyncOutlined />}>选择成绩 JSON 文件</Button>
                  </Upload>
                </div>
              ),
            },
          ]}
        />

        {preview.length > 0 && (
          <div style={{ marginTop: 20 }}>
            <Divider />
            <div style={{ marginBottom: 12 }}>
              <Text strong>预览（共 {preview.length} 门，确认后追加到现有课程）</Text>
            </div>
            <Table
              rowKey="id"
              size="small"
              dataSource={preview}
              pagination={false}
              scroll={{ y: 260 }}
              columns={[
                { title: '课程', dataIndex: 'name' },
                { title: '学分', dataIndex: 'credits', width: 60 },
                {
                  title: '成绩',
                  width: 70,
                  render: (_, r) => r.score ?? r.gradePoint ?? '—',
                },
                { title: '性质', dataIndex: 'nature', width: 60 },
              ]}
            />
            <div style={{ marginTop: 16, textAlign: 'right' }}>
              <Space>
                <Button onClick={() => setPreview([])}>清空</Button>
                <Button type="primary" onClick={confirmImport}>
                  确认导入
                </Button>
              </Space>
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}
