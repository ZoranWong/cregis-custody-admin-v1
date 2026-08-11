---
title: Cregis Custody Admin UI 重构优化
created: 2026-08-03
updated: 2026-08-03
status: final
---

# PRD: Cregis Custody Admin UI 重构优化

## 0. Document Purpose

本文档定义 Cregis Custody Admin 管理后台 UI 重构优化的完整产品需求。读者包括：前端开发团队（执行实现）、PM（进度跟踪）、QA（验收测试）。

本文档基于以下上游设计文档构建，不重复其内容，而是将其转化为可验收的功能需求：
- **UI 深度研究报告**: `docs/deep-research-ui-optimization-report.md`（101 agents 对抗性验证，7 条高置信度结论）
- **设计系统方案**: `docs/design-system-report.md`（Token 体系、Tailwind 迁移映射、5 Phase 实施路线图）

PRD 使用 Glossary 锚定领域术语，Features 按交付批次（Phase）组织，FR 编号全局稳定供下游 Story 引用。`[ASSUMPTION]` 标签标记未经确认的推断，集中索引于 §9。

## 1. Vision

Cregis Custody Admin 是一个 Web3 资金托管平台的企业级管理后台，服务 4000+ 企业客户、$300B+ 交易额，面向内部五个角色域（Operations / Risk / Compliance / Audit / System Admin）的日常业务操作。

当前 UI 存在三个结构性缺陷：(1) CLAUDE.md 声明的设计规范（Tailwind Token、udun-text 字体、四级字号）与 main.css 实际实现（手写 CSS 变量、IBM Plex Sans、七级字号）严重脱节，导致新代码无法遵循统一标准；(2) 1033 行全局 CSS 类（`.btn`/`.data-table`/`.filter-bar` 等）承载所有样式但缺乏 Token 层约束，一致性和可维护性持续恶化；(3) 五个角色域共享同一套通用界面，缺少角色差异化的 Dashboard 和合规领域必需的审计追踪 UI。

本次重构的目标不是推倒重来，而是 **Adapt（适配）**——在现有 Enterprise Fintech 风格（深色顶栏 + 白色侧边栏 + 浅灰背景 + IBM Plex Sans + CSS 变量体系）基础上，引入 Tailwind CSS v4 建立设计 Token 层，参考 Art Design Pro v3.0 的设计系统架构，将全局 CSS 类逐步迁移为 Tailwind utility 组合，最终实现：一套可约束的设计系统 + 角色级 Dashboard + Dark Mode + 合规审计可视化。

### 1.1 Design Principles

本次重构遵循以下设计原则，所有 FR 和实现决策对齐这些原则：

| 原则 | 含义 | 本项目适配 |
|------|------|-----------|
| **Consistency 一致性** | 视觉、交互、流程三维统一 | 五个角色域间的组件行为和视觉表现一致，Token 为唯一样式真源 |
| **Feedback 反馈** | 操作状态即时可见 | 合规审核通过/驳回的状态流转可视化，异步操作有 loading 态 |
| **Efficiency 效率** | 批量操作、智能默认值 | 风控批量处置、合规批量审核，减少重复操作步骤 |
| **Controllability 可控性** | 高危操作有确认和可逆路径 | 冻结账户、资产划转等操作需二次确认，关键操作记录到审计日志 |

### 1.2 Aesthetic and Tone

管理后台的视觉基调为 **Enterprise Fintech Professional**——专业、安全、机构级：
- **减少动画炫技**：优先功能可见性而非视觉炫技，过渡动效使用 140ms~300ms 的简洁 easing
- **强化状态流转**：审批链路、风险等级、操作状态等关键信息可视化呈现
- **品牌色传递信任**：`#00BE78`（Cregis 品牌绿）用于关键操作按钮和积极状态指示，深蓝 `#0F172A` 用于顶栏和标题
- **字体传达专业**：IBM Plex Sans（正文）+ monospace（数值/代码），字号层级清晰不冗余

## 2. Target User

### 2.1 Jobs To Be Done

- **运营人员 (Operations)**: 我需要快速查看待处理工单、商户状态、充值提现队列，批量处理日常运营任务，减少重复点击
- **风控人员 (Risk)**: 我需要查看风险评分分布、告警趋势、异常交易列表，对高风险项快速做出冻结/放行决策，操作链路可追溯
- **合规人员 (Compliance)**: 我需要审核 Travel Rule 交易、KYB/KYC 材料，审批链路清晰可见，每一步操作有据可查
- **审计人员 (Audit)**: 我需要查看完整的操作日志、审批时间线、谁在何时做了什么，所有操作可追溯
- **系统管理员 (System Admin)**: 我需要管理角色权限、商户配置、系统参数，配置变更需二次确认且可逆
- **所有角色**: 我需要一套视觉一致、响应及时、操作可预期的界面，长时间工作不产生视觉疲劳

### 2.2 Non-Users (v1)

- 外部商户/终端用户 — 这是内部管理后台，不面向 Cregis 客户
- 移动端用户 — v1 仅覆盖桌面 Web 端（1920px 基准，最小支持 1366px）

### 2.3 Key User Journeys

- **UJ-1. 运营人员小王处理一笔异常提现。** 小王登录后进入 Operations Dashboard，首页显示今日待处理工单数（红色角标）。点击进入提现审核队列，筛选"高风险"项，展开一笔异常提现详情抽屉——查看商户信息、交易历史、风险评分。确认异常后点击"冻结"，系统弹出二次确认弹窗，小王确认后状态即时更新为"已冻结"，操作自动记录到审计日志。小王继续处理队列中的下一项。

- **UJ-2. 风控分析师小李查看本周风险趋势。** 小李从 Risk Dashboard 进入，首页展示风险评分分布图（柱状图）、近 7 天告警趋势（折线图）、高风险商户 Top 10。小李注意到某商户风险评分异常上升，点击进入商户详情，查看该商户的交易图谱和 KYT 风险标签。小李决定将该商户加入观察名单，操作后系统自动生成一条风控备注。

- **UJ-3. 合规专员小张审核一笔 Travel Rule 交易。** 小张的 Compliance Dashboard 显示待审核 Travel Rule 交易数。点击进入审核队列，系统展示交易双方信息、VASP 数据、转账金额。小张核对无误后点击"通过"，审批链自动流转到下一级。整个过程的时间戳、操作人、决策结果全部记录在审计追踪中。

- **UJ-4. 审计员老赵追溯一笔历史操作。** 老赵登录 Audit 域，通过操作日志页面按时间范围、操作人、操作类型筛选，找到目标操作记录。点击展开详情，系统展示完整的审批链时间线——从发起、各级审批、到最终执行，每个节点显示操作人、时间、决策、备注。老赵导出审计报告为 PDF。

## 3. Glossary

- **Design Token** — 设计系统的最小原子单元，包括颜色、字号、圆角、间距、阴影、动效。Token 在 CSS 变量层定义（`:root`），通过 Tailwind `@theme` 映射为 utility class。Token 是样式的唯一真源，组件和页面不直接使用硬编码值。
- **Tailwind Utility** — Tailwind CSS 的原子化 class（如 `bg-ink-50`、`text-sm`、`rounded-lg`），由 `@theme` 映射的 Token 生成。替代当前 main.css 中的全局 CSS 类。
- **全局 CSS 类** — main.css 中当前承载所有样式的手写 CSS 类（`.btn`、`.data-table`、`.filter-bar`、`.summary-card`、`.status-tag` 等）。重构的目标是将其逐步替换为 Tailwind utility 组合，最终 main.css 仅保留 `:root` 变量定义 + reset。
- **角色域 (Entry)** — 管理后台的五个权限域：Operations（运营）、Risk（风控）、Compliance（合规）、Audit（审计）、System Administration（系统管理）。通过 `authorizedEntryIds` 在路由层隔离。
- **Dashboard** — 各角色登录后的首页，展示该角色最关心的 KPI 和快捷操作入口。五个角色域各有独立的 Dashboard 布局。
- **Dark Mode** — 暗色模式，通过 `.dark` class 在 `<html>` 上切换，CSS 变量在 `:root` 和 `.dark` 下各有一套值。降低长时间监控场景的视觉疲劳。
- **Audit Trail** — 审计追踪，记录操作的时间线、审批链、决策结果。合规领域的硬需求。
- **OKLCH** — 感知均匀色彩空间，Art Design Pro v3.0 使用的色彩标准。比 Hex/RGB 更均匀，暗色模式下自动适配。v1 暂不强制要求迁移到 OKLCH，但 Token 层设计需预留扩展空间。
- **Phase / 批次** — 交付批次。Phase 1 = Token 层 + Tailwind 引入，Phase 2 = 按钮/标签/卡片迁移，Phase 3 = 表格/过滤器/布局迁移，Phase 4 = 角色 Dashboard，Phase 5 = Dark Mode + 审计追踪。

## 4. Features

### 4.1 Phase 1: Tailwind CSS v4 引入 + Design Token 层建立

**Description:** 引入 Tailwind CSS v4 依赖，建立完整的 Design Token 体系（颜色、字号、圆角、间距、阴影、动效），通过 `@theme` 将 CSS 变量映射为 Tailwind utility。同时修正 CLAUDE.md 与代码实际状态之间的脱节，统一非标字号和圆角值。此 Phase 是所有后续迁移的基础——不完成此 Phase，Phase 2-5 无法开始。

**范围界定**：此 Phase 不删除任何现有全局 CSS 类，不修改任何页面。仅建立基础设施 + 修正文档和变量值。

**Functional Requirements:**

#### FR-1: Tailwind CSS v4 安装与配置

开发者可以在项目中通过 `@import 'tailwindcss'` 使用 Tailwind utility。Tailwind v4 与 Vite 6 构建流程集成，`npm run dev` 和 `npm run build` 正常运行。

**Consequences (testable):**
- `package.json` 中包含 `tailwindcss` 依赖（v4.x）
- `npm run dev` 启动后，Tailwind utility class 在 DOM 中生效
- `npm run build` 构建成功，产物中包含 Tailwind 生成的 CSS

#### FR-2: Design Token CSS 变量定义

项目存在 `src/styles/core/tokens.css` 文件，定义完整的 `:root` CSS 变量体系，包含：
- **颜色**: surface（0/1）、ink（50~950 九级灰阶）、accent（50~700）、brand（50~700，新增品牌绿）、success/warning/danger（50/100/500/700）
- **字号**: `--text-tag`(11px) / `--text-caption`(12px) / `--text-body`(14px) / `--text-heading`(18px) / `--text-stat`(22px)
- **圆角**: `--radius-sm`(4px) / `--radius-md`(6px) / `--radius-lg`(8px) / `--radius-xl`(12px) / `--radius-full`(9999px)
- **间距**: 4px / 8px / 12px / 16px / 24px / 32px
- **阴影**: sm / md / lg / drawer
- **动效**: fast(140ms) / normal(200ms) / slow(300ms)

**Consequences (testable):**
- `src/styles/core/tokens.css` 文件存在
- 所有 Token 在浏览器 DevTools 中可见（`:root` 下的 CSS 变量）
- Token 变量值与原 main.css 中对应的变量值一致（保留现有体系，不改变颜色值）
- 品牌色 `--brand-500: #00BE78` 可用

#### FR-3: Tailwind @theme Token 映射

项目存在 `src/styles/core/tailwind.css` 文件，通过 `@theme` 块将 tokens.css 中的 CSS 变量映射为 Tailwind utility class。映射后开发者可以使用 `bg-ink-50`、`text-accent-600`、`rounded-lg` 等 Tailwind class，其值来源于 tokens.css 的 CSS 变量。

**Consequences (testable):**
- `@theme { --color-ink-50: var(--ink-50); ... }` 映射所有颜色 Token
- `@theme { --color-brand-500: var(--brand-500); ... }` 映射品牌色
- 在组件中使用 `class="bg-ink-50 text-accent-600"`，浏览器渲染的颜色值与 tokens.css 定义一致

#### FR-4: 非标字号和圆角统一

main.css 中的非标字号和圆角值统一为标准值。其中 22px 保留为 `--text-stat`（统计卡片数值），因为与 18px 标题需要明显层级差异，22→18 会削弱数值的视觉权重。

| 类型 | 旧值 | 新值 | 影响范围 |
|------|------|------|---------|
| 字号 | 13px | 14px | 正文、表格数据、表单标签 |
| 字号 | 20px | 18px | 部分标题 |
| 字号 | 24px | 22px | 统计数值（收敛到 `--text-stat`） |
| 圆角 | 7px | 8px | 部分按钮、卡片 |
| 圆角 | 10px | 12px | 部分面板 |
| 圆角 | 999px | 9999px | 药丸形元素 |

**Consequences (testable):**
- main.css 中不存在 `font-size: 13px`、`20px`、`24px`
- main.css 中不存在 `border-radius: 7px`、`10px`、`999px`
- 受影响的页面元素视觉效果无明显断裂（间距、对齐不变）

#### FR-5: CLAUDE.md 设计规范修正

CLAUDE.md 中的设计约束与实际代码状态一致：
- 字体: `IBM Plex Sans`（非 `udun-text`）
- 字号: 11/12/14/18/22px 五种（非仅 18/14/12/11px 四种）
- 圆角: 4/6/8/12/9999px 五种（非仅 6/12/16/9999px 四种）
- 移除所有不存在的 Tailwind Token 引用（`text-brand`、`bg-danger` 等），替换为正确的 CSS 变量引用或 Tailwind utility 引用

**Consequences (testable):**
- CLAUDE.md 中 `udun-text` 替换为 `IBM Plex Sans`
- CLAUDE.md 中字号列表更新为 11/12/14/18/22px
- CLAUDE.md 中圆角列表更新为 4/6/8/12/9999px
- CLAUDE.md 中不包含 `text-brand`、`bg-danger` 等当前不可用的 Tailwind Token 引用

#### FR-6: 样式入口文件重构

`src/styles/main.css` 作为样式入口，通过 `@import` 引入 `core/tokens.css` 和 `core/tailwind.css`。原有的 1033 行全局 CSS 类保留在 main.css 中（过渡期共存），后续 Phase 逐步精简。

**Consequences (testable):**
- main.css 顶部包含 `@import './core/tokens.css'` 和 `@import './core/tailwind.css'`
- 原有全局 CSS 类（`.btn`、`.data-table` 等）继续生效
- Tailwind utility class 与全局 CSS 类可同时使用，不冲突

**Notes:**
- `[NOTE FOR PM]` Phase 1 的验收标准是所有后续 Phase 的前置条件。如果 Phase 1 未完成，Phase 2-5 不应开始。

---

### 4.2 Phase 2: 按钮 + 标签 + 统计卡片迁移

**Description:** 将 main.css 中使用频率最高、影响面最广的三类全局 CSS 类（按钮 `.btn`*、标签 `.status-tag` / `.priority-tag` / `.type-tag`、统计卡片 `.summary-card`*）迁移为 Tailwind utility 组合。迁移完成后，从 main.css 中删除对应的全局 CSS 类定义。

**范围界定**：此 Phase 修改所有使用这三类样式的页面和组件。每个页面/组件的修改是机械化的样式替换，不改变交互逻辑和业务行为。

**Functional Requirements:**

#### FR-7: 按钮样式迁移

所有使用 `.btn` / `.btn-primary` / `.btn-secondary` / `.btn-danger` / `.btn-ghost` / `.btn-sm` 的元素，替换为等价的 Tailwind utility 组合。视觉表现与迁移前完全一致。

**迁移映射表**（详见 design-system-report.md §3.1）：

| 旧类 | Tailwind 等价 |
|------|-------------|
| `.btn` | `inline-flex items-center justify-center gap-1.5 px-3 min-h-[32px] text-xs font-semibold rounded-lg border border-ink-200 cursor-pointer whitespace-nowrap transition-all` |
| `.btn-primary` | `bg-accent-600 border-accent-600 text-white hover:bg-accent-700` |
| `.btn-secondary` | `bg-white text-ink-700 hover:bg-ink-50 hover:border-ink-300` |
| `.btn-danger` | `bg-danger-700 border-danger-700 text-white` |
| `.btn-ghost` | `bg-ink-50 text-ink-700` |
| `.btn-sm` | `min-h-[28px] px-2.5` |
| `.btn:disabled` | `opacity-48 cursor-not-allowed` |

**Consequences (testable):**
- `grep -r "class.*btn" src/` 不返回使用 `.btn` 全局 CSS 类的结果（除 `.btn` 类定义本身待删除）
- 所有按钮视觉表现与迁移前一致（截图对比）
- 按钮的 hover、active、disabled 状态与迁移前一致
- `npm run build` 成功

#### FR-8: 状态标签样式迁移

所有使用 `.status-tag` / `.status-tag--success` / `.status-tag--warning` / `.status-tag--danger` / `.status-tag--neutral` 以及 `.priority-tag` / `.type-tag` / `.urgency-tag` / `.sla-tag` 的元素，替换为等价的 Tailwind utility 组合。

**Consequences (testable):**
- `grep -r "status-tag\|priority-tag\|type-tag\|urgency-tag\|sla-tag" src/` 不返回使用这些全局 CSS 类的结果
- 所有标签视觉表现与迁移前一致
- 标签的颜色变体（success/warning/danger/neutral）正确渲染

#### FR-9: 统计卡片样式迁移

所有使用 `.summary-card` / `.summary-card--accent` / `.summary-card--warning` / `.summary-card--danger` / `.summary-card--success` 的元素，替换为等价的 Tailwind utility 组合。

**Consequences (testable):**
- `grep -r "summary-card" src/` 不返回使用这些全局 CSS 类的结果
- 统计卡片视觉表现与迁移前一致（含顶部 3px 色条）
- 卡片在不同内容长度下布局正常

#### FR-10: 删除已迁移的全局 CSS 类定义

main.css 中删除 `.btn`、`.status-tag`、`.priority-tag`、`.type-tag`、`.urgency-tag`、`.sla-tag`、`.summary-card` 相关的所有 CSS 规则。

**Consequences (testable):**
- main.css 中不包含上述选择器
- main.css 行数显著减少
- `npm run build` 成功，无 CSS 引用报错

---

### 4.3 Phase 3: 表格 + 过滤器 + 页面布局迁移

**Description:** 将 main.css 中剩余的核心全局 CSS 类（表格 `.data-table`*、过滤器 `.filter-bar`*、页面布局 `.page-header` / `.workbench-panel` / `.detail-grid` / `.drawer-*`）迁移为 Tailwind utility 组合。此 Phase 完成后，main.css 仅保留 `:root` 变量定义 + reset + 少量过渡期全局类。

**Functional Requirements:**

#### FR-11: 表格样式迁移

所有使用 `.data-table` / `.data-table--interactive` 的元素，替换为等价的 Tailwind utility 组合。表格的表头样式（11px uppercase 灰色文字）、数据行样式（14px 深色文字）、hover 态、边框线与迁移前完全一致。

**Consequences (testable):**
- `grep -r "data-table" src/` 不返回使用这些全局 CSS 类的结果
- 表格表头 uppercase、字体大小、颜色与迁移前一致
- 交互式表格的行 hover 效果与迁移前一致
- 表格在不同列数、不同数据长度下布局正常

#### FR-12: 过滤器栏样式迁移

所有使用 `.filter-bar` / `.filter-bar--queue` / `.filter-bar--compact` 的元素，替换为等价的 Tailwind utility 组合。

**Consequences (testable):**
- `grep -r "filter-bar" src/` 不返回使用这些全局 CSS 类的结果
- 过滤器 label（11px uppercase）、输入框（34px min-height、13px→14px 文字）、间距与迁移前一致
- 过滤器在不同列数（2/3/4 列）下 grid 布局正常

#### FR-13: 页面布局类迁移

所有使用 `.page-header` / `.page-title` / `.page-eyebrow` / `.page-subtitle` / `.workbench-panel` / `.panel-header` / `.table-wrap` / `.detail-grid` / `.detail-panel` / `.definition-grid` 的元素，替换为等价的 Tailwind utility 组合。

**Consequences (testable):**
- `grep -r "page-header\|page-title\|page-eyebrow\|page-subtitle\|workbench-panel\|panel-header\|table-wrap\|detail-grid\|detail-panel\|definition-grid" src/` 不返回使用这些全局 CSS 类的结果
- 页面标题区（eyebrow + title + subtitle）视觉表现与迁移前一致
- 工作台面板、详情页布局与迁移前一致

#### FR-14: 抽屉样式迁移

所有使用 `.drawer-backdrop` / `.drawer-header` / `.drawer-body` / `.outbox-drawer` 的元素，替换为等价的 Tailwind utility 组合。

**Consequences (testable):**
- `grep -r "drawer-backdrop\|drawer-header\|drawer-body\|outbox-drawer" src/` 不返回使用这些全局 CSS 类的结果
- 抽屉打开/关闭动画、遮罩层、header/body 布局与迁移前一致
- 抽屉在不同内容高度下滚动正常

#### FR-15: main.css 精简

main.css 中删除 `.data-table`、`.filter-bar`、`.page-header`、`.page-title`、`.page-eyebrow`、`.page-subtitle`、`.workbench-panel`、`.panel-header`、`.table-wrap`、`.detail-grid`、`.detail-panel`、`.definition-grid`、`.drawer-backdrop`、`.drawer-header`、`.drawer-body`、`.outbox-drawer` 相关的所有 CSS 规则。main.css 仅保留 `:root` 变量定义 + reset/base 样式 + `[NOTE FOR PM]` 过渡期仍有少量全局类（如 `.page-tabs`）待后续清理。

**Consequences (testable):**
- main.css 行数从 ~1033 行显著减少（目标：< 300 行）
- 保留的 `:root` 变量与 tokens.css 不冲突（过渡期可能重复，功能正常）
- `npm run build` 成功

---

### 4.4 Phase 4: 角色级 Dashboard

**Description:** 为五个角色域（Operations / Risk / Compliance / Audit / System Admin）创建独立的 Dashboard 首页，每个 Dashboard 展示该角色最关心的 KPI 和快捷操作入口。Dashboard 使用 Tailwind utility 构建，复用已迁移的 summary-card / status-tag 等样式模式。

**Functional Requirements:**

#### FR-16: Operations Dashboard

Operations 角色登录后看到的首页包含，数据复用系统现有 API（如工单列表、商户列表接口）：
- **实时工单计数**: 待处理工单总数 + 按类型分类（提现审核 / 充值异常 / 商户入驻）
- **快捷操作入口**: 提现审核队列、商户列表、工单列表
- **最近工单列表**: 最近 10 条待处理工单，支持点击跳转详情

**Consequences (testable):**
- Operations 角色登录后默认进入 Operations Dashboard
- 工单计数与实际队列数据一致（从 API 获取）
- 点击快捷入口跳转到对应功能页面
- Dashboard 使用 Tailwind utility 构建，不引入新的全局 CSS 类

#### FR-17: Risk Dashboard

Risk 角色登录后看到的首页包含，数据复用系统现有风险相关 API：
- **风险评分分布**: 柱状图（ECharts）展示当前商户风险评分区间分布
- **近 7 天告警趋势**: 折线图展示告警数量趋势
- **高风险商户 Top 10**: 列表，点击跳转商户详情
- **待处理告警计数**: 按严重级别分类

**Consequences (testable):**
- Risk 角色登录后默认进入 Risk Dashboard
- ECharts 图表使用 Tailwind 背景色和边框（通过 Token 引用）
- 列表点击跳转正常

#### FR-18: Compliance Dashboard

Compliance 角色登录后看到的首页包含，数据复用系统现有合规相关 API：
- **待审核 Travel Rule 交易数**: 按状态（待初审 / 待复审）分类
- **KYB/KYC 审核队列概览**: 待审核数 + 今日完成数
- **快捷操作**: Travel Rule 审核队列、KYB 工作台

**Consequences (testable):**
- Compliance 角色登录后默认进入 Compliance Dashboard
- 数据与实际审核队列一致
- 快捷入口跳转正常

#### FR-19: Audit Dashboard

Audit 角色登录后看到的首页包含，数据复用系统现有操作日志 API：
- **操作日志概览**: 今日操作总数、按操作类型分布
- **审批链时间线**: 最近 20 条审批记录
- **快捷操作**: 操作日志查询、审计报告导出

**Consequences (testable):**
- Audit 角色登录后默认进入 Audit Dashboard
- 操作日志数据与后端一致
- 时间线按时间倒序排列

#### FR-20: System Admin Dashboard

System Admin 角色登录后看到的首页包含，数据复用系统现有管理 API：
- **系统健康概览**: 服务状态、API 响应时间
- **角色权限概览**: 各角色用户数、权限分配统计
- **快捷操作**: 用户管理、角色配置、系统参数

**Consequences (testable):**
- System Admin 角色登录后默认进入 System Admin Dashboard
- 数据准确反映系统状态

---

### 4.5 Phase 5: Dark Mode + 审计追踪 UI + 实时可视化

**Description:** 实现暗色模式支持、审计追踪可视化组件、实时风险数据面板。这是整个重构的收尾阶段，交付的是增强性功能而非基础迁移。

**Functional Requirements:**

#### FR-21: Dark Mode 切换

系统支持亮色/暗色模式切换。切换控件位于顶栏（HeaderBar）右侧。通过切换 `<html>` 上的 `.dark` class 实现。CSS 变量在 `:root` 和 `.dark` 下各有一套值，所有使用 Token 的组件自动适配。

**Consequences (testable):**
- 点击顶栏 Dark Mode 切换按钮，页面即时切换到暗色模式
- 暗色模式下所有文字、背景、边框颜色正确（无硬编码颜色导致的不可读）
- 暗色模式下 ECharts 图表颜色适配
- 暗色模式下 Element Plus 组件颜色适配
- 刷新页面后保持用户选择（localStorage 持久化）
- 暗色模式颜色值参考 Art Design Pro v3.0 的 `.dark` 变量体系（灰阶反转、语义色降饱和），直接采用无需设计师调整

#### FR-22: 审计追踪时间线组件

系统存在一个可复用的审计追踪时间线组件（`AuditTimeline`），用于展示操作的时间线、审批链、决策结果。组件接受操作记录数组，按时间倒序渲染。

**Consequences (testable):**
- 时间线显示每个节点的操作人、时间、操作类型、决策结果
- 审批链显示完整的审批流转路径（发起 → 各级审批 → 最终执行）
- 组件在 Audit Dashboard、商户详情、交易详情中复用
- 组件使用 Tailwind utility 构建，不引入新的全局 CSS 类

#### FR-23: 实时风险数据面板

Risk Dashboard 支持实时（或近实时，30s 轮询）更新风险评分和告警数据。

**Consequences (testable):**
- 风险评分分布图在数据更新后自动刷新
- 告警趋势图在数据更新后自动刷新
- 数据更新不影响用户当前交互（不刷新整个页面）

#### FR-24: 审计报告导出

Audit Dashboard 和操作日志页面支持将筛选后的操作记录导出为 CSV 文件。

**Consequences (testable):**
- 点击"导出"按钮，根据当前筛选条件生成 CSV 文件并触发下载
- CSV 文件包含操作人、时间、操作类型、决策结果、备注
- PDF 导出作为后续增强，不在本批次范围内

## 5. Non-Goals (Explicit)

- **不替换 Element Plus 组件库** — 底层组件（表单、弹窗、选择器、分页等）继续使用 Element Plus，不引入其他 UI 库
- **不重新设计交互流程** — 页面的业务流程、操作步骤、权限逻辑保持不变。仅改变样式实现方式
- **不自建组件库** — 不创建 `@cregis/ui` 之类的内部组件库。共享组件（如 AuditTimeline）放在 `src/components/` 下直接使用
- **不做响应式移动端适配** — v1 仅支持桌面端（最小 1366px），不做移动端布局
- **不迁移到 OKLCH 色彩空间** — v1 保留现有 Hex 颜色值，OKLCH 作为后续优化方向
- **不做国际化 (i18n)** — 中文是唯一界面语言
- **不做无障碍 (a11y) 专项** — 不实施 WCAG 合规审计。但颜色对比度等基础可读性在 Dark Mode 实现时自然覆盖

## 6. MVP Scope

### 6.1 In Scope（一周交付）

- Phase 1: Tailwind CSS v4 引入 + Token 层建立（FR-1 ~ FR-6）
- Phase 2: 按钮 + 标签 + 统计卡片迁移（FR-7 ~ FR-10）
- Phase 3: 表格 + 过滤器 + 页面布局迁移（FR-11 ~ FR-15）
- Phase 4: 角色级 Dashboard（FR-16 ~ FR-20）
- Phase 5: Dark Mode + 审计追踪 + 实时面板（FR-21 ~ FR-24）

### 6.2 交付批次顺序

| 批次 | 内容 | 预计时间 | 上线方式 |
|------|------|---------|---------|
| **Batch 1** | Phase 1 全部 (FR-1 ~ FR-6) | 第 1-2 天 | 基础设施，不影响用户 |
| **Batch 2** | Phase 2 全部 (FR-7 ~ FR-10) | 第 2-3 天 | 灰度发布，视觉回归验证 |
| **Batch 3** | Phase 3 全部 (FR-11 ~ FR-15) | 第 3-5 天 | 灰度发布，视觉回归验证 |
| **Batch 4** | Phase 4 全部 (FR-16 ~ FR-20) | 第 4-6 天 | 按角色域逐个上线 |
| **Batch 5** | Phase 5 全部 (FR-21 ~ FR-24) | 第 5-7 天 | 功能上线 + 验收 |

批次之间有重叠（Batch 4 可以在 Batch 3 进行中启动），总交付窗口为一周。

### 6.3 Out of Scope for v1

- OKLCH 色彩空间迁移
- 移动端响应式适配
- 国际化 (i18n)
- WCAG 无障碍合规
- 自动化视觉回归测试平台
- E2E 测试补充（复用现有 E2E 测试，不新增）

## 7. Success Metrics

**Primary**
- **SM-1**: 所有 15 个业务域页面在重构后视觉一致（字号、颜色、间距、圆角使用 Token 值，无硬编码样式），通过手动抽查 5 个核心页面验证。验证 FR-7 ~ FR-15。
- **SM-2**: main.css 行数从 1033 行减少到 300 行以内（Phase 3 完成后），衡量全局 CSS 精简效果。验证 FR-10, FR-15。
- **SM-3**: 五个角色域各自拥有独立的 Dashboard 首页，每个 Dashboard 至少展示 3 个可操作 KPI。验证 FR-16 ~ FR-20。

**Secondary**
- **SM-4**: CLAUDE.md 中设计规范与实际代码 100% 一致（字体、字号、圆角、可用 Token）。验证 FR-5。
- **SM-5**: Dark Mode 切换后，核心页面（Dashboard、列表页、详情页）文字和组件颜色正确可读，无硬编码颜色导致的显示问题。验证 FR-21。
- **SM-6**: `npm run build` 在重构每个 Batch 后均成功，无 CSS 引用错误或构建警告。验证全部 FR。

**Counter-metrics (do not optimize)**
- **SM-C1**: 不应增加页面加载时间（首屏 CSS 体积不增）。如果 Tailwind utility 导致 CSS 体积显著增大，需要评估 purging 策略。Counterbalances SM-2。
- **SM-C2**: 不应引入新的全局 CSS 类或样式文件。迁移过程是单向的（全局类 → Tailwind utility），不允许新增全局样式。Counterbalances SM-1。

## 8. Cross-Cutting NFRs

### 8.1 性能
- 首屏 CSS 体积增量 < 20KB（gzip 后），Tailwind v4 的 JIT 模式应保证未使用的 utility 不进入最终产物
- 页面渲染性能不受影响（LCP 变化 < 100ms）
- `[ASSUMPTION]` Tailwind v4 的 CSS 产物在当前 Vite 6 + Vue 3 技术栈下可达到此指标

### 8.2 兼容性
- 支持 Chrome、Edge、Safari 最新两个大版本
- 不要求支持 IE 或 Firefox
- `[ASSUMPTION]` 用户均为企业内网环境，浏览器版本可控

### 8.3 可维护性
- 所有新增 Token 和 Tailwind utility 有明确的命名约定（遵循 design-system-report.md §2 定义）
- 迁移后的页面不残留旧全局 CSS 类引用
- 新增的共享组件（AuditTimeline 等）放在 `src/components/` 下，文件名和目录结构清晰

### 8.4 安全性
- 本次重构仅改变样式实现，不修改任何权限、认证、数据访问逻辑
- 新增的 API 调用（Dashboard 数据获取）复用现有 `apiRequest<T>()` 函数和认证机制

### 8.5 回归风险
- 每个 Batch 上线前必须通过 `npm run build` 和 `npm run test`（单元测试）
- 如果有 E2E 测试覆盖的流程，必须通过 E2E 测试
- 视觉回归依赖人工抽查（无自动化视觉回归测试平台）
- `[ASSUMPTION]` 现有单元测试和 E2E 测试不依赖 CSS 类名，样式迁移不会破坏测试

### 8.6 交互与动效约束
- 过渡动效统一使用 Token 值（`--transition-fast/normal/slow`），不自定义 `transition` 属性
- 减少炫技性动画——页面切换、弹窗打开、hover 态使用简洁的 opacity + transform，不引入弹跳、旋转等装饰性动画
- 高危操作（冻结、删除、配置变更）必须二次确认，确认弹窗的"确认"按钮使用危险色（`danger-700`）并明确标注操作后果
- 所有异步操作（API 请求、文件导出）必须有 loading 态反馈，长操作（>3s）显示进度提示

## 9. Open Questions

无。所有关键决策已在上游设计文档和本 PRD 中解决：

1. ~~Q1: 暗色模式颜色值~~ → 采用 Art Design Pro v3.0 `.dark` 变量体系，详见 FR-21
2. ~~Q2: Dashboard API~~ → 复用系统现有 API，不新增接口，详见 FR-16 ~ FR-20
3. ~~Q3: 导出格式~~ → CSV，PDF 作为后续增强，详见 FR-24
4. ~~Q4: E2E 选择器~~ → 迁移时同步检查 E2E 测试，如有 CSS 类名依赖则同步更新选择器
5. ~~Q5: 执行策略~~ → 单开发者串行推进 Batch 1→2→3→4→5，每个 Batch 独立提交上线

## 10. Assumptions Index

- §8.1: Tailwind v4 的 CSS 产物在当前 Vite 6 + Vue 3 技术栈下可达到首屏 CSS 增量 < 20KB
- §8.2: 用户均为企业内网环境，浏览器版本可控（Chrome/Edge/Safari 最新两个大版本）
- §8.5: 现有单元测试不依赖 CSS 类名，样式迁移不会破坏测试；E2E 测试如有 CSS 选择器依赖，迁移时同步更新

## 11. Stakeholders and Approvals

- **PM**: 确认交付批次优先级和上线时间
- **Tech Lead**: 确认 Tailwind v4 引入对构建流程的影响、执行策略（串行/并行）
- **QA**: 确认视觉回归验收方案（人工抽查清单）
- **Designer** (if available): 确认 Dark Mode 颜色值、Dashboard 布局方案

## 12. Rollout and Change Management

### 12.1 上线策略

每个 Batch 独立上线，不累积风险：
1. 合并到 `feature/compliance` 分支
2. `npm run build` + `npm run test` 通过
3. 人工抽查 3-5 个核心页面视觉一致性
4. 合并到 main → 部署

### 12.2 回滚方案

- 每个 Batch 的改动限定在样式层面（CSS + 组件模板 class 替换），不修改业务逻辑
- 如果 Batch N 上线后发现视觉回归问题，可以快速 revert 该 Batch 的 commit
- Phase 1 的 Token 层建立后，后续 Batch 的改动都是独立的文件修改，revert 不互相影响

### 12.3 内部沟通

- 每个 Batch 上线前通知相关角色域的用户（特别是 Dashboard 变更时）
- 提供简短的功能变更说明（Dashboard 新增了什么、Dark Mode 怎么用）