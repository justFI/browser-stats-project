const express = require('express');
const path = require('path');
require('dotenv').config();

const geminiHandler = require('./api/gemini');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json({ limit: '64kb' }));
app.use(express.static(path.join(__dirname, 'public')));

app.post('/api/gemini', (req, res) => {
  Promise.resolve(geminiHandler(req, res)).catch((err) => {
    console.error('Unhandled error in /api/gemini:', err.message);
    if (!res.headersSent) res.status(500).json({ error: '服务器内部错误' });
  });
});

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`Browser Stats running at http://localhost:${PORT}`);
  if (!process.env.GEMINI_API_KEY) {
    console.warn('提示：GEMINI_API_KEY 未设置，AI 分析功能将不可用（页面仍可正常浏览）。');
  }
});
