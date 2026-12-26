# weather

weather 是天氣儀表板(Next.js),自己的後端掛在同一個專案,路徑 `/api/v1/weather/*`。查天氣、搜尋 Place、存 Place 打自己的後端;Weather Summary、Favorite 與登入也打自己的後端;只有登入時會到 parker-api(標準登入服務)。國家與城市下拉選單讀前端靜態檔(`lib/locations.ts`),不打 API。畫面上的警告標記(紫外線 > 7、風速 > 20、24 小時雨量 > 10mm)在前端判斷。

訪客(guest)可查天氣、搜尋與收藏最多 3 個 Place(存在瀏覽器);登入後才看得到 Weather Summary,登入成功時 guest 收藏會清空。登入頁只有 Google 登入與 guest 入口;Parker 手動測用自己的 Google 帳號登入。

## 本機怎麼跑

用 Node 24(`package.json` 的 `engines.node` 是 `24.x`,`.node-version` 是 24)。

1. 要走 Google 登入才需要起本機 parker-api(見外層 repo `docs/services/parker-api/`);本機可改用測試帳號。
2. 起自己的資料庫(Postgres 18,port 5434、資料庫 `weather_dashboard`)並跑 migration。
3. 安裝套件並啟動,port 3004:

```bash
docker compose up -d
pnpm install
pnpm db:migrate
DATABASE_URL=postgres://weather:weather@localhost:5434/weather_dashboard pnpm dev
```

改 schema 後用 `pnpm db:generate` 產生 migration。

## 環境變數

- `APP_URL`:weather 自己的網址,預設 `http://localhost:3004`。
- `BETTER_AUTH_SECRET`:簽 cookie 的密鑰,正式環境一定要設。
- `PARKER_AUTH_URL`:登入服務網址,預設 `http://localhost:3002/api/v1/auth/better/oauth2`。
- `PARKER_CLIENT_ID`、`PARKER_CLIENT_SECRET`:在 parker-api 用 `pnpm oauth-client create` 登記拿到,導回網址是 `<APP_URL>/api/v1/weather/auth/callback/parker`。
- `TEST_ACCOUNTS_ENABLED`:設 `true` 才開 `POST /api/v1/weather/auth/test-accounts`;`VERCEL_ENV=production` 或資料庫不是本機 `weather_dashboard` 時一律 404。
- `DATABASE_URL`:自己的 Postgres 連線字串。
- `KV_REST_API_URL`、`KV_REST_API_TOKEN`:Upstash Redis,給快取與流量限制用;沒設定就用記憶體。
- `SENTRY_DSN`:錯誤紀錄,沒設定就不送。
- `OPEN_METEO_URL`:覆寫 Open-Meteo 網址,只有測試用。

## 怎麼測

```bash
pnpm verify
pnpm test:unit
pnpm test:api
pnpm exec playwright test
```

`pnpm verify` 跑 lint、單元測試與 build。`pnpm test:api` 打本機 5434 的 `weather_dashboard`,連到別的資料庫會拒絕執行。Playwright 會自己起 Open-Meteo 替身與本專案(先跑 migration),只需要本專案的本機 Postgres;用測試帳號登入,不啟動 parker-api、不連正式站、不用真的 Google、不呼叫真的 AI。

完整登入測試不放進 CI,要手動跑:

```bash
pnpm test:full-login
```

它需要旁邊的 `../parker-api`(已 `pnpm install`、有 `.env`、資料庫已跑 migration,預設 5433,可用 `PARKER_DATABASE_URL` 改)、本專案的資料庫,以及空著的 port 3002。測試會自己啟動與關掉 parker-api,Google 用替身。

## 正式站冒煙

部署完對正式站跑一次,不進預設 e2e:

```bash
pnpm exec playwright test -c playwright.smoke.config.ts --workers=3
```

- `SMOKE_WEATHER_URL`:weather 網址,預設 `https://weather-dashboard-nine-omega.vercel.app`。
- 會在正式資料庫留下的資料:搜尋 Place 會存 Place。不打 Weather Summary、不測限流、不新增或刪除 Favorite、不用 Google 登入。

## AI 入口

天氣摘要用 `AI_PROVIDER` 手動切換,不會自動換另一個入口。

- `gateway`(預設):Vercel AI Gateway,模型由 `AI_GATEWAY_MODEL` 決定。
- `google`:要同時設 `GOOGLE_GENERATIVE_AI_API_KEY` 與 `AI_GOOGLE_MODEL`。

切到 `google` 免費金鑰以後,送去的內容會被 Google 拿去改進產品。

## 部署分支與 health

`vercel.json` 的 `git.deploymentEnabled` 只開 `production`,其他分支(含名稱有斜線的)推上去不部署。

`GET /api/v1/weather/health` 不用登入,回:

- `status`:固定 `ok`。
- `commit`:正在跑的 commit,沒有時是 `null`。
- `node`:正在跑的 Node 版本。
- `databaseMigration`:資料庫已套用的最後一支 migration 名稱。連不上、查詢失敗或超過 2 秒(連線與查詢各自計時)是 `null`;套到這版程式不認得的 migration(例如退版後)是 `unknown`。
- `codeMigration`:這一版程式帶的最後一支 migration 名稱,build 時從 `drizzle/meta/_journal.json` 打包進去。

## 正式資料庫 migration

Vercel 部署正式環境時自動跑,不用手動執行。`vercel.json` 的 build 指令先跑 `pnpm build`,過了才跑 `db:migrate:deploy`,任一步失敗就不換版。`VERCEL_ENV` 不是 `production` 時跳過;是 `production` 但沒有 `DATABASE_URL` 時失敗。
