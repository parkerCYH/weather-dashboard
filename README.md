# weather

weather 是天氣儀表板(Next.js),自己的後端掛在同一個專案,路徑 `/api/v1/weather/*`。查天氣、搜尋 Place、存 Place 打自己的後端;Weather Summary、Favorite 與登入打 parker-api。國家與城市下拉選單讀前端靜態檔(`lib/locations.ts`),不打 API。畫面上的警告標記(紫外線 > 7、風速 > 20、24 小時雨量 > 10mm)在前端判斷。

訪客(guest)可查天氣、搜尋與收藏最多 3 個 Place(存在瀏覽器);登入後才看得到 Weather Summary,登入成功時 guest 收藏會清空。登入頁只有 Google 登入與 guest 入口;Parker 手動測用自己的 Google 帳號登入。

## 本機怎麼跑

1. 登入、收藏、Weather Summary 要先起本機 parker-api(見外層 repo `docs/services/parker-api/`)。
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

- `NEXT_PUBLIC_PARKER_API_URL`:parker-api 的網址,預設 `http://localhost:3002`。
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

`pnpm verify` 跑 lint、單元測試與 build。`pnpm test:api` 打本機 5434 的 `weather_dashboard`,連到別的資料庫會拒絕執行。Playwright 會自己起本機 parker-api(`../parker-api`)與本專案(先跑 migration),需要 parker-api 與本專案的兩個本機 Postgres;不連正式站、不用真的 Google、不打真的 Gemini。測試呼叫本機 parker-api 建立 House Player(沒有密碼)直接拿到 session token,寫進瀏覽器的 localStorage 當登入狀態,結束後刪掉自己建立的 House Player。Weather Summary 的 Player 測試會經本機 parker-api 打 Open-Meteo,離線會失敗。

## 正式站冒煙

部署完對正式站跑一次,不進預設 e2e:

```bash
pnpm exec playwright test -c playwright.smoke.config.ts --workers=3
```

- `SMOKE_WEATHER_URL`:weather 網址,預設 `https://weather-dashboard-nine-omega.vercel.app`。
- `SMOKE_API_URL`:parker-api 網址,預設 `https://parker-api.vercel.app`。
- 會在正式資料庫留下的資料:搜尋 Place 會存 Place。不打 Weather Summary、不測限流、不新增或刪除 Favorite、不用 Google 登入。

## AI 入口

天氣摘要用 `AI_PROVIDER` 手動切換,不會自動換另一個入口。

- `gateway`(預設):Vercel AI Gateway,模型由 `AI_GATEWAY_MODEL` 決定。
- `google`:要同時設 `GOOGLE_GENERATIVE_AI_API_KEY` 與 `AI_GOOGLE_MODEL`。

切到 `google` 免費金鑰以後,送去的內容會被 Google 拿去改進產品。
