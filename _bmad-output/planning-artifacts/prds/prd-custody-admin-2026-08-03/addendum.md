# Addendum: Cregis Custody Admin UI 重构优化

> 本文档收录 PRD 中不适合正文但值得下游工作流（架构设计、Story 拆分）参考的补充材料。

## A. 被否决的模板及原因

深度研究报告对 7 个 Vue 3 管理后台模板进行了对抗性验证（3 人投票），5 个被否决：

| 模板 | 否决原因 |
|------|---------|
| vue-pure-admin | 过度工程化，Element Plus 封装层过重 |
| Vue Vben Admin v5 | 自建组件库与现有 Element Plus 冲突 |
| Geeker-Admin | React 技术栈，非 Vue 3 |
| vue-admin-better | UI 风格偏 CMS，非 Fintech 场景 |
| Soybean Admin | Naive UI 体系，与 Element Plus 不兼容 |

**结论**：不采用任何通用模板。仅参考 Art Design Pro v3.0 的 Tailwind v4 设计系统架构（非完整模板）。

## B. Art Design Pro v3.0 设计系统架构细节

以下细节来自源代码分析，供实现 Phase 1 (FR-2/FR-3) 时参考：

### B.1 灰阶体系（9 级）

| Level | Light | Dark |
|-------|-------|------|
| 100 | `#f9fafb` | `#110f0f` |
| 200 | `#f3f5f7` | `#1a1a1f` |
| 300 | `#e9edf1` | `#252530` |
| 400 | `#d9e0e6` | `#3a3a48` |
| 500 | `#c2cbd3` | `#555565` |
| 600 | `#98a3ae` | `#777788` |
| 700 | `#67717b` | `#9999aa` |
| 800 | `#4c5560` | `#bbbbcc` |
| 900 | `#323251` | `#e3e3e8` |

注意：Cregis 现有灰阶为 `--ink-50` ~ `--ink-950`（7 级），与 Art Design Pro 的 9 级不完全对应。Phase 1 保留现有 ink 变量不变，暗色模式 Phase 5 可参考此映射。

### B.2 样式分层架构（参考）

```
src/styles/core/
├── tailwind.css          # @import 'tailwindcss' + @theme + @utility
├── el-light.scss         # Element Plus light 主题覆盖
├── el-dark.scss          # Element Plus dark 主题覆盖
├── dark.scss             # 暗色模式 CSS 变量
├── reset.scss            # 全局重置
├── mixin.scss            # SCSS mixin
├── app.scss              # 应用级样式
├── theme-change.scss     # 主题切换动画
├── theme-animation.scss  # 主题动画
├── router-transition.scss# 路由过渡动画
└── md.scss               # Markdown 样式
```

Cregis 当前不需要全部层级。Phase 1 只需 `tokens.css` + `tailwind.css`，Phase 5 加入 `dark.css`。

### B.3 自定义 utility（后续优化参考）

Art Design Pro 定义的自定义 Tailwind utility（Phase 1 不做，后续可按需引入）：

| 类名 | 效果 |
|------|------|
| `flex-c` | `display: flex; align-items: center` |
| `flex-b` | `display: flex; justify-content: space-between` |
| `flex-cc` | `display: flex; align-items: center; justify-content: center` |
| `flex-cb` | `display: flex; align-items: center; justify-content: space-between` |
| `tad-200` | `transition-all duration-200` |
| `tad-300` | `transition-all duration-300` |
| `c-p` | `cursor: pointer` |

### B.4 OKLCH 色彩 Token（后续优化参考）

Art Design Pro 使用 OKLCH 色彩空间。Cregis v1 保留 Hex，后续可迁移：

| Token | Light (OKLCH) |
|-------|--------------|
| `--art-primary` | `oklch(0.7 0.23 260)` |
| `--art-secondary` | `oklch(0.72 0.19 231.6)` |
| `--art-error` | `oklch(0.73 0.15 25.3)` |
| `--art-info` | `oklch(0.58 0.03 254.1)` |
| `--art-success` | `oklch(0.78 0.17 166.1)` |
| `--art-warning` | `oklch(0.78 0.14 75.5)` |
| `--art-danger` | `oklch(0.68 0.22 25.3)` |

## C. Dashboard 分类法

研究报告将 Dashboard 分为三种类型，对应 Cregis 各角色：

| 类型 | 特征 | Cregis 对应 |
|------|------|-----------|
| **操作型 (Operational)** | 实时数据、待处理队列、快捷操作入口 | Operations Dashboard (FR-16) |
| **分析型 (Analytical)** | 图表、趋势、分布、对比 | Risk Dashboard (FR-17)、Compliance Dashboard (FR-18) |
| **战略型 (Strategic)** | 系统健康、全局 KPI | Audit Dashboard (FR-19)、System Admin Dashboard (FR-20) |

此分类用于指导 Dashboard 的布局设计——操作型强调可操作性和实时性，分析型强调数据可视化，战略型强调全局概览。

## D. RuoYi-Vue3 暗色模式参考

Element Plus 暗色模式的实现可参考 RuoYi-Vue3 的做法（Element Plus 官方支持暗色模式，通过 CSS 变量覆盖即可）。Art Design Pro 的方案（`:root` + `.dark` 双值变量 + `el-dark.scss` Element Plus 组件覆盖）是更完整的参考，但核心机制相同。

## E. 文件结构规划（完整版）

参考 design-system-report.md §4，以下结构供实现参考：

```
src/
├── styles/
│   ├── core/
│   │   ├── tokens.css          # :root CSS 变量（颜色、字号、圆角、间距、阴影、动效）
│   │   ├── tailwind.css        # @import 'tailwindcss' + @theme 映射 + @utility
│   │   └── dark.css            # .dark 暗色模式 CSS 变量（Phase 5）
│   └── main.css                # 入口：@import core/* + 过渡期全局类（逐步精简）
├── components/
│   ├── common/                 # 共享组件
│   │   ├── AppPagination.vue
│   │   ├── StatusPill.vue
│   │   ├── MerchantSearchInput.vue
│   │   ├── EChartStage.vue
│   │   └── LoadingOverlay.vue
│   ├── ops/                    # 业务共享组件
│   └── shell/                  # 布局壳
│       ├── AdminShellLayout.vue
│       ├── HeaderBar.vue
│       ├── SidebarNav.vue
│       └── AuthLayout.vue
└── features/                   # 业务 composables（不变）
```

## F. 迁移映射表完整版

以下完整迁移映射表来自 design-system-report.md §3，供 Phase 2-3 实现时逐条执行：

### F.1 按钮映射（Phase 2, FR-7）

| 旧全局类 | Tailwind utility 组合 |
|---------|---------------------|
| `.btn` | `inline-flex items-center justify-center gap-1.5 px-3 min-h-[32px] text-xs font-semibold rounded-lg border border-ink-200 cursor-pointer whitespace-nowrap transition-all` |
| `.btn-primary` | `bg-accent-600 border-accent-600 text-white hover:bg-accent-700` |
| `.btn-secondary` | `bg-white text-ink-700 hover:bg-ink-50 hover:border-ink-300` |
| `.btn-danger` | `bg-danger-700 border-danger-700 text-white` |
| `.btn-ghost` | `bg-ink-50 text-ink-700` |
| `.btn-sm` | `min-h-[28px] px-2.5` |
| `.btn:disabled` | `opacity-48 cursor-not-allowed` |

### F.2 表格映射（Phase 3, FR-11）

| 旧全局类 | Tailwind utility 组合 |
|---------|---------------------|
| `.data-table` | `w-full min-w-[760px] border-collapse` |
| `.data-table th` | `bg-ink-50 text-ink-500 text-[11px] font-semibold uppercase tracking-wider px-[14px] py-2.5 text-left align-middle border-b border-ink-100` |
| `.data-table td` | `text-[13px] text-ink-700 px-[14px] py-2.5 text-left align-middle border-b border-ink-100` |
| `.data-table--interactive tbody tr` | `cursor-pointer transition-colors hover:bg-ink-50` |

### F.3 统计卡片映射（Phase 2, FR-9）

| 旧全局类 | Tailwind utility 组合 |
|---------|---------------------|
| `.summary-card` | `relative bg-surface-0 border border-ink-200 rounded-lg shadow-sm p-4 min-h-[86px] overflow-hidden` |
| `.summary-card::before` | `absolute inset-x-0 top-0 h-[3px]` + 颜色变体 |
| `.summary-card--accent::before` | `bg-accent-600` |
| `.summary-card--warning::before` | `bg-warning-500` |
| `.summary-card--danger::before` | `bg-danger-500` |
| `.summary-card--success::before` | `bg-success-500` |

### F.4 状态标签映射（Phase 2, FR-8）

| 旧全局类 | Tailwind utility 组合 |
|---------|---------------------|
| `.status-tag` | `inline-flex items-center gap-[5px] px-[9px] py-[3px] rounded-full text-[11px] font-semibold whitespace-nowrap leading-[1.35]` |
| `.status-tag::before` | `w-[5px] h-[5px] rounded-full` + 颜色变体 |
| `.status-tag--success` | `bg-success-50 text-success-700 before:bg-success-500` |
| `.status-tag--warning` | `bg-warning-50 text-warning-700 before:bg-warning-500` |
| `.status-tag--danger` | `bg-danger-50 text-danger-700 before:bg-danger-500` |
| `.status-tag--neutral` | `bg-ink-500/10 text-ink-700 before:bg-ink-500` |

### F.5 页面标题映射（Phase 3, FR-13）

| 旧全局类 | Tailwind utility 组合 |
|---------|---------------------|
| `.page-header` | `flex items-start justify-between gap-3 flex-wrap` |
| `.page-eyebrow` | `text-[11px] font-semibold uppercase tracking-wider text-ink-500 mb-1` |
| `.page-title` | `text-[20px] font-medium text-ink-950 leading-tight` |
| `.page-subtitle` | `text-[13px] text-ink-500 mt-[5px]` |

### F.6 过滤器栏映射（Phase 3, FR-12）

| 旧全局类 | Tailwind utility 组合 |
|---------|---------------------|
| `.filter-bar` | `grid gap-2.5 p-[11px] bg-surface-0 border border-ink-200 rounded-lg shadow-sm` |
| `.filter-bar label` | `grid gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-ink-600` |
| `.filter-bar input, .filter-bar select` | `bg-white border border-ink-200 rounded-md text-[13px] text-ink-800 px-2.5 min-h-[34px]` |

### F.7 抽屉映射（Phase 3, FR-14）

| 旧全局类 | Tailwind utility 组合 |
|---------|---------------------|
| `.drawer-backdrop` | `fixed inset-0 bg-ink-950/24 z-[900]` |
| `.outbox-drawer` | `grid grid-rows-[auto_1fr] h-screen ml-auto max-w-[min(640px,calc(100vw-32px))] bg-white border-l border-ink-200 shadow-drawer` |
| `.drawer-header` | `flex items-start justify-between gap-3 p-4 border-b border-ink-100` |
| `.drawer-body` | `grid gap-4 overflow-y-auto p-4` |