import { useState } from 'react'
import { Card, Button, Input, List, Popconfirm, message, Space, Typography } from 'antd'
import { useYear } from '@/App'
import { yearRepo } from '@/db/repository'

const { Text } = Typography

export default function YearManage() {
  const { years, currentYearId, setCurrentYearId, refresh } = useYear()
  const [label, setLabel] = useState('')

  const handleAdd = async () => {
    const value = label.trim()
    if (!value) {
      message.warning('请输入学年名称')
      return
    }
    if (years.some((y) => y.label === value)) {
      message.warning('该学年已存在')
      return
    }
    const id = await yearRepo.add(value)
    setCurrentYearId(id)
    setLabel('')
    refresh()
    message.success('学年已创建')
  }

  const handleRemove = async (id: string) => {
    await yearRepo.remove(id)
    refresh()
    message.success('学年已删除')
  }

  return (
    <div className="page">
      <div className="page-header">
        <h1 className="page-title">学年管理</h1>
      </div>
      <Card title="新增学年" style={{ marginBottom: 24 }}>
        <Space>
          <Input
            placeholder="例如：2024-2025"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            onPressEnter={handleAdd}
            style={{ width: 240 }}
          />
          <Button type="primary" onClick={handleAdd}>
            创建
          </Button>
        </Space>
      </Card>
      <Card title="已有学年">
        <List
          dataSource={years}
          locale={{ emptyText: '暂无学年' }}
          renderItem={(year) => (
            <List.Item
              actions={[
                <Button
                  key="select"
                  type={year.id === currentYearId ? 'primary' : 'default'}
                  size="small"
                  onClick={() => setCurrentYearId(year.id)}
                >
                  {year.id === currentYearId ? '当前' : '切换'}
                </Button>,
                <Popconfirm
                  key="delete"
                  title="删除该学年？"
                  description="该学年下的所有数据都会被删除，且不可恢复。"
                  onConfirm={() => handleRemove(year.id)}
                  okText="删除"
                  cancelText="取消"
                >
                  <Button size="small" danger>
                    删除
                  </Button>
                </Popconfirm>,
              ]}
            >
              <List.Item.Meta
                title={<Text strong>{year.label}</Text>}
                description={`创建于 ${new Date(year.createdAt).toLocaleString('zh-CN')}`}
              />
            </List.Item>
          )}
        />
      </Card>
    </div>
  )
}
