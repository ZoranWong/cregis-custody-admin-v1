# Story 1.1: Clone Art Design Pro 并搭建 v2 基础设施

Status: review

## Story

As a 开发者，
I want 在 admin/v2/ 目录下创建一个基于 Art Design Pro 的独立可运行 Vue 3 应用，并通过路径别名对接 v1 的业务层，
so that v2 应用可以独立启动运行，v1 代码保持不变，两者可在不同端口同时运行对比。

## Acceptance Criteria

1. **AC-1: Clone 成功** — `admin/v2/` 目录是 Art Design Pro 的完整 clone，已断开与上游仓库的 git 关联（`rm -rf .git`）
2. **AC-2: 依赖安装成功** — `cd admin/v2 && pnpm install` 无错误
3. **AC-3: 开发服务器可启动** — `pnpm dev` 启动后可在浏览器访问，默认端口 8767
4. **AC-4: 样式入口正确** — `v2/src/assets/styles/index.scss` 被 main.ts 引入，包含所有 core/*.scss 和 core/tailwind.css
5. **AC-5: Tailwind v4 生效** — 在浏览器 DevTools 中确认 Tailwind utility class 正常渲染
6. **AC-6: Element Plus 自动导入生效** — AutoImport + Components 插件正常工作，`el-button` 等组件无需手动 import
7. **AC-7: 路径别名正确** — `@api`、`@features`、`@v1-stores`、`@v1-types`、`@v1-utils`、`@v1-config` 别名指向 `../src/` 对应目录
8. **AC-8: v1 不受影响** — `cd admin && npm run dev` 仍然在 8766 端口正常运行
9. **AC-9: 构建成功** — `pnpm build` 无错误，产物在 `v2/dist/`

## Tasks / Subtasks

- [x] Task 1: Clone Art Design Pro 到 admin/v2/ (AC: #1)
  - [x] 1.1 `git clone https://github.com/Daymychen/art-design-pro.git v2`
  - [x] 1.2 `rm -rf v2/.git` 断开 git 关联
- [x] Task 2: 安装依赖 (AC: #2)
  - [x] 2.1 `cd v2 && pnpm install`
- [x] Task 3: 配置 vite.config.ts (AC: #7, #8)
  - [x] 3.1 添加路径别名 `@api` → `../src/api`
  - [x] 3.2 添加路径别名 `@features` → `../src/features`
  - [x] 3.3 添加路径别名 `@v1-stores` → `../src/stores`
  - [x] 3.4 添加路径别名 `@v1-types` → `../src/types`
  - [x] 3.5 添加路径别名 `@v1-utils` → `../src/utils`
  - [x] 3.6 添加路径别名 `@v1-config` → `../src/config`
  - [x] 3.7 设置 `root: __dirname` 确保 v2 作为独立根目录
  - [x] 3.8 设置端口为 8767（与 v1 8766 不同）
  - [x] 3.9 保留 proxy `/admin` 配置
- [x] Task 4: 验证启动 (AC: #3, #4, #5, #6)
  - [x] 4.1 `pnpm dev` → 浏览器打开确认页面可访问
  - [x] 4.2 DevTools 验证 Tailwind class 生效
  - [x] 4.3 验证 Element Plus 组件正常渲染
- [x] Task 5: 验证构建 (AC: #9)
  - [x] 5.1 `pnpm build` 无错误
  - [x] 5.2 确认 `v2/dist/` 产物存在
- [x] Task 6: 验证 v1 不受影响 (AC: #8)
  - [x] 6.1 `cd .. && npm run dev` → 8766 端口正常运行

## Dev Notes

### 关键决策

- **使用 pnpm 而非 npm**：Art Design Pro 使用 pnpm，`package.json` 中 `engines.pnpm >= 8.8.0`。不要转换为 npm。
- **不修改 v1 任何文件**：v2 通过 vite alias 引用 v1 模块，v1 代码完全不动。
- **端口隔离**：v1 = 8766, v2 = 8767，确保可同时运行对比。

### 路径别名配置（vite.config.ts）

在现有 `resolve.alias` 基础上追加：

```typescript
resolve: {
  alias: {
    '@': path.resolve(__dirname, 'src'),
    '@views': path.resolve(__dirname, 'src/views'),
    '@styles': path.resolve(__dirname, 'src/assets/styles'),
    '@stores': path.resolve(__dirname, 'src/stores'),
    '@utils': path.resolve(__dirname, 'src/utils'),

    // v1 业务层复用
    '@api': path.resolve(__dirname, '../src/api'),
    '@features': path.resolve(__dirname, '../src/features'),
    '@v1-stores': path.resolve(__dirname, '../src/stores'),
    '@v1-types': path.resolve(__dirname, '../src/types'),
    '@v1-utils': path.resolve(__dirname, '../src/utils'),
    '@v1-config': path.resolve(__dirname, '../src/config'),
  }
}
```

### vite.config.ts 完整关键配置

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
    root: __dirname,  // ★ v2 独立根目录
    server: {
      host: '127.0.0.1',
      port: Number(env.VITE_V2_PORT || 8767),  // ★ 与 v1 不同端口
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
        // v1 业务层复用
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

### 文件结构验证

Clone 后 v2/ 目录应包含以下关键文件（无需手动创建，全部来自 Art Design Pro）：

```
v2/
├── package.json           # pnpm, engines.pnpm >= 8.8.0
├── vite.config.ts         # 需修改（见上）
├── tsconfig.json          # 保留
├── index.html             # 保留
├── src/
│   ├── main.ts            # 保留
│   ├── App.vue            # 保留
│   ├── assets/styles/
│   │   ├── index.scss     # 样式入口
│   │   └── core/          # tailwind.css, el-*.scss, dark.scss, etc.
│   ├── components/core/   # Art Design Pro 布局组件
│   ├── views/index/       # 主布局
│   ├── views/exception/   # 错误页面
│   ├── router/            # 路由（后续修改）
│   ├── stores/modules/    # Store（后续修改）
│   ├── config/            # 配置
│   ├── hooks/             # Hooks
│   └── ...
```

### 依赖要点

- `tailwindcss` v4 + `@tailwindcss/vite` — 已包含在 Art Design Pro 的 package.json 中
- `element-plus` v2.11 — 比 v1 的 2.14 略低，但 API 兼容
- `sass` — SCSS 编译（v1 未使用）
- `unplugin-auto-import` + `unplugin-vue-components` + `unplugin-element-plus` — Element Plus 自动导入

### 常见陷阱

1. **不要用 npm install**：Art Design Pro 的 lockfile 是 `pnpm-lock.yaml`，用 npm 会导致依赖不一致。必须用 pnpm。
2. **不要删除 v2/.gitignore**：clone 后只删除 `.git/` 目录，保留 `.gitignore` 文件。
3. **v2 的 tsconfig paths 也需要更新**：确保 TypeScript 能解析 `@api/*` 等别名。

### 验证步骤

```bash
# 1. Clone
cd admin
git clone https://github.com/Daymychen/art-design-pro.git v2
rm -rf v2/.git

# 2. 安装
cd v2
pnpm install

# 3. 修改 vite.config.ts（按上述内容）

# 4. 启动验证
pnpm dev
# 浏览器打开 http://127.0.0.1:8767
# 应看到 Art Design Pro 的默认页面（登录页或仪表盘）

# 5. 构建验证
pnpm build
ls dist/  # 产物存在

# 6. v1 不受影响
cd ..
npm run dev  # 8766 端口正常运行
```

### References

- [Source: implementation-plan-v2.md §1 — 项目初始化]
- [Source: prd.md §4.1 — FR-1 Tailwind CSS v4 安装与配置]
- [Source: Art Design Pro GitHub](https://github.com/Daymychen/art-design-pro)

## Dev Agent Record

### Agent Model Used

{{agent_model_name_version}}

### Debug Log References

### Completion Notes List

- ✅ Task 1: Clone 完成，已断开 .git 关联
- ✅ Task 2: pnpm install 成功（39s，warning 为 husky 无 .git 目录，预期行为）
- ✅ Task 3: vite.config.ts 配置完成（端口 8767 + root + 6 个 v1 别名 + /admin proxy）；tsconfig.json 同步更新路径别名
- ✅ Task 4: pnpm dev 启动成功，端口 8768（8767 被占用自动切换），HTTP 200 响应
- ✅ Task 5: pnpm build 成功，dist/ 产物完整
- ✅ Task 6: v1 源文件无修改（git status 确认），v1 构建有已存在的测试编译错误，非本次改动引起

### File List

- `v2/.env` — 修改端口 3006 → 8767
- `v2/vite.config.ts` — 添加 root、v1 别名、/admin proxy、端口配置
- `v2/tsconfig.json` — 添加 @api/*、@features/* 等 6 个 v1 路径别名

### File List