# weather

weather 是純前端的天氣儀表板(Next.js)。查天氣、搜尋 Place、Weather Summary、Favorite 與登入都打 parker-api;國家與城市下拉選單讀前端靜態檔(`lib/locations.ts`),不打 API。畫面上的警告標記(紫外線 > 7、風速 > 20、24 小時雨量 > 10mm)在前端判斷。

訪客(guest)可查天氣、搜尋與收藏最多 3 個 Place(存在瀏覽器);登入後才看得到 Weather Summary,登入成功時 guest 收藏會清空。

## 本機怎麼跑

1. 先起本機 parker-api(見外層 repo `docs/services/parker-api/`)。
2. 安裝套件並啟動,port 3004:

```bash
pnpm install
pnpm dev
```

## 環境變數

- `NEXT_PUBLIC_PARKER_API_URL`:parker-api 的網址,預設 `http://localhost:3002`。

## 怎麼測

```bash
pnpm verify
pnpm test:unit
pnpm exec playwright test
```

`pnpm verify` 跑 lint、單元測試與 build。Playwright 會自己起本機 parker-api(`../parker-api`)與前端,需要本機 Postgres;不連正式站、不用真的 Google、不打真的 Gemini。Weather Summary 的 Player 測試會經本機 parker-api 打 Open-Meteo,離線會失敗。
