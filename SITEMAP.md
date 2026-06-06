# Legacy Agent / StillHere — Site Map

本文档定义 StillHere 的完整页面结构与路由动线。

```
[ Legacy Agent / StillHere - Site Map ]
│
├── 1. 公共与认证模块 (Public & Auth)
│   ├── /login
│   │   └── 登录/注册面板 (语言探测切换、Google OAuth/邮箱验证)
│   └── /auth/verify
│       └── 后台密钥生成与真人验证过渡页
│
├── 2. 初始引导模块 (Onboarding)
│   ├── /onboarding/live
│   │   └── 沉浸式语音收集页 (类似 Gemini Live 体验)
│   │       ├── TTS 语音播报 + 文本 Transcript
│   │       └── 麦克风实时监听与流式 STT 转录
│   └── /onboarding/success
│       └── 动线分流页 ("我了解了！")
│           ├── [按钮：配置遗产] ───────> 导向 3.3 /profile 深度配置
│           └── [按钮：先探索一下] ─────> 导向 3.1 /home 核心主页
│
├── 3. 核心主应用 (Main App - 底部导航栏 Bottom Nav)
│   │
│   ├── 3.1 /home (打卡首页 - 左侧 Tab)
│   │   ├── 首页视图 (Today's Mood Check-in 状态卡片)
│   │   └── /home/journal (日记撰写系统 - Modal/弹窗覆盖)
│   │       ├── 语音盲写视图 ("我在听..." + 动态声纹)
│   │       └── 确认与处理视图
│   │           ├── 智能重写文本预览
│   │           ├── 资产实体链接菜单 (点击 #蓝色标签 弹出底层资产关联)
│   │           └── 社交托付卡片 (点击 绿色文本 弹出 Routine 参数确认)
│   │
│   ├── 3.2 /dashboard (控制看板 - 中间 Tab)
│   │   ├── 顶部预警区域 (To-Do List: 半配置状态快速补全导航)
│   │   ├── 基础运行状态看板 (API余额监控、断联健康度)
│   │   ├── /dashboard/assets (结构化资产管理 Tab)
│   │   │   ├── 房产登记区
│   │   │   ├── 载具登记区
│   │   │   ├── 银行账户登记区
│   │   │   ├── 加密货币登记区
│   │   │   └── 纯文本 Fallback 兜底输入区
│   │   └── /dashboard/routines (社交托付调度中心 Tab)
│   │       └── 定时任务列表 (查阅/修改/暂停特定的问候、告别电话)
│   │
│   └── 3.3 /profile (代理人与配置 - 右侧 Tab)
│       ├── /profile/persona   -> 身份设定 (第一人称分身 vs 第三人称管家)
│       ├── /profile/emergency -> 紧急联系人与断联阈值 (3天强提醒/7天确认)
│       ├── /profile/secret    -> 终极密语设定 (录入"芝麻开门"等暗号与对应彩蛋)
│       └── /profile/settings  -> 基础账户设置 (系统语言、通知权限、代付链接)
│
└── 4. 离世触发模块 (Escalation & Execution - 隐性路由)
    ├── /verify-death (外部专属链接)
    │   └── 紧急联系人双向验证页 (查收通知后登入，点击确认并上传证明)
    └── /legacy-portal (继承人查阅大厅)
        └── 结构化资产清单与 Agent 留言交互查阅处
```

## 路由清单 (Route Index)

| 路由 | 模块 | 说明 |
| --- | --- | --- |
| `/login` | Public & Auth | 登录/注册面板（语言探测、Google OAuth/邮箱验证） |
| `/auth/verify` | Public & Auth | 后台密钥生成与真人验证过渡页 |
| `/onboarding/live` | Onboarding | 沉浸式语音收集页（TTS + 流式 STT） |
| `/onboarding/success` | Onboarding | 动线分流页 |
| `/home` | Main App | 打卡首页（Today's Mood Check-in） |
| `/home/journal` | Main App | 日记撰写系统（Modal） |
| `/dashboard` | Main App | 控制看板（预警 + 运行状态） |
| `/dashboard/assets` | Main App | 结构化资产管理 |
| `/dashboard/routines` | Main App | 社交托付调度中心 |
| `/profile` | Main App | 代理人与配置 |
| `/profile/persona` | Main App | 身份设定（第一人称分身 / 第三人称管家） |
| `/profile/emergency` | Main App | 紧急联系人与断联阈值 |
| `/profile/secret` | Main App | 终极密语设定 |
| `/profile/settings` | Main App | 基础账户设置 |
| `/verify-death` | Escalation | 紧急联系人双向验证页（外部专属链接） |
| `/legacy-portal` | Escalation | 继承人查阅大厅 |
