---
title: 'v2 Tab 状态持久化：页面刷新和返回时保持 Tab'
type: 'feature'
created: '2026-08-07'
status: 'in-progress'
baseline_commit: 26cefce80990fe87cef78be08be51ca95d1935b8
review_loop_iteration: 0
context: []
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** v2 中 3 个页面（GasOperations、FeeMonitor、RiskProfileAppetite）使用自定义 Tab 切换，但 Tab 状态仅保存在组件内存 ref 中。页面刷新、浏览器前进/后退时 Tab 总是重置为默认值，用户需要重新切换，体验差。

**Approach:** 将 Tab 状态同步到 URL query 参数（`?tab=xxx`），组件初始化时从 `route.query.tab` 恢复 Tab 状态。切换 Tab 时通过 `router.replace` 更新 URL，不添加历史记录条目。同时支持二级 Tab（fee/index.vue 的 configSubTab）。

## Boundaries & Constraints

**Always:**
- 所有 Tab 状态通过 URL query 参数 `?tab=` 持久化
- 初始化时从 `route.query.tab` 读取，如果值无效则回退到默认 Tab
- Tab 切换使用 `router.replace`（不增加历史记录），避免浏览器返回时多跳一步
- 二级 Tab（configSubTab）在父 Tab 变化时重置为默认值

**Ask First:**
- 如果某个页面有特殊的 Tab 交互逻辑，需要确认是否保留

**Never:**
- 不修改路由配置或路由守卫
- 不引入新依赖
- 不修改 TabSwitch 组件本身（仅修改消费方页面）
- 不修改非 Tab 相关的页面行为

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| 页面首次加载（无 query） | 无 `?tab=` 参数 | 显示默认 Tab（overview/profile） | N/A |
| 页面刷新 | URL 为 `?tab=config` | 恢复 config Tab | N/A |
| 浏览器后退 | 上一个 URL 有 `?tab=config` | 恢复 config Tab | N/A |
| 直接访问带 `?tab=invalid` 的 URL | `?tab=unknown` | 回退到默认 Tab | 静默回退 |
| 切换 Tab | 点击 config Tab | URL 更新为 `?tab=config`，不新增历史记录 | N/A |
| 二级 Tab 切换 | 父 Tab 为 config，切换 merchant 子 tab | URL 更新为 `?tab=config&sub=merchant` | N/A |
| 父 Tab 切换时二级 Tab 重置 | 从 config 切回 overview | URL 变为 `?tab=overview`，sub 参数被清除 | N/A |

</frozen-after-approval>

## Code Map

- `frontend/admin/v2/src/views/operations/gas/index.vue` -- Gas Operations 页，有 overview/accounts 两个 Tab
- `frontend/admin/v2/src/views/operations/fee/index.vue` -- Fee Monitor 页，有 overview/config 两个主 Tab + platform/merchant 二级 Tab
- `frontend/admin/v2/src/views/risk/strategy/appetite.vue` -- Risk Profile Appetite 页，有 profile/appetite 两个 Tab

## Tasks & Acceptance

**Execution:**
- [x] `frontend/admin/v2/src/views/operations/gas/index.vue` -- 添加 `useRoute` 导入，`activeTab` 从 `route.query.tab` 初始化，切换时 `router.replace` 更新 URL
- [x] `frontend/admin/v2/src/views/operations/gas/detail.vue` -- `activeDetailTab` 从 `route.query.tab` 初始化，`switchDetailTab` 同步 URL
- [x] `frontend/admin/v2/src/views/operations/fee/index.vue` -- `activeTab` 和 `configSubTab` 从 `route.query` 初始化，切换时更新 URL
- [x] `frontend/admin/v2/src/views/compliance/queue/index.vue` -- 添加 `useRoute`，`filters.tab` 从 `route.query.tab` 初始化，`switchTab` 同步 URL
- [x] `frontend/admin/v2/src/views/risk/queue/index.vue` -- 添加 `useRoute`，`filters.tab` 从 `route.query.tab` 初始化，`switchTab` 同步 URL
- [x] `frontend/admin/v2/src/views/risk/strategy/appetite.vue` -- 添加 `useRoute`/`useRouter` 导入，`activeTab` 从 `route.query.tab` 初始化，切换时更新 URL
- [x] `frontend/admin/v2/src/views/risk/strategy/rules.vue` -- 添加 `useRoute`/`useRouter` 导入，`activeWorkspace` 从 `route.query.tab` 初始化，切换时更新 URL

**Acceptance Criteria:**
- Given 页面有 Tab 切换，当用户刷新页面，则 Tab 保持在刷新前的状态
- Given 页面有 Tab 切换，当用户浏览器后退/前进，则 Tab 保持对应 URL 的 Tab 状态
- Given 直接访问 `?tab=invalid`，则页面回退到默认 Tab，不报错
- Given 二级 Tab 页面（fee），当切换父 Tab 时二级 Tab 重置为默认值

## Verification

**Commands:**
- `npm run typecheck` -- expected: 无类型错误

**Manual checks:**
- 打开 GasOperations 页面，切换到 accounts Tab，刷新页面，确认停留在 accounts
- 打开 FeeMonitor 页面，切换到 config > merchant，刷新页面，确认停留在 config > merchant
- 打开 RiskProfileAppetite 页面，切换到 appetite Tab，刷新页面，确认停留在 appetite
- 在 FeeMonitor 从 config 切回 overview，确认 URL 中的 sub 参数被清除