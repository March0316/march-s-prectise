import { useState, createContext, useContext, useEffect } from 'react'
import { HashRouter, Routes, Route, NavLink, Navigate, useLocation } from 'react-router-dom'
import { Layout, Menu, Select, Button, Typography, Space, message, Empty } from 'antd'
import {
  AppstoreOutlined,
  BookOutlined,
  StarOutlined,
  TrophyOutlined,
  DashboardOutlined,
  SettingOutlined,
  PlusOutlined,
} from '@ant-design/icons'
import { useLiveQuery } from 'dexie-react-hooks'
import { yearRepo, exportAll, importAll } from '@/db/repository'
import type { AcademicYear } from '@/types'
import YearManage from '@/pages/YearManage'
import Courses from '@/pages/Courses'
import Quality from '@/pages/Quality'
import Innovation from '@/pages/Innovation'
import Overview from '@/pages/Overview'
import Rules from '@/pages/Rules'

const { Header, Sider, Content } = Layout
const { Text } = Typography

interface YearContextValue {
  years: AcademicYear[]
  currentYear: AcademicYear | null
  currentYearId: string
  setCurrentYearId: (id: string) => void
  refresh: () => void
}

const YearContext = createContext<YearContextValue>({
  years: [],
  currentYear: null,
  currentYearId: '',
  setCurrentYearId: () => {},
  refresh: () => {},
})

export const useYear = () => useContext(YearContext)

const navItems = [
  { key: '/years', icon: <AppstoreOutlined />, label: '学年管理' },
  { key: '/courses', icon: <BookOutlined />, label: '课程成绩' },
  { key: '/quality', icon: <StarOutlined />, label: '基本素质' },
  { key: '/innovation', icon: <TrophyOutlined />, label: '创新实践' },
  { key: '/overview', icon: <DashboardOutlined />, label: '结果总览' },
  { key: '/rules', icon: <SettingOutlined />, label: '规则配置' },
]

function AppLayout() {
  const years = useLiveQuery(() => yearRepo.all(), [], [])
  const location = useLocation()
  const [currentYearId, setCurrentYearId] = useState<string>('')
  const [tick, setTick] = useState(0)
  const refresh = () => setTick((t) => t + 1)

  useEffect(() => {
    if (years.length > 0 && !years.some((y) => y.id === currentYearId)) {
      setCurrentYearId(years[years.length - 1].id)
    }
  }, [years, currentYearId])

  const currentYear = years.find((y) => y.id === currentYearId) ?? null

  const handleExport = async () => {
    const json = await exportAll()
    const blob = new Blob([json], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `pcam-backup-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(url)
    message.success('数据已导出')
  }

  const handleImport = () => {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = '.json'
    input.onchange = async () => {
      const file = input.files?.[0]
      if (!file) return
      try {
        await importAll(await file.text())
        refresh()
        message.success('数据已恢复')
      } catch {
        message.error('文件格式错误，恢复失败')
      }
    }
    input.click()
  }

  return (
    <YearContext.Provider
      value={{ years, currentYear, currentYearId, setCurrentYearId, refresh }}
      key={tick}
    >
      <Layout style={{ minHeight: '100vh' }}>
        <Sider theme="light" width={200}>
          <div
            style={{
              height: 64,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              borderBottom: '1px solid #f0f0f0',
              fontSize: 18,
              fontWeight: 700,
              color: '#2f54eb',
            }}
          >
            PCAM
          </div>
          <Menu
            mode="inline"
            selectedKeys={[]}
            items={navItems.map((item) => ({
              key: item.key,
              icon: item.icon,
              label: <NavLink to={item.key}>{item.label}</NavLink>,
            }))}
          />
        </Sider>
        <Layout>
          <Header
            style={{
              background: '#fff',
              padding: '0 24px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              borderBottom: '1px solid #f0f0f0',
            }}
          >
            <Space>
              <Text strong>当前学年：</Text>
              <Select
                value={currentYearId || undefined}
                placeholder="请选择学年"
                style={{ width: 180 }}
                onChange={setCurrentYearId}
                options={years.map((y) => ({ value: y.id, label: y.label }))}
              />
              <NavLink to="/years">
                <Button size="small" icon={<PlusOutlined />}>
                  管理
                </Button>
              </NavLink>
            </Space>
            <Space>
              <Button size="small" onClick={handleExport}>
                导出备份
              </Button>
              <Button size="small" onClick={handleImport}>
                恢复数据
              </Button>
            </Space>
          </Header>
          <Content style={{ background: '#f5f5f5' }}>
            {years.length === 0 && !['/years', '/rules'].includes(location.pathname) ? (
              <div style={{ padding: 80 }}>
                <Empty description="还没有学年，请先在「学年管理」中创建一个">
                  <NavLink to="/years">
                    <Button type="primary" icon={<PlusOutlined />}>
                      去创建学年
                    </Button>
                  </NavLink>
                </Empty>
              </div>
            ) : (
              <Routes>
                <Route path="/years" element={<YearManage />} />
                <Route path="/courses" element={<Courses />} />
                <Route path="/quality" element={<Quality />} />
                <Route path="/innovation" element={<Innovation />} />
                <Route path="/overview" element={<Overview />} />
                <Route path="/rules" element={<Rules />} />
                <Route path="*" element={<Navigate to="/years" replace />} />
              </Routes>
            )}
          </Content>
        </Layout>
      </Layout>
    </YearContext.Provider>
  )
}

export default function App() {
  return (
    <HashRouter>
      <AppLayout />
    </HashRouter>
  )
}
