const fetch = require('node-fetch');

const DEFAULT_MODEL = 'gemini-2.5-flash';
const MAX_BODY_BYTES = 64 * 1024;
const MAX_OUTPUT_TOKENS = 1024;
const REQUEST_TIMEOUT_MS = 40000;

function fail(res, status, message) {
  res.status(status).json({ error: message });
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    fail(res, 405, 'Method not allowed');
    return;
  }

  const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
  if (!GEMINI_API_KEY) {
    fail(res, 500, 'GEMINI_API_KEY not set');
    return;
  }

  const rawBody = typeof req.body === 'string' ? req.body : JSON.stringify(req.body || {});
  if (rawBody.length > MAX_BODY_BYTES) {
    fail(res, 413, 'Request body too large');
    return;
  }

  let payload;
  try {
    payload = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
  } catch (err) {
    fail(res, 400, 'Invalid JSON body');
    return;
  }
  if (!payload || !Array.isArray(payload.contents) || payload.contents.length === 0) {
    fail(res, 400, 'Missing contents');
    return;
  }

  // 只转发对话内容，输出上限交给服务端控制，避免接口被当作无限代理
  const safePayload = {
    contents: payload.contents,
    generationConfig: {
      ...(payload.generationConfig || {}),
      maxOutputTokens: Math.min(
        Number(payload.generationConfig?.maxOutputTokens) || MAX_OUTPUT_TOKENS,
        MAX_OUTPUT_TOKENS
      )
    }
  };

  const model = process.env.GEMINI_MODEL || DEFAULT_MODEL;
  const GEMINI_API_URL = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${GEMINI_API_KEY}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(GEMINI_API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(safePayload),
      signal: controller.signal
    });
    const text = await response.text();
    let data;
    try {
      data = JSON.parse(text);
    } catch (jsonErr) {
      fail(res, 502, 'Gemini API 返回非 JSON');
      return;
    }
    if (!response.ok) {
      console.error('Gemini API error:', response.status, data?.error?.message);
      fail(res, 502, 'Gemini API 请求失败');
      return;
    }
    res.status(200).json(data);
  } catch (err) {
    const aborted = err.name === 'AbortError';
    console.error('Gemini API 调用失败:', aborted ? 'timeout' : err.message);
    fail(res, aborted ? 504 : 500, aborted ? 'Gemini API 请求超时' : 'Gemini API 调用失败');
  } finally {
    clearTimeout(timer);
  }
};
