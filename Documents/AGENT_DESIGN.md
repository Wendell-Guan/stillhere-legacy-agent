StillHere 不是一个“死后聊天 Agent”。它应该被设计成一个长期存在的 Agent Runtime，一套能够保存人类意图、持续自查、在合适时机唤醒不同 Agent、并安全执行预授权任务的系统。



StillHere = Long-Term Agent Runtime for Human Intent

中文可以叫：

长期人类意图执行系统

或者更产品化一点：

自我维持的遗志 Agent 系统

⸻

1. 先定义 StillHere 到底是什么


StillHere 是一个长期运行的 Agent 系统。
用户生前把自己的意图、联系人、触发条件、授权任务和安全规则存进去。
系统会长期监控用户状态和自身状态，在满足条件后唤醒不同 Agent，经过验证和人工确认后，执行用户预授权的 legacy tasks。

更高级一点：

StillHere is a self-preserving agent runtime for long-term human intent.



意思是：

它不是替死人说话。
它是让人的长期意图在安全、可审计、可恢复的 Agent 系统里被保存和执行。

⸻

2. 你的系统核心应该是 5 层

我建议把 StillHere 设计成这 5 层：

1. Intent Layer
2. State Layer
3. Agent Layer
4. Guardian Layer
5. Execution Layer

也就是：

用户意图
↓
状态机
↓
Agent 激活
↓
系统自救
↓
安全执行

⸻

3. 第一层：Intent Layer，人类意图层

这是 StillHere 的根。

用户生前不是简单写一句话，而是设置“可执行意图”。

每个 legacy task 都应该长这样：

{
  "task_id": "birthday_message_to_mom",
  "task_type": "send_message",
  "recipient": "mother",
  "content": "预写好的生日祝福",
  "trigger_condition": {
    "user_status": "confirmed_unresponsive",
    "date": "mother_birthday",
    "delay_after_confirmation_days": 30
  },
  "risk_level": "medium",
  "requires_human_approval": true,
  "allowed_channels": ["email", "sms"],
  "forbidden_actions": ["edit_content", "send_money"],
  "audit_required": true
}

这里最重要的是：Agent 不是自由发挥，它只能执行用户生前定义过的任务。

Agent 可以判断：

现在能不能执行？
条件够不够？
需要找谁确认？
哪个渠道最好？
失败后怎么处理？

但 Agent 不应该擅自创造新的遗嘱任务。

⸻

4. 第二层：State Layer，长期状态机

这是整个系统的骨架。

你刚才说的“通过激活状态来做”，我觉得就是 StillHere 最应该采用的方式。

用户状态可以设计成：

ACTIVE
用户正常在线
CHECKIN_MISSED
错过一次 check-in
AT_RISK
连续多次错过，开始温和提醒
UNRESPONSIVE
用户长期无响应，联系 trusted contacts
VERIFYING
等待联系人、执行人、人类审核确认
CONFIRMED_UNAVAILABLE
确认用户无法回应，可能是失联、重病或去世
LEGACY_EXECUTION_READY
满足部分 legacy task 的执行条件
EXECUTING
正在执行预授权任务
ESCALATED
系统不确定，升级给人类
PAUSED
风险过高，暂停执行
ARCHIVED
任务完成，进入归档

注意，我建议不要直接叫：

DEAD

在产品和系统里都不要这么写。更稳的是：

CONFIRMED_UNAVAILABLE

或者：

LEGACY_MODE_ACTIVE

因为系统不应该自己“判定死亡”。它只能判断：

用户长期不可达，并且满足预设验证条件。

这更安全，也更容易过评审。

⸻

5. 第三层：Agent Layer，状态激活式多 Agent

多 Agent 是需要的，但不要做成“几个 Agent 一直互相聊天”。

你应该做成：

状态变化 → 触发事件 → 唤醒指定 Agent → 执行有限任务 → 写回状态 → 退出

也就是：

Activated Agents, not Always-running Agents

我建议 StillHere 的 Agent 这样分：

⸻

A. Liveness Agent

负责判断用户是否还活跃。

输入：

check-in 记录
App 登录记录
邮件/短信回复
可信联系人反馈
用户设置的 check-in 频率

输出：

{
  "liveness_status": "at_risk",
  "confidence": 0.63,
  "evidence": [
    "missed 3 scheduled check-ins",
    "no app activity for 12 days",
    "email reminder not opened"
  ],
  "recommended_next_state": "UNRESPONSIVE"
}

权限：

只能提醒用户
只能更新风险分数
不能释放任何 legacy 信息
不能通知大量联系人

⸻

B. Verification Agent

负责验证是否满足进入 legacy mode 的条件。

输入：

用户预设规则
trusted contacts 回复
check-in 失败次数
时间间隔
人工确认状态
冲突反馈

输出：

{
  "verification_status": "needs_more_confirmation",
  "missing_requirements": [
    "second trusted contact confirmation",
    "72-hour waiting period"
  ],
  "can_activate_legacy_mode": false
}

权限：

可以请求人工确认
可以联系指定 trusted contacts
不能单独确认死亡
不能执行 legacy task

⸻

C. Guardian Agent

这是你的核心创新。

它负责检查系统自己是否还活着。

输入：

Cloud Scheduler heartbeat
Pub/Sub dead letter queue
MongoDB connection
Gemini API health
Twilio/Gmail/Vapi health
预算
失败任务
异常重试次数

输出：

{
  "system_health": "degraded",
  "issue": "sms_provider_failed",
  "recovery_action": "switch_to_email",
  "risk_action": "pause_high_risk_tasks"
}

权限：

可以暂停任务
可以切换备用渠道
可以降低模型调用成本
可以升级给人类维护者
不能释放用户信息
不能修改用户授权规则

Guardian Agent 是 StillHere 和普通 legacy app 的区别。

你可以在 pitch 里说：

StillHere does not only check whether the user is still present.
It also checks whether the agent system itself is still healthy enough to act.

这句话非常好。

⸻

D. Policy Agent

负责判断“这个动作是否被允许”。

它像一个安全审查员。

输入：

当前状态
任务风险等级
用户授权范围
人工确认记录
系统健康状态
预算状态
工具权限

输出：

{
  "action_allowed": false,
  "reason": "High-risk task requires two human approvals",
  "required_next_step": "request_second_approval"
}

这个 Agent 很重要，因为你不能让 Executor Agent 自己决定自己能不能执行。

⸻

E. Executor Agent

负责执行任务。

它只做已经被批准的事情。

比如：

发送预写邮件
打电话通知联系人
释放某个文件
发送纪念消息
执行提醒
生成摘要

它的输入必须是一个已经批准的 execution plan：

{
  "task_id": "release_family_letter",
  "approved": true,
  "approved_by": ["contact_1", "contact_2"],
  "channel": "email",
  "content_locked": true
}

权限：

不能修改任务内容
不能绕过 Policy Agent
不能扩大收件人范围
不能执行未授权任务

⸻

F. Human Escalation Agent

负责求人。

这个 Agent 的目标不是自动化，而是把不确定性送到正确的人手上。

它会联系：

trusted contact
executor
family member
maintainer
lawyer
emergency reviewer

它输出：

{
  "escalation_sent": true,
  "recipient": "trusted_contact_1",
  "response_deadline": "2026-06-10T09:00:00Z",
  "fallback_if_no_response": "contact_secondary"
}

⸻

G. Memory / Audit Agent

负责记录，不负责执行。

它把每次判断写入 MongoDB：

谁触发了流程
哪个 Agent 被唤醒
读了什么证据
做了什么判断
调用了什么工具
有没有人工确认
有没有失败
有没有重试
最终释放了什么

StillHere 这种系统必须 audit-first。

⸻

6. 第四层：Guardian Layer，自我维持层

这是你真正要做出差异化的地方。

大部分 Agent 产品只做：

用户 → Agent → 工具

你要做：

用户状态监控
+
系统自身状态监控

Guardian Layer 每天定时醒来，检查：

1. 我今天有没有被 Cloud Scheduler 唤醒？
2. Pub/Sub 有没有积压或死信？
3. MongoDB MCP 能不能读写？
4. Gemini 是否可用？
5. 邮件、短信、电话 API 是否可用？
6. 预算是否快没了？
7. 有没有 workflow 卡住？
8. 有没有任务重复执行？
9. 有没有高风险任务在系统不健康时准备执行？
10. 有没有人工确认超时？

如果发现问题，它做四级处理：

Level 1: Retry
Level 2: Switch fallback channel
Level 3: Pause risky workflows
Level 4: Escalate to human maintainer

比如：

短信失败
↓
重试 3 次
↓
切换 Email
↓
Email 也失败
↓
用 Vapi 打电话
↓
还是失败
↓
通知 trusted maintainer
↓
暂停高风险释放

这就是“自救”。

⸻

7. 第五层：Execution Layer，行动层

这里连接外部世界。

比如：

Gmail
Twilio SMS
Vapi phone call
WhatsApp
Google Drive
MongoDB
Stripe / donation API，MVP 不建议自动做钱
Calendar
Cloud Storage

但是所有工具调用都必须经过：

State check
↓
Policy check
↓
Risk check
↓
Approval check
↓
Audit log
↓
Execution

不要让 Agent 直接拿工具乱用。

⸻

8. StillHere 的完整运行流程

可以设计成这样：

1. User is ACTIVE
   用户每周 check-in。
2. Check-in missed
   Cloud Scheduler 唤醒 Liveness Agent。
3. Liveness Agent updates risk
   发现用户连续 3 次没回应，进入 AT_RISK。
4. Reminder phase
   系统先温和提醒用户，不联系其他人。
5. User still unresponsive
   进入 UNRESPONSIVE。
6. Human Escalation Agent contacts trusted contacts
   联系用户预设的 trusted contacts。
7. Verification Agent evaluates evidence
   检查是否满足用户预设规则。
8. Policy Agent blocks high-risk actions
   高风险任务还不能执行。
9. Trusted contacts confirm
   进入 VERIFYING。
10. Waiting period
   系统等待 72 小时，允许撤回或冲突反馈。
11. Legacy mode activated
   进入 LEGACY_EXECUTION_READY。
12. Executor Agent executes low/medium-risk tasks
   只执行满足条件的任务。
13. Guardian Agent monitors the system
   如果 API、预算、工具、状态出问题，就暂停或升级。
14. Audit Agent records everything
   全部写入 MongoDB。

这个就是你的产品主流程。

⸻

9. 风险等级设计

StillHere 必须有风险等级。不然评委会担心 AI 误触发。

我建议分成 4 层：

Level 0：系统任务

健康检查
写日志
预算检查
发送 check-in reminder

自动执行。

⸻

Level 1：低风险任务

提醒 trusted contact 检查用户状态
发送“请确认用户是否安全”的消息
生成状态摘要

自动执行，但要记录。

⸻

Level 2：中风险任务

发送预写好的祝福
释放非敏感回忆
发送纪念内容
通知小范围联系人

需要至少一次人工确认。

⸻

Level 3：高风险任务

释放资产信息
释放密钥提示
发送法律文件
通知大量联系人
触发任何财务相关动作

需要多方确认、等待期、人工批准。

MVP 里建议只 demo Level 0 到 Level 2，不要真的做 Level 3 自动化。

⸻

10. 你可以把技术融合成一个清晰架构

比赛版本：

Frontend PWA
  ↓
Firebase Auth
  ↓
Cloud Run API
  ↓
Google ADK + Gemini
  ↓
State Machine / Cloud Workflows
  ↓
MongoDB MCP Server
  ↓
MongoDB Atlas
  ↓
Cloud Scheduler + Pub/Sub
  ↓
Gmail / Twilio / Vapi

Agent 运行方式：

Cloud Scheduler wakes workflow
↓
Workflow reads MongoDB state
↓
Workflow activates correct Agent
↓
Agent reasons with Gemini
↓
Policy Agent checks permission
↓
Workflow executes approved action
↓
Audit Agent writes log
↓
Guardian Agent monitors failures

未来生产版：

Frontend
  ↓
API Gateway / Cloud Run
  ↓
Temporal durable workflows
  ↓
Google ADK or PydanticAI agents
  ↓
MongoDB MCP + MongoDB Atlas
  ↓
Cloud Monitoring + Pub/Sub
  ↓
Human Approval Portal
  ↓
External action tools

⸻

11. 这个系统的“先进点”应该怎么表达

你不要说：

We built a multi-agent system.

太普通。

你应该说：

We built a state-driven, self-preserving agent runtime.

或者：

StillHere is a long-term agent system that can pause, resume, self-check, escalate, and safely execute pre-authorized human intent.

中文可以这样讲：

StillHere 不是一个一直在线的聊天机器人。
它是一个状态机驱动的长期 Agent 系统。
它会在关键状态变化时唤醒不同 Agent，每个 Agent 有明确权限。
系统不仅监控用户是否失联，也监控自己是否还能安全运行。
当不确定或系统异常时，它会暂停高风险任务并请求人类介入。

⸻

12. 你真正要做的 MVP 可以很小，但概念要大

3 天不要做太多。

你只需要做 3 条 demo flow。

Demo Flow 1：正常 check-in

用户打开 App
点击 “I'm still here”
系统记录 check-in
状态保持 ACTIVE
Audit log 记录

⸻

Demo Flow 2：失联升级

模拟用户错过 check-in
Cloud Scheduler 触发
Liveness Agent 判断风险
状态变成 AT_RISK
系统发送提醒
继续错过后联系 trusted contact

⸻

Demo Flow 3：人工确认后执行 legacy task

trusted contact 点击确认
Verification Agent 检查条件
Policy Agent 判断任务风险
Executor Agent 发送预写 legacy message
Audit Agent 记录全过程

⸻

Demo Flow 4，可选但很亮眼：Guardian 自救

模拟 Twilio 失败
Guardian Agent 发现 SMS provider down
自动切换到 Email
写入 audit log
暂停高风险任务

这个 Demo 很能体现你真正想做的东西。

⸻

13. 数据库应该怎么设计

MongoDB 可以存这些 collection：

users
checkins
trusted_contacts
legacy_tasks
life_states
agent_runs
agent_decisions
tool_calls
approval_requests
audit_logs
guardian_heartbeats
provider_health
dead_letter_events

最重要的是 audit_logs 和 agent_decisions。

一个 agent decision 可以长这样：

{
  "decision_id": "dec_123",
  "agent": "verification_agent",
  "user_id": "user_001",
  "input_state": "VERIFYING",
  "decision": "request_second_contact_confirmation",
  "risk_level": "high",
  "evidence": [
    "missed 5 check-ins",
    "primary contact confirmed concern",
    "secondary contact has not responded"
  ],
  "action_allowed": false,
  "created_at": "2026-06-07T10:00:00Z"
}

这样你的 Agent 就不是黑盒。

⸻

14. 权限要从第一天设计

每个 Agent 要有权限边界。

Liveness Agent
Can: read checkins, send reminders
Cannot: release legacy tasks
Verification Agent
Can: request confirmations
Cannot: execute tasks
Policy Agent
Can: approve/block action
Cannot: send external messages
Executor Agent
Can: execute approved tasks
Cannot: change task content
Guardian Agent
Can: pause workflows, switch fallback channels
Cannot: release private information
Audit Agent
Can: write logs
Cannot: make decisions

这套权限边界会让系统非常可信。

⸻

15. 你可以把 StillHere 的一句话改成这样

我建议最终产品定义用这个：

StillHere is a self-preserving legacy agent runtime that safely carries out a person's pre-authorized intentions when they can no longer respond.

中文：

StillHere 是一个自我维持的遗志 Agent 系统。
当用户无法回应时，它会在多重验证和人工确认后，安全执行用户生前预授权的任务。

更有技术味一点：

StillHere uses state-driven agent activation, durable workflows, self-monitoring, and human-gated execution to preserve and safely execute long-term human intent.

中文：

StillHere 通过状态机驱动的 Agent 激活、可恢复工作流、自我监控和人类闸门机制，长期保存并安全执行人的意图。

⸻

最后的判断

你现在的方向应该这样定：

不是做一个死后 Agent。
而是做一个长期 Agent Runtime。

它的核心不是：

AI 能不能像人一样说话

而是：

AI 能不能在多年后，仍然知道该不该行动、能不能行动、如何安全行动、失败后如何自救、何时必须求人。

所以最好的设计是：

State-driven activation
+ Multi-agent specialization
+ Durable workflow
+ Guardian self-monitoring
+ Human-gated execution
+ Audit-first memory
+ MCP tool layer