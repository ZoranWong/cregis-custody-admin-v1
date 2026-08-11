---
title: 'v2 Gas 管理页修复：金额显示、样式重做与详情视图'
type: 'bugfix'
created: '2026-08-05'
status: 'in-progress'
review_loop_iteration: 0
context: []
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** v2 项目 gas 管理页 `v2/src/views/operations/gas/index.vue` 存在三个缺陷:(1) 金额显示错误——从 `@/features/useCoinStore` 导入 `useCoinStore`,但该文件导出的是 `useCoins`(`getCoinDecimals`/`getCoinUnit`),页面运行时抛错导致金额无法渲染;(2) 表格字段与 `features/ops/gas/types.ts` 实际字段不符(`issueSummary`/`activitySummary`/`healthState`/大写状态),数据大面积空白;(3) 布局样式与 v2 其他 ops 页面(tickets/merchants)的 `art-card` + Tailwind + `el-table` 视觉体系割裂,且缺少账户详情视图。

**Approach:** 在 v2 目录内修复 index.vue(coin store 改用 `@/stores/coins`、字段映射对齐 types、状态用小写枚举 + `status.ts`、样式对齐 tickets 页视觉体系),并新增 gas 账户详情视图 `views/operations/gas/detail.vue`(复用 `fetchGasConsumption`/`fetchGasTopUps`),同时补充对应路由。

## Boundaries & Constraints

**Always:**
- 改动仅限 `frontend/admin/v2/` 目录,不触碰 `frontend/admin/src/`(v1)与后端代码。
- 金额计算统一使用 Pinia store `@/stores/coins` 的 `useCoinStore`(`getDecimals`/`getUnit`),删除 `@/features/useCoinStore` 的 `useCoins` 引用。
- 状态枚举用小写格式(`healthy`/`succeeded`/`failed` 等),标签/色调复用 `features/ops/gas/status.ts` 的 `gasTopUpStatusLabel`/`gasTopUpStatusTone` 等函数;无现成函数时用 `replace(/_/g,' ')`。
- 样式遵循 v2 既有 ops 页模式:`art-card` / `art-table-card` 卡片、Tailwind utility、`el-table` + `el-pagination`、`border-[var(--default-border)]`。
- i18n 文案统一走 `locales/langs/{en,zh}.json` 的 `gas.*` 键;缺键时可新增,但不得硬编码英文。
- 不引入新依赖,不改 `vite.config.ts` / `tsconfig.json`。

**Ask First:**
- 若详情页的 `fetchGasAccountDetail`(/account-detail)在后端返回 404,则改用从列表行经 route query 透传账户字段(ecode/network/coinId/address/balance/threshold)渲染头部,并向用户说明;不得擅自改后端。
- 新增详情路由 `/operations/gas/:cusAccountId`(参照 merchants detail 的 `isHide: true` 模式)。

**Never:**
- 不改动后端 controller/service。
- 不修改 v1 前端(`frontend/admin/src`)。
- 不引入金额自定义格式化逻辑之外的业务规则;不伪造接口返回。

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| HAPPY_PATH | balance="3000000000000000000", coinId=ETH, network=Ethereum, decimals=18 | 显示 `3 ETH`(formatCoinBalance 后 + unit) | N/A |
| ZERO_BALANCE | balance="0" 或 null | 显示 `-`(表格)/`Unavailable`(详情),不抛错 | 空值兜底 |
| MISSING_COIN | coinId/network 未在 coin list 找到,decimals 返回 0 | 金额按原始字符串展示,不 NaN | getDecimals 返回 0 时回退 |
| API_ERROR | fetchGasOverview 等失败 | 列表区显示 error 文案 + 重试,不白屏 | composable 内 catch + toast |

</frozen-after-approval>

## Code Map

- `frontend/admin/v2/src/views/operations/gas/index.vue` -- 待修复主页面:coin store 导入、字段映射、样式
- `frontend/admin/v2/src/features/ops/gas/useGasOperations.ts` -- composable:数据源接口、分页、过滤;按后端实际接口校准
- `frontend/admin/v2/src/features/ops/gas/types.ts` -- 字段真源(读为准,不修改结构)
- `frontend/admin/v2/src/features/ops/gas/status.ts` -- 状态 label/tone 函数
- `frontend/admin/v2/src/api/operationsGas.ts` -- API 封装:校准路径与参数(`/v1/ops/gas/consumption`、`/top-ups` 已存在)
- `frontend/admin/v2/src/store/modules/coins.ts` -- 新建 `useCoinStore`(getDecimals/getUnit)
- `frontend/admin/v2/src/router/modules/operations.ts` -- 新增 gas 详情路由
- `frontend/admin/v2/src/views/operations/gas/detail.vue` -- 新增账户详情视图(消耗流水 / 充值记录)
- `frontend/admin/v2/src/views/operations/tickets/index.vue` -- 样式参照页(art-card / el-table 体系)
- `frontend/admin/v2/src/locales/langs/{en,zh}.json` -- gas 文案键

## Tasks & Acceptance

**Execution:**
- [x] `views/operations/gas/index.vue` -- 修复 coin store 导入为 `@/store/modules/coins`;金额展示函数适配 `getDecimals`/`getUnit`;表格列字段对齐 types(`reason`/`gasAmount`/`occurredAt`/`health`);状态用小写枚举与 status.ts
- [x] `features/ops/gas/useGasOperations.ts` -- 校准数据源接口与后端一致;分页/过滤参数正确;错误兜底
- [x] `views/operations/gas/detail.vue` -- 新增详情页:账户信息卡(余额/阈值/网络/健康态)、消耗流水表(时间/TxID/金额/From/To)、充值记录表(时间/订单号/状态/请求与实际金额/TxID/超时),复用 consumption/top-ups 接口
- [x] `router/modules/operations.ts` -- 新增 `gas/:cusAccountId` 详情路由(`isHide: true`)
- [x] `locales/langs/{en,zh}.json` -- 补齐详情页所需 `gas.*` 键
- [x] `views/operations/gas/index.vue` 样式 -- 对齐 tickets 页 `art-card` + Tailwind + `el-table` 体系;空态/loading/error 齐全

**Acceptance Criteria:**
- Given 打开 v2 gas 列表页,when 数据加载成功,then 余额/阈值/金额列显示正确单位且无 `NaN`/`undefined`,表格字段有值。
- Given 点击账户行,when 跳转详情路由,then 展示账户信息 + 消耗流水 + 充值记录,接口正常返回。
- Given 任一接口失败,when 页面加载,then 显示 error 文案与重试按钮,不白屏。
- Given 运行 `npm run build`(v2 目录),then typecheck 与构建通过。

## Design Notes

金额格式化统一规则(与 v1 对齐,避免二义性):
- 余额/阈值/充值金额:`formatCoinBalance(raw, decimals) + ' ' + unit.toUpperCase()`。
- 消耗流水 fee:`formatGasFee(amount, getBaseUnitName(coinId))`(显示 Gwei 级,如 `1.999 Gwei`),若 decimals 已知也可按主币数量显示;详情页两种展示并存时与 v1 `GasAccountDetailPage` 保持一致。

## Verification

**Commands:**
- `cd frontend/admin/v2 && npm run build` -- expected: typecheck + build 通过,无 coin store 相关报错
- `cd frontend/admin/v2 && npm run typecheck` -- expected: 无类型错误

**Manual checks (if no CLI):**
- 打开 `/operations/gas`,确认三个区块数据正常、金额单位正确、样式与其他 ops 页一致
- 点击某账户 → 详情页展示消费流水与充值记录
