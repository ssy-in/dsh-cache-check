# DSH Cache Check

[![Version](https://img.shields.io/badge/version-1.1.0-405cf5)](https://github.com/ssy-in/dsh-cache-check/tree/v1.1.0) [![License: MIT](https://img.shields.io/badge/license-MIT-green)](LICENSE)

**开工前，先测 API 线路的缓存率和智商表现。** 在 DeepSeek Harness 侧栏，用同一套五轮小游戏开发对话横向比较不同线路与模型的缓存命中率、延迟和费用估算，还能勾选鹈鹕测试模型智商。

[English](#english) · [界面与使用说明](docs/DETAIL.md) · [版本说明](CHANGELOG.md)

![缓存测试面板](docs/preview-dashboard.png)

## 快速开始

1. 在 DSH 插件安装入口输入 `github:ssy-in/dsh-cache-check`，安装后打开侧栏里的「缓存率测试 + 鹈鹕智商测试」。
2. 添加 OpenAI 兼容 Chat Completions 接口，填写 API Key，选择分组、模型和节奏。
3. 运行五轮测试，对比缓存表现；通过「五轮详情」查看明细，用「账单核对」核对缺失统计。鹈鹕测试是可选项，每个模型额外请求一次，可把认可的生成图保存为同模型参考图。

## 数据、费用与限制

- 测试请求和 Key 发送到你配置的服务商，可能产生费用。建议使用有额度限制的专用 Key。核对价格可能访问 OpenAI 或 DeepSeek 官方文档；OpenAI 查询地址包含型号，不携带 Key。
- Key 在当前 DSH 浏览器的 localStorage 中明文保存；配置和历史也存在本地，参考图存在 IndexedDB。清理站点数据会移除这些记录。
- 命中率取决于上游返回的缓存统计；缺少字段不等于零。费用是估算，不替代服务商账单。
- 鹈鹕测试用于目测 SVG 生成效果，不是智力评分。单次最多等待 300 秒，输出上限 8192 Token；预览会过滤脚本和外部资源。

## English

**Compare API routes before starting a long-context task.** DSH Cache Check runs the same five-round coding conversation against your OpenAI-compatible endpoints. Compare cache hits, latency and estimated costs, then open individual rounds or reconcile missing usage with billing records. The optional pelican SVG test adds one potentially billable request per model and is a visual comparison, not an intelligence score.

Install using `github:ssy-in/dsh-cache-check` in the DeepSeek Harness plugin manager, then open the sidebar panel. Requests and API keys go to your configured endpoints. Keys are stored in plain text in the current browser's localStorage; reference images are stored in IndexedDB. Price checks may access OpenAI or DeepSeek documentation without your key and may include the model ID. Missing cache statistics are not treated as zero by default.

[Interface and usage guide](docs/DETAIL.md) · [Release notes](CHANGELOG.md)
