---
name: zhan-shi-bo
description: Generates and evolves a deployable art-coatings corporate website (Tailwind static UI + Express API + SQLite) with product/case/message modules, Kimi (Moonshot) product-only chatbot with human handoff, optional staff notifications, and Hermes messaging bridge hooks. Use when the user mentions 占仕伯、顺峰山艺术漆、艺术漆官网、环保涂料官网、Kimi 客服、Moonshot、或需要同类企业站脚手架/架构落地。
---

# 占仕伯（顺峰山艺术漆）企业官网生成器（架构版）

## Hermes MCP 结论（优先）

Hermes（`user-hermes`）提供跨平台会话能力（`conversations_list` / `messages_read` / `messages_send` / `channels_list`），适合作为**外部消息桥**：把“转人工/高优先级线索”推送到 Telegram/Slack/Discord 等工作流。

Hermes **不负责**代码静态分析或仓库重构；代码架构优化以本 Skill 的分层与目录模板为准。

## 目标架构（推荐）

采用 **薄后端 + 静态前端** 的可部署形态：

- **Presentation**：`public/`（多页 HTML + Tailwind CDN + `css/custom.css` + `js/*`）
- **Application API**：`server.js` + 路由模块（示例：`chat-api.js`）
- **Domain Data**：SQLite（`database/schema.sql` + `database/seed.js`）+ 可选迁移到 MySQL（`database/mysql-mapping.txt`）
- **Integrations**：
  - Kimi/Moonshot：仅服务端代理（`MOONSHOT_API_KEY` 在 `.env`，禁止写进前端）
  - Staff notify：DB 记录 + 可选 Server酱/Bark；Hermes 作为可选“消息投递层”

## 固定信息架构（页面清单）

必须覆盖这些栏目（可用多页或单页锚点，但信息结构要齐全）：

- 首页 / 关于 / 产品中心（九大系列）/ 案例 / 施工工艺 / 招商加盟 / 联系 / 在线留言

## 九大产品系列（内容块模板）

每个系列必须包含并可入库（或静态写死）：

- 名称、副标题、概述
- 效果描述、适用场景、特点亮点
- 可选：色卡切换（纯前端交互）

## Kimi 客服规则（必须）

- **密钥**：只存在于服务端环境变量（`.env`），通过 `POST /api/chat/kimi` 代理调用 Moonshot。
- **范围**：只回答“本公司产品知识库范围内”的问题（知识库由 `products` 表动态拼接）。
- **转人工**：对价格/合同/物流/投诉/非品牌问题等，输出统一转人工话术，并包含人工电话（`STAFF_PHONE`）。
- **提醒**：转人工写入 `staff_alerts`；可选 Server酱/Bark；可选 Hermes `messages_send` 推送到指定 `target`（需先 `channels_list` 获取可用 target）。

## 生成/迭代工作流（执行顺序）

按顺序做，避免返工：

1. **品牌三要素落盘**：`companyLegalName`、`brandName`、`brandSlug`、`contactPhone`、`contactEmail`、`contactAddress`（写入 `public/data/color-system.json` 的元数据区 + 页脚/联系页）。
2. **视觉体系**：更新 `public/data/color-system.json` 与 Tailwind extend（保持“高级灰 + 质感金 + 莫兰迪点缀”）。
3. **产品库**：确保 `products` 表有 9 条系列；`products.html` 锚点与 `slug` 对齐。
4. **案例/留言**：`cases` + `messages` API 与页面表单联通。
5. **Kimi**：配置 `.env`（`MOONSHOT_API_KEY`、`STAFF_PHONE`、可选 `SERVERCHAN_SENDKEY`、`BARK_DEVICE_KEY`）。
6. **Hermes（可选）**：配置 `HERMES_NOTIFY_TARGET`（形如 `telegram:xxxx`），在转人工路径追加 `messages_send`（仅当 target 可用）。
7. **验收**：`npm start` 后验证页面、API、聊天、转人工、数据写入。

## 关键文件映射（参考实现）

现有参考工程目录：`艺术漆品牌策划官网/`（你可复制为新项目骨架）

- `server.js`：Express + 静态资源 + API 聚合入口（`dotenv`）
- `chat-api.js`：Kimi 代理、限流、`staff_alerts`
- `database/schema.sql`：`products` / `cases` / `messages`
- `public/partials/header.html` + `footer.html`：导航与品牌露出
- `public/js/main.js`：公共交互（导航、reveal、轮播、色卡、加载客服脚本）
- `public/js/kimi-chat.js`：聊天浮窗（调用 `/api/chat/kimi`）
- `public/data/image-prompts.json`：AI 配图提示词资产

## 额外资源

- 架构细化、目录树与接口表：见 [reference-architecture.md](reference-architecture.md)
- 交付验收清单：见 [delivery-checklist.md](delivery-checklist.md)
