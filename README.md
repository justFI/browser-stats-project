# Browser Stats Project

展示全球浏览器市场份额，并通过 Gemini AI 提供市场分析、浏览器对比和趋势预测。前端为静态页面，后端为 Vercel Serverless Function（`api/gemini.js`），安全代理 Gemini API。

## 本地开发

```sh
npm install
cp .env.example .env   # 填入 GEMINI_API_KEY
npm run dev            # http://localhost:3000
```

或使用 Vercel CLI：`npx vercel dev`。

## 部署到 Vercel

1. 推送代码到 GitHub。
2. 在 [vercel.com](https://vercel.com/) 导入仓库。
3. 在 Vercel 项目设置中添加环境变量 `GEMINI_API_KEY`（可选 `GEMINI_MODEL`，默认 `gemini-2.5-flash`）。
4. 部署后自动分配公开网址。

## 目录结构

- `public/index.html`：主页面
- `public/script.js`：前端逻辑（数据渲染、图表、AI 调用）
- `api/gemini.js`：Vercel Serverless Function，代理 Gemini API（校验请求、限制输出、超时控制）
- `server.js`：本地 Express 开发服务器（复用 `api/gemini.js`）
- `.env.example`：环境变量示例

## 环境变量说明

- `GEMINI_API_KEY`：Google Gemini API 密钥，**不要上传 .env 文件到仓库**。
- `GEMINI_MODEL`：可选，默认 `gemini-2.5-flash`。

## License

MIT
