# 因果纪实 · 商业产业视频推盘模拟器（GitHub Pages + 腾讯云 SCF 联网版）

融合抖音「因果罐头」6 章节蓝图纪实结构与个人电影感分段风格的交互式视频推盘工具。通过 **GitHub Pages（纯静态前端）+ 腾讯云云函数 SCF（联网搜索 + 大模型代理）** 架构，实现输入任意话题即可实时联网检索真实产业数据，并按你的个人 Style DNA 生成封面、6 章节脚本、短句字幕与 8–10 秒分段式中文 AI 视频提示词。

## 目录结构

```text
causal-story-studio/
├── index.html                      # 完整单文件前端模拟器（直接部署到 GitHub Pages）
├── .github/workflows/pages.yml     # GitHub Pages 自动部署工作流
├── scf-causal-story-api/
│   ├── index.js                    # 腾讯云 SCF（Node.js 18+）零依赖联网生成云函数
│   └── package.json
└── README.md
```

## 第一步：部署前端到 GitHub Pages（1 分钟）

1. 登录 GitHub 账号 `bl17784999986-ai`，新建公开仓库，例如 `causal-story-studio`。
2. 将本压缩包解压后的全部文件上传到仓库根目录（包含 `index.html` 与 `.github/workflows/pages.yml`）。
3. 进入仓库 **Settings → Pages → Build and deployment → Source**，选择 **GitHub Actions**（或 **Deploy from a branch → main / root**）。
4. 等待约 30 秒，即可访问 `https://bl17784999986-ai.github.io/causal-story-studio/`。

## 第二步：部署腾讯云云函数 SCF（2 分钟，零依赖）

1. 登录腾讯云控制台，进入 **云函数 SCF → 函数服务 → 新建**，选择 **从头开始 → 事件函数**（或 Web 函数），运行环境选择 **Node.js 18.15**（或更高版本）。
2. 函数代码直接粘贴 `scf-causal-story-api/index.js` 的全部内容（无需安装任何 `node_modules`）。
3. 将执行超时时间调大至 **60 秒**（给联网搜索和大模型生成留足时间），内存 256MB 即可。
4. 在 **函数配置 → 环境变量** 中添加以下变量：

| 环境变量 | 必填 | 说明与推荐值 |
| :--- | :--- | :--- |
| `LLM_API_BASE` | 是 | OpenAI 兼容接口地址，例如通义千问 `https://dashscope.aliyuncs.com/compatible-mode/v1` 或 DeepSeek `https://api.deepseek.com/v1` |
| `LLM_API_KEY` | 是 | 对应大模型平台的 API Key |
| `LLM_MODEL` | 是 | 例如 `qwen-plus`、`deepseek-chat`、`hunyuan-turbo` |
| `LLM_ENABLE_SEARCH` | 可选 | 设为 `true` 可开启通义千问/混元等模型自带联网搜索（国内直连最省心） |
| `BOCHA_API_KEY` | 可选 | 博查 Web Search API Key（与 DeepSeek 搭配实现国内极速联网并附带网页来源链接） |
| `TAVILY_API_KEY` | 可选 | Tavily Web Search API Key（海外/英文资料调研强） |
| `ACCESS_TOKEN` | 建议 | 自定义访问密码（如 `my_secret_2026`），防止公开函数 URL 被他人盗刷 |

5. 在 **函数管理 → 函数 URL** 中点击「创建函数 URL」（鉴权方式选免鉴权，靠 `ACCESS_TOKEN` 鉴权），复制生成的 `https://...` 地址。

## 第三步：在网页中绑定并开始使用

1. 打开你的 GitHub Pages 网页，切换到 **「6. 腾讯云 SCF 联网接入」**。
2. 填入刚才复制的 **腾讯云 SCF 函数 URL** 和你设置的 **X-Access-Token**，点击 **「保存云端接口配置」** 并点 **「测试连通性（Ping）」**。
3. 回到 **「1. 选题推盘与提示词」**，输入任意新话题（例如：`华强北芯片`、`安吉白茶`、`胖东来`），点击绿色的 **「联网深度调研并生成（腾讯云 SCF）」**，即可自动联网查资料并生成带参考来源的 6 章节全案与 AI 分镜！
