# 版本说明 / Release Notes

## v1.1.0 · 正式版 / Stable

- **缓存测试**：用固定五轮开发对话比较线路和模型，查看命中率、统计完整度、耗时与费用估算；支持复测、等待间隔对照及账单核对。
- **结果卡**：默认展开，可按卡片折叠。「五轮详情」可独立展开和收起，「账单核对」直接定位到输入区域，鹈鹕测试放在卡片底部。
- **鹈鹕 SVG**：可选生成，每个模型额外一次请求。最多等待 300 秒，输出上限 8192 Token；图片位置显示等待、生成、超时或失败状态。同模型参考图在已打开的详情中同步更新。
- **中英文与本地数据**：记住界面语言，兼容既有配置、历史及参考图。本版更新不要求清理站点数据。

**English:** The stable release includes five-round cache probes, collapsible result cards, direct shortcuts to round details and billing reconciliation, and optional pelican SVG generation with synchronized per-model references. Existing local settings, history and references remain compatible.
