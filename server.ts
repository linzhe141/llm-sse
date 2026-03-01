import express, { json, type Response } from 'express'
import cors from 'cors'
import { v4 as uuidv4 } from 'uuid'

const app = express()
app.use(cors())
app.use(json())

// SSE 事件类型
const SSE_EVENTS = {
  START_CALL_LLM: 'start_call_llm',
  END_CALL_LLM: 'end_call_llm',
  OUTPUT_CONTENT_DELTA: 'output_content_delta',
  OUTPUT_TOOL_CALLS: 'output_tool_calls',
  BUSINESS_HOOK: 'business_hook',
  ERROR: 'error',
  DONE: 'done',
}

type SSEEventType = (typeof SSE_EVENTS)[keyof typeof SSE_EVENTS]

// 辅助函数：发送 SSE 事件
function sendSSEEvent(res: Response, eventType: SSEEventType, data = {}) {
  const event = {
    type: eventType,
    timestamp: new Date().toISOString(),
    data,
    id: uuidv4(),
  }

  res.write(`event: ${eventType}\n`)
  res.write(`data: ${JSON.stringify(event)}\n\n`)
}

// 延迟函数
function delay(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

// ============ 单一 SSE 端点 ============
app.post('/api/llm/stream', async (req, res) => {
  const { stage, logId, toolResults } = req.body

  res.setHeader('Content-Type', 'text/event-stream')
  res.setHeader('Cache-Control', 'no-cache')
  res.setHeader('Connection', 'keep-alive')

  try {
    if (stage === 'first') {
      // 阶段 1: 用户输入 -> 输出工具定义 + 初始内容
      await handleFirstStage(res, logId)
    } else {
      // 阶段 2: 工具结果 -> 输出最终报告
      await handleFinalStage(res, logId, toolResults)
    }

    res.end()
  } catch (error: any) {
    console.error('SSE Error:', error)
    sendSSEEvent(res, SSE_EVENTS.ERROR, {
      message: error.message,
    })
    res.end()
  }
})

// ============ 阶段 1: 用户输入 -> 工具定义 ============
async function handleFirstStage(res: Response, logId: string) {
  // 1. 开始 LLM 调用
  sendSSEEvent(res, SSE_EVENTS.START_CALL_LLM, {
    stage: 'first',
    action: 'analyzing_request',
  })

  await delay(600)

  // 2. 输出初始内容块（思考过程）
  sendSSEEvent(res, SSE_EVENTS.OUTPUT_CONTENT_DELTA, {
    content: '正在分析日志 ' + logId + '，需要获取详细的日志信息和敏感操作统计...\n\n',
  })

  await delay(300)

  // 3. 输出第一个工具定义
  sendSSEEvent(res, SSE_EVENTS.OUTPUT_TOOL_CALLS, {
    id: `tool_${uuidv4().substring(0, 12)}`,
    name: 'get_log_basic_info',
    description: '获取日志的基本信息和上下文',
    input: {
      log_id: logId,
    },
  })

  await delay(200)

  // 4. 输出第二个工具定义
  sendSSEEvent(res, SSE_EVENTS.OUTPUT_TOOL_CALLS, {
    id: `tool_${uuidv4().substring(0, 12)}`,
    name: 'get_sensitive_access_logs',
    description: '获取敏感操作访问日志和分类统计',
    input: {
      log_id: logId,
    },
  })

  await delay(200)

  // 5. 输出业务钩子
  sendSSEEvent(res, SSE_EVENTS.BUSINESS_HOOK, {
    hookType: 'tool_calls_defined',
    message: '工具定义完成，等待执行',
  })

  // 6. 结束 LLM 调用
  sendSSEEvent(res, SSE_EVENTS.END_CALL_LLM, {
    stage: 'first',
    toolCount: 2,
  })

  // 7. 完成事件
  sendSSEEvent(res, SSE_EVENTS.DONE, {
    stage: 'first',
    message: '第一阶段完成，请执行工具后调用第二个阶段',
  })
}

// ============ 阶段 2: 工具结果 -> 最终报告 ============
async function handleFinalStage(res: Response, logId: string, toolResults = {}) {
  // 1. 开始 LLM 调用
  sendSSEEvent(res, SSE_EVENTS.START_CALL_LLM, {
    stage: 'final',
    action: 'generating_report',
  })

  await delay(800)

  // 2. 生成完整报告（包含 ECharts 代码块）
  const report = generateSecurityReport(logId)

  // 3. 流式输出报告内容（分块）
  const chunkSize = 50
  for (let i = 0; i < report.length; i += chunkSize) {
    const chunk = report.substring(i, i + chunkSize)

    sendSSEEvent(res, SSE_EVENTS.OUTPUT_CONTENT_DELTA, {
      content: chunk,
    })

    await delay(250)
  }

  // 4. 结束 LLM 调用
  sendSSEEvent(res, SSE_EVENTS.END_CALL_LLM, {
    stage: 'final',
    reportLength: report.length,
  })

  // 5. 业务钩子
  sendSSEEvent(res, SSE_EVENTS.BUSINESS_HOOK, {
    hookType: 'report_generated',
    message: '安全分析报告生成完成',
  })

  // 6. 完成事件
  sendSSEEvent(res, SSE_EVENTS.DONE, {
    stage: 'final',
    message: '报告生成完成',
  })
}

// ============ 生成安全分析报告 ============
function generateSecurityReport(logId: string) {
  // 模拟的工具结果数据
  const logBasicInfo = {
    logId,
    timestamp: new Date().toISOString(),
    severity: 'HIGH',
    service: 'API Gateway',
    endpoint: '/api/users/admin/export',
    userId: 'user_admin_123',
    sourceIp: '192.168.1.105',
  }

  const sensitiveAccessLogs = {
    topAccess: [
      { endpoint: '/api/users/admin/export', count: 45, riskLevel: 'CRITICAL' },
      {
        endpoint: '/api/auth/admin/reset-password',
        count: 32,
        riskLevel: 'HIGH',
      },
      { endpoint: '/api/config/system/update', count: 28, riskLevel: 'HIGH' },
      { endpoint: '/api/logs/system/delete', count: 18, riskLevel: 'MEDIUM' },
      {
        endpoint: '/api/database/backup/download',
        count: 12,
        riskLevel: 'HIGH',
      },
    ],
    classification: [
      { type: '数据泄露', count: 45, percentage: 38.5, color: '#FF4D4F' },
      { type: '权限提升', count: 32, percentage: 27.4, color: '#FF7A45' },
      { type: '系统配置修改', count: 28, percentage: 23.9, color: '#FFA940' },
      { type: '日志篡改', count: 18, percentage: 15.4, color: '#FFD666' },
      { type: '其他', count: 12, percentage: 10.3, color: '#FFC069' },
    ],
  }

  // ECharts 配置 - 柱状图
  const barChart = {
    title: {
      text: '敏感访问操作Top5',
      left: 'center',
    },
    tooltip: {
      trigger: 'axis',
    },
    grid: {
      left: '3%',
      right: '4%',
      bottom: '3%',
      containLabel: true,
    },
    xAxis: {
      type: 'category',
      data: sensitiveAccessLogs.topAccess.map((item) => item.endpoint.substring(0, 20) + '...'),
      axisLabel: {
        rotate: 30, // 防止过长重叠
      },
    },
    yAxis: {
      type: 'value',
      name: '访问次数',
    },
    series: [
      {
        name: '访问次数',
        type: 'bar',
        data: sensitiveAccessLogs.topAccess.map((item) => item.count),
        itemStyle: {
          color: '#667eea',
        },
        barWidth: '50%',
      },
    ],
  }

  // ECharts 配置 - 饼图

  const pieChart = {
    title: {
      text: '安全事件分类占比',
      left: 'center',
    },
    tooltip: {
      trigger: 'item',
    },
    legend: {
      orient: 'vertical',
      left: 'left',
    },
    series: [
      {
        name: '事件分类',
        type: 'pie',
        radius: '50%',
        center: ['50%', '60%'],
        data: sensitiveAccessLogs.classification.map((item) => ({
          name: item.type,
          value: item.count,
          itemStyle: {
            color: item.color,
          },
        })),
        emphasis: {
          itemStyle: {
            shadowBlur: 10,
            shadowOffsetX: 0,
            shadowColor: 'rgba(0, 0, 0, 0.5)',
          },
        },
        label: {
          formatter: '{b}: {d}%',
        },
      },
    ],
  }
  return `# 安全日志分析报告

## 执行摘要

日志 ID: **${logBasicInfo.logId}**

根据对日志的深入分析，发现了多个严重的安全威胁。本报告详细阐述了检测到的风险事件及其风险等级。

**严重程度**: 🔴 **${logBasicInfo.severity}**

---

## 基本信息

| 项目 | 值 |
|-----|-----|
| 日志ID | ${logBasicInfo.logId} |
| 时间戳 | ${logBasicInfo.timestamp} |
| 严重程度 | ${logBasicInfo.severity} |
| 服务 | ${logBasicInfo.service} |
| 请求端点 | ${logBasicInfo.endpoint} |
| 用户ID | ${logBasicInfo.userId} |
| 源IP地址 | ${logBasicInfo.sourceIp} |

---

## 敏感访问操作分析

### Top 5 高风险操作

下图展示了按访问频率排序的前5个最具威胁的操作：

\`\`\`echarts
${JSON.stringify(barChart)}
\`\`\`

#### 详细分析

${sensitiveAccessLogs.topAccess
  .map(
    (item, idx) => `
${idx + 1}. **${item.endpoint}**
   - 访问次数: ${item.count}
   - 风险等级: 🔴 ${item.riskLevel}
   - 说明: 这是一个高危操作，需要立即关注
`
  )
  .join('\n')}

---

## 事件分类统计

下图显示了安全事件的分布占比：

\`\`\`echarts
${JSON.stringify(pieChart)}
\`\`\`

### 分类详解

${sensitiveAccessLogs.classification
  .map(
    (item) => `
- **${item.type}**: ${item.count} 起事件 (占比 ${item.percentage.toFixed(1)}%)
`
  )
  .join('')}

---

## 风险评估

### 🔴 关键风险

1. **数据泄露风险**
   - 检测到 ${sensitiveAccessLogs.topAccess[0].count} 次未授权数据导出
   - 影响范围: 全部用户信息
   - 紧急程度: **极高**

2. **权限提升风险**
   - 检测到 ${sensitiveAccessLogs.topAccess[1].count} 次管理员敏感操作
   - 可能存在账号被冒用
   - 紧急程度: **极高**

3. **系统完整性风险**
   - 配置和日志可能被篡改
   - 数据备份可能泄露
   - 紧急程度: **高**

---

## 安全建议

### 立即行动（0-24小时）

1. **账号安全**
   - 锁定可疑账号 ${logBasicInfo.userId}
   - 重置所有管理员密码
   - 撤销异常会话

2. **应急响应**
   - 禁用受影响的API端点
   - 启用额外的访问日志记录
   - 建立实时监控告警

3. **取证分析**
   - 保存所有相关日志副本
   - 进行完整的事件溯源
   - 评估数据泄露范围

### 短期措施（1-7天）

1. **访问控制**
   - 实施最小权限原则
   - 启用多因素认证（MFA）
   - 定期审查用户权限

2. **日志监控**
   - 部署 SIEM 系统
   - 建立实时告警规则
   - 启用日志留存策略

3. **安全审计**
   - 全面的系统安全评估
   - 检查其他系统日志
   - 验证数据完整性

---

## 结论

基于以上分析，本次日志检测到了 **${
    sensitiveAccessLogs.topAccess.length
  } 个** 关键风险操作，涉及 **${sensitiveAccessLogs.classification.length} 个** 不同的安全威胁类别。

**建议立即启动事件响应程序，采取必要的遏制和修复措施。**

---

**生成时间**: ${new Date().toLocaleString()}
**报告版本**: v1.0
`
}

const PORT = 3001
app.listen(PORT, () => {
  console.log(`✅ SSE Mock Server running on http://localhost:${PORT}`)
  console.log(`\n📡 API Endpoint:`)
  console.log(`   POST /api/llm/stream`)
  console.log(`\n📝 Usage:`)
  console.log(`   Stage 1: { "stage": "first", "logId": "log_xxx" }`)
  console.log(`   Stage 2: { "stage": "final", "logId": "log_xxx", "toolResults": {...} }`)
  console.log(`\n🔗 Test with curl:`)
  console.log(
    `   curl -X POST http://localhost:3001/api/llm/stream -H "Content-Type: application/json" -d '{"stage":"first","logId":"log_123"}' --no-buffer`
  )
})

export default app
