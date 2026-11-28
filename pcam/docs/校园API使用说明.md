# 校园 API 成绩同步使用说明

## 原理

PCAM 不把校园 API 密钥放在前端（会暴露且有跨域问题），而是用一个本地 Node 脚本拉取成绩，生成 JSON 文件，再由你在网页上导入。

```
你的终端（本地）                      浏览器（PCAM）
LAZYCAMPUS_API_KEY 环境变量     →     课程成绩 → 导入 → 校园 API 同步
  ↓ npm run sync:grades                 ↓
data/lazycampus-grades.json   ──上传──→ 预览 → 确认入库
```

## 一次性准备

### 1. 获取 API Key（需要你自己操作）
1. 打开 https://platform.lazycampus.com/
2. 用学校统一身份登录开发者控制台
3. 创建应用，勾选 `grades:read` 权限
4. 创建成功后会显示一次 API Key，**妥善保存**（只在创建/轮换时显示一次）

> 你的校园账号密码不要交给任何代码或仓库。平台用的是独立应用密钥，不是校园密码。

### 2. 设置环境变量

**Git Bash / macOS / Linux：**
```bash
export LAZYCAMPUS_API_KEY='你的应用密钥'
```

**Windows PowerShell：**
```powershell
$env:LAZYCAMPUS_API_KEY="你的应用密钥"
```

> 环境变量只在当前终端会话有效，关掉终端要重新设置。不要写进任何文件提交到 GitHub。

## 拉取成绩

```bash
cd E:\Qin\Computer\out\march-s-prectise\pcam

# 拉取全部成绩
npm run sync:grades

# 只拉某学年某学期
npm run sync:grades -- --year 2024 --term 1
```

成功后会输出：
```
拉取成功：38 条成绩记录
已保存到：.../pcam/data/lazycampus-grades.json
```

## 导入到平台

1. 打开 PCAM → **课程成绩** → **导入** → **校园 API 同步**
2. 选择刚生成的 `data/lazycampus-grades.json`
3. 预览无误后点「确认导入」

## 字段映射规则

| 校园 API 字段 | PCAM 字段 | 说明 |
|---|---|---|
| `courseName` | 课程名称 | |
| `credits` | 学分 | |
| `finalScore` | 百分制成绩 | 仅数字有效；等级/文字状态用 `calculationScore` 降级 |
| `gradePoint` | 绩点 | |
| `courseNature` | 课程性质 | 含"选修"→选修，含"实践"→实践，其余→必修 |
| `gradeNature` | 备注 | 补考/缓考会标记 |
| — | 计入综测 | 必修/实践默认计入，选修默认不计入（需人工确认） |

## 需要注意

- 平台限制 1500 次/天、30 次/分钟，日常同步完全够用
- `finalScore` 可能是"优/良/缓考"等非数值，系统会用 `calculationScore` 或直接标记在备注里，请人工核对
- 补考/缓考记录会标记在备注中，"取最新还是取最高"的规则请人工判断后调整
- `data/` 目录已在 `.gitignore` 中，**含个人成绩，不要提交到公开仓库**
- 本方案仅供个人使用；未来做多用户时，每位学生需用自己学校身份单独授权，不得共用账号读取他人数据
