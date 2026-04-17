将待发布视频放到本目录，然后执行：

`npm run generate:media`

当前约定文件名：

- `brand-story.mp4`（首页品牌视频）
- `case-showcase.mp4`（案例页视频）
- `construction-demo.mp4`（施工工艺页视频）

也支持通过 `mapping.json` 按栏目语义手动映射源文件：

```json
{
  "brandStory": "多功能焕新漆.mp4",
  "caseShowcase": "微水泥全屋一体案例视频.mp4",
  "constructionDemo": "微水泥施工.mp4"
}
```
