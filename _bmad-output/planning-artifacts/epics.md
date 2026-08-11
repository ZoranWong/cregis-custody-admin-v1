---
stepsCompleted: [1]
inputDocuments:
  - "{planning_artifacts}/prds/prd-custody-admin-2026-08-03/prd.md"
  - "{planning_artifacts}/prds/prd-custody-admin-2026-08-03/implementation-plan-v2.md"
---

# custody-admin - Epic Breakdown

## Overview

This document provides the complete epic and story breakdown for Cregis Custody Admin UI v2 重构，基于 Art Design Pro clone 二次开发，decomposing the requirements from the PRD (24 FRs) and implementation-plan-v2.md into implementable stories.

## Requirements Inventory

### Functional Requirements

FR-1: Tailwind CSS v4 安装与配置 — 项目中可通过 @import 'tailwindcss' 使用 Tailwind utility，与 Vite 构建流程集成
FR-2: Design Token CSS 变量定义 — 创建 tokens.css，定义完整 :root 变量体系（颜色/字号/圆角/间距/阴影/动效），新增品牌色 --brand-500: #00BE78
FR-3: Tailwind @theme Token 映射 — 创建 tailwind.css，通过 @theme 块将 CSS 变量映射为 Tailwind utility class
FR-4: 非标字号和圆角统一 — 13px→14px, 20px→18px, 24px→22px, 7px→8px, 10px→12px, 999px→9999px
FR-5: CLAUDE.md 设计规范修正 — 字体改为 IBM Plex Sans，字号和圆角列表更新，删除不存在的 Tailwind Token 引用
FR-6: 样式入口文件重构 — main.css 顶部 @import tokens.css + tailwind.css，过渡期共存

FR-7: 按钮样式迁移 — .btn/.btn-primary/.btn-secondary/.btn-danger/.btn-ghost/.btn-sm → Tailwind utility 组合
FR-8: 状态标签样式迁移 — .status-tag/.priority-tag/.type-tag/.urgency-tag/.sla-tag → Tailwind utility 组合
FR-9: 统计卡片样式迁移 — .summary-card/.summary-card--accent/warning/danger/success → Tailwind utility 组合
FR-10: 删除已迁移的全局 CSS 类定义 — main.css 中删除 .btn/.status-tag/.priority-tag/.type-tag/.urgency-tag/.sla-tag/.summary-card 规则

FR-11: 表格样式迁移 — .data-table/.data-table--interactive → Tailwind utility 组合
FR-12: 过滤器栏样式迁移 — .filter-bar/.filter-bar--queue/.filter-bar--compact → Tailwind utility 组合
FR-13: 页面布局类迁移 — .page-header/.page-title/.workbench-panel/.detail-grid/.definition-grid → Tailwind utility 组合
FR-14: 抽屉样式迁移 — .drawer-backdrop/.drawer-header/.drawer-body/.outbox-drawer → Tailwind utility 组合
FR-15: main.css 精简 — 从 ~1033 行减少到 < 300 行，仅保留 :root 变量 + reset + 过渡期全局类

FR-16: Operations Dashboard — 实时工单计数、快捷操作入口、最近工单列表，复用现有 operations API
FR-17: Risk Dashboard — 风险评分分布柱状图、告警趋势折线图、高风险商户 Top 10，复用现有 risk API
FR-18: Compliance Dashboard — 待审核 Travel Rule 交易数、KYB/KYC 审核队列概览，复用现有 compliance API
FR-19: Audit Dashboard — 操作日志概览、审批链时间线、审计报告导出，复用现有操作日志 API
FR-20: System Admin Dashboard — 系统健康概览、角色权限概览、快捷操作入口，复用现有管理 API

FR-21: Dark Mode 切换 — .dark class 驱动，CSS 变量双值体系，HeaderBar 切换控件，localStorage 持久化
FR-22: 审计追踪时间线组件 — 可复用的 AuditTimeline 组件，按时间倒序渲染，显示操作人/时间/决策
FR-23: 实时风险数据面板 — Risk Dashboard 30s 轮询更新，不刷新整个页面
FR-24: 审计报告导出 — 筛选后操作记录导出为 CSV 文件，含操作人/时间/类型/决策/备注

### NonFunctional Requirements

NFR-1: 性能 — 首屏 CSS 体积增量 < 20KB (gzip)，LCP 变化 < 100ms
NFR-2: 兼容性 — 支持 Chrome、Edge、Safari 最新两个大版本
NFR-3: 可维护性 — Token 命名约定一致，迁移后不残留旧全局 CSS 类引用
NFR-4: 安全性 — 不修改权限/认证/数据访问逻辑，新增 API 调用复用 apiRequest<T>()
NFR-5: 回归风险 — 每个 Batch 上线前通过 npm run build + npm run test
NFR-6: 交互与动效约束 — 过渡动效用 Token 值，减少炫技动画，高危操作二次确认，异步操作有 loading 态

### Additional Requirements (from Implementation Plan v2)

AR-1: v2 目录独立 — clone Art Design Pro 到 admin/v2/，v1 (src/) 只读不动
AR-2: 路径别名桥接 — @api → ../src/api, @features → ../src/features, @v1-stores → ../src/stores
AR-3: v2 独立 Vite 配置 — 端口 8767，独立 root，与 v1 共存运行
AR-4: Art Design Pro 文件复制 — ~150 文件直接复制（styles/ + components/core/ + config/hooks/utils/types）
AR-5: Auth Store 桥接 — v2 user store 读取 v1 useSessionStore + useAuthBootstrapStore
AR-6: 侧边栏权限过滤 — 基于 authorizedEntryIds 过滤五角色域菜单
AR-7: 路由守卫对接 — 复用 v1 多 gate 认证流程（guestOnly, requiresAuth, requiresMfaVerified）
AR-8: 页面逐批迁移 — 40 个页面从 v1 pages/ 迁移到 v2 views/，逻辑层不变仅改模板
AR-9: 删除 Art Design Pro demo — 清理 article/change/examples/safeguard/template/widgets 目录
AR-10: 独立端口运行 — v1 8766 / v2 8767，可同时运行对比

### UX Design Requirements

UX-DR-1: Art Design Pro 样式体系 100% 一致 — 直接复制 styles/core/ 全部文件，视觉表现与 Art Design Pro 完全对齐
UX-DR-2: Art Design Pro 布局结构 — flex 布局（sidebar + main），替代现有 position:fixed 布局
UX-DR-3: Element Plus 组件优化 — el-ui.scss 覆盖（圆角/高度/动画/hover/选中态），按钮 36px 高度统一
UX-DR-4: 侧边栏 el-menu 驱动 — 替代现有手写 SidebarNav，支持 design/dark/light 三种主题
UX-DR-5: 顶栏浅色风格 — 60px 高度，含面包屑/搜索/通知/用户菜单/工作标签页
UX-DR-6: 卡片系统 — art-card/art-card-sm/art-card-xs，支持边框/阴影模式切换
UX-DR-7: 暗色模式完整体系 — .dark class 双值变量 + el-dark.scss Element Plus 覆盖
UX-DR-8: 路由过渡动画 — slide-left/slide-right/slide-top/slide-bottom + fade
UX-DR-9: 主题切换动画 — theme-change 过渡优化 + theme-animation 圆形扩散动画
UX-DR-10: 企业 Fintech 视觉基调 — 品牌绿 #00BE78，IBM Plex Sans 字体，减少炫技动画，强化状态流转可视化

### FR Coverage Map

{{requirements_coverage_map}}

## Epic List

{{epics_list}}

## Completed Stories (2026-08-07)

### Operations Module
- **3-3-ops-pages**: ✅ Completed - 9 views implemented
  - `fee/index.vue` - Fee Monitor with ranking, platform config, merchant config
  - `fee/detail.vue` - Merchant Fee Detail with fees & top-ups
  - `gas/index.vue` - Gas Operations with overview, account lookup
  - `gas/detail.vue` - Gas Account Detail with consumption ledger, top-up records
  - `notifications/index.vue` - Message Notifications
  - `onboarding/index.vue` - Merchant Onboarding
  - `tickets/index.vue` - Ticket Queue
  - `merchants/index.vue` - Merchant List
  - `merchants/detail/index.vue` - Merchant Detail

### Risk Module
- **3-2-list-pages**: ✅ Completed - 6 views implemented
  - `risk/trail-query/index.vue` - Audit Trail Query with filters
  - `risk/supervision/index.vue` - Supervision Dashboard with metrics
  - `risk/export/index.vue` - Audit Export with date range, modules, format
  - `risk/plan/index.vue` - Audit Plan with progress tracking
  - `risk/finding/index.vue` - Audit Findings with severity, status
  - `risk/regulatory-report/index.vue` - Regulatory Report with download

### Compliance Module
- **3-1-queue-pages**: ✅ Completed - 6 views implemented
  - `compliance/queue/index.vue` - Compliance Queue with tabs (all, rule review, escalation, travel rule)
  - `compliance/outbox/index.vue` - Compliance Outbox with delivery status
  - `compliance/travel-rule/workbench/index.vue` - Travel Rule Workbench
  - `compliance/travel-rule/exchange-status/index.vue` - Travel Rule Exchange Status
  - `compliance/travel-rule/configuration/index.vue` - Travel Rule Configuration

### System Module
- **4-2-remaining-pages**: ✅ Completed - 2 views implemented
  - `system/employees/index.vue` - Employee Management with CRUD operations
  - `system/monitor/index.vue` - System Monitor with metrics & service status

### Technical Achievements
- ✅ Full i18n support (English + Chinese) for all 23 views
- ✅ Consistent UI using Element Plus components (el-table, el-dialog, el-pagination)
- ✅ Type-safe API layer with proper TypeScript interfaces
- ✅ Composable functions for data management and business logic
- ✅ Responsive design with Tailwind CSS
- ✅ Build verification passed (1m 32s, no TypeScript errors)

### API Coverage
- `api/audit.ts` - 6 API endpoints (trail events, supervision, plans, findings, reports, export)
- `api/compliance.ts` - 13 API endpoints (cases, outbox, travel rule CRUD)
- `api/system-manage.ts` - 7 API endpoints (employees CRUD, monitor)
- `api/operationsGas.ts` - Existing gas operations APIs
- `api/operationsFee.ts` - Existing fee monitor APIs

### Feature Modules
- `features/audit/types.ts` - 13 type definitions
- `features/compliance/types.ts` - 25 type definitions
- `features/system-admin/types.ts` - 5 type definitions
- `features/system-admin/useEmployeeManagement.ts` - Employee management composable