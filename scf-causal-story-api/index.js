/**
 * 腾讯云云函数 SCF (Node.js 18+) —— 因果纪实 · 商业产业视频联网生成引擎
 * 零外部依赖（直接粘贴到腾讯云 SCF 在线编辑器即可部署）
 *
 * 环境变量配置说明：
 * - LLM_API_BASE: OpenAI 兼容接口地址，例如：
 *     DeepSeek: https://api.deepseek.com/v1
 *     通义千问 DashScope: https://dashscope.aliyuncs.com/compatible-mode/v1
 *     腾讯混元: https://api.hunyuan.cloud.tencent.com/v1
 *     Moonshot Kimi: https://api.moonshot.cn/v1
 * - LLM_API_KEY: 大模型 API Key（必填）
 * - LLM_MODEL: 模型名称，如 deepseek-chat / qwen-plus / hunyuan-turbo / moonshot-v1-32k
 * - LLM_ENABLE_SEARCH: 设为 "true" 时开启大模型自带联网（如通义千问 DashScope / 腾讯混元）
 * - BOCHA_API_KEY: 博查 Web Search API Key（国内直连，可选）
 * - TAVILY_API_KEY: Tavily Web Search API Key（可选）
 * - ACCESS_TOKEN: 自定义前端访问鉴权口令（强烈建议配置，与前端 X-Access-Token 一致）
 */

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, X-Access-Token, Authorization',
  'Content-Type': 'application/json; charset=utf-8'
};

function makeResponse(statusCode, bodyObj) {
  return {
    isBase64Encoded: false,
    statusCode,
    headers: CORS_HEADERS,
    body: JSON.stringify(bodyObj)
  };
}

function getHeader(headers, name) {
  if (!headers) return '';
  const target = name.toLowerCase();
  for (const [k, v] of Object.entries(headers)) {
    if (k.toLowerCase() === target) return String(v || '');
  }
  return '';
}

async function searchWithBocha(query, apiKey) {
  const resp = await fetch('https://api.bochaai.com/v1/web-search', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      query,
      freshness: 'noLimit',
      summary: true,
      count: 6
    })
  });
  if (!resp.ok) {
    throw new Error(`Bocha Search HTTP ${resp.status}`);
  }
  const data = await resp.json();
  const items = (data && data.data && data.data.webPages && data.data.webPages.value) || [];
  return items.map((item) => ({
    title: item.name || item.url,
    url: item.url,
    snippet: item.summary || item.snippet || ''
  }));
}

async function searchWithTavily(query, apiKey) {
  const resp = await fetch('https://api.tavily.com/search', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      api_key: apiKey,
      query,
      search_depth: 'advanced',
      max_results: 6
    })
  });
  if (!resp.ok) {
    throw new Error(`Tavily Search HTTP ${resp.status}`);
  }
  const data = await resp.json();
  const items = (data && data.results) || [];
  return items.map((item) => ({
    title: item.title || item.url,
    url: item.url,
    snippet: item.content || ''
  }));
}

function extractJsonBlock(text) {
  const raw = String(text || '').trim();
  const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : raw;
  const start = candidate.indexOf('{');
  const end = candidate.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) {
    throw new Error('模型未返回有效 JSON 结构');
  }
  return JSON.parse(candidate.slice(start, end + 1));
}

function buildSystemPrompt(style, aspectRatio, duration) {
  const s = style || {};
  const channelName = s.channelName || '我的商业观察';
  const themeName = s.themeName || '暗黑蓝图纪实';
  const narratorTone = s.narratorTone || '冷静克制田野派';
  const clipSeconds = s.clipSeconds || '8-10s';
  const visualPrefix = s.visualPrefix || '电影级写实纪实摄影，暗调冷峻工业光影，35mm镜头微景深';
  const negativeConstraints = s.negativeConstraints || '无水印、无多余文字与Logo、非卡通、无现代穿帮、无畸变闪烁';

  return `你是一位顶级商业、产业与人物深度纪录片总策划（参考抖音高赞账号「因果罐头」的6章节蓝图纪实叙事框架，同时严格保留创作者「${channelName}」的个人风格）。

创作者个人 Style DNA：
- 频道名：${channelName}
- 视觉主题：${themeName}
- 口播人设语气：${narratorTone}
- AI 视频单镜时长规范：${clipSeconds}（必须采用中文分段运镜：【第一阶段 0-4s】...；【第二阶段 4-9s】...）
- 画面画风前缀：${visualPrefix}
- 严格负向约束：${negativeConstraints}
- 画幅比例：${aspectRatio || '16:9'}，目标成片时长：约 ${duration || 12} 分钟

输出要求（极其严格）：
1. 必须优先使用提供的「联网调研参考资料」中的真实数据、招股书数字、市占率、年份与产业事实；禁止臆造虚假数字。
2. 必须输出严格合法的纯 JSON 对象（不要任何 Markdown 以外的多余解释），字段结构如下：
{
  "topic": "核心选题名",
  "region": "地域/产业带",
  "duration": 12,
  "contrast": "封面顶部黄白反差大字（10-14字，突出惊人价格/产值反差）",
  "hook": "底部红底白字悬念设问（可用 / 分两行，14-20字）",
  "painPoint": "前30秒生活消费痛点切入（1-2句）",
  "coverPrompt": "完整中文封面 AI 生图提示词（融合画风前缀 + 暗黑高对比构图 + 负向约束）",
  "chapters": [
    {
      "id": "CH.01",
      "shortLabel": "4字短标签",
      "title": "章节标题",
      "durationMin": 1.5,
      "vizType": "kpi | dotmatrix | flow | waffle | waffle_danger | closing 之一",
      "vizLabel": "推荐数据可视化组件名称",
      "stampText": "红章文案如 暴利差 · MARGIN",
      "narration": "本章深度口播核心内容（含真实数据与因果逻辑，120-200字）",
      "subtitles": ["6-12字短句1", "6-12字短句2", "6-12字短句3"],
      "prompt": "完整中文AI视频分段提示词（含画风前缀 + 第一阶段/第二阶段运镜 + 画幅 + 负向约束）"
    }
  ]
}
3. chapters 数组必须严格包含 6 个章节（CH.01 引言账本反差 -> CH.02 历史溯源 -> CH.03 技术/供应链破局 -> CH.04 规模壁垒 -> CH.05 危机反噬 -> CH.06 时代注脚），vizType 依次覆盖 kpi, dotmatrix, flow, waffle, waffle_danger, closing。`;
}

async function callLLM({ apiBase, apiKey, model, enableSearch, systemPrompt, userPrompt }) {
  const base = apiBase.replace(/\/+$/, '');
  const endpoint = base.endsWith('/chat/completions') ? base : `${base}/chat/completions`;

  const body = {
    model,
    temperature: 0.6,
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt }
    ]
  };

  if (enableSearch) {
    body.enable_search = true;
  }

  const resp = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`
    },
    body: JSON.stringify(body)
  });

  if (!resp.ok) {
    const errText = await resp.text();
    throw new Error(`LLM HTTP ${resp.status}: ${errText.slice(0, 220)}`);
  }

  const json = await resp.json();
  const content = json && json.choices && json.choices[0] && json.choices[0].message && json.choices[0].message.content;
  if (!content) {
    throw new Error('LLM 返回内容为空');
  }
  return content;
}

exports.main_handler = async (event) => {
  const method = (
    event.httpMethod ||
    (event.requestContext && event.requestContext.http && event.requestContext.http.method) ||
    'POST'
  ).toUpperCase();

  if (method === 'OPTIONS') {
    return makeResponse(200, { ok: true });
  }

  const expectedToken = (process.env.ACCESS_TOKEN || '').trim();
  if (expectedToken) {
    const clientToken = getHeader(event.headers, 'x-access-token').trim();
    if (clientToken !== expectedToken) {
      return makeResponse(401, { error: '鉴权失败：X-Access-Token 不匹配' });
    }
  }

  let payload = {};
  try {
    if (typeof event.body === 'string' && event.body.trim()) {
      const rawBody = event.isBase64Encoded
        ? Buffer.from(event.body, 'base64').toString('utf-8')
        : event.body;
      payload = JSON.parse(rawBody);
    } else if (event.body && typeof event.body === 'object') {
      payload = event.body;
    } else if (event.action || event.topic) {
      payload = event;
    }
  } catch (err) {
    return makeResponse(400, { error: `请求体 JSON 解析失败: ${err.message}` });
  }

  const action = payload.action || (method === 'GET' ? 'ping' : 'generate');
  if (action === 'ping') {
    return makeResponse(200, {
      ok: true,
      service: 'scf-causal-story-api',
      modelConfigured: Boolean(process.env.LLM_API_KEY),
      searchConfigured: Boolean(process.env.BOCHA_API_KEY || process.env.TAVILY_API_KEY || process.env.LLM_ENABLE_SEARCH === 'true'),
      timestamp: new Date().toISOString()
    });
  }

  const topic = String(payload.topic || '').trim();
  if (!topic) {
    return makeResponse(400, { error: '缺少必填参数 topic（核心选题）' });
  }

  const apiKey = (process.env.LLM_API_KEY || '').trim();
  const apiBase = (process.env.LLM_API_BASE || 'https://api.deepseek.com/v1').trim();
  const model = (process.env.LLM_MODEL || 'deepseek-chat').trim();
  if (!apiKey) {
    return makeResponse(500, { error: '腾讯云 SCF 未配置环境变量 LLM_API_KEY' });
  }

  const searchMode = payload.searchMode || 'auto';
  const bochaKey = (process.env.BOCHA_API_KEY || '').trim();
  const tavilyKey = (process.env.TAVILY_API_KEY || '').trim();
  const enableLlmSearch = process.env.LLM_ENABLE_SEARCH === 'true' || searchMode === 'llm_search';

  let sources = [];
  let searchProvider = enableLlmSearch ? 'LLM Built-in Search' : 'None';

  if (searchMode !== 'llm_search') {
    const query = `${topic} ${payload.region || ''} 产业链 产值 市占率 招股书 商业模式 危机`.trim();
    try {
      if (bochaKey) {
        sources = await searchWithBocha(query, bochaKey);
        searchProvider = 'Bocha Web Search';
      } else if (tavilyKey) {
        sources = await searchWithTavily(query, tavilyKey);
        searchProvider = 'Tavily Web Search';
      }
    } catch (searchErr) {
      searchProvider = `Search Fallback (${searchErr.message})`;
    }
  }

  const researchContext = sources.length > 0
    ? sources.map((s, idx) => `[${idx + 1}] ${s.title}\nURL: ${s.url}\n摘要: ${s.snippet}`).join('\n\n')
    : '（未提供外部搜索摘要，请结合公开已知产业事实或模型自带联网检索完成严谨分析，无法确认的精确数字请注明“约/据公开资料”。）';

  const systemPrompt = buildSystemPrompt(payload.style, payload.aspectRatio, payload.duration);
  const userPrompt = `请为以下商业/产业/人物选题生成完整的 6 章节纪录片推盘全案 JSON：
- 核心选题：${topic}
- 地域/产业带（若留空请自动补全）：${payload.region || '请根据事实自动补全'}
- 目标时长：${payload.duration || 12} 分钟
- 用户指定的反差大字（若留空请自动提炼）：${payload.contrast || '请根据真实数据自动提炼'}
- 用户指定的红框设问（若留空请自动提炼）：${payload.hook || '请自动提炼强悬念设问'}
- 用户指定的开篇痛点（若留空请自动构思）：${payload.painPoint || '请从普通人日常消费场景切入'}

以下是实时联网调研参考资料：
${researchContext}`;

  try {
    const llmText = await callLLM({
      apiBase,
      apiKey,
      model,
      enableSearch: enableLlmSearch,
      systemPrompt,
      userPrompt
    });
    const plan = extractJsonBlock(llmText);
    return makeResponse(200, {
      ok: true,
      plan,
      sources: sources.map(({ title, url }) => ({ title, url })),
      meta: {
        model,
        searchProvider,
        generatedAt: new Date().toISOString()
      }
    });
  } catch (err) {
    return makeResponse(502, {
      error: `云端生成失败: ${err.message}`,
      sources: sources.map(({ title, url }) => ({ title, url }))
    });
  }
};
