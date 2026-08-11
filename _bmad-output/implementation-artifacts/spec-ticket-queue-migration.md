---
title: 'Ticket Queue 页面从 v1 迁移到 v2'
type: 'feature'
created: '2026-08-04'
status: 'draft'
review_loop_iteration: 0
context: []
---

<frozen-after-approval reason="human-owned intent">

## Intent

**Problem:** v2 缺少 Ticket Queue 页面，用户无法在 Art Design Pro 风格的管理后台中查看和处理工单。

**Approach:** 在 v2 中创建 Ticket Queue 页面，复用 v1 的 `useTicketQueue` composable 和 `fetchTicketQueue` API（已存在于 v2），使用 Element Plus 组件（el-table、el-select、el-input、el-pagination、el-tag）和 Art Design Pro 的 design token 构建 UI。

## Boundaries & Constraints

**Always:**
- 所有组件使用 Element Plus（el-table、el-button、el-select、el-input、el-pagination、el-tag），禁用原生 input/button/table
- 所有颜色使用 Art Design Pro design token（text-g-*、bg-box、border-full-d 等），不硬编码 hex 或 rgb
- 复用 v1 的 `useTicketQueue` composable（`@/features/tickets/useTicketQueue`），不重写业务逻辑
- 复用 v1 的 `fetchTicketQueue` API（`@/api/tickets`），不重写 API 层
- 页面放在 `v2/src/views/tickets/` 下，路由注册到 Art Design Pro 的动态路由系统
- 支持 i18n（`$t()`），中英文文案

**Ask First:**
- 是否需要迁移 TicketDetailPage（详情页）同时进行？
- 侧边栏菜单是否需要同步添加 Ticket Queue 入口？

**Never:**
- 不要修改 v1 的任何文件
- 不要自建组件库或封装新的 UI 组件
- 不要使用 main.css 中的全局 CSS 类（.btn、.data-table、.filter-bar 等）

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| 正常加载 | API 返回工单列表 | 表格显示工单数据（ID, Title, Type, Urgency, Status, SLA, Assignee） | N/A |
| 加载失败 | API 返回错误 | 显示错误状态，el-table 为空 | useTicketQueue 内部 toast 提示 |
| 筛选变更 | 用户切换 queue/status/urgency 下拉 | 重新请求 API，表格更新 | N/A |
| 搜索 | 用户输入搜索关键词 | 重新请求 API，表格过滤 | N/A |
| 分页 | 用户点击分页 | 重新请求 API，表格更新 | N/A |
| 空数据 | API 返回空列表 | 表格显示空状态提示 | N/A |
| 点击行 | 用户点击表格行 | 跳转到工单详情页（如详情页未迁移，先 toast 提示） | N/A |

</frozen-after-approval>

## Code Map

- `src/features/tickets/useTicketQueue.ts` — 复用 v1 composable（已通过 @/features/tickets 可访问）
- `src/api/tickets.ts` — 复用 v1 API（fetchTicketQueue）
- `src/features/tickets/types.ts` — 类型定义（TicketQueueItem, TicketQueueRequest 等）
- `v2/src/views/tickets/TicketQueuePage.vue` — **新建**，Art Design Pro 风格页面
- `v2/src/router/modules/tickets.ts` — **新建**，动态路由注册
- `v2/src/locales/langs/en.json` — **修改**，添加 tickets i18n 文案
- `v2/src/locales/langs/zh.json` — **修改**，添加 tickets i18n 文案

## Tasks & Acceptance

**Execution:**
- [ ] `v2/src/views/tickets/TicketQueuePage.vue` — 新建页面，使用 el-table + el-select + el-input + el-pagination + el-tag，复用 useTicketQueue
- [ ] `v2/src/router/modules/tickets.ts` — 新建动态路由文件，注册 /tickets 路由
- [ ] `v2/src/router/modules/index.ts` — 修改，导入并注册 ticketsRoutes
- [ ] `v2/src/locales/langs/en.json` — 添加 tickets 英文 i18n
- [ ] `v2/src/locales/langs/zh.json` — 添加 tickets 中文 i18n

**Acceptance Criteria:**
- Given 用户登录后，when 访问 /tickets 路径，then 看到 Ticket Queue 页面，包含过滤器栏和工单表格
- Given 工单表格，when API 返回数据，then 显示 ticketId、title、ticketType、urgency、displayStatus、sla、assignee 列
- Given 过滤器栏，when 用户切换 queue/status/urgency 下拉或输入搜索词，then 表格数据重新加载
- Given 表格，when 用户点击分页，then 表格数据切换到对应页

## Verification

**Commands:**
- `cd v2 && pnpm build` — expected: 构建成功，无类型错误
- `cd v2 && pnpm dev` — expected: 页面可访问，API 数据正常加载