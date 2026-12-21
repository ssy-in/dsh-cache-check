# 缓存测试 / Cache Check

在 DeepSeek Harness 左侧栏比较多个 OpenAI 兼容 Chat Completions 连接与模型的缓存遥测。每个模型运行固定五轮小游戏开发对话；结果区分连续开发、原样重复和可选等待间隔对照。

## 快速开始

- 配置连接、分组、API Key 与模型。
- 选择测试节奏和推理强度，运行后查看缓存命中率、统计完整度、延迟和费用估算。
- 点击卡片标题可折叠卡片；「五轮详情」和「账单核对」直接打开相应区域，鹈鹕测试在卡片底部。
- 在结果卡点“复测”执行同一模型的缓存测试；勾选“鹈鹕测试”会额外请求一次 SVG。
- 认可生成结果后，点“判定真，当做参考。”即可替换该模型的官方参考图。

鹈鹕提示词：`Generate an SVG of a pelican riding a bicycle`。SVG 请求最多等待 300 秒，输出上限为 8192 token。

![鹈鹕 SVG 参考图](pelican-bicycle.svg)

## 界面预览

![缓存面板](preview-dashboard.png)

![测试结果](preview-results.png)

![连接与分组设置](preview-settings.png)

## 本地数据

连接设置、API Key 和测试历史保存在当前 DSH 浏览器 profile 的 localStorage；官方 SVG 与图片保存在 IndexedDB。不同浏览器 profile 之间不会自动同步。插件兼容旧版和发布版存储键，并在读取时合并已有本地设置与历史；不会主动清理原存储键。清理站点数据仍会删除本地数据。

## SVG 安全处理

保留常见几何图形、文字、渐变、裁剪、遮罩、纹理、复用、marker、动画和滤镜；支持受限 CSS 与有限大小的内嵌 PNG/JPEG。仅接受本地 `#id` 引用和无外部加载的内容。脚本、事件属性、`foreignObject`、外部链接、外部字体与网络资源会被拒绝。

## 使用边界

本工具只提供抽样观测。命中率和费用估算不构成服务商承诺；每次上游测试都可能产生费用。API Key 在浏览器本地明文保存。核对价格时会访问 OpenAI 或 DeepSeek 官方文档，OpenAI 查询地址包含型号，不带 API Key。鹈鹕测试每个模型多发一次可能计费的请求，供目测对比，不是智力评分。请使用低额度专用 API Key，不要使用生产密钥。

## Cache Check

A local sidebar tool for comparing cache telemetry across OpenAI-compatible Chat Completions connections and models. Each model runs the same five-round mini-game conversation. Results distinguish continued development, exact repeats and optional wait-interval comparisons.

Configure a connection, group, API key and model, then run a test. A result-card retest repeats the cache probe; enabling “Pelican test” adds one SVG request. Approved SVG output can replace that model's local reference image. The fixed prompt is `Generate an SVG of a pelican riding a bicycle`. Keys are stored in plain text in browser storage. Price checks access OpenAI or DeepSeek documentation without your API key and may include the model ID. The optional SVG test adds one potentially billable request per model. It is a visual comparison, not an intelligence score. SVG requests time out after 300 seconds with an output limit of 8192 tokens.

Settings, keys and history remain in the current DSH browser profile. Reference files use IndexedDB. Existing legacy and published storage keys are read and merged without deleting either key. Clearing browser site data removes local data. Results are samples, not provider guarantees, and upstream requests may incur charges.

SVG handling preserves common drawing features while rejecting scripts, event handlers, embedded HTML and external resources.
