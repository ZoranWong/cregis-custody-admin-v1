# 🔬 Cregis Custody Admin UI 深度研究报告

> 生成日期: 2026-07-31 | 研究方法: deep-research 工作流 (101 agents, 3.15M tokens)
>
> 研究范围: `/Users/wang/workspace/cregis-custody-manager/docs/cregis-custody-new` 下的内容

---

## 研究方法论

本次研究采用 **deep-research** 工作流，经过 5 个阶段、101 个代理协作完成：

| 阶段 | 内容 | 结果 |
|------|------|------|
| **Scope** | 分解为 5 个搜索角度 | 5 个互补维度 |
| **Search** | 5 路并行搜索 | 30 条搜索结果 |
| **Fetch** | 获取前 19 个来源 | 78 条原始声明 |
| **Verify** | 3 人投票对抗性验证 | 25 条进入验证 |
| **Synthesize** | 语义合并、排序 | **7 条高置信度结论** |

> 18 条声明被否决（≥2/3 反对票），确保结论经得起质疑。

---

## 一、项目背景与定位

### 1.1 Cregis 品牌定位 ✅ (High Confidence)

Cregis 是一个 **enterprise-grade、trust-first、compliance-forward** 的数字资产托管平台：

- **核心叙事**：零安全事件、9 年安全运营
- **安全架构**：MPC + HSM + KYT + Policy Engine
- **服务规模**：4000+ 企业客户、50+ 国家、$300B+ 交易额
- **目标客户**：银行、交易所、金融机构等受监管企业
- **品牌色**：`#00BE78`（绿色），传递安全感和信任感

> **UI 设计影响**：管理后台的视觉基调应为 **专业、安全、机构级**。颜色体系应传递信任感，信息架构应支持合规审计工作流。

**来源**：[cregis.com](https://www.cregis.com)、[cregis.com/about-us](https://www.cregis.com/about-us)

### 1.2 管理后台五大角色域

```
Operations → Risk → Compliance → Audit → System Admin
  运营管理     风险管理     合规管理      审计      系统管理
```

每个角色域有独立的队列、工作流和权限控制，当前通过 `authorizedEntryIds` 机制在路由层面隔离。

---

## 二、当前 UI 现状评估

### 2.1 技术栈实际状态 ✅ (High Confidence)

经 `package.json` 和项目文件验证：

| 维度 | 实际情况 |
|------|---------|
| **框架** | Vue 3.5 + TypeScript + Vite 6 |
| **依赖** | `element-plus` 2.14, `echarts` 5.5, `pinia` 3, `vue-router` 4 |
| **CSS 方案** | 手写 CSS 变量 + 全局类（`main.css` 1033 行），**未安装 Tailwind CSS** |
| **字体** | IBM Plex Sans（`main.css` 实际使用） |
| **布局** | 48px 深色顶栏 + 240px 白色侧边栏 + `#F1F5F9` 浅灰背景 |

**关键发现**：CLAUDE.md 中提到的 Tailwind Token（如 `text-brand`、`bg-danger`）在当前项目中不可用——项目未安装 `tailwindcss` 依赖，没有 `tailwind.config.*` 或 `postcss.config.*` 文件。

### 2.2 CSS 变量体系 ✅ (High Confidence)

`main.css` 建立了完整的 CSS 变量体系：

| 变量组 | 范围 | 用途 |
|--------|------|------|
| `--ink-*` | 50 ~ 950（7 级） | 中性灰文字色 |
| `--accent-*` | 50 ~ 700（5 级） | 强调色（蓝色系） |
| `--success-*` | 50 / 100 / 500 / 700 | 成功语义色 |
| `--warning-*` | 50 / 100 / 500 / 700 | 警告语义色 |
| `--danger-*` | 50 / 100 / 500 / 700 | 危险语义色 |
| `--surface-*` | 0 / 1 | 表面背景色 |
| `--shadow-*` | sm | 阴影层级 |

### 2.3 全局 CSS 类体系 ✅ (High Confidence)

`main.css` (1033行) 建立了一套成熟的全局 CSS 类模式：

| 全局类 | 覆盖场景 |
|--------|---------|
| `.btn` / `.btn-primary` / `.btn-secondary` / `.btn-danger` / `.btn-ghost` / `.btn-sm` | 所有按钮 |
| `.data-table` / `.data-table--interactive` | 所有表格 |
| `.filter-bar` / `.filter-bar--queue` / `.filter-bar--compact` | 所有过滤器 |
| `.summary-card` / `.summary-card--accent/warning/danger/success` | 统计卡片 |
| `.status-tag` / `.priority-tag` / `.type-tag` / `.urgency-tag` / `.sla-tag` | 所有标签 |
| `.page-header` / `.page-title` / `.page-eyebrow` / `.page-subtitle` | 页面标题区 |
| `.workbench-panel` / `.panel-header` / `.table-wrap` | 工作台面板 |
| `.detail-grid` / `.detail-panel` / `.definition-grid` | 详情页 |
| `.drawer-backdrop` / `.drawer-header` / `.drawer-body` | 抽屉面板 |
| `.page-tabs` / `.page-tab` | 页面标签切换 |

### 2.4 设计规范与代码实际的差异 ✅ (High Confidence)

CLAUDE.md 声明的设计约束与 `main.css` 实际实现存在多处不一致：

| 维度 | CLAUDE.md 声明 | main.css 实际 |
|------|---------------|---------------|
| **字体** | `udun-text` | `IBM Plex Sans` |
| **字号种类** | 仅 18/14/12/11px 四种 | 11/12/13/14/20/22/24px 七种 |
| **圆角种类** | 仅 6/12/16/9999px 四种 | 4/6/7/8/10/12/999px 七种 |
| **Tailwind** | 声称使用 Tailwind Token | 项目未安装 Tailwind CSS |

### 2.5 核心问题总结 ✅ (High Confidence)

1. **CLAUDE.md 与代码实际状态脱节** — 声明的字体、字号、圆角、Tailwind Token 均与实际不一致
2. **未安装 Tailwind CSS** — 项目依赖中无 `tailwindcss`，全局 CSS 类承载所有样式
3. **全局 CSS 类体系成熟但无设计系统约束** — 1033 行全局 CSS 覆盖了所有页面模式，但缺乏 Token 层和 utility 约束
4. **缺少角色级 Dashboard** — 15 个业务域 features 但无角色差异化首页

**来源**：`package.json`、`main.css`、`CLAUDE.md`、`AdminShellLayout.vue`、`SidebarNav.vue`

---

## 三、UI 设计风格推荐

### 3.1 总体路线：Adapt（适配） ✅ (Medium Confidence)

根据 Nielsen Norman Group 的设计系统实施策略：

```
Adopt (采用)        Adapt (适配) ← 推荐      Create (自建)
成本最低              性价比最高              成本最高
```

- ✅ 引入 **Tailwind CSS v4**，参考 **Art Design Pro v3.0** 的设计系统架构
- ✅ 将 main.css 的 CSS 变量体系映射为 Tailwind `@theme` Token
- ✅ 将成熟的全局 CSS 类逐步迁移为 Tailwind utility 组合
- ❌ 不推荐完全自建组件库 — 成本过高
- ❌ 不推荐保持纯手写 CSS — 缺乏约束，一致性难以保证

**来源**：[NNGroup Design Systems 101](https://www.nngroup.com/articles/design-systems-101/)、项目代码

### 3.2 设计原则框架 ✅ (High Confidence)

| 原则 | 含义 | Cregis 适配 |
|------|------|------------|
| **Consistency** 一致性 | 视觉、交互、流程三维统一 | 五角色域间的组件行为一致 |
| **Feedback** 反馈 | 操作状态即时可见 | 合规审核通过/驳回的状态流转 |
| **Efficiency** 效率 | 批量操作、智能默认值 | 风控批量处置、合规批量审核 |
| **Controllability** 可控性 | 高危操作有确认和可逆路径 | 冻结账户、资产划转需二次确认 |

**来源**：[Element Plus Design Guide](https://element-plus.org/en-US/guide/design)

### 3.3 推荐风格方向：Enterprise Fintech Professional

| 特征 | 描述 |
|------|------|
| **色调** | 品牌绿 `#00BE78` + 深蓝 `#0F172A` + 中性灰体系 |
| **布局** | 延续 Dark Header + Light Sidebar 经典结构 |
| **字体** | IBM Plex Sans（main.css 已验证），mono 场景用 SF Mono/IBM Plex Mono |
| **交互** | 减少动画炫技，强化操作确认、状态流转可视化 |
| **数据** | 实时风险评分、审批链路可视化、审计追踪时间线 |

---

## 四、Vue 3 管理后台模板参考

### 4.1 Art Design Pro v3.0 ✅ (Medium Confidence)

| 维度 | 详情 |
|------|------|
| **技术栈** | Vue 3 + Tailwind CSS v4 + TypeScript |
| **GitHub** | [github.com/Daymychen/art-design-pro](https://github.com/Daymychen/art-design-pro) |
| **Stars** | 5.7k+ |

**设计系统架构**（通过源代码验证）：

| 维度 | 实现 |
|------|------|
| **色彩空间** | OKLCH（`oklch(0.7 0.23 260)` 等），比 Hex/RGB 更感知均匀 |
| **语义色** | `--art-primary/secondary/error/info/success/warning/danger` 七色 |
| **灰阶** | 9 级灰阶，light 和 dark 各一套独立值 |
| **暗色模式** | `.dark` class 驱动，CSS 变量双值体系（`:root` + `.dark`） |
| **Tailwind 集成** | `@theme` 块映射 CSS 变量到 Tailwind token |
| **自定义 utility** | `flex-c/flex-b/flex-cc` 布局缩写、`tad-200/tad-300` 过渡时长、`rounded-custom-xs/sm` |
| **样式分层** | `styles/core/` 下 tailwind.css / el-light.scss / el-dark.scss / dark.scss / reset.scss / mixin.scss / app.scss 等 |

**对 Cregis 的参考价值**：
- Tailwind v4 架构模式可直接借鉴
- CSS 变量 → `@theme` 映射机制适合迁移 main.css 现有变量
- `.dark` class 双值变量体系适合未来暗色模式
- OKLCH 色彩空间可替代现有 Hex 变量

### 4.2 RuoYi-Vue3 ✅ (Medium Confidence)

| 维度 | 详情 |
|------|------|
| **技术栈** | Vue 3 + Vite + Element Plus + Pinia |
| **参考价值** | Element Plus 最佳实践、暗色模式实现 |
| **局限** | 业务域不匹配（通用 CRUD vs 合规托管） |

### 4.3 未通过验证的模板 ❌

以下模板在对抗性验证阶段被否决（≥2/3 反对票）：vue-pure-admin、Vue Vben Admin v5、Geeker-Admin、vue-admin-better、Soybean Admin

### 4.4 建议

> **不要直接采用任何通用模板。** 建议参考 Art Design Pro v3.0 的 Tailwind v4 设计系统架构，在 admin 现有 CSS 变量体系基础上引入 Tailwind CSS，将全局 CSS 类逐步迁移为 Tailwind utility 组合。

---

## 五、Web3/金融科技/合规领域设计趋势

### 5.1 已验证趋势 ✅ (Medium Confidence)

1. **Dashboard 极简主义** — 每个操作角色仅展示真正可操作的 KPI，区分战略型、分析型和操作型三种 Dashboard
2. **Dark Mode 支持** — 降低长时间监控场景的视觉疲劳
3. **实时风险可视化** — KYT/KYA 实时风险评分、交易图谱、异常检测即时呈现
4. **审计追踪透明度** — 操作可追溯性（谁在何时做了什么、审批链可视化）是合规硬需求
5. **Headless UI 架构** — 交互逻辑与视觉呈现解耦

**来源**：[Toptal Dashboard Best Practices](https://www.toptal.com/designers/ui/dashboard-design-best-practices)、[RuoYi-Vue3](https://github.com/yangzongzhuan/RuoYi-Vue3)、[cregis.com/kyt](https://www.cregis.com/kyt)

---

## 六、UI 优化设计方案建议

### 6.1 短期（1-2 个迭代）

| 优先级 | 任务 | 预期收益 |
|--------|------|---------|
| P0 | **安装 Tailwind CSS v4**：添加 `tailwindcss` 依赖，配置 `@theme` 映射 main.css 现有 CSS 变量 | 建立设计 Token 层 |
| P0 | **更新 CLAUDE.md**：修正字体（IBM Plex Sans）、字号（七级）、圆角（七级）、删除不存在的 Tailwind Token 引用 | 文档与代码一致 |
| P1 | **统一字号和圆角**：main.css 内 13px→14px、20/22px→18px、7px→8px、10px→12px | 减少非标值 |
| P1 | **迁移按钮样式**：`.btn` 全局类 → Tailwind utility 组合 | 减少全局 CSS |

### 6.2 中期（3-4 个迭代）

| 优先级 | 任务 | 预期收益 |
|--------|------|---------|
| P2 | **迁移表格样式**：`.data-table` 全局类 → Tailwind utility 组合 | 消除页面级样式覆盖 |
| P2 | **迁移过滤器样式**：`.filter-bar` 全局类 → Tailwind utility 组合 | 减少全局 CSS 依赖 |
| P2 | **角色级 Dashboard**：Operations/Risk/Compliance/Audit 各角色定制首页 | 提升运营效率 |
| P3 | **Dark Mode 支持**：参考 Art Design Pro 的 `:root` + `.dark` 双值变量体系 | 降低长时间监控疲劳 |

### 6.3 长期（后续迭代）

| 优先级 | 任务 | 预期收益 |
|--------|------|---------|
| P4 | **全局 CSS 精简**：main.css 从 1033 行精简到仅保留 :root 变量 + reset | 消除全局 CSS 依赖 |
| P4 | **实时数据可视化**：KYT/KYA 风险评分实时面板、交易图谱 | 满足合规监控硬需求 |
| P4 | **审计追踪 UI**：操作时间线、审批链可视化 | 满足合规审计要求 |

---

## 七、开放问题

1. **Tailwind CSS 引入决策**：是否确认引入 Tailwind CSS v4？需要评估对现有 15 个业务域页面的影响
2. **角色工作流**：各运营角色的实际工作流是什么？Dashboard 首页最需要哪些 KPI？
3. **Dark Mode 需求**：运营人员是否长时间在暗色模式下工作？
4. **迁移优先级**：优先引入 Tailwind 建立 Token 层，还是优先做 Dashboard 定制？

---

## 八、结论

> **Cregis Custody Admin 的 UI 不需要推倒重来。** 当前已建立的 Enterprise Fintech 风格（深色顶栏 + 白色侧边栏 + 浅灰背景 + IBM Plex Sans + CSS 变量体系）与品牌定位高度契合。核心工作是 **引入 Tailwind CSS v4**，参考 Art Design Pro v3.0 的设计系统架构（OKLCH 色彩空间、`@theme` Token 映射、CSS 变量双值暗色模式），将 main.css 的 1033 行全局 CSS 类逐步迁移为 Tailwind utility 组合，同时修正 CLAUDE.md 与代码实际状态之间的脱节。最后推进角色级 Dashboard 定制化和合规领域特有的实时可视化与审计追踪 UI。

---

## 附录 A：研究统计

| 指标 | 数值 |
|------|------|
| 搜索角度 | 5 |
| 来源获取 | 19 |
| 声明提取 | 78 |
| 进入验证 | 25 |
| 确认 | 7 |
| 否决 | 18 |
| 代理调用 | 101 |
| 工具调用 | 1,658 |
| 总 Token | 3,155,181 |
| 耗时 | ~65 分钟 |

### 验证来源清单

| 来源 | 质量 | 角度 |
|------|------|------|
| [cregis.com](https://www.cregis.com) | Primary | 项目背景 |
| [cregis.com/about-us](https://www.cregis.com/about-us) | Primary | 项目背景 |
| [cregis.com/platform-account](https://www.cregis.com/platform-account) | Primary | 项目背景 |
| [cregis.com/kyt](https://www.cregis.com/kyt) | Primary | 项目背景 |
| [element-plus.org/en-US/guide/design](https://element-plus.org/en-US/guide/design) | Primary | 设计原则 |
| [nngroup.com/articles/design-systems-101](https://www.nngroup.com/articles/design-systems-101/) | Primary | 设计系统迁移 |
| [toptal.com/designers/ui/dashboard-design-best-practices](https://www.toptal.com/designers/ui/dashboard-design-best-practices) | Secondary | Dashboard 趋势 |
| [github.com/Daymychen/art-design-pro](https://github.com/Daymychen/art-design-pro) | Secondary | 模板参考 |
| [github.com/yangzongzhuan/RuoYi-Vue3](https://github.com/yangzongzhuan/RuoYi-Vue3) | Secondary | 模板参考 |
| [github.com/pure-admin/vue-pure-admin](https://github.com/pure-admin/vue-pure-admin) | Secondary | 模板参考 |
| [github.com/soybeanjs/soybean-admin](https://github.com/soybeanjs/soybean-admin) | Secondary | 模板参考 |
| [github.com/vbenjs/vue-vben-admin](https://github.com/vbenjs/vue-vben-admin) | Secondary | 模板参考 |
| [github.com/HalseySpicy/Geeker-Admin](https://github.com/HalseySpicy/Geeker-Admin) | Secondary | 模板参考 |
| [github.com/zxwk1998/vue-admin-better](https://github.com/zxwk1998/vue-admin-better) | Secondary | 模板参考 |
| [github.com/AirPowerTeam/AirPower4T](https://github.com/AirPowerTeam/AirPower4T) | Secondary | Dashboard 趋势 |
| [designsystems.com](https://www.designsystems.com/) | Secondary | 设计系统迁移 |
| [dribbble.com/search/admin-dashboard-fintech](https://dribbble.com/search/admin-dashboard-fintech) | Secondary | 设计趋势 |
| `package.json` (项目文件) | Primary | 技术栈验证 |
| `main.css` (项目文件) | Primary | 现状分析 |
| `AdminShellLayout.vue` (项目文件) | Primary | 现状分析 |
| `SidebarNav.vue` (项目文件) | Primary | 现状分析 |
| `CLAUDE.md` (项目文件) | Primary | 项目规范 |

## 附录 B：Art Design Pro v3.0 设计系统架构摘要

> 以下信息通过源代码分析获得（`tailwind.css`、`el-light.scss`、`el-dark.scss`、`dark.scss`），供设计系统升级参考。

**色彩 Token**（`:root` + `.dark` 双值）：

| Token | Light | 用途 |
|-------|-------|------|
| `--art-primary` | `oklch(0.7 0.23 260)` | 主色 |
| `--art-secondary` | `oklch(0.72 0.19 231.6)` | 辅色 |
| `--art-error` | `oklch(0.73 0.15 25.3)` | 错误 |
| `--art-info` | `oklch(0.58 0.03 254.1)` | 信息 |
| `--art-success` | `oklch(0.78 0.17 166.1)` | 成功 |
| `--art-warning` | `oklch(0.78 0.14 75.5)` | 警告 |
| `--art-danger` | `oklch(0.68 0.22 25.3)` | 危险 |

**灰阶体系**：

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

**Tailwind v4 `@theme` 映射**：

```css
@theme {
  --color-box: var(--default-box-color);
  --color-theme: var(--theme-color);
  --color-hover-color: var(--art-hover-color);
  --color-active-color: var(--art-active-color);
  --color-el-active-color: var(--art-el-active-color);
  --color-primary: var(--el-color-primary);
  --color-secondary: var(--el-color-secondary);
  --color-error: var(--el-color-error);
  --color-info: var(--el-color-info);
  --color-success: var(--el-color-success);
  --color-warning: var(--el-color-warning);
  --color-danger: var(--el-color-danger);
  --color-g-100: var(--art-gray-100);
  /* ... g-200 到 g-900 同理 */
}
```

**样式分层架构**：

```
styles/core/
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

**自定义 utility**：

| 类名 | 效果 |
|------|------|
| `flex-c` | `display: flex; align-items: center` |
| `flex-b` | `display: flex; justify-content: space-between` |
| `flex-cc` | `display: flex; align-items: center; justify-content: center` |
| `flex-cb` | `display: flex; align-items: center; justify-content: space-between` |
| `tad-200` | `transition-all duration-200` |
| `tad-300` | `transition-all duration-300` |
| `border-*-d` | 使用 `var(--default-border)` 的边框工具类 |
| `c-p` | `cursor: pointer` |
| `rounded-custom-xs` | `calc(var(--custom-radius) / 2)` |
| `rounded-custom-sm` | `calc(var(--custom-radius) / 2 + 2px)` |