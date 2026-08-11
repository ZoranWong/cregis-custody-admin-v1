# Story 1.2: 登录页品牌化 + Auth Store 对接 + 侧边栏菜单权限

Status: review

---

baseline_commit: a7066600f20890b2115604da341bf3f52229d675

## Story

As a 用户，
I want 登录页展示 Cregis 品牌名称和 Logo，使用 v1 的认证体系完成登录，侧边栏根据我的角色权限显示对应菜单，
so that 我能通过熟悉的品牌界面登录系统，登录后只看到我权限范围内的功能模块。

## Acceptance Criteria

1. **AC-1: 系统名称替换** — 登录页左侧品牌面板显示 "Cregis Custody" 而非 "Art Design Pro"
2. **AC-2: Logo 替换** — 登录页和侧边栏 Logo 使用 Cregis 的 `/logo.svg`（从 v1 public 目录复制或引用）
3. **AC-3: 登录页保留品牌面板** — 左侧品牌面板保留 Art Design Pro 的几何装饰动画和暗色模式切换
4. **AC-4: Auth Store 桥接** — v2 的 `useUserStore` 改为读取 v1 的 `useSessionStore` 和 `useAuthBootstrapStore`
5. **AC-5: 登录 API 对接** — v2 登录页调用 v1 的 `@api/auth` 登录接口，走 v1 的多 gate 认证流程
6. **AC-6: 侧边栏菜单权限** — 侧边栏只显示当前用户 `authorizedEntryIds` 中有权限的角色域菜单
7. **AC-7: 登出功能** — 点击退出登录，清除 v1 auth store，跳转到登录页
8. **AC-8: 构建成功** — `pnpm build` 无错误

## Tasks / Subtasks

- [x] Task 1: 替换系统名称和 Logo (AC: #1, #2, #3)
  - [x] 1.1 修改 `src/config/index.ts`，`systemInfo.name` 改为 "Cregis Custody Admin"
  - [x] 1.2 复制 v1 的 `public/logo.svg` 到 v2 的 `public/logo.svg`
  - [x] 1.3 修改 `LoginLeftView.vue`，保留几何装饰，替换 Logo 和标题
  - [x] 1.4 修改 `index.html` 的 `<title>` 和 meta description
- [x] Task 2: Auth Store 桥接 (AC: #4)
  - [x] 2.1 改造 `src/store/modules/user.ts`，桥接 v1 sessionStore + authBootstrapStore
  - [x] 2.2 补充 Art Design Pro 兼容字段（accessToken, refreshToken, checkAndClearWorktabs）
- [x] Task 3: 登录 API 对接 (AC: #5)
  - [x] 3.1 登录页调用 v1 `passwordFallbackLogin` API
  - [x] 3.2 移除 demo 账号选择器
  - [x] 3.3 创建桥接文件解决 @/ 引用问题（keys, models, request, format, text）
- [x] Task 4: 侧边栏菜单权限对接 (AC: #6)
  - [x] 4.1 创建 `src/stores/modules/permission.ts`，基于 `authorizedEntryIds` 生成菜单
  - [x] 4.2 侧边栏读取 permission store 的菜单数据
- [x] Task 5: 验证构建 (AC: #8)
  - [x] 5.1 `pnpm build` 成功

## Dev Notes

### 文件修改清单

| 文件 | 操作 | 变更 |
|------|------|------|
| `v2/src/config/index.ts` | 修改 | `systemInfo.name: 'Cregis Custody'` |
| `v2/public/logo.svg` | 新增 | 从 `public/logo.svg` 复制 |
| `v2/src/components/core/views/login/LoginLeftView.vue` | 修改 | 保留几何装饰，替换 Logo 引用 |
| `v2/src/views/auth/login/index.vue` | 修改 | 替换登录 API，移除 demo 账号选择器 |
| `v2/src/store/modules/user.ts` | 修改 | 桥接 v1 auth stores |
| `v2/src/store/modules/permission.ts` | 新增 | 基于 authorizedEntryIds 的菜单过滤 |
| `v2/src/components/core/layouts/art-sidebar-menu/index.vue` | 修改 | 读取 permission store |
| `v2/index.html` | 修改 | `<title>` 更新 |

### 1. Config 修改

```typescript
// v2/src/config/index.ts 第 40-42 行
systemInfo: {
  name: 'Cregis Custody' // 改为 Cregis
},
```

### 2. Logo 复制

```bash
cp public/logo.svg v2/public/logo.svg
```

### 3. LoginLeftView.vue 修改

保留所有几何装饰动画（这是 Art Design Pro 的特色），只改 Logo 部分：

```html
<!-- Logo 区域：替换 ArtLogo 为 Cregis Logo -->
<div class="logo">
  <img src="/logo.svg" alt="Cregis" class="icon" style="width: 46px; height: 46px" />
  <h1 class="title">Cregis Custody</h1>
</div>
```

`LoginLeftView.vue` 中 `import ArtLogo` 改为 `// import ArtLogo`，移除 `<ArtLogo>` 引用。

### 4. User Store 桥接（关键实现）

```typescript
// v2/src/store/modules/user.ts — 桥接 v1 auth
import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { useSessionStore } from '@v1-stores/session'
import { useAuthBootstrapStore } from '@v1-stores/authBootstrap'
import { useSettingStore } from './setting'
import { useWorktabStore } from './worktab'
import { useMenuStore } from './menu'
import { resetRouterState } from '@/router/guards/beforeEach'
import { StorageConfig } from '@/utils/storage/storage-config'

export const useUserStore = defineStore(
  'userStore',
  () => {
    // ★ 桥接 v1 auth stores
    const sessionStore = useSessionStore()
    const authBootstrapStore = useAuthBootstrapStore()

    const isLogin = computed(() => !!sessionStore.session?.token)
    const isLock = ref(false)
    const lockPassword = ref('')
    const searchHistory = ref([])
    const language = ref('zh-CN')

    // ★ 从 v1 session 读取用户信息
    const info = computed(() => ({
      username: sessionStore.session?.user.username || '',
      email: sessionStore.session?.user.email || '',
      roles: sessionStore.session?.user.roles || [],
    }))

    const getUserInfo = computed(() => info.value)
    const authorizedEntryIds = computed(() =>
      authBootstrapStore.postAuthRoute?.authorizedEntryIds || []
    )

    function setUserInfo(newInfo: any) {
      // v1 session 管理用户信息，此处不做写入
    }

    function setLoginStatus(status: boolean) {
      // v1 session 管理登录状态
    }

    function setToken(token: string, refreshToken?: string) {
      // ★ 写入 v1 sessionStore
      // 注意：v1 的 sessionStore.setSession 需要完整的 AuthenticatedSession 对象
      // 此处仅做 token 设置，完整 session 由登录 API 返回后设置
    }

    function setLanguage(lang: string) {
      language.value = lang
    }

    function setSearchHistory(list: any[]) {
      searchHistory.value = list
    }

    function setLockStatus(status: boolean) {
      isLock.value = status
    }

    function setLockPassword(password: string) {
      lockPassword.value = password
    }

    async function logOut() {
      // ★ 清除 v1 auth stores
      sessionStore.clearSession()
      authBootstrapStore.clearStrongAuth()
      authBootstrapStore.clearPending()
      authBootstrapStore.clearPostAuthRoute()

      // 清除 localStorage 中的持久化数据
      localStorage.removeItem('cregis.admin.auth')
      localStorage.removeItem('cregis.admin.mfa')

      // 跳转到登录页
      const router = (await import('@/router')).default
      router.push({ name: 'Login' })
    }

    return {
      language,
      isLogin,
      isLock,
      lockPassword,
      info,
      searchHistory,
      authorizedEntryIds,
      getUserInfo,
      setUserInfo,
      setLoginStatus,
      setLanguage,
      setSearchHistory,
      setLockStatus,
      setLockPassword,
      setToken,
      logOut,
    }
  },
  {
    persist: false  // ★ 不持久化，由 v1 sessionStore 管理
  }
)
```

### 5. 登录页改造

```typescript
// v2/src/views/auth/login/index.vue — script 部分改造
// 替换原有的 fetchLogin 为 v1 auth API

import { fetchLogin as v1FetchLogin } from '@api/auth'
// 或者如果 v1 的 auth API 路径不同：
// import { apiRequest } from '@api/request'

// 登录方法改为：
const handleSubmit = async () => {
  if (!formRef.value) return
  try {
    const valid = await formRef.value.validate()
    if (!valid) return
    if (!isPassing.value) {
      isClickPass.value = true
      return
    }
    loading.value = true

    // ★ 调用 v1 登录 API
    const result = await v1FetchLogin({
      username: formData.username,
      password: formData.password,
    })

    // ★ 存储到 v1 sessionStore
    const sessionStore = useSessionStore()
    sessionStore.setSession(result)  // result 应为 AuthenticatedSession 类型

    // 跳转
    const redirect = route.query.redirect as string
    router.push(redirect || '/home')
  } catch (error) {
    console.error('[Login] error:', error)
  } finally {
    loading.value = false
    resetDragVerify()
  }
}
```

**模板部分**：移除 demo 账号选择器（`<ElSelect v-model="formData.account">`），改为直接输入用户名密码。

### 6. 侧边栏权限菜单

```typescript
// v2/src/stores/modules/permission.ts — 新增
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
        { title: 'Onboarding', path: '/onboarding', icon: 'ri:user-add-line' },
        { title: 'Ticket Queue', path: '/tickets', icon: 'ri:file-list-line' },
        { title: 'Gas Operations', path: '/gas-operations', icon: 'ri:flashlight-line' },
        { title: 'Fee Monitor', path: '/fee-monitor', icon: 'ri:money-dollar-circle-line' },
        { title: 'Notifications', path: '/merchant-notifications', icon: 'ri:mail-line' },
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
        { title: 'Effectiveness', path: '/risk/strategy/effectiveness', icon: 'ri:bar-chart-line' },
        { title: 'Risk Profile', path: '/risk/strategy/appetite', icon: 'ri:pie-chart-line' },
      ]
    },
    {
      id: 'compliance',
      title: 'Compliance',
      icon: 'ri:checkbox-line',
      path: '/compliance',
      children: [
        { title: 'Queue', path: '/compliance', icon: 'ri:file-check-line' },
        { title: 'Outbox', path: '/compliance/outbox', icon: 'ri:mail-send-line' },
        { title: 'Travel Rule', path: '/compliance/travel-rule/workbench', icon: 'ri:global-line' },
      ]
    },
    {
      id: 'audit',
      title: 'Audit',
      icon: 'ri:search-eye-line',
      path: '/audit',
      children: [
        { title: 'Audit Trail', path: '/audit/trail-query', icon: 'ri:file-search-line' },
        { title: 'Dashboard', path: '/audit/supervision-dashboard', icon: 'ri:dashboard-2-line' },
        { title: 'Export', path: '/audit/export', icon: 'ri:download-line' },
      ]
    },
    {
      id: 'system_administration',
      title: 'System Admin',
      icon: 'ri:settings-4-line',
      path: '/system',
      children: [
        { title: 'Employees', path: '/system/employees', icon: 'ri:team-line' },
        { title: 'System Monitor', path: '/system/monitor', icon: 'ri:heart-pulse-line' },
      ]
    },
  ]

  const authorizedMenus = computed(() => {
    const ids = userStore.authorizedEntryIds
    if (!ids || ids.length === 0) return allMenus  // 开发阶段显示全部
    return allMenus.filter(m => ids.includes(m.id))
  })

  return { allMenus, authorizedMenus }
})
```

### 7. 侧边栏菜单组件适配

`ArtSidebarMenu` 当前从 `useMenuStore` 或路由自动生成菜单。需要改为读取 `usePermissionStore().authorizedMenus`。

```typescript
// 在 ArtSidebarMenu/index.vue 的 script setup 中
import { usePermissionStore } from '@/stores/modules/permission'
const permissionStore = usePermissionStore()
const menuList = computed(() => permissionStore.authorizedMenus)
```

### References

- [Source: implementation-plan-v2.md §2.2-2.5 — Auth Store 对接、侧边栏权限]
- [Source: v1 src/stores/session.ts — useSessionStore API]
- [Source: v1 src/stores/authBootstrap.ts — useAuthBootstrapStore API]
- [Source: v1 src/api/auth.ts — v1 auth API]

## Dev Agent Record

### Agent Model Used

{{agent_model_name_version}}

### Debug Log References

### Completion Notes List

- ✅ Task 1: 系统名称 "Cregis Custody Admin"，Logo 复制到 v2/public/，LoginLeftView 保留几何装饰
- ✅ Task 2: userStore 桥接 v1 sessionStore + authBootstrapStore，补充 accessToken/refreshToken/checkAndClearWorktabs 兼容字段
- ✅ Task 3: 登录页调用 v1 passwordFallbackLogin，移除 demo 账号选择器
- ✅ Task 3: 创建桥接文件解决 v1 @/ 引用：keys.ts, models.ts, request.ts, format.ts, text.ts
- ✅ Task 4: 创建 permission store 基于 authorizedEntryIds 过滤菜单
- ✅ Task 5: pnpm build 成功

### File List

- `v2/src/config/index.ts` — systemInfo.name → "Cregis Custody Admin"
- `v2/public/logo.svg` — 从 v1 复制
- `v2/index.html` — title + meta description
- `v2/src/components/core/views/login/LoginLeftView.vue` — 替换 Logo 为 img + 标题
- `v2/src/views/auth/login/index.vue` — 重写登录页（移除 demo 账号选择器，对接 v1 API）
- `v2/src/views/auth/login/style.css` — 简化样式
- `v2/src/store/modules/user.ts` — 桥接 v1 auth stores
- `v2/src/stores/keys.ts` — 新增桥接
- `v2/src/types/models.ts` — 新增桥接（扩展类型导出）
- `v2/src/api/request.ts` — 新增桥接
- `v2/src/utils/format.ts` — 新增桥接
- `v2/src/utils/text.ts` — 新增桥接

### File List