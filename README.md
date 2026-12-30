# DSH Cache Check

**在 DeepSeek Harness 左侧提供缓存线路测试面板，快速比较多个模型的缓存命中率和鹈鹕智商测试，帮助你在开工前选择更适合当前长上下文任务的线路。**

A cache-route testing panel in the DeepSeek Harness sidebar. Quickly compare cache hit rates and pelican intelligence test results across models to choose a route suited to your long-context work before getting started.

![线路推荐与排行 · Route overview · Demo data](https://cdn.jsdelivr.net/gh/ssy-in/dsh-cache-check@v1.3.1/docs/01-overview.png)

[五轮测试分析 · Cache analysis](https://cdn.jsdelivr.net/gh/ssy-in/dsh-cache-check@v1.3.1/docs/02-analysis.png)　/　[鹈鹕对比 · Pelican gallery](https://cdn.jsdelivr.net/gh/ssy-in/dsh-cache-check@v1.3.1/docs/03-gallery.png)　/　[发起测试 · Test setup](https://cdn.jsdelivr.net/gh/ssy-in/dsh-cache-check@v1.3.1/docs/04-launch.png)

[使用指南 · Guide](https://github.com/ssy-in/dsh-cache-check/blob/main/docs/DETAIL.md)　/　[v1.3.3 · 长上下文费用估算 / Long-context cost estimates](https://github.com/ssy-in/dsh-cache-check/blob/main/CHANGELOG.md)

## 开工前看这三项 · What to compare

| | 中文 | English |
| :--- | :--- | :--- |
| **缓存 · Cache** | 用同一段五轮小游戏开发对话，区分连续追问和原样重复的命中率。 | Run the same five-round coding task to compare follow-up cache hits with exact repeats. |
| **选线 · Routes** | 看本次表现和近 24 小时稳定性，按预计用量对比费用。 | Compare the latest run with 24-hour stability and estimate costs for your workload. |
| **鹈鹕 · Pelican** | 让模型画一只骑自行车的鹈鹕，与参考图并排看。只做目测，不打智力分。 | Compare a model’s SVG of a cycling pelican with a reference image. It’s a visual check, not an IQ score. |

## 安装 · Install

在 DeepSeek Harness 插件管理器中输入以下地址。安装后打开侧栏，添加兼容 OpenAI Chat Completions 或 Responses 的接口，填入分组 API Key，选择模型并开始测试。

Enter this address in the DeepSeek Harness plugin manager. Open the sidebar, add an OpenAI-compatible Chat Completions or Responses endpoint, enter the group’s API key and select models to test.

```text
github:ssy-in/dsh-cache-check
```

**费用与密钥**　每条线路每个模型默认请求 5 次，手动开启鹈鹕测试再加 1 次。请求可能计费，以服务商账单为准。获取模型列表和测试时，Key 会发往配置的服务商，并以明文保存在当前浏览器的 localStorage 中。建议使用限额专用 Key。

**Costs & keys**　Each model on each route uses five requests, plus one if you enable Pelican. Requests may incur charges; your provider’s bill is authoritative. Model listing and tests send your key to the configured provider. Keys are stored in plain text in browser localStorage. Use a dedicated key with a spending limit.
