# 占仕伯官网：参考架构（从现有实现抽象）

## 分层视图

### 1) 展示层（`public/`）

- **页面**：多页 HTML（SEO/结构清晰）或单页（需额外路由策略）
- **样式**：Tailwind CDN + `public/css/custom.css`（动效、组件态）
- **脚本**：
  - `public/js/main.js`：站点通用行为（导航、滚动显现、轮播、色卡）
  - `public/js/api.js`：同域 API 封装（可选）
  - `public/js/kimi-chat.js`：客服浮窗（仅调用后端代理）

### 2) 应用层（Node/Express）

- `server.js`：HTTP 入口、静态资源、`/api/*` 路由注册
- `chat-api.js`：Kimi 代理与转人工侧效应（DB + 可选推送）

### 3) 数据层（SQLite → 可迁移 MySQL）

表建议保持最小可用集合：

- `products`：九大系列主数据（可被 Kimi 用作知识库拼接）
- `cases`：案例（可扩展 `cover_image`）
- `messages`：留言表单
- `staff_alerts`：转人工事件审计（客服升级）

### 4) 集成层

- **Moonshot/Kimi**：OpenAI-compatible `chat/completions`，密钥仅服务端
- **Hermes MCP**：外部消息系统桥（用于把“转人工”推送到 IM/协作渠道）

## 推荐目录树（模板）

```
project/
  server.js
  chat-api.js
  package.json
  .env
  .env.example
  database/
    schema.sql
    seed.js
    mysql-mapping.txt
  public/
    index.html
    about.html
    products.html
    cases.html
    process.html
    franchise.html
    contact.html
    message.html
    css/custom.css
    js/main.js
    js/api.js
    js/kimi-chat.js
    partials/header.html
    partials/footer.html
    data/color-system.json
    data/image-prompts.json
```

## API 清单（最小集合）

- `GET /api/products`
- `GET /api/products/:slug`
- `GET /api/cases`
- `POST /api/messages`
- `POST /api/chat/kimi`
- `GET /api/admin/messages`（需鉴权）
- `GET /api/admin/staff-alerts`（需鉴权）

## Hermes 联动点（可选）

当 `staff_alerts` 写入成功时，可追加：

1. `channels_list` → 选择 `target`
2. `messages_send(target, message)` → 推送摘要（含客户问题摘要、时间、来源 IP）

注意：Hermes 不是短信网关；短信需运营商/云短信。

## 安全基线

- `.env` 永不进前端、永不进仓库（`.gitignore`）
- 管理接口必须加鉴权（Token/内网/IP 允许列表）
- 聊天接口必须限流（IP 维度）
