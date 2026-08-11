---
title: Cregis Custody Admin UI 重构 - 详细实现方案
created: 2026-08-03
based_on: PRD prd-custody-admin-2026-08-03
status: final
---

# 实现方案: Cregis Custody Admin UI 重构优化

## 0. 前置发现与风险

### 0.1 代码库实际状态（与 CLAUDE.md 的差异）

| 维度 | CLAUDE.md 声称 | 实际状态 |
|------|---------------|---------|
| Tailwind CSS | 已安装，使用 Token | **未安装**，无 tailwindcss/postcss/autoprefixer |
| src/v2/ 目录 | 存在新版组件 | **不存在** |
| src/assets/base.css | 存在 | **不存在** |
| 字体 | udun-text | IBM Plex Sans (Google Fonts) |
| 品牌色 `--brand-*` | 已定义 | **未定义**，但 HomePage.css 和 SystemMonitorServiceJobStatusPage.css 引用了 `var(--brand-600)` |

### 0.2 额外样式来源

项目存在两套外部样式系统（位于 `assets/` 目录，不在 `src/` 下）：

| 文件 | 行数 | 内容 |
|------|------|------|
| `assets/admin-app.css` | 3931 行 | 旧版 admin 应用样式，含 `.form-input`/`.form-select`/`.stage-pill`/`.priority-pill`/`.panel-head`/`.summary-stats`/`.table-shell`/`.pagination-bar` 等 |
| `assets/admin-prototype-base.css` | 703 行 | 原型基础样式，含 `.form-input`/`.form-select`/`.summary-label`/`.summary-value` 等 |
| `assets/admin-app.js` | 132KB | 旧版应用 JS（未在 `src/main.ts` 中引用，可能是历史遗留） |

**重要**: 本次重构**不修改** `assets/` 目录下的文件。这些是历史遗留的旧版样式系统，在当前 Vue 3 应用中是否被加载需在 Phase 1 验证。如果 `index.html` 中引用了这些文件，需要确认迁移过程中不会破坏旧版功能。

### 0.3 样式使用统计

- **38 个 `.vue` 页面**使用了全局 CSS 类（`btn`/`data-table`/`filter-bar`/`summary-card`/`status-tag`/`page-header`/`workbench-panel`/`drawer-*` 等）
- **588 处**全局 CSS 类引用分布在所有页面中
- **4 个页面级 CSS 文件**：`HomePage.css`(170行)、`SidebarNav.css`(147行)、`SystemMonitorOverviewContent.css`(172行)、`SystemMonitorServiceJobStatusPage.css`(200行)
- **HomePage.css 与 main.css 存在冲突**：`.btn` 在两者中定义了不同的样式（border/radius/padding/font-size）

### 0.4 发现的 Bug

1. **`--brand-600` 未定义**：`HomePage.css` 和 `SystemMonitorServiceJobStatusPage.css` 引用了 `var(--brand-600)` 但 `:root` 中未定义此变量
2. **HomePage.css 按钮样式冲突**：与 main.css 中的 `.btn` 定义不一致

---

## 1. Phase 1: Tailwind CSS v4 引入 + Token 层 (第 1-2 天)

### 1.1 安装依赖

```bash
npm install tailwindcss @tailwindcss/vite --save-dev
```

### 1.2 配置 Vite 插件

修改 `vite.config.ts`：

```typescript
// vite.config.ts
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import tailwindcss from '@tailwindcss/vite'  // 新增

export default defineConfig({
  plugins: [
    vue(),
    tailwindcss(),  // 新增：必须在 vue() 之后
  ],
  // ... 其余配置不变
})
```

### 1.3 创建样式文件

#### 文件 1: `src/styles/core/tokens.css`

从 `main.css` 的 `:root` 块（第 32-67 行）提取 CSS 变量，**原样保留**所有现有变量值，新增 `--brand-*` 变量：

```css
/* ═══════════════════════════════════════════
   Design Tokens — 唯一样式真源
   从 main.css :root 提取 + 新增 brand 色系
   ═══════════════════════════════════════════ */

:root {
  /* Layout */
  --sidebar-width: 240px;
  --topbar-height: 48px;

  /* Typography */
  --font-mono: "SF Mono", "Menlo", "IBM Plex Mono", monospace;

  /* Surfaces */
  --surface-0: #ffffff;
  --surface-1: #f8fafc;

  /* Ink (neutral grays) — 9 级 */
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

  /* Accent (blue) — 5 级 */
  --accent-50: #eff6ff;
  --accent-100: #dbeafe;
  --accent-500: #3b82f6;
  --accent-600: #2563eb;
  --accent-700: #1d4ed8;

  /* Brand (Cregis green) — 新增，修复 --brand-600 未定义 bug */
  --brand-50: #ecfdf5;
  --brand-100: #d1fae5;
  --brand-500: #00BE78;
  --brand-600: #059669;
  --brand-700: #047857;

  /* Success (green) */
  --success-50: #f0fdf4;
  --success-100: rgba(21, 128, 61, 0.1);
  --success-500: #22c55e;
  --success-700: #15803d;

  /* Warning (amber) */
  --warning-50: #fffbeb;
  --warning-100: rgba(180, 83, 9, 0.1);
  --warning-500: #f59e0b;
  --warning-700: #b45309;

  /* Danger (red) */
  --danger-50: #fef2f2;
  --danger-100: rgba(185, 28, 28, 0.08);
  --danger-500: #ef4444;
  --danger-700: #b91c1c;

  /* Shadows */
  --shadow-sm: 0 1px 2px rgba(15, 23, 42, 0.04);

  /* Transitions */
  --transition-fast: 140ms ease;
}
```

#### 文件 2: `src/styles/core/tailwind.css`

```css
/* ═══════════════════════════════════════════
   Tailwind v4 — @theme Token 映射
   将 tokens.css 的 CSS 变量映射为 Tailwind utility
   ═══════════════════════════════════════════ */

@import "tailwindcss";

/* ── 颜色映射 ── */
@theme {
  /* Surface */
  --color-surface-0: var(--surface-0);
  --color-surface-1: var(--surface-1);

  /* Ink (neutral grays) */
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

  /* Accent (blue) */
  --color-accent-50: var(--accent-50);
  --color-accent-100: var(--accent-100);
  --color-accent-500: var(--accent-500);
  --color-accent-600: var(--accent-600);
  --color-accent-700: var(--accent-700);

  /* Brand (Cregis green) */
  --color-brand-50: var(--brand-50);
  --color-brand-100: var(--brand-100);
  --color-brand-500: var(--brand-500);
  --color-brand-600: var(--brand-600);
  --color-brand-700: var(--brand-700);

  /* Success */
  --color-success-50: var(--success-50);
  --color-success-500: var(--success-500);
  --color-success-700: var(--success-700);

  /* Warning */
  --color-warning-50: var(--warning-50);
  --color-warning-500: var(--warning-500);
  --color-warning-700: var(--warning-700);

  /* Danger */
  --color-danger-50: var(--danger-50);
  --color-danger-500: var(--danger-500);
  --color-danger-700: var(--danger-700);
}
```

#### 文件 3: 更新 `src/styles/main.css`

在文件**顶部**添加 import，原有内容保持不变（过渡期共存）：

```css
/* ═══════════════════════════════════════════
   样式入口 — 过渡期：Tailwind + 全局类共存
   全局 CSS 类在 Phase 2-3 逐步精简
   ═══════════════════════════════════════════ */

@import './core/tokens.css';
@import './core/tailwind.css';

/* ═══ 以下为原有 main.css 全部内容（保持不变） ═══ */

* {
  box-sizing: border-box;
}
/* ... (原有 1033 行保持不变) ... */
```

### 1.4 修正 CLAUDE.md

更新项目根目录和 `docs/cregis-custody-new/frontend/admin/CLAUDE.md` 中的以下内容：

```markdown
# 修正前 → 修正后

## 字体
- udun-text → IBM Plex Sans

## 字号
- 仅 18/14/12/11px 四种 → 11/12/14/18/22px 五种（--text-tag/caption/body/heading/stat）

## 圆角
- 仅 6/12/16/9999px 四种 → 4/6/8/12/9999px 五种

## 样式方案
- "使用 Tailwind Token (text-brand, bg-danger)" → "使用 CSS 变量体系（--ink-* / --accent-* / --brand-* / --success-* / --warning-* / --danger-*），Tailwind v4 @theme 映射为 utility class"
```

### 1.5 统一非标字号和圆角

在 `main.css` 中搜索替换以下非标值：

| 搜索 | 替换为 | 影响范围 |
|------|--------|---------|
| `font-size: 13px` | `font-size: 14px` | 正文、表格数据、表单标签（~30 处） |
| `font-size: 20px` | `font-size: 18px` | `.page-title`（1 处） |
| `font-size: 24px` | `font-size: 22px` | `.summary-card__value`, `.summary-card > strong`（2 处） |
| `border-radius: 7px` | `border-radius: 8px` | `.btn`, `.drawer-close`（2 处） |
| `border-radius: 10px` | `border-radius: 12px` | `.workbench-page--queue .table-wrap`（1 处） |
| `border-radius: 999px` | `border-radius: 9999px` | `.tab-count`, `.status-tag`, `.priority-tag` 等（~5 处） |

**注意**：`assets/admin-app.css` 和 `assets/admin-prototype-base.css` 中也有 `13px`/`20px` 等值，但本次**不修改** `assets/` 目录。

### 1.6 修复 `--brand-600` 未定义 Bug

`tokens.css` 中已定义 `--brand-600: #059669`，修复 `HomePage.css` 和 `SystemMonitorServiceJobStatusPage.css` 中的引用。

### Phase 1 验证清单

```bash
# 1. 依赖安装成功
ls node_modules/tailwindcss/package.json  # 存在

# 2. 开发服务器正常启动
npm run dev  # 无报错，页面可访问

# 3. Tailwind utility 在 DOM 中生效
# 浏览器 DevTools 检查：任意元素添加 class="bg-ink-50" 应生效

# 4. 构建成功
npm run build  # 无 CSS 引用错误

# 5. 单元测试通过
npm run test  # 全部通过

# 6. 原有全局 CSS 类继续生效
# 肉眼检查：按钮、表格、标签样式与重构前一致
```

---

## 2. Phase 2: 按钮 + 标签 + 卡片迁移 (第 2-3 天)

### 2.1 执行策略：按文件逐页替换

使用以下 Shell 命令找到所有引用目标全局 CSS 类的文件：

```bash
# 找到所有使用 .btn 的文件
grep -rn '\bbtn\b' src/pages/ src/components/ src/layouts/ --include="*.vue" | grep -v 'btn-' | grep 'class=' | cut -d: -f1 | sort -u

# 找到所有使用 .status-tag / .priority-tag / .type-tag 等的文件
grep -rn 'status-tag\|priority-tag\|type-tag\|urgency-tag\|sla-tag' src/ --include="*.vue" | cut -d: -f1 | sort -u

# 找到所有使用 .summary-card 的文件
grep -rn 'summary-card' src/ --include="*.vue" | cut -d: -f1 | sort -u
```

### 2.2 按钮迁移 (FR-7)

#### 迁移映射表

**基础 `.btn` →**:
```
inline-flex items-center justify-center gap-1.5 px-3 min-h-[32px]
text-xs font-semibold rounded-lg border border-ink-200
cursor-pointer whitespace-nowrap transition-all
```

**变体：**
| 旧类 | 追加 Tailwind class |
|------|-------------------|
| `.btn-primary` | `bg-accent-600 border-accent-600 text-white hover:bg-accent-700` |
| `.btn-secondary` | `bg-white text-ink-700 hover:bg-ink-50 hover:border-ink-300` |
| `.btn-danger` | `bg-danger-700 border-danger-700 text-white hover:bg-danger-700` |
| `.btn-ghost` | `bg-ink-50 text-ink-700` |
| `.btn-sm` | `min-h-[28px] px-2.5` |
| `:disabled` | `opacity-48 cursor-not-allowed` |

#### 替换示例

**替换前:**
```html
<button class="btn btn-primary">Submit</button>
<button class="btn btn-secondary btn-sm">Cancel</button>
<button class="btn btn-danger" disabled>Delete</button>
```

**替换后:**
```html
<button class="inline-flex items-center justify-center gap-1.5 px-3 min-h-[32px] text-xs font-semibold rounded-lg border cursor-pointer whitespace-nowrap transition-all bg-accent-600 border-accent-600 text-white hover:bg-accent-700">Submit</button>

<button class="inline-flex items-center justify-center gap-1.5 px-2.5 min-h-[28px] text-xs font-semibold rounded-lg border cursor-pointer whitespace-nowrap transition-all bg-white text-ink-700 hover:bg-ink-50 hover:border-ink-300">Cancel</button>

<button class="inline-flex items-center justify-center gap-1.5 px-3 min-h-[32px] text-xs font-semibold rounded-lg border cursor-pointer whitespace-nowrap transition-all bg-danger-700 border-danger-700 text-white opacity-48 cursor-not-allowed" disabled>Delete</button>
```

**注意**: 替换后的 class 字符串非常长。**建议策略**：先不要在 Phase 2 定义 `@utility`，而是在 Phase 2 完成后评估是否需要提取为自定义 utility（如 `.btn` → `@utility btn`），避免过早抽象。

#### 特殊处理: HomePage.css 中的按钮冲突

`src/pages/operations/HomePage.css` 中重新定义了 `.btn`（`border: none; border-radius: 8px; padding: 9px 18px; font-size: 13px`）。迁移时需要：
1. 将 HomePage 中的按钮改为 Tailwind utility
2. 从 `HomePage.css` 中删除 `.btn` 相关样式
3. 同时修复 `var(--brand-600)` 引用

### 2.3 状态标签迁移 (FR-8)

#### 迁移映射表

**基础 `.status-tag` →**:
```
inline-flex items-center gap-[5px] px-[9px] py-[3px]
rounded-full text-[11px] font-semibold whitespace-nowrap leading-[1.35]
```

**`::before` 伪元素 →** 需要内联 `<span>` 替代：
```html
<!-- 替换前 -->
<span class="status-tag status-tag--success">Active</span>

<!-- 替换后 -->
<span class="inline-flex items-center gap-[5px] px-[9px] py-[3px] rounded-full text-[11px] font-semibold whitespace-nowrap leading-[1.35] bg-success-50 text-success-700">
  <span class="w-[5px] h-[5px] rounded-full bg-success-500"></span>
  Active
</span>
```

**变体：**
| 旧类 | 追加 Tailwind class |
|------|-------------------|
| `.status-tag--success` | `bg-success-50 text-success-700` + dot: `bg-success-500` |
| `.status-tag--warning` | `bg-warning-50 text-warning-700` + dot: `bg-warning-500` |
| `.status-tag--danger` | `bg-danger-50 text-danger-700` + dot: `bg-danger-500` |
| `.status-tag--neutral` | `bg-ink-500/10 text-ink-700` + dot: `bg-ink-500` |

**优先级标签 (`.priority-tag`) →** 同理替换，保留 `rounded-sm`（4px）：
| 旧类 | 追加 Tailwind class |
|------|-------------------|
| `.priority-tag` | `rounded-sm` 替换 `rounded-full` |
| `.priority-tag--p0` | `bg-danger-50 text-danger-700` |
| `.priority-tag--p1` | `bg-warning-50 text-warning-700` |
| `.priority-tag--p2` | `bg-ink-100 text-ink-600` |

### 2.4 统计卡片迁移 (FR-9)

#### 迁移映射表

**基础 `.summary-card` →**:
```
relative bg-surface-0 border border-ink-200 rounded-lg shadow-sm p-4 min-h-[86px] overflow-hidden
```

**顶部色条（`::before` 伪元素）→** 需要内联 `<div>` 替代：
```html
<!-- 替换前 -->
<div class="summary-card summary-card--accent">
  <span class="summary-card__label">Total</span>
  <strong>1,234</strong>
</div>

<!-- 替换后 -->
<div class="relative bg-surface-0 border border-ink-200 rounded-lg shadow-sm p-4 min-h-[86px] overflow-hidden">
  <div class="absolute inset-x-0 top-0 h-[3px] bg-accent-600"></div>
  <span class="text-xs text-ink-500">Total</span>
  <strong class="text-[22px] font-semibold text-ink-950">1,234</strong>
</div>
```

**变体：**
| 旧类 | 顶部色条颜色 |
|------|-----------|
| `.summary-card--accent` | `bg-accent-600` |
| `.summary-card--warning` | `bg-warning-500` |
| `.summary-card--danger` | `bg-danger-500` |
| `.summary-card--success` | `bg-success-500` |

### 2.5 删除全局 CSS (FR-10)

在 `main.css` 中删除以下选择器块：
- `.btn` / `.btn-primary` / `.btn-danger` / `.btn-secondary` / `.btn-ghost` / `.btn-sm` / `.btn:disabled`（第 141-216 行）
- `.status-tag` / `.status-tag--success/warning/danger/neutral`（第 582-620 行）
- `.priority-tag` / `.priority-tag--p0/p1/p2`（第 622-650 行）
- `.type-tag` / `.urgency-tag` / `.urgency-tag--critical/high/medium/low`（第 652-668 行）
- `.sla-tag` / `.sla-tag--danger/warning/ok/none`（第 670-678 行）
- `.summary-card` / `.summary-card--accent/warning/danger/success` / `.summary-card__label` / `.summary-card__value`（第 218-270 行 + 第 340-356 行）
- `.summary-strip`（第 218-225 行）

**同时删除 HomePage.css 中的冲突样式**:
- `.btn`, `.btn-primary`, `.btn-secondary` 的覆盖定义

### Phase 2 验证清单

```bash
# 1. 无残留引用
grep -rn '\bbtn\b' src/ --include="*.vue" | grep -v 'btn-'
# 应返回空（除 main.css 中可能暂留的定义）

# 2. 构建成功
npm run build

# 3. 单元测试通过
npm run test

# 4. 肉眼抽查 5 个核心页面
# - MerchantListPage（列表 + 按钮 + 过滤器 + 状态标签）
# - RiskQueuePage（队列 + 标签 + 按钮）
# - TicketQueuePage（工单 + 优先级标签）
# - HomePage（统计卡片 + 按钮）
# - ComplianceQueuePage（合规队列 + 标签）
```

---

## 3. Phase 3: 表格 + 过滤器 + 布局迁移 (第 3-5 天)

### 3.1 表格迁移 (FR-11)

#### 迁移映射表

| 旧全局类 | Tailwind utility |
|---------|-----------------|
| `.data-table` | `w-full min-w-[760px] border-collapse` |
| `.data-table th` | `bg-ink-50 text-ink-500 text-[11px] font-semibold uppercase tracking-wider px-[14px] py-2.5 text-left align-middle border-b border-ink-100` |
| `.data-table td` | `text-sm text-ink-700 px-[14px] py-2.5 text-left align-middle border-b border-ink-100` |
| `.data-table--interactive tbody tr` | `cursor-pointer transition-colors hover:bg-ink-50` |

**注意**: `text-[13px]` → `text-sm`（14px），这是 FR-4 的字号统一的一部分。

#### 替换示例

```html
<!-- 替换前 -->
<table class="data-table data-table--interactive">
  <thead>
    <tr><th>Name</th><th>Status</th></tr>
  </thead>
  <tbody>
    <tr><td>...</td><td>...</td></tr>
  </tbody>
</table>

<!-- 替换后 -->
<table class="w-full min-w-[760px] border-collapse">
  <thead>
    <tr>
      <th class="bg-ink-50 text-ink-500 text-[11px] font-semibold uppercase tracking-wider px-[14px] py-2.5 text-left align-middle border-b border-ink-100">Name</th>
      <th class="bg-ink-50 text-ink-500 text-[11px] font-semibold uppercase tracking-wider px-[14px] py-2.5 text-left align-middle border-b border-ink-100">Status</th>
    </tr>
  </thead>
  <tbody>
    <tr class="cursor-pointer transition-colors hover:bg-ink-50">
      <td class="text-sm text-ink-700 px-[14px] py-2.5 text-left align-middle border-b border-ink-100">...</td>
      <td class="text-sm text-ink-700 px-[14px] py-2.5 text-left align-middle border-b border-ink-100">...</td>
    </tr>
  </tbody>
</table>
```

### 3.2 过滤器栏迁移 (FR-12)

#### 迁移映射表

| 旧全局类 | Tailwind utility |
|---------|-----------------|
| `.filter-bar` | `grid gap-2.5 p-[11px] bg-surface-0 border border-ink-200 rounded-lg shadow-sm` |
| `.filter-bar label` | `grid gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-ink-600` |
| `.filter-bar input, .filter-bar select` | `bg-white border border-ink-200 rounded-md text-sm text-ink-800 px-2.5 min-h-[34px]` |

### 3.3 页面布局类迁移 (FR-13)

#### 迁移映射表

| 旧全局类 | Tailwind utility |
|---------|-----------------|
| `.page-header` | `flex items-start justify-between gap-3 flex-wrap` |
| `.page-eyebrow` | `text-[11px] font-semibold uppercase tracking-wider text-ink-500 mb-1` |
| `.page-title` | `text-lg font-medium text-ink-950 leading-tight` |
| `.page-subtitle` | `text-sm text-ink-500 mt-[5px]` |
| `.workbench-panel` | `bg-surface-0 border border-ink-200 rounded-lg shadow-sm overflow-hidden` |
| `.panel-header` | `flex items-center justify-between gap-3 px-4 py-3 border-b border-ink-100` |
| `.table-wrap` | `overflow-x-auto` |
| `.detail-grid` | `grid grid-cols-[repeat(auto-fill,minmax(280px,1fr))] gap-4` |
| `.detail-panel` | `bg-surface-0 border border-ink-200 rounded-lg shadow-sm p-4` |
| `.definition-grid` | `grid grid-cols-[120px_1fr] gap-x-4 gap-y-2.5` |

**注意**: `text-[20px]` → `text-lg`（18px），`text-[13px]` → `text-sm`（14px），这是 FR-4 的字号统一。

### 3.4 抽屉迁移 (FR-14)

#### 迁移映射表

| 旧全局类 | Tailwind utility |
|---------|-----------------|
| `.drawer-backdrop` | `fixed inset-0 bg-ink-950/24 z-[900]` |
| `.outbox-drawer` | `grid grid-rows-[auto_1fr] h-screen ml-auto max-w-[min(640px,calc(100vw-32px))] bg-white border-l border-ink-200 shadow-[_-20px_0_60px_rgba(15,23,42,0.18)]` |
| `.drawer-header` | `flex items-start justify-between gap-3 p-4 border-b border-ink-100` |
| `.drawer-body` | `grid gap-4 overflow-y-auto p-4` |

### 3.5 main.css 精简 (FR-15)

删除 main.css 中所有已迁移的全局 CSS 类定义，目标：从 ~1033 行减少到 < 300 行。

**保留内容**：
- `@import` 入口
- `:root` 变量定义（如果 tokens.css 已独立，可删除 main.css 中的重复定义）
- Reset 样式（`* { box-sizing }`, `body`, `a`, `button`, `:focus-visible`）
- 过渡期仍使用的少量全局类（`.page-tabs`、`.mono-link`、`.tk-id`、`.todo-list`、`.quick-actions-grid`、`.data-source-chip`、`.alert-panel`、`.timeline-row`、`.stacked-row` 等）
- 媒体查询 `@media (max-width: 960px)`

### Phase 3 验证清单

```bash
# 1. 无残留引用
grep -rn 'data-table\|filter-bar\|page-header\|workbench-panel\|panel-header\|table-wrap\|detail-grid\|detail-panel\|definition-grid\|drawer-backdrop\|drawer-header\|drawer-body\|outbox-drawer' src/ --include="*.vue"
# 应返回空

# 2. main.css 行数
wc -l src/styles/main.css
# 目标 < 300

# 3. 构建 + 测试
npm run build && npm run test

# 4. 全页面抽查（至少 10 个页面）
# 每个角色域选 2 个页面，检查表格/过滤器/抽屉/详情页
```

---

## 4. Phase 4: 角色级 Dashboard (第 4-6 天)

### 4.1 数据来源分析

基于现有 API 分析，各 Dashboard 的数据来源如下：

| Dashboard | 数据来源 API | 可用数据 |
|-----------|------------|---------|
| **Operations** (FR-16) | `fetchOperationsSummary()` (operations.ts) | `OperationsSummaryView`: onboarding pending/overdue/sla, tickets open/overdue/complaints, renewals, collaborations |
| | `fetchOperationsCustomerStatusChart()` | 商户状态分布 + 趋势 |
| | `fetchOperationsServicePulseChart()` | 服务脉搏 |
| | `fetchOpsHomeSurface()` | Ops 首页: summaryCards, todoList, quickActions, dataSourceStatus |
| **Risk** (FR-17) | `fetchRiskCases()` (risk.ts) | 风险案例列表（含 riskLevel） |
| | 现有风险 API 分页查询 | 按 riskLevel 聚合得到分布 |
| **Compliance** (FR-18) | `fetchComplianceCases()` (compliance.ts) | 合规案例列表（含 status） |
| | `fetchTravelRuleCases()` | Travel Rule 案例 |
| **Audit** (FR-19) | 操作日志 API | 需要确认是否有 `/api/v1/audit/logs` 类接口 |
| | `fetchTicketAuditEvents()` (tickets.ts) | 工单审计事件 |
| **System Admin** (FR-20) | `fetchSystemMonitor*()` (systemMonitor.ts) | 系统健康数据 |
| | `fetchEmployeeList()` (employeeAccess.ts) | 员工统计 |

### 4.2 页面文件结构

```
src/pages/
├── operations/
│   └── HomePage.vue              # 已是 Operations Dashboard（丰富化）
├── risk/
│   ├── RiskQueuePage.vue          # 现有风险队列
│   └── RiskDashboardPage.vue      # 新增：风险 Dashboard（FR-17）
├── compliance/
│   ├── ComplianceQueuePage.vue    # 现有合规队列
│   └── ComplianceDashboardPage.vue # 新增：合规 Dashboard（FR-18）
├── audit/
│   ├── PrototypePlaceholderPage.vue # 现有占位
│   └── AuditDashboardPage.vue     # 新增：审计 Dashboard（FR-19）
└── system/
    ├── SystemMonitorPage.vue       # 现有系统监控
    └── SystemAdminDashboardPage.vue # 新增：系统管理 Dashboard（FR-20）
```

### 4.3 Operations Dashboard 实现 (FR-16)

**文件**: `src/pages/operations/HomePage.vue`（改造现有文件）

**当前状态**: 已有 `useOperationsHome` composable 和部分 Dashboard 组件。需要：
1. 将现有 `.btn` / `.summary-card` 等全局类替换为 Tailwind utility（如 Phase 2-3 未覆盖）
2. 将 `HomePage.css` 中的样式迁移为 Tailwind utility
3. 修复 `--brand-600` 引用
4. 丰富 Dashboard 内容（增加工单计数、快捷入口）

**Template 结构**:
```html
<template>
  <div class="workbench-entry-page">
    <!-- KPI 卡片行 -->
    <div class="grid grid-cols-4 gap-4 mb-6">
      <div class="relative bg-surface-0 border border-ink-200 rounded-lg shadow-sm p-4 min-h-[86px] overflow-hidden">
        <div class="absolute inset-x-0 top-0 h-[3px] bg-accent-600"></div>
        <span class="text-xs text-ink-500">待处理入驻</span>
        <strong class="text-[22px] font-semibold text-ink-950">{{ summary.onboardingPending }}</strong>
      </div>
      <!-- 更多 KPI 卡片... -->
    </div>

    <!-- 图表 + 快捷操作 -->
    <div class="grid grid-cols-2 gap-4">
      <EChartStage :option="customerStatusChart" />
      <div class="quick-actions-grid"><!-- 快捷入口 --></div>
    </div>
  </div>
</template>
```

### 4.4 Risk Dashboard 实现 (FR-17)

**新增文件**: `src/pages/risk/RiskDashboardPage.vue`

**数据获取**: 新增 `src/features/risk/useRiskDashboard.ts` composable

```typescript
// src/features/risk/useRiskDashboard.ts
import { ref, computed } from 'vue'
import { fetchRiskCases } from '@/api/risk'
import type { RiskCaseSummary } from '@/api/risk'

export function useRiskDashboard() {
  const loading = ref(false)
  const recentCases = ref<RiskCaseSummary[]>([])
  const riskDistribution = ref<{ level: string; count: number }[]>([])

  async function load() {
    loading.value = true
    try {
      // 获取最近风险案例
      const result = await fetchRiskCases({ pageSize: 100 })
      recentCases.value = result.records

      // 按 riskLevel 聚合
      const distMap = new Map<string, number>()
      result.records.forEach(c => {
        const level = c.riskLevel || 'unknown'
        distMap.set(level, (distMap.get(level) || 0) + 1)
      })
      riskDistribution.value = Array.from(distMap.entries()).map(([level, count]) => ({
        level, count
      }))
    } finally {
      loading.value = false
    }
  }

  const distributionChartOption = computed(() => ({
    // ECharts 柱状图配置
    xAxis: { data: riskDistribution.value.map(d => d.level) },
    series: [{ data: riskDistribution.value.map(d => d.count), type: 'bar' }]
  }))

  return { loading, recentCases, riskDistribution, distributionChartOption, load }
}
```

**路由注册**:
```typescript
// src/router/index.ts
{
  path: '/risk/dashboard',
  name: 'risk-dashboard',
  component: () => import('@/pages/risk/RiskDashboardPage.vue'),
  meta: { requiresAuth: true, requiredEntryId: 'risk' }
}
```

### 4.5 Compliance Dashboard 实现 (FR-18)

**新增文件**: `src/pages/compliance/ComplianceDashboardPage.vue`

类似 Risk Dashboard 模式，复用 `fetchComplianceCases()` + `fetchTravelRuleCases()` API。

### 4.6 Audit Dashboard 实现 (FR-19)

**新增文件**: `src/pages/audit/AuditDashboardPage.vue`

数据来源：
- 操作日志：如果现有 API 不支持，使用 `fetchTicketAuditEvents()` 作为过渡方案
- 或从 `fetchOperationsSummary()` 中提取 `collaborationPendingCount` 等指标

### 4.7 System Admin Dashboard 实现 (FR-20)

**新增文件**: `src/pages/system/SystemAdminDashboardPage.vue`

数据来源：
- 系统健康：复用 `useSystemMonitorOverview()` (features/system-admin/system-monitor/)
- 员工统计：`fetchEmployeeList()` 聚合

### Phase 4 验证清单

```bash
# 1. 构建 + 测试
npm run build && npm run test

# 2. 各角色登录后看到对应 Dashboard
# Operations → /home → Operations Dashboard
# Risk → /risk/dashboard → Risk Dashboard
# Compliance → /compliance/dashboard → Compliance Dashboard
# Audit → /audit/dashboard → Audit Dashboard
# System Admin → /system/dashboard → System Admin Dashboard

# 3. Dashboard 数据正确性
# KPI 数字与对应列表页数据一致
# 图表数据与 API 返回一致

# 4. 快捷入口跳转正常
```

---

## 5. Phase 5: Dark Mode + 审计追踪 + 实时面板 (第 5-7 天)

### 5.1 Dark Mode (FR-21)

#### 文件: `src/styles/core/dark.css`

参考 Art Design Pro v3.0 的 `.dark` 变量体系：

```css
/* ═══════════════════════════════════════════
   Dark Mode — .dark class 驱动
   参考 Art Design Pro v3.0 灰阶反转 + 语义色降饱和
   ═══════════════════════════════════════════ */

.dark {
  /* Surfaces */
  --surface-0: #1a1a1f;
  --surface-1: #110f0f;

  /* Ink (反转灰阶) */
  --ink-50: #1a1a1f;
  --ink-100: #252530;
  --ink-200: #3a3a48;
  --ink-300: #555565;
  --ink-400: #777788;
  --ink-500: #9999aa;
  --ink-600: #bbbbcc;
  --ink-700: #e3e3e8;
  --ink-800: #f3f3f5;
  --ink-950: #f9fafb;

  /* Accent (降饱和) */
  --accent-50: rgba(59, 130, 246, 0.12);
  --accent-100: rgba(59, 130, 246, 0.18);
  --accent-500: #60a5fa;
  --accent-600: #3b82f6;
  --accent-700: #2563eb;

  /* Brand (降饱和) */
  --brand-50: rgba(0, 190, 120, 0.12);
  --brand-100: rgba(0, 190, 120, 0.18);
  --brand-500: #34d399;
  --brand-600: #00BE78;
  --brand-700: #059669;

  /* Semantic (降饱和) */
  --success-50: rgba(34, 197, 94, 0.12);
  --success-500: #4ade80;
  --success-700: #22c55e;
  --warning-50: rgba(245, 158, 11, 0.12);
  --warning-500: #fbbf24;
  --warning-700: #f59e0b;
  --danger-50: rgba(239, 68, 68, 0.12);
  --danger-500: #f87171;
  --danger-700: #ef4444;
}
```

#### Dark Mode 切换组件

在 `HeaderBar.vue` 的用户菜单中添加 Dark Mode 切换按钮：

```html
<button
  class="user-dropdown-item"
  type="button"
  @click="toggleDarkMode"
>
  {{ isDark ? 'Light Mode' : 'Dark Mode' }}
</button>
```

```typescript
// HeaderBar.vue <script setup> 中新增
import { ref, watchEffect } from 'vue'

const DARK_MODE_KEY = 'cregis-dark-mode'
const isDark = ref(loadDarkMode())

function loadDarkMode(): boolean {
  try {
    const stored = localStorage.getItem(DARK_MODE_KEY)
    if (stored !== null) return stored === 'true'
    return window.matchMedia('(prefers-color-scheme: dark)').matches
  } catch {
    return false
  }
}

function toggleDarkMode(): void {
  isDark.value = !isDark.value
  localStorage.setItem(DARK_MODE_KEY, String(isDark.value))
}

watchEffect(() => {
  document.documentElement.classList.toggle('dark', isDark.value)
})
```

#### Element Plus 暗色模式

Element Plus 2.x 支持暗色模式，通过在 `<html>` 上添加 `.dark` class 即可自动适配（Element Plus 组件使用 CSS 变量，与我们的 `.dark` 变量体系兼容）。

**注意**: 需要在 `index.html` 或 `main.ts` 中确保 Element Plus 的暗色模式 CSS 变量能正确覆盖。如果某些 Element Plus 组件颜色不匹配，可以通过 `el-dark.scss` 补充覆盖（参考 Art Design Pro 的 `el-dark.scss`）。

### 5.2 审计追踪时间线 (FR-22)

#### 组件: `src/components/common/AuditTimeline.vue`

```html
<template>
  <div class="grid gap-3">
    <div
      v-for="(event, index) in events"
      :key="index"
      class="timeline-row"
    >
      <span class="text-[11px] font-semibold text-ink-500 w-[120px] flex-shrink-0">
        {{ formatTime(event.timestamp) }}
      </span>
      <strong class="text-sm text-ink-800">{{ event.actor }}</strong>
      <p class="text-sm text-ink-600">{{ event.action }}</p>
      <span
        v-if="event.decision"
        class="inline-flex items-center gap-[5px] px-[9px] py-[3px] rounded-full text-[11px] font-semibold"
        :class="decisionClass(event.decision)"
      >
        <span class="w-[5px] h-[5px] rounded-full" :class="decisionDotClass(event.decision)"></span>
        {{ event.decision }}
      </span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { formatTime } from '@/utils/format'

interface AuditEvent {
  timestamp: string
  actor: string
  action: string
  decision?: string
  detail?: string
}

defineProps<{
  events: AuditEvent[]
}>()

function decisionClass(decision: string): string {
  switch (decision) {
    case 'approved': return 'bg-success-50 text-success-700'
    case 'rejected': return 'bg-danger-50 text-danger-700'
    default: return 'bg-ink-100 text-ink-600'
  }
}

function decisionDotClass(decision: string): string {
  switch (decision) {
    case 'approved': return 'bg-success-500'
    case 'rejected': return 'bg-danger-500'
    default: return 'bg-ink-500'
  }
}
</script>
```

**复用位置**:
- Audit Dashboard（FR-19）
- 商户详情页 (`MerchantDetailPage.vue`)
- 工单详情页 (`TicketDetailPage.vue`) — 已有 `fetchTicketAuditEvents()`

### 5.3 实时风险数据面板 (FR-23)

在 Risk Dashboard 中添加 30s 轮询：

```typescript
// src/features/risk/useRiskDashboard.ts 中新增
import { ref, onMounted, onUnmounted } from 'vue'

export function useRiskDashboard() {
  // ... 现有代码 ...

  let pollTimer: ReturnType<typeof setInterval> | null = null

  onMounted(() => {
    load()
    // 30s 轮询
    pollTimer = setInterval(() => {
      load()
    }, 30_000)
  })

  onUnmounted(() => {
    if (pollTimer) {
      clearInterval(pollTimer)
      pollTimer = null
    }
  })
}
```

### 5.4 审计报告导出 (FR-24)

在 Audit Dashboard 和操作日志页面添加 CSV 导出功能：

```typescript
// src/utils/exportCsv.ts
export function exportCsv(filename: string, headers: string[], rows: string[][]): void {
  const bom = '﻿'  // BOM for Excel Chinese support
  const headerLine = headers.join(',')
  const dataLines = rows.map(row => row.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(','))
  const csv = bom + [headerLine, ...dataLines].join('\n')

  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `${filename}.csv`
  link.click()
  URL.revokeObjectURL(url)
}
```

### Phase 5 验证清单

```bash
# 1. Dark Mode
# - 切换按钮在顶栏可见
# - 切换后所有颜色正确（无硬编码颜色导致的不可读）
# - 刷新后保持用户选择
# - ECharts 图表颜色适配
# - Element Plus 组件颜色适配

# 2. 审计追踪
# - AuditTimeline 组件在 Audit Dashboard 中正常渲染
# - 时间线按时间倒序排列
# - 审批状态标签颜色正确

# 3. 实时面板
# - Risk Dashboard 数据自动刷新（30s 内可见更新）
# - 刷新不引起页面闪烁或交互中断

# 4. 导出
# - 点击导出按钮生成 CSV 文件
# - CSV 文件包含正确的列和数据
# - 中文在 Excel 中正常显示（BOM）

# 5. 构建 + 测试
npm run build && npm run test
```

---

## 6. 完整文件修改清单

### Phase 1 新增文件
| 文件 | 说明 |
|------|------|
| `src/styles/core/tokens.css` | CSS 变量定义（从 main.css 提取 + 新增 brand 色系） |
| `src/styles/core/tailwind.css` | Tailwind v4 @theme 映射 |

### Phase 1 修改文件
| 文件 | 变更 |
|------|------|
| `package.json` | 新增 `tailwindcss` + `@tailwindcss/vite` 依赖 |
| `vite.config.ts` | 新增 `tailwindcss()` 插件 |
| `src/styles/main.css` | 顶部新增 `@import`，非标字号/圆角替换（~40 处） |
| `CLAUDE.md` | 修正字体、字号、圆角、样式方案描述 |
| `src/pages/operations/HomePage.css` | 修复 `--brand-600` 引用 |
| `src/pages/system/SystemMonitorServiceJobStatusPage.css` | 修复 `--brand-600` 引用 |

### Phase 2 修改文件（~30 个）
| 类别 | 文件数 | 变更 |
|------|--------|------|
| 所有使用 `.btn` 的页面 | ~20 | class 替换为 Tailwind utility |
| 所有使用 `.status-tag` / `.priority-tag` 等的页面 | ~15 | class 替换为 Tailwind utility |
| 所有使用 `.summary-card` 的页面 | ~5 | class 替换为 Tailwind utility |
| `src/styles/main.css` | 1 | 删除已迁移的全局 CSS 类（~200 行） |
| `src/pages/operations/HomePage.css` | 1 | 删除冲突的 `.btn` 定义 |

### Phase 3 修改文件（~30 个）
| 类别 | 文件数 | 变更 |
|------|--------|------|
| 所有使用 `.data-table` 的页面 | ~20 | class 替换为 Tailwind utility |
| 所有使用 `.filter-bar` 的页面 | ~15 | class 替换为 Tailwind utility |
| 所有使用 `.page-header` / `.workbench-panel` / `.drawer-*` 的页面 | ~25 | class 替换为 Tailwind utility |
| `src/styles/main.css` | 1 | 删除已迁移的全局 CSS 类（~500 行），精简到 < 300 行 |

### Phase 4 新增文件
| 文件 | 说明 |
|------|------|
| `src/pages/risk/RiskDashboardPage.vue` | 风险 Dashboard |
| `src/features/risk/useRiskDashboard.ts` | 风险 Dashboard composable |
| `src/pages/compliance/ComplianceDashboardPage.vue` | 合规 Dashboard |
| `src/features/compliance/useComplianceDashboard.ts` | 合规 Dashboard composable |
| `src/pages/audit/AuditDashboardPage.vue` | 审计 Dashboard |
| `src/pages/system/SystemAdminDashboardPage.vue` | 系统管理 Dashboard |

### Phase 4 修改文件
| 文件 | 变更 |
|------|------|
| `src/pages/operations/HomePage.vue` | 丰富化 Dashboard 内容 |
| `src/router/index.ts` | 新增 4 条 Dashboard 路由 |
| `src/components/shell/SidebarNav.vue` | 各角色域新增 Dashboard 入口 |

### Phase 5 新增文件
| 文件 | 说明 |
|------|------|
| `src/styles/core/dark.css` | 暗色模式 CSS 变量 |
| `src/components/common/AuditTimeline.vue` | 审计追踪时间线组件 |
| `src/utils/exportCsv.ts` | CSV 导出工具函数 |

### Phase 5 修改文件
| 文件 | 变更 |
|------|------|
| `src/styles/main.css` | `@import './core/dark.css'` |
| `src/components/shell/HeaderBar.vue` | 新增 Dark Mode 切换按钮 |
| `src/features/risk/useRiskDashboard.ts` | 新增 30s 轮询 |
| `src/pages/audit/AuditDashboardPage.vue` | 新增导出按钮 + AuditTimeline |
| `src/pages/system/SystemAdminDashboardPage.vue` | 如有操作日志，新增导出 |

---

## 7. 风险与注意事项

### 7.1 `assets/admin-app.css` 的处理

`assets/admin-app.css` (3931 行) 是旧版 admin 应用的样式。需要确认：
1. 是否在 `index.html` 中被 `<link>` 加载？
2. 是否与 `main.css` 有样式冲突？

**建议**: Phase 1 启动时先检查 `index.html` 的 `<link>` 标签。如果 `admin-app.css` 被加载，需要在迁移过程中评估其对全局 CSS 类的影响。

### 7.2 Tailwind Utility class 过长

Phase 2-3 的替换会使 HTML class 属性变得非常长（如按钮的 class 字符串 > 300 字符）。这是 Tailwind 的常见权衡。

**缓解措施**（Phase 3 完成后可选执行）：
- 在 `tailwind.css` 中定义 `@utility` 提取高频组合
- 例如：`@utility btn { inline-flex items-center justify-center ... }`
- 或在 Vue 组件中使用 `<style>` 的 `@apply` 指令（Tailwind v4 仍支持）

### 7.3 页面级 CSS 文件处理

| 文件 | 行数 | 处理策略 |
|------|------|---------|
| `HomePage.css` | 170 | Phase 2 迁移按钮冲突部分，Phase 3 全部迁移到 Tailwind utility 后删除 |
| `SidebarNav.css` | 147 | 保留（使用 CSS 变量，无冲突）或 Phase 3 迁移 |
| `SystemMonitorOverviewContent.css` | 172 | Phase 3 迁移到 Tailwind utility 后删除 |
| `SystemMonitorServiceJobStatusPage.css` | 200 | Phase 3 迁移到 Tailwind utility 后删除 |

### 7.4 删除文件的确认

以下文件在迁移完成后可以删除（需逐 Phase 确认）：
- Phase 2 后: `HomePage.css`（全部迁移后）
- Phase 3 后: `SystemMonitorOverviewContent.css`, `SystemMonitorServiceJobStatusPage.css`（全部迁移后）
- Phase 3 后: `SidebarNav.css`（如迁移到 Tailwind utility）

---

## 8. 每日执行计划

| 天 | 上午 | 下午 |
|----|------|------|
| **Day 1** | Phase 1.1-1.3: 安装依赖 + 创建 tokens.css/tailwind.css + 更新 main.css | Phase 1.4-1.6: 修正 CLAUDE.md + 统一字号圆角 + 修复 brand-600 bug |
| **Day 2** | Phase 2: 按钮迁移（~20 文件） | Phase 2: 标签迁移 + 统计卡片迁移（~15 文件） |
| **Day 3** | Phase 2 收尾: 删除全局 CSS + 验证 | Phase 3: 表格迁移（~20 文件） |
| **Day 4** | Phase 3: 过滤器 + 页面布局迁移（~20 文件） | Phase 3: 抽屉迁移 + main.css 精简 |
| **Day 5** | Phase 4: Operations/Risk Dashboard | Phase 4: Compliance/Audit Dashboard |
| **Day 6** | Phase 4: System Admin Dashboard + 路由注册 | Phase 5: Dark Mode CSS + HeaderBar 切换 |
| **Day 7** | Phase 5: 审计追踪组件 + 实时面板 + CSV 导出 | 全量验证 + Bug 修复 + 上线 |