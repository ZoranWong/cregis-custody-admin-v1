---
title: v2 目录 Art Design Pro 二次开发 — 实施计划
created: 2026-08-03
status: final
---

# v2 目录 Art Design Pro 二次开发

## 0. 策略

```
admin/
├── src/                    # v1 现有代码（不动）
│   ├── pages/              # 40 页面（保留运行）
│   ├── api/                # 25 API 文件（v2 复用）
│   ├── features/           # 88 composable（v2 复用）
│   ├── stores/             # auth store（v2 复用）
│   ├── router/             # 路由（v2 参考权限模型）
│   └── ...
│
├── v2/                     # ★ 新建：Art Design Pro 二次开发
│   ├── src/
│   │   ├── assets/styles/  # ← 复制 Art Design Pro 样式体系
│   │   ├── components/     # ← 复制 Art Design Pro 布局组件
│   │   ├── views/          # ← 你的业务页面（逐步从 v1 迁移）
│   │   ├── router/         # ← 你的路由（复用 v1 权限守卫）
│   │   ├── stores/         # ← Art Design Pro setting store + 你的 auth store
│   │   ├── api/            # → 软链接或 alias 指向 ../src/api/
│   │   ├── features/       # → 软链接或 alias 指向 ../src/features/
│   │   ├── config/         # ← Art Design Pro 配置
│   │   ├── hooks/          # ← Art Design Pro hooks
│   │   ├── utils/          # ← Art Design Pro utils + 复用 v1
│   │   ├── types/          # ← 合并
│   │   ├── enums/          # ← Art Design Pro 枚举
│   │   ├── locales/        # ← Art Design Pro 国际化
│   │   ├── App.vue
│   │   └── main.ts
│   ├── index.html           # v2 入口
│   ├── vite.config.ts       # v2 独立 Vite 配置
│   ├── tsconfig.json
│   └── package.json         # v2 独立依赖（或共用 workspace）
│
├── package.json             # v1 现有（不动）
└── vite.config.ts           # v1 现有（不动）
```

**核心原则**：
- v1 (`src/`) **只读不动**，保持正常运行
- v2 (`v2/`) 是全新的 Art Design Pro 应用
- v2 **复用** v1 的 `api/`、`features/`、`stores/`（auth）——通过路径别名指向
- 页面**逐批迁移**：v1 页面还在运行，v2 页面逐步替代

## 1. 项目初始化（Day 1 上午）

### Step 1.1: 创建 v2 目录结构

```bash
cd admin
mkdir -p v2/src
mkdir -p v2/public
```

### Step 1.2: 创建 v2/package.json

```json
{
  "name": "cregis-custody-admin-v2",
  "private": true,
  "version": "1.0.0",
  "type": "module",
  "scripts": {
    "dev": "vite --open",
    "build": "vue-tsc --noEmit && vite build",
    "preview": "vite preview"
  },
  "dependencies": {
    "@element-plus/icons-vue": "^2.3.2",
    "@iconify/vue": "^5.0.0",
    "@tailwindcss/vite": "^4.1.14",
    "@vueuse/core": "^13.9.0",
    "axios": "^1.12.2",
    "echarts": "^6.0.0",
    "element-plus": "^2.11.2",
    "mitt": "^3.0.1",
    "nprogress": "^0.2.0",
    "pinia": "^3.0.3",
    "pinia-plugin-persistedstate": "^4.3.0",
    "tailwindcss": "^4.1.14",
    "vue": "^3.5.21",
    "vue-router": "^4.5.1",
    "vue-i18n": "^9.14.0"
  },
  "devDependencies": {
    "@types/node": "^24.0.5",
    "@vitejs/plugin-vue": "^6.0.1",
    "sass": "^1.81.0",
    "typescript": "~5.6.3",
    "unplugin-auto-import": "^20.2.0",
    "unplugin-element-plus": "^0.10.0",
    "unplugin-vue-components": "^29.1.0",
    "vite": "^7.1.5",
    "vue-tsc": "~2.1.6"
  }
}
```

### Step 1.3: 创建 v2/vite.config.ts

```typescript
import { defineConfig, loadEnv } from 'vite'
import vue from '@vitejs/plugin-vue'
import path from 'path'
import { fileURLToPath } from 'url'
import Components from 'unplugin-vue-components/vite'
import AutoImport from 'unplugin-auto-import/vite'
import ElementPlus from 'unplugin-element-plus/vite'
import { ElementPlusResolver } from 'unplugin-vue-components/resolvers'
import tailwindcss from '@tailwindcss/vite'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const backendTarget = env.VITE_ADMIN_BACKEND || 'http://api.vaulink.com/CRM'

  return {
    base: env.VITE_BASE ? `/${env.VITE_BASE.replace(/^\/+|\/+$/g, '')}/` : '/',
    root: __dirname,  // v2 作为独立根目录
    server: {
      host: '127.0.0.1',
      port: Number(env.VITE_V2_PORT || 8767),  // 与 v1 不同端口
      proxy: {
        '/admin': {
          target: backendTarget,
          changeOrigin: true,
          configure: (proxy) => {
            proxy.on('proxyReq', (proxyReq) => {
              proxyReq.removeHeader('origin')
            })
          },
          rewrite: (path) => path.replace(/^\/admin/, '')
        }
      }
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, 'src'),
        '@views': path.resolve(__dirname, 'src/views'),
        '@styles': path.resolve(__dirname, 'src/assets/styles'),
        '@stores': path.resolve(__dirname, 'src/stores'),
        '@utils': path.resolve(__dirname, 'src/utils'),

        // ★ 指向 v1 的共享模块
        '@api': path.resolve(__dirname, '../src/api'),
        '@features': path.resolve(__dirname, '../src/features'),
        '@v1-stores': path.resolve(__dirname, '../src/stores'),
        '@v1-types': path.resolve(__dirname, '../src/types'),
        '@v1-utils': path.resolve(__dirname, '../src/utils'),
        '@v1-config': path.resolve(__dirname, '../src/config'),
      }
    },
    plugins: [
      vue(),
      tailwindcss(),
      AutoImport({
        imports: ['vue', 'vue-router', 'pinia', '@vueuse/core'],
        dts: 'src/types/import/auto-imports.d.ts',
        resolvers: [ElementPlusResolver()],
      }),
      Components({
        dts: 'src/types/import/components.d.ts',
        resolvers: [ElementPlusResolver()]
      }),
      ElementPlus({ useSource: true }),
    ],
    css: {
      preprocessorOptions: {
        scss: {
          additionalData: `
            @use "@styles/core/el-light.scss" as *;
            @use "@styles/core/mixin.scss" as *;
          `
        }
      }
    }
  }
})
```

### Step 1.4: 创建 v2/index.html

```html
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Cregis Custody Admin Portal</title>
  <link rel="icon" href="/logo.svg" type="image/svg+xml">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@400;500;600;700&display=swap" rel="stylesheet">
</head>
<body>
  <div id="app"></div>
  <script type="module" src="/src/main.ts"></script>
</body>
</html>
```

### Step 1.5: 复制 Art Design Pro 文件

```bash
ART=/tmp/art-design-pro-tmp
V2=admin/v2/src

# ─── 样式体系 ───
mkdir -p $V2/assets/styles/core
cp $ART/src/assets/styles/index.scss $V2/assets/styles/
cp $ART/src/assets/styles/core/*.scss $V2/assets/styles/core/
cp $ART/src/assets/styles/core/tailwind.css $V2/assets/styles/core/
cp $ART/src/assets/styles/core/md.scss $V2/assets/styles/core/

# ─── 布局组件 ───
mkdir -p $V2/components/core/layouts
cp -r $ART/src/components/core/layouts/art-sidebar-menu $V2/components/core/layouts/
cp -r $ART/src/components/core/layouts/art-menus $V2/components/core/layouts/
cp -r $ART/src/components/core/layouts/art-header-bar $V2/components/core/layouts/
cp -r $ART/src/components/core/layouts/art-page-content $V2/components/core/layouts/
cp -r $ART/src/components/core/layouts/art-breadcrumb $V2/components/core/layouts/
cp -r $ART/src/components/core/layouts/art-global-search $V2/components/core/layouts/
cp -r $ART/src/components/core/layouts/art-notification $V2/components/core/layouts/
cp -r $ART/src/components/core/layouts/art-fast-enter $V2/components/core/layouts/
cp -r $ART/src/components/core/layouts/art-global-component $V2/components/core/layouts/
cp -r $ART/src/components/core/layouts/art-settings-panel $V2/components/core/layouts/
cp -r $ART/src/components/core/layouts/art-work-tab $V2/components/core/layouts/
cp -r $ART/src/components/core/layouts/art-screen-lock $V2/components/core/layouts/
cp -r $ART/src/components/core/layouts/art-chat-window $V2/components/core/layouts/
cp -r $ART/src/components/core/layouts/art-fireworks-effect $V2/components/core/layouts/

# ─── 核心组件 ───
mkdir -p $V2/components/core
cp -r $ART/src/components/core/base $V2/components/core/
cp -r $ART/src/components/core/cards $V2/components/core/
cp -r $ART/src/components/core/charts $V2/components/core/
cp -r $ART/src/components/core/forms $V2/components/core/
cp -r $ART/src/components/core/tables $V2/components/core/
cp -r $ART/src/components/core/theme $V2/components/core/
cp -r $ART/src/components/core/views $V2/components/core/
cp -r $ART/src/components/core/media $V2/components/core/
cp -r $ART/src/components/core/widget $V2/components/core/
cp -r $ART/src/components/core/text-effect $V2/components/core/
cp -r $ART/src/components/core/banners $V2/components/core/
cp -r $ART/src/components/core/others $V2/components/core/

# ─── 配置/工具/类型 ───
cp -r $ART/src/config $V2/
cp -r $ART/src/enums $V2/
cp -r $ART/src/hooks $V2/
cp -r $ART/src/utils $V2/
cp -r $ART/src/types $V2/
cp -r $ART/src/locales $V2/
cp -r $ART/src/directives $V2/
cp -r $ART/src/assets/svg $V2/assets/
cp -r $ART/src/assets/images $V2/assets/

# ─── 布局页面 ───
mkdir -p $V2/views/index
cp $ART/src/views/index/index.vue $V2/views/index/
cp $ART/src/views/index/style.scss $V2/views/index/

# ─── 异常页面 ───
cp -r $ART/src/views/exception $V2/views/

# ─── Store ───
mkdir -p $V2/stores/modules
cp $ART/src/store/modules/setting.ts $V2/stores/modules/
cp $ART/src/store/modules/worktab.ts $V2/stores/modules/
cp $ART/src/store/modules/app.ts $V2/stores/modules/
cp $ART/src/store/modules/user.ts $V2/stores/modules/  # 后面要改
```

### Step 1.6: 创建 v2/src/main.ts

```typescript
import { createApp } from 'vue'
import { createPinia } from 'pinia'
import piniaPluginPersistedstate from 'pinia-plugin-persistedstate'
import App from './App.vue'
import router from './router'

// Art Design Pro 样式入口
import '@/assets/styles/index.scss'

// 国际化（暂时只用中文，后续可扩展）
import { createI18n } from 'vue-i18n'
import zh from './locales/langs/zh-CN.json'

const i18n = createI18n({
  legacy: false,
  locale: 'zh-CN',
  fallbackLocale: 'zh-CN',
  messages: { 'zh-CN': zh }
})

const app = createApp(App)
const pinia = createPinia()
pinia.use(piniaPluginPersistedstate)

app.use(pinia)
app.use(router)
app.use(i18n)
app.mount('#app')
```

### Step 1.7: 创建 v2/src/App.vue

```vue
<template>
  <RouterView />
</template>

<script setup lang="ts">
import { RouterView } from 'vue-router'
</script>
```

### Step 1.8: 创建 v2/src/router/index.ts（初始版）

```typescript
import { createRouter, createWebHistory } from 'vue-router'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    // ═══ Auth 路由（无布局） ═══
    {
      path: '/login',
      name: 'login',
      component: () => import('@/views/auth/login/index.vue'),
      meta: { guestOnly: true }
    },

    // ═══ 主应用布局 ═══
    {
      path: '/',
      component: () => import('@/views/index/index.vue'),
      children: [
        {
          path: '',
          redirect: '/home'
        },
        {
          path: 'home',
          name: 'home',
          component: () => import('@/views/dashboard/console/index.vue'),
          meta: { requiresAuth: true, title: 'Home' }
        },
        // 404
        {
          path: ':pathMatch(.*)*',
          name: 'not-found',
          component: () => import('@/views/exception/404/index.vue')
        }
      ]
    }
  ]
})

export default router
```

### Step 1.9: 安装依赖 + 启动验证

```bash
cd admin/v2
npm install
npm run dev
# → 浏览器打开 http://127.0.0.1:8767
# → 应该看到 Art Design Pro 的登录页或空布局
```

## 2. 对接 v1 业务层（Day 1 下午 - Day 2）

### Step 2.1: API 层对接

v2 通过 `@api` 别名直接引用 v1 的 API 文件：

```typescript
// v2 中任意文件
import { fetchMerchants } from '@api/merchant'
import { fetchRiskCases } from '@api/risk'
import { apiRequest } from '@api/request'
```

`@api` 别名在 `vite.config.ts` 中已配置指向 `../src/api`。

### Step 2.2: Auth Store 对接

v2 复用 v1 的认证体系：

```typescript
// v2/src/stores/modules/auth.ts — 桥接 v1 auth stores
import { useSessionStore } from '@v1-stores/session'
import { useAuthBootstrapStore } from '@v1-stores/authBootstrap'

// 重新导出供 v2 使用
export { useSessionStore, useAuthBootstrapStore }
```

### Step 2.3: 改造 Art Design Pro 的 User Store

Art Design Pro 的 `user.ts` store 需要改为读取你的 session：

```typescript
// v2/src/stores/modules/user.ts — 基于 v1 session 改造
import { defineStore } from 'pinia'
import { useSessionStore } from '@v1-stores/session'
import { useAuthBootstrapStore } from '@v1-stores/authBootstrap'

export const useUserStore = defineStore('user', () => {
  const sessionStore = useSessionStore()
  const authBootstrapStore = useAuthBootstrapStore()

  const username = computed(() =>
    sessionStore.session?.user.username || sessionStore.session?.user.email || 'Admin'
  )
  const roles = computed(() => sessionStore.session?.user.roles || [])
  const authorizedEntryIds = computed(() =>
    authBootstrapStore.postAuthRoute?.authorizedEntryIds || []
  )
  const avatar = computed(() => '') // 暂无头像

  async function logout() {
    sessionStore.clearSession()
    authBootstrapStore.clearStrongAuth()
    authBootstrapStore.clearPending()
    authBootstrapStore.clearPostAuthRoute()
    window.location.href = '/login'
  }

  return { username, roles, authorizedEntryIds, avatar, logout }
})
```

### Step 2.4: 侧边栏菜单权限对接

修改 `ArtSidebarMenu` 读取的数据源，基于 `authorizedEntryIds` 过滤：

```typescript
// v2/src/stores/modules/permission.ts
import { defineStore } from 'pinia'
import { useUserStore } from './user'

export const usePermissionStore = defineStore('permission', () => {
  const userStore = useUserStore()

  const allMenus = [
    {
      id: 'operations',
      title: 'Operations',
      icon: 'ri:dashboard-line',
      path: '/home',
      children: [
        { title: 'Overview', path: '/home', icon: 'ri:home-line' },
        { title: 'Merchant List', path: '/merchants', icon: 'ri:store-line' },
        { title: 'Merchant Onboarding', path: '/onboarding', icon: 'ri:user-add-line' },
        { title: 'Ticket Queue', path: '/tickets', icon: 'ri:file-list-line' },
        { title: 'Gas Operations', path: '/gas-operations', icon: 'ri:flashlight-line' },
        { title: 'Fee Monitor', path: '/fee-monitor', icon: 'ri:money-dollar-circle-line' },
      ]
    },
    {
      id: 'risk',
      title: 'Risk',
      icon: 'ri:alert-line',
      path: '/risk',
      children: [
        { title: 'Risk Queue', path: '/risk', icon: 'ri:shield-line' },
        { title: 'Outbox', path: '/risk/outbox', icon: 'ri:mail-send-line' },
        { title: 'Rule Governance', path: '/risk/strategy/rules', icon: 'ri:settings-line' },
        { title: 'Effectiveness Analysis', path: '/risk/strategy/effectiveness', icon: 'ri:bar-chart-line' },
        { title: 'Risk Profile & Appetite', path: '/risk/strategy/appetite', icon: 'ri:pie-chart-line' },
      ]
    },
    {
      id: 'compliance',
      title: 'Compliance',
      icon: 'ri:checkbox-line',
      path: '/compliance',
      children: [
        { title: 'Compliance Queue', path: '/compliance', icon: 'ri:file-check-line' },
        { title: 'Outbox', path: '/compliance/outbox', icon: 'ri:mail-send-line' },
        { title: 'Travel Rule Workbench', path: '/compliance/travel-rule/workbench', icon: 'ri:global-line' },
        { title: 'Exchange & Evidence', path: '/compliance/travel-rule/exchange-status', icon: 'ri:exchange-line' },
        { title: 'Travel Rule Configuration', path: '/compliance/travel-rule/configuration', icon: 'ri:settings-3-line' },
      ]
    },
    {
      id: 'audit',
      title: 'Audit',
      icon: 'ri:search-eye-line',
      path: '/audit',
      children: [
        { title: 'Audit Trail Query', path: '/audit/trail-query', icon: 'ri:file-search-line' },
        { title: 'Supervision Dashboard', path: '/audit/supervision-dashboard', icon: 'ri:dashboard-2-line' },
        { title: 'Export', path: '/audit/export', icon: 'ri:download-line' },
      ]
    },
    {
      id: 'system_administration',
      title: 'System Admin',
      icon: 'ri:settings-4-line',
      path: '/system',
      children: [
        { title: 'Employee Management', path: '/system/employees', icon: 'ri:team-line' },
        { title: 'System Monitor', path: '/system/monitor', icon: 'ri:heart-pulse-line' },
      ]
    },
  ]

  const authorizedMenus = computed(() => {
    const ids = userStore.authorizedEntryIds
    return allMenus.filter(m => ids.includes(m.id))
  })

  return { allMenus, authorizedMenus }
})
```

### Step 2.5: 路由守卫对接

```typescript
// v2/src/router/guards.ts
import type { Router } from 'vue-router'
import { useSessionStore } from '@v1-stores/session'
import { useAuthBootstrapStore } from '@v1-stores/authBootstrap'

export function setupRouterGuards(router: Router) {
  router.beforeEach(async (to, from, next) => {
    const sessionStore = useSessionStore()
    const authBootstrapStore = useAuthBootstrapStore()

    // 1. Guest only 路由（login 等）
    if (to.meta.guestOnly) {
      if (sessionStore.isAuthenticated) return next('/home')
      return next()
    }

    // 2. 需要认证
    if (to.meta.requiresAuth && !sessionStore.isAuthenticated) {
      return next('/login')
    }

    next()
  })
}
```

## 3. 页面迁移（Day 2-6）

### 3.1 迁移优先级

| 批次 | 页面 | 数量 | 复杂度 |
|------|------|------|--------|
| **Day 2** | LoginPage, MfaChallengePage, MfaSetupPage, StrongAuthGatePage | 4 | 中（Auth 流程对接） |
| **Day 3** | RiskQueuePage, ComplianceQueuePage, TicketQueuePage | 3 | 低（结构一致，批量改造） |
| **Day 4** | MerchantListPage, KybWorkbenchPage, OpsMerchantList, OpsOnboardingList | 4 | 中（列表型页面） |
| **Day 5** | MerchantDetailPage, KybCaseDetailPage, RiskCaseDetailPage, ComplianceCaseDetailPage, TicketDetailPage | 5 | 中（详情页） |
| **Day 6** | 剩余 24 个页面 | 24 | 低（批量机械化替换） |

### 3.2 页面改造模式

以 `RiskQueuePage` 为例：

```vue
<!-- v2/src/views/risk/RiskQueuePage.vue -->
<template>
  <div class="page-content">
    <!-- Tab 切换 -->
    <div class="flex gap-4 mb-5 border-b border-g-300">
      <button v-for="tab in tabs" :key="tab.key"
        class="pb-3 text-sm font-medium border-b-2 transition-colors"
        :class="activeTab === tab.key
          ? 'border-theme text-theme'
          : 'border-transparent text-g-500 hover:text-g-700'"
        @click="activeTab = tab.key">
        {{ tab.label }}
        <span class="ml-1.5 px-1.5 py-0.5 rounded-full text-[11px] bg-g-200 text-g-600">
          {{ tab.count }}
        </span>
      </button>
    </div>

    <!-- 过滤器 -->
    <div class="art-card p-4 mb-5">
      <div class="flex flex-wrap gap-3">
        <el-select v-model="filters.priority" placeholder="Priority" clearable class="w-36">
          <el-option v-for="p in priorityOptions" :key="p.value" :label="p.label" :value="p.value" />
        </el-select>
        <el-select v-model="filters.status" placeholder="Status" clearable class="w-36">
          <el-option v-for="s in statusOptions" :key="s.value" :label="s.label" :value="s.value" />
        </el-select>
        <el-date-picker v-model="filters.dateRange" type="daterange" class="w-60" />
        <el-input v-model="filters.keyword" placeholder="Search..." clearable class="w-56">
          <template #prefix><ArtSvgIcon icon="ri:search-line" class="text-g-500" /></template>
        </el-input>
      </div>
    </div>

    <!-- 表格 -->
    <div class="art-card art-table-card">
      <el-table :data="records" stripe v-loading="loading" @row-click="openDetail">
        <el-table-column prop="ticketId" label="ID" width="140" />
        <el-table-column prop="subject" label="Subject" min-width="200" />
        <el-table-column label="Priority" width="100">
          <template #default="{ row }">
            <el-tag :type="priorityTagType(row.priority)" size="small">{{ row.priority }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="Status" width="110">
          <template #default="{ row }">
            <el-tag :type="statusTagType(row.status)" size="small">{{ row.status }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="assignee" label="Assignee" width="120" />
        <el-table-column prop="createdAt" label="Submitted" width="160" />
        <el-table-column label="SLA" width="90">
          <template #default="{ row }">
            <el-tag :type="slaTagType(row.sla)" size="small">{{ row.sla }}</el-tag>
          </template>
        </el-table-column>
      </el-table>

      <div class="flex justify-between items-center px-4 py-3">
        <span class="text-sm text-g-500">Total {{ total }} records</span>
        <el-pagination
          v-model:current-page="filters.pageNum"
          v-model:page-size="filters.pageSize"
          :total="total"
          background
          layout="prev, pager, next"
        />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useRiskQueue } from '@features/risk/useRiskQueue'

const {
  loading, records, total, filters, activeTab, tabs,
  priorityOptions, statusOptions,
  load, updateFilter
} = useRiskQueue()

function priorityTagType(p: string) {
  return p === 'P0' ? 'danger' : p === 'P1' ? 'warning' : 'info'
}
function statusTagType(s: string) {
  return s === 'open' ? 'danger' : s === 'in_progress' ? 'warning' : 'success'
}
function slaTagType(s: string) {
  return s === 'breached' ? 'danger' : s === 'warning' ? 'warning' : 'success'
}
function openDetail(row: any) {
  router.push({ name: 'risk-case-detail', params: { ticketId: row.ticketId } })
}
</script>
```

**关键点**：`useRiskQueue()` 从 `@features/risk/useRiskQueue` 导入——这是 v1 的 composable，v2 直接复用。页面只改模板和样式，逻辑层不动。

## 4. 文件改动总览

| 类别 | 来源 | 文件数 |
|------|------|--------|
| **直接复制**（Art Design Pro） | `/tmp/art-design-pro-tmp/src/` | ~150 文件 |
| **新建**（v2 专属） | 手动编写 | ~15 文件 |
| **复用**（v1 通过 alias） | `../src/api/`, `../src/features/`, `../src/stores/` | 0 文件（别名引用） |
| **迁移改造**（v1 页面 → v2） | `../src/pages/` → `v2/src/views/` | 40 文件（逐批） |

## 5. 启动命令

```bash
# 安装
cd admin/v2 && npm install

# 开发
npm run dev          # → http://127.0.0.1:8767

# 构建
npm run build        # → v2/dist/

# v1 不受影响，仍在 8766 端口正常运行
cd admin && npm run dev
```

## 6. 与纯改造方案对比

| 维度 | v2 目录方案 | 原地改造方案 |
|------|-----------|------------|
| v1 运行 | ✅ 不受影响 | ❌ 改造期间 v1 不可用 |
| 风险 | 低（隔离） | 高（直接修改） |
| 回滚 | 切换端口即可 | 需要 git revert |
| 并行开发 | v1/v2 可同时运行对比 | 只能看一个版本 |
| 最终切换 | v2 构建产物替换 v1 | 原地替换 |
| 复制文件数 | ~150（一次性） | ~15（手动写） |
| 与 Art Design Pro 一致性 | 100%（直接复制） | ~80%（手动适配） |