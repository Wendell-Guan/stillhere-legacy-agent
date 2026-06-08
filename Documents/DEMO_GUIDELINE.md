## 🏆 核心参考获奖作品全览

### 1. SalesShortcut（ADK Hackathon 全场大奖）

* **项目形态：** 一个全自动的 AI 销售开发代表（SDR）系统。
* **Agent 机制：** 典型的**多智能体架构（Multi-Agent Architecture）**。它将销售流程拆分，不同的 Agent 负责不同环节：线索挖掘、企业背景调研、定制化提案生成、以及自动发送邮件。
* **参考链接：** [ADK Hackathon 官方获奖公告](https://cloud.google.com/blog/products/ai-machine-learning/adk-hackathon-results-winners-and-highlights/) *(注：Devpost 具体页面需通过赛事主页进入)*

### 2. LORE - Living Organizational Record Engine（GitLab AI Hackathon 全场大奖）

* **项目形态：** 解决企业代码库中“知识流失”的动态知识图谱和组织记忆引擎。
* **Agent 机制：** 极其复杂的路由机制。系统包含 **8 个专业 Agent**。当用户提出问题时，一个“路由 Agent”负责将任务派发给正确的下级 Agent。
* **惊艳点：** 他们专门写了底层逻辑来**防止 Agent 在知识图谱检索时陷入无限死循环（Circular Loops）**，并做了一个极其直观的可视化数据看板。

### 3. Time-Traveler（GitLab 赛道：最具技术震撼力奖）

* **项目形态：** 数据库安全迁移 Agent。
* **Agent 机制：** 5 个 Agent 通过一个通信桥梁连接。
* **惊艳点（必看）：** 它没有停留在“聊天”层面。当开发者提交数据库修改时，Agent 会**真正地在 Google Cloud 上克隆一个生产环境的副本，运行真实的 PostgreSQL 数据迁移，然后生成真实的测试报告**。

### 4. DocSync（Anthropic 赛道亚军）

* **项目形态：** 文档与代码同步修复 Agent。
* **Agent 机制：** 三权分立机制：Detector（发现者）、Writer（撰写者）和 Reviewer（审核者）。
* **惊艳点：** **置信度回退机制（Human-in-the-loop）**。如果 Reviewer 觉得修复把握很大，直接自动提交代码；如果它没把握，它会**停下来**，生成一个 Issue 请求人类介入。

---

## 💡 为什么他们的演示能赢？（你们 Demo 的致胜要素）

综合这些最高奖项的评委点评，如果你们的 MVP 想要在这次 Rapid Agent Hackathon 中脱颖而出，你的演示视频必须做到以下几点：

### 1. 拆开“黑盒”，让评委看到 Agent 的思考过程 (Show the Brain)

* **失败的演示：** 录制一个类似 ChatGPT 的对话框，输入一句提示词，然后等待几秒钟，输出了一大段完美的结果。（评委无法判断你是真的写了 Agent 逻辑，还是只写了一个长 Prompt）。
* **获奖的演示：** 在前端 UI 中加入一个“Agent 运行日志 / 思维链监控器”。比如视频中要展示：“现在 Router Agent 正在分析需求... 它决定调用 Maps API... 好的，规划 Agent 收到了数据... 现在交由执行 Agent 输出。”（参考 LORE 的可视化看板）。

### 2. 展示“超越对话”的真实物理执行力 (Take Action!)

* 这次比赛极其看重 MCP（Model Context Protocol）生态整合。
* **获奖要素：** 你的演示里必须出现**真实的系统副作用**。大模型不能只说“我建议你这么做”，而是要在视频里切到另一个画面，证明它**真的做到了**——比如展示数据库里真的新增了一行数据（对应 MongoDB MCP），或者自动触发了某封真实的邮件，或者自动生成了一个真实的日历邀约。这就是 Time-Traveler 依靠真实的 PostgreSQL 迁移拿奖的原因。

### 3. 优雅地处理“翻车”边缘情况 (Edge Cases & Fallbacks)

* 一个只在“完美输入”下能跑通的 Demo 是单薄的。
* **获奖要素：** 故意在演示中设置一个难题（比如 API 突然查不到某个资源，或者信息模棱两可）。展示你的 Agent 是如何**自主纠错**，或者像 DocSync 那样聪明地停下来呼叫“人类接管（Human-in-the-loop）”的。这会让评委觉得你的作品达到了“企业级生产可用”的标准。

### 4. 高度聚焦的业务切入点

* 不要演示“我的 Agent 什么都能干”。像 SalesShortcut 或 Time-Traveler，它们解决的是极其垂直、具体的商业痛点。

---

## 🎬 给你们团队的 Demo 录制建议

既然你们的 MVP 已经做出来了，接下来的 3 分钟 Demo 视频可以按这个脚本结构来：

1. **痛点引入 (0:00 - 0:30)：** 一句话说明你们解决的真实世界痛点。
2. **架构透视 (0:30 - 1:00)：** 用一张清晰的架构图展示你们是如何使用 Google Cloud、Gemini 和 MCP 工具链的，展示你们的 Multi-Agent 是如何分工的。
3. **硬核实机演示 (1:00 - 2:30)：**
* 展示一次正常的执行流程。
* **关键帧：** 放大屏幕，展示 Agent 后台相互通信、调用 API 的高亮时刻。
* 展示它对真实世界/外部环境做出的实际改变（结果验证）。


4. **愿景与扩展 (2:30 - 3:00)：** 总结项目价值，以及如果投入生产环境，你们的下一步计划。
