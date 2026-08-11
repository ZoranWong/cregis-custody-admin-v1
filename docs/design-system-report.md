# 🏗️ Admin 设计系统方案

> 基于 [UI 优化深度研究报告](./deep-research-ui-optimization-report.md) | 2026-07-31
>
> 策略路线: **Adapt** — 引入 Tailwind CSS v4，参考 Art Design Pro v3.0 设计系统架构

---

## 一、核心策略

### 1.1 当前状态

经 `package.json` 验证，admin 项目**未安装 Tailwind CSS**，当前样式方案为：

- **CSS 变量**：`main.css` :root 中定义 ink/accent/success/warning/danger 五色语义变量
- **全局 CSS 类**：1033 行 `.btn`/`.data-table`/`.filter-bar`/`.summary-card`/`.status-tag` 等全局类
- **字体**：IBM Plex Sans（实际使用）

CLAUDE.md 中声明的 Tailwind Token（`text-brand`、`bg-danger` 等）在当前项目中不可用。

### 1.2 目标架构

引入 **Tailwind CSS v4**，参考 **Art Design Pro v3.0** 的设计系统架构：

```
当前状态                          目标状态
┌─────────────────┐           ┌─────────────────────────┐
│ main.css (1033行) │    →     │ styles/core/tokens.css  │ ← CSS 变量定义
│ 手写 CSS 变量     │          │ styles/core/tailwind.css│ ← @theme 映射
│ 手写全局类        │          │ Tailwind utility        │ ← 替代全局类
│ 无 Tailwind      │          │ Element Plus            │ ← 保留底层组件
└─────────────────┘           └─────────────────────────┘
```

### 1.3 参考架构：Art Design Pro v3.0

详见研究报告附录 B，核心借鉴点：

| 借鉴点 | 说明 |
|--------|------|
| **Tailwind v4 + CSS 变量** | `@theme` 块将 CSS 变量映射为 Tailwind token |
| **双值暗色模式** | `:root` + `.dark` 两套 CSS 变量值，切换 class 即可 |
| **OKLCH 色彩空间** | 比 Hex/RGB 更感知均匀，暗色模式下自动适配 |
| **分层样式架构** | `styles/core/` 下 tailwind.css / el-light.scss / el-dark.scss / dark.scss / reset.scss 等职责清晰 |
| **自定义 utility** | `flex-c/flex-b/flex-cc` 布局缩写、`tad-200/tad-300` 过渡时长 |

---

## 二、设计 Token 体系

### 2.1 颜色 Token

保留 main.css 现有 CSS 变量体系，新增品牌色，映射到 Tailwind `@theme`：

```css
:root {
  /* ═══ 现有 Token — 保留不变 ═══ */
  --surface-0: #ffffff;
  --surface-1: #f8fafc;
  --ink-50: #f8fafc;
  --ink-100: #f1f5f9;
  --ink-200: #e2e8f0;
  --ink-300: #d9e2ec;
  --ink-400: #cbd5e1;
  --ink-500: #94a3b8;
  --ink-600: #64748b;
  --ink-700: #475569;
  --ink-800: #334155;
  --ink-950: #0f172a;
  --accent-50: #eff6ff;
  --accent-100: #dbeafe;
  --accent-500: #3b82f6;
  --accent-600: #2563eb;
  --accent-700: #1d4ed8;
  --success-50: #f0fdf4;
  --success-100: rgba(21, 128, 61, 0.1);
  --success-500: #22c55e;
  --success-700: #15803d;
  --warning-50: #fffbeb;
  --warning-100: rgba(180, 83, 9, 0.1);
  --warning-500: #f59e0b;
  --warning-700: #b45309;
  --danger-50: #fef2f2;
  --danger-100: rgba(185, 28, 28, 0.08);
  --danger-500: #ef4444;
  --danger-700: #b91c1c;

  /* ═══ 新增 — 品牌色 ═══ */
  --brand-50: #ecfdf5;
  --brand-100: #d1fae5;
  --brand-200: #a7f3d0;
  --brand-300: #6ee7b7;
  --brand-400: #34d399;
  --brand-500: #00BE78;
  --brand-600: #059669;
  --brand-700: #047857;

  /* ═══ 现有 — 动效与阴影 ═══ */
  --shadow-sm: 0 1px 2px rgba(15, 23, 42, 0.04);
  --transition-fast: 140ms ease;
}
```

**Tailwind v4 `@theme` 映射**（参考 Art Design Pro 模式）：

```css
@theme {
  --color-surface: var(--surface-0);
  --color-surface-alt: var(--surface-1);
  --color-ink-50: var(--ink-50);
  --color-ink-100: var(--ink-100);
  --color-ink-200: var(--ink-200);
  --color-ink-300: var(--ink-300);
  --color-ink-400: var(--ink-400);
  --color-ink-500: var(--ink-500);
  --color-ink-600: var(--ink-600);
  --color-ink-700: var(--ink-700);
  --color-ink-800: var(--ink-800);
  --color-ink-950: var(--ink-950);
  --color-accent-50: var(--accent-50);
  --color-accent-100: var(--accent-100);
  --color-accent-500: var(--accent-500);
  --color-accent-600: var(--accent-600);
  --color-accent-700: var(--accent-700);
  --color-brand-50: var(--brand-50);
  --color-brand-100: var(--brand-100);
  --color-brand-500: var(--brand-500);
  --color-brand-600: var(--brand-600);
  --color-brand-700: var(--brand-700);
  --color-success-50: var(--success-50);
  --color-success-500: var(--success-500);
  --color-success-700: var(--success-700);
  --color-warning-50: var(--warning-50);
  --color-warning-500: var(--warning-500);
  --color-warning-700: var(--warning-700);
  --color-danger-50: var(--danger-50);
  --color-danger-500: var(--danger-500);
  --color-danger-700: var(--danger-700);
}
```

### 2.2 字号体系

以 main.css 实际使用的七级字号为基础，统一修正非标值：

| Token | Tailwind | 值 | 用途 |
|-------|----------|-----|------|
| `--text-tag` | — | **11px** | 标签微文字、表头 uppercase、`.page-eyebrow` |
| `--text-caption` | `text-xs` | **12px** | 按钮文字、摘要标签、分页、`.muted` |
| `--text-body` | `text-sm` | **14px** | 正文、表格数据、表单标签、输入框 |
| `--text-heading` | `text-lg` | **18px** | 页面标题（h1）、弹窗标题 |
| `--text-stat` | `text-xl` | **22px** | 统计卡片数值 |

**对齐动作**：13px → 14px、20px → 18px、24px → 22px。

### 2.3 圆角体系

以 main.css 实际使用的七级圆角为基础，统一修正非标值：

| Token | Tailwind | 值 | 用途 |
|-------|----------|-----|------|
| `--radius-sm` | `rounded-sm` | **4px** | priority-tag, urgency-tag |
| `--radius-md` | `rounded-md` | **6px** | 输入框、选择器、data-source-chip |
| `--radius-lg` | `rounded-lg` | **8px** | 按钮、summary-card、workbench-panel、弹窗 |
| `--radius-xl` | `rounded-xl` | **12px** | 抽屉、大面板 |
| `--radius-full` | `rounded-full` | **9999px** | status-tag、药丸形元素 |

**对齐动作**：7px → 8px、10px → 12px、999px → 9999px。

### 2.4 间距体系

| Token | Tailwind | 值 | 用途 |
|-------|----------|-----|------|
| `--space-1` | `gap-1 / p-1` | 4px | 图标与文字间距 |
| `--space-2` | `gap-2 / p-2` | 8px | 按钮组、标签间距 |
| `--space-3` | `gap-3 / p-3` | 12px | 卡片内部、表格单元格 padding |
| `--space-4` | `gap-4 / p-4` | 16px | 卡片 padding、detail-grid gap |
| `--space-6` | `gap-6 / p-6` | 24px | 页面内容区 padding |
| `--space-8` | `gap-8 / p-8` | 32px | 页面外层 padding |

### 2.5 字体

```css
body {
  font-family: "IBM Plex Sans", -apple-system, BlinkMacSystemFont, "Segoe UI",
               "PingFang SC", "Microsoft YaHei", sans-serif;
}

--font-mono: "SF Mono", "Menlo", "IBM Plex Mono", monospace;
```

### 2.6 动效 Token

```css
:root {
  --transition-fast: 140ms ease;
  --transition-normal: 200ms ease;
  --transition-slow: 300ms ease;
}
```

### 2.7 阴影 Token

```css
:root {
  --shadow-sm: 0 1px 2px rgba(15, 23, 42, 0.04);
  --shadow-md: 0 4px 6px -1px rgba(15, 23, 42, 0.08);
  --shadow-lg: 0 10px 15px -3px rgba(15, 23, 42, 0.1);
  --shadow-drawer: -20px 0 60px rgba(15, 23, 42, 0.18);
}
```

---

## 三、全局 CSS 类 → Tailwind 迁移映射

main.css 中成熟的全局 CSS 类，逐步迁移为 Tailwind utility 组合：

### 3.1 按钮（`.btn` → Tailwind）

| 旧全局类 | Tailwind utility 组合 |
|---------|---------------------|
| `.btn` | `inline-flex items-center justify-center gap-1.5 px-3 min-h-[32px] text-xs font-semibold rounded-lg border border-ink-200 cursor-pointer whitespace-nowrap transition-all` |
| `.btn-primary` | `bg-accent-600 border-accent-600 text-white hover:bg-accent-700` |
| `.btn-secondary` | `bg-white text-ink-700 hover:bg-ink-50 hover:border-ink-300` |
| `.btn-danger` | `bg-danger-700 border-danger-700 text-white` |
| `.btn-ghost` | `bg-ink-50 text-ink-700` |
| `.btn-sm` | `min-h-[28px] px-2.5` |
| `.btn:disabled` | `opacity-48 cursor-not-allowed` |

### 3.2 表格（`.data-table` → Tailwind）

| 旧全局类 | Tailwind utility 组合 |
|---------|---------------------|
| `.data-table` | `w-full min-w-[760px] border-collapse` |
| `.data-table th` | `bg-ink-50 text-ink-500 text-[11px] font-semibold uppercase tracking-wider px-[14px] py-2.5 text-left align-middle border-b border-ink-100` |
| `.data-table td` | `text-[13px] text-ink-700 px-[14px] py-2.5 text-left align-middle border-b border-ink-100` |
| `.data-table--interactive tbody tr` | `cursor-pointer transition-colors hover:bg-ink-50` |

### 3.3 统计卡片（`.summary-card` → Tailwind）

| 旧全局类 | Tailwind utility 组合 |
|---------|---------------------|
| `.summary-card` | `relative bg-surface-0 border border-ink-200 rounded-lg shadow-sm p-4 min-h-[86px] overflow-hidden` |
| `.summary-card::before` | `absolute inset-x-0 top-0 h-[3px]` + 颜色变体 |
| `.summary-card--accent::before` | `bg-accent-600` |
| `.summary-card--warning::before` | `bg-warning-500` |
| `.summary-card--danger::before` | `bg-danger-500` |
| `.summary-card--success::before` | `bg-success-500` |

### 3.4 状态标签（`.status-tag` → Tailwind）

| 旧全局类 | Tailwind utility 组合 |
|---------|---------------------|
| `.status-tag` | `inline-flex items-center gap-[5px] px-[9px] py-[3px] rounded-full text-[11px] font-semibold whitespace-nowrap leading-[1.35]` |
| `.status-tag::before` | `w-[5px] h-[5px] rounded-full` + 颜色变体 |
| `.status-tag--success` | `bg-success-50 text-success-700 before:bg-success-500` |
| `.status-tag--warning` | `bg-warning-50 text-warning-700 before:bg-warning-500` |
| `.status-tag--danger` | `bg-danger-50 text-danger-700 before:bg-danger-500` |
| `.status-tag--neutral` | `bg-ink-500/10 text-ink-700 before:bg-ink-500` |

### 3.5 页面标题（`.page-header` → Tailwind）

| 旧全局类 | Tailwind utility 组合 |
|---------|---------------------|
| `.page-header` | `flex items-start justify-between gap-3 flex-wrap` |
| `.page-eyebrow` | `text-[11px] font-semibold uppercase tracking-wider text-ink-500 mb-1` |
| `.page-title` | `text-[20px] font-medium text-ink-950 leading-tight` |
| `.page-subtitle` | `text-[13px] text-ink-500 mt-[5px]` |

### 3.6 过滤器栏（`.filter-bar` → Tailwind）

| 旧全局类 | Tailwind utility 组合 |
|---------|---------------------|
| `.filter-bar` | `grid gap-2.5 p-[11px] bg-surface-0 border border-ink-200 rounded-lg shadow-sm` |
| `.filter-bar label` | `grid gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-ink-600` |
| `.filter-bar input, .filter-bar select` | `bg-white border border-ink-200 rounded-md text-[13px] text-ink-800 px-2.5 min-h-[34px]` |

### 3.7 抽屉（`.drawer-*` → Tailwind）

| 旧全局类 | Tailwind utility 组合 |
|---------|---------------------|
| `.drawer-backdrop` | `fixed inset-0 bg-ink-950/24 z-[900]` |
| `.outbox-drawer` | `grid grid-rows-[auto_1fr] h-screen ml-auto max-w-[min(640px,calc(100vw-32px))] bg-white border-l border-ink-200 shadow-drawer` |
| `.drawer-header` | `flex items-start justify-between gap-3 p-4 border-b border-ink-100` |
| `.drawer-body` | `grid gap-4 overflow-y-auto p-4` |

---

## 四、文件结构规划

参考 Art Design Pro v3.0 的分层样式架构：

```
src/
├── styles/
│   ├── core/
│   │   ├── tokens.css          # :root CSS 变量（颜色、字号、圆角、间距、阴影、动效）
│   │   ├── tailwind.css        # @import 'tailwindcss' + @theme 映射 + @utility
│   │   ├── dark.css            # .dark 暗色模式 CSS 变量（待 Phase 3 实现）
│   │   └── reset.css           # 全局重置（从 main.css 提取）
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

> 组件直接使用 Tailwind utility 组合样式，不额外封装自定义组件库。

---

## 五、实施路线图

### Phase 1: 引入 Tailwind + 建立 Token 层（1-2 迭代）

| # | 任务 | 说明 |
|---|------|------|
| 1.1 | **安装 Tailwind CSS v4** | 添加 `tailwindcss` 依赖，配置 `@theme` 映射现有 CSS 变量 |
| 1.2 | **创建 tokens.css** | 从 main.css 提取 :root 变量到 `styles/core/tokens.css` |
| 1.3 | **创建 tailwind.css** | `@import 'tailwindcss'` + `@theme` + 自定义 `@utility` |
| 1.4 | **更新 CLAUDE.md** | 修正字体、字号、圆角为实际值，删除不存在的 Tailwind Token 引用 |
| 1.5 | **统一字号和圆角** | 13px→14px、20/22px→18px、7px→8px、10px→12px |

### Phase 2: 按钮 + 标签迁移（1-2 迭代）

| # | 任务 | 说明 |
|---|------|------|
| 2.1 | **迁移按钮样式** | `.btn` 全局类 → Tailwind utility，逐页替换 |
| 2.2 | **迁移状态标签** | `.status-tag` / `.priority-tag` / `.type-tag` → Tailwind utility |
| 2.3 | **迁移统计卡片** | `.summary-card` → Tailwind utility |
| 2.4 | **删除 .btn 全局 CSS** | main.css 精简 |

### Phase 3: 表格 + 过滤器迁移（2 迭代）

| # | 任务 | 说明 |
|---|------|------|
| 3.1 | **迁移表格样式** | `.data-table` → Tailwind utility |
| 3.2 | **迁移过滤器样式** | `.filter-bar` → Tailwind utility |
| 3.3 | **迁移页面布局类** | `.page-header` / `.workbench-panel` / `.detail-grid` / `.drawer-*` → Tailwind utility |
| 3.4 | **main.css 精简** | 仅保留 :root 变量 + reset + 过渡期必要全局类 |

### Phase 4: 角色定制化（3-4 迭代，中期）

| # | 任务 | 说明 |
|---|------|------|
| 4.1 | **Operations Dashboard** | 操作型首页：实时队列计数、待处理工单 |
| 4.2 | **Risk Dashboard** | 分析型首页：风险评分分布、告警趋势 |
| 4.3 | **Compliance Dashboard** | 分析型首页：Travel Rule 审核队列 |
| 4.4 | **状态流转可视化** | 审批链路组件 |

### Phase 5: 高级特性（长期）

| # | 任务 | 说明 |
|---|------|------|
| 5.1 | **Dark Mode** | 参考 Art Design Pro 的 `:root` + `.dark` 双值变量体系 |
| 5.2 | **实时数据面板** | KYT/KYA 风险评分实时面板 |
| 5.3 | **审计追踪 UI** | 操作时间线、审批链可视化 |

---

## 六、研究报告结论对照

| 研究报告结论 | 本方案对应 |
|-------------|-----------|
| 项目未安装 Tailwind CSS | §1.1 当前状态 |
| CLAUDE.md 与 main.css 脱节 | Phase 1.4 更新 CLAUDE.md |
| 全局 CSS 类成熟但无约束 | §3 迁移映射表 |
| Art Design Pro v3.0 设计系统参考 | §1.3 + 附录 B |
| Adapt 策略 — 不推倒重来 | §2.1 保留所有现有 CSS 变量 |
| Enterprise Fintech Professional 风格 | §2.1 品牌色 + §2.5 IBM Plex Sans |
| 角色级 Dashboard 缺失 | Phase 4 |
| Dark Mode / 实时可视化 / 审计追踪 | Phase 5 |