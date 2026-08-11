# Admin Frontend

`frontend/admin` 是独立的 Admin 后台前端工程，当前按 `Vue 3 + TypeScript + Vite + Pinia + Vue Router` 组织，不再参与 `custody-admin` 的 `jar` 打包。

唯一前端架构真源：

- [ML-001 Admin Bootstrap Architecture Scoping Freeze](../../docs/execution/architecture/ML-001-RB-ADMIN-BOOTSTRAP-architecture-scoping-freeze.md)

## 目录角色

- `src/`：真实 Admin 前端源码
- `assets/`：原型基座样式和过渡期静态资源
- `index.html`：Vite 应用入口
- `package.json`：前端脚本与依赖

当前 `assets/admin-app.js` 和 `dev_server.py` 不再是主开发入口，只作为过渡参考保留，后续会继续清理。

## 本地开发

1. 安装前端依赖

```bash
cd frontend/admin
npm install
```

2. 启动后端 API

```bash
mvn clean install -DskipTests -pl custody-admin -am
cd custody-admin
mvn -q -DskipTests spring-boot:run
```

说明：

- 不要在仓库根目录直接执行 `mvn clean install -DskipTests spring-boot:run -pl custody-admin -am`
- 在当前多模块结构下，这会把 `spring-boot:run` 绑定到父 `pom`，从而因找不到主类失败
- 本地如果只需要验证 `Admin login / MFA`，也应使用 Redis-backed 认证态
  这样可以确保 `Sa-Token` 的 `token / session / temp-token`、首次激活邀请 token、以及 MFA 清关 token 都与正式环境一致地走 Redis

3. 启动前端开发服务

```bash
cd frontend/admin
npm run dev
```

默认会把 `/admin/*` 代理到 `http://127.0.0.1:20020`。

如果后端端口不同，可以显式覆盖：

```bash
cd frontend/admin
VITE_ADMIN_BACKEND=http://127.0.0.1:20023 npm run dev
```

4. 打开页面

```text
http://localhost:8766/
```

说明：

- 如需验证 `First Activation Step 5 passkey`，请优先使用 `localhost` 打开前端，而不是 `127.0.0.1`
- 当前后端 `passkey.rp.id=localhost`，使用 `localhost` 可以避免本地 WebAuthn origin 不匹配导致的 `PASSKEY_VERIFICATION_FAILED`

## 首登 MFA 验证环境

如果要验证 “首次登录 -> 设置 TOTP -> 保存恢复码 -> 二次验证 -> 进入系统” 链路，建议单独起一套带测试运营账号的后端：

```bash
cd custody-admin
mvn -q -DskipTests spring-boot:run \
  -Dspring-boot.run.arguments="--server.port=20023 \
  --admin.bootstrap-operator.enabled=true \
  --admin.bootstrap-operator.email=ops.firsttime@cregis.com \
  --admin.bootstrap-operator.username=ops-firsttime \
  --admin.bootstrap-operator.password=Password123 \
  --admin.bootstrap-operator.role=OPERATIONS \
  --admin.bootstrap-operator.reset-mfa=true \
  --admin.bootstrap-kyb.enabled=true \
  --admin.bootstrap-kyb.operator-email=ops.firsttime@cregis.com"
```

说明：

- `spark.login.enable-mfa=true` 已在 `custody-admin` 打开
- 本地也应使用 Redis-backed 认证态，以避免激活链路和强认证链路出现环境分叉
- `admin.bootstrap-operator.reset-mfa=true` 只建议用于本地验收账号，会清掉该测试账号已有的 TOTP / Passkey 记录，保证能稳定复现首登安全链路
- `admin.bootstrap-kyb.enabled=true` 会重建两条本地 canonical KYB 测试案件：`KYB-E2E-APPROVE` 和 `KYB-E2E-SUPPLEMENT`
- `admin.activation.public-base-url` 可覆盖员工首次激活邮件里的公网前端地址；未配置时回退到 `custody.home.url`

前端联调方式：

```bash
cd frontend/admin
VITE_ADMIN_BACKEND=http://127.0.0.1:20023 npm run dev
```

## 常用脚本

```bash
npm run dev
npm run typecheck
npm run build
npm run test
npm run test:e2e
```

说明：

- `npm test` 只跑 `Vitest` 单测
- `npm run test:e2e` 跑 `Playwright` 浏览器级 smoke
- `Playwright` 默认使用本机 `Google Chrome` 渠道；如需覆盖，可传 `PLAYWRIGHT_CHANNEL`
- 默认会自动拉起：
  - `custody-admin`：`127.0.0.1:20033`
  - `frontend/admin`：`127.0.0.1:8776`
- 默认会用本地测试账号 `ops.e2e@cregis.com / Password123` 走首登 MFA 链路，默认角色为 `ADMIN`，这样能覆盖全部 Admin 入口；如需覆盖，可传：
  - `E2E_ADMIN_EMAIL`
  - `E2E_ADMIN_USERNAME`
  - `E2E_ADMIN_PASSWORD`
  - `E2E_ADMIN_ROLE`
  - `E2E_ADMIN_BACKEND_PORT`
  - `E2E_ADMIN_FRONTEND_PORT`
  - 如果不传 `E2E_ADMIN_EMAIL / E2E_ADMIN_USERNAME`，Playwright 会为每次运行自动生成一条新的测试运营账号，避免历史 MFA 状态污染

## 当前已接通的主链路

- `Password login -> MFA required`
- 首登未配置 TOTP：强制进入 `MFA setup`
- 配置完成后：强制进入 `MFA challenge`
- 登录后进入 `Operations Home`
- `KYB workbench -> case detail`
- `Security` 页面支持刷新 recovery codes 与 passkey 注册
- `Playwright` smoke 已覆盖：`login -> MFA setup -> recovery code -> MFA challenge -> Operations Home -> Security -> KYB workbench -> case detail -> export / decision dialog`
- 当前 `Playwright` 还会对 seeded case 执行真实动作提交：`request documents` 与 `approve`
# cregis-custody-admin-v1
