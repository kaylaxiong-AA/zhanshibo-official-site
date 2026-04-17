# 占仕伯官网（zhanshibo-official-site）

占仕伯公司官网源码，采用静态前端页面 + Node.js/Express 轻后端，支持企业展示、产品与案例信息展示、在线留言收集。

## 项目特性

- 多页面官网结构（首页、关于、产品、案例、工艺、招商、联系、留言）
- 静态资源托管于 `public/`
- 后端基于 Express，提供健康检查与留言 API
- 留言数据落盘到 `database/messages.json`

## 技术栈

- Node.js
- Express
- HTML + CSS + JavaScript

## 本地运行

1. 安装依赖

```bash
npm install
```

2. 启动项目

```bash
npm start
```

3. 浏览器访问

`http://localhost:3000`

## 可用脚本

- `npm start`：启动服务
- `npm run dev`：开发启动（当前与 `start` 一致）
- `npm run generate:media`：执行媒体资源生成脚本

## 主要目录

```text
.
├─ public/                # 官网前端页面和静态资源
├─ database/              # 留言数据与数据文件目录
├─ media/                 # 原始媒体素材
├─ server.js              # Express 服务入口
├─ package.json
└─ .env.example
```

## 主要接口

- `GET /healthz`：服务健康检查
- `POST /api/messages`：提交在线留言

## 环境变量

复制 `.env.example` 为 `.env` 后按需填写。

> 注意：`.env` 已被忽略，不会提交到仓库。

## 部署建议

- 生产环境通过 `PORT` 指定端口
- 使用 Nginx/Caddy 做反向代理和 HTTPS
- 定期备份 `database/messages.json`

