# Global Data Atlas

Global Data Atlas 是一個全球產業資料地圖 MVP。第一版先聚焦三個產業：

- 記憶體
- 功率元件
- 被動元件

這個專案由 `Standing07/power-atlas` 的靜態網站骨架改寫而來，保留 Git 歷史與來源脈絡，但產品定位已從全球電力地圖改成全球產業資料地圖。

## 技術棧

- React
- Vite
- Tailwind CSS
- ECharts
- 靜態 JSON 資料

MVP 不先導入資料庫或自動爬蟲。資料欄位穩定後，再評估要不要增加後台、爬蟲、資料庫或定期更新流程。

## 資料格式

主要資料在 `src/data/atlas.json`。每筆公司或國家資料都需要包含：

- 產業 id
- 國家 ISO-3 / ISO-2
- 公司或角色描述
- 年份
- 來源網址
- 可信度：`high`、`medium`、`low`

資料驗證腳本會檢查必填欄位、ISO 國碼、來源網址、年份與產業 id。

## 本地開發

```bash
npm ci
npm run validate:data
npm run dev
npm run build
```

## 部署方向

目前適合部署成純靜態網站，例如 Vercel、Netlify、GitHub Pages 或其他支援 Vite build output 的服務。

## Git remotes

- `origin`: `https://github.com/forsmileangel/global-data-atlas.git`
- `upstream`: `https://github.com/Standing07/power-atlas.git`

`upstream` 保留作為原始架構參考；後續主要開發會在 `global-data-atlas` 進行。
