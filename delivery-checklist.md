# 占仕伯官网交付验收清单

## 品牌与合规

- [ ] 公司全称、品牌名、联系方式在页脚/联系页一致
- [ ] ICP/隐私政策占位是否替换为真实信息（如适用）

## 前端

- [ ] 全站导航 8 栏目可访问
- [ ] `products.html` 九大系列锚点可跳转
- [ ] 响应式：手机/平板/桌面无布局炸裂
- [ ] 动画与轮播无控制台报错

## 后端与数据

- [ ] `npm install` 无错误；`npm start` 可启动
- [ ] SQLite 文件生成；种子数据写入（产品/案例）
- [ ] 留言提交成功写入 `messages`

## Kimi 客服

- [ ] `.env` 存在 `MOONSHOT_API_KEY`
- [ ] 仅产品问题可正常回答（基于 `products` 知识库）
- [ ] 非产品问题触发转人工话术，并写入 `staff_alerts`
- [ ] 可选：`SERVERCHAN_SENDKEY` / `BARK_DEVICE_KEY` 能收到推送

## Hermes（可选）

- [ ] `channels_list` 能列出可用 `target`
- [ ] 转人工时能 `messages_send` 成功投递摘要

## 运维

- [ ] 生产环境设置 `PORT`、反向代理、HTTPS
- [ ] 日志轮转与备份 `data/site.db` 策略
