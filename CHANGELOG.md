# 版本说明 / Release Notes

## v1.3.3 · 长上下文费用估算 / Long-context cost estimates

去注入估算可用时，费用模拟按每次请求固定增加的输入量计费，并按计费总输入选档。注入费用已含在总价中，悬停可查看明细。鹈鹕绘图请求不再由插件设置输出 Token 上限。

When an adjusted rate is available, cost estimates include a fixed number of extra input tokens per request. Total billable input determines the price tier. Hover to see the breakdown. The plugin no longer caps output tokens for pelican drawings.

## v1.3.2 · 去注入命中率估算 / Adjusted cache hit rates

新增去注入命中率估算。假设上游额外输入均未命中，面板会并排显示扣除后的估算值和原始值。达标线路可进入推荐，卡片标注每轮约多出的 Token 数。普通排名和费用估算仍用原始值。

See the estimated cache hit rate alongside the raw rate, assuming any extra input added upstream was uncached. Routes can qualify for recommendations on the adjusted rate. Cards show the estimated extra tokens per request. Rankings and cost estimates still use the raw rate.

## v1.3.1

更新界面截图。

Updated screenshots.

## v1.3.0

优化 UI 展示与用户体验。

Improved the UI and user experience.

## v1.2.0 · 多模型交错测试与线路推荐 / Interleaved tests and route recommendations

- **使用偏好**：近 1 小时筛选改为近 2 小时。筛选和主要展开状态跨天或闲置 4 小时重置，显示与模拟参数可单独恢复。鹈鹕选择仅本次有效，批量不继承分组勾选。
- **Preferences**: The shortest filter is now two hours. Filters and panel expansion reset at midnight or after four idle hours. Pelican choices apply to one submission only.

- **成绩有效期**：默认 4 小时，可选 2、4、8、12 小时。区分「稳定推荐」和「本次优秀」，近 24 小时稳定性统计独立于历史时间筛选。新增近 4 小时、近 8 小时和昨天。
- **Result validity**: 2, 4 (default), 8 or 12 hours. Stable picks use a rolling 24-hour window; Excellent now can highlight the first run. Added 4-hour, 8-hour and yesterday filters.

- **调度**：同组多模型交错运行，同模型响应后至少等待 11 秒。缓存测试优先，鹈鹕排在后面；增加总进度、预计剩余时间与停止反馈。
- **面板**：新增紧凑对比、折叠分组、筛选记忆、双语悬浮提示、参考图并排对比与放大预览。
- **选线**：按模型推荐近期稳定线路，自定义输入输出用量估算费用，支持异常和过期线路批量复测。
- **数据兼容**：保留旧节奏历史，校验重复轮号和异常 Token 值，兼容缺少历史的旧配置。分组授权后仍逐模型核实零值证据。

- **批量与后台**：排除停用模型，发送前核对请求数和预算。重复提交同一任务不重复排队，后台待保存成绩达到容量上限时拦截新任务。
- **图片与历史**：迁移旧版内嵌生成图，参考图独立保存。清空历史保留参考图，支持同一浏览器多窗口同步。
- **复测策略**：鹈鹕测试默认关闭；过期结果复测可选包含鹈鹕 SVG，异常复测明确不包含鹈鹕请求。
- **本地与隐私说明**：补充配置、历史、API Key 与参考图的本地存储边界，以及插件不会独立上传这些数据的说明。
- **费用提示**：明确鹈鹕测试仅在手动启用时为每个模型增加一次可能计费的请求，估算费用不替代服务商账单。

**English:** Interleaved tests, queue progress, compact comparison, bilingual tooltips and side-by-side image previews. Added per-model recommendations, custom token estimates and selective retries. Stale retries can add one pelican call per route; issue retries never do. Improved legacy storage compatibility and validation of missing counts, duplicate rounds and invalid token values.

Batch previews exclude disabled models. The queue guards against duplicate submissions and protects pending results. Generated images migrate to IndexedDB separately from references, which survive history clearing. Windows in the same browser profile sync local changes.

## v1.1.0 · 正式版 / Stable

- **缓存测试**：用固定五轮开发对话比较线路和模型，查看命中率、统计完整度、耗时与费用估算；支持复测、等待间隔对照及账单核对。
- **结果卡**：默认展开，可按卡片折叠。「五轮详情」可独立展开和收起，「账单核对」直接定位到输入区域，鹈鹕测试放在卡片底部。
- **鹈鹕 SVG**：可选生成，每个模型额外一次请求。最多等待 300 秒，输出上限 8192 Token；图片位置显示等待、生成、超时或失败状态。同模型参考图在已打开的详情中同步更新。
- **中英文与本地数据**：记住界面语言，兼容既有配置、历史及参考图。本版更新不要求清理站点数据。

**English:** The stable release includes five-round cache probes, collapsible result cards, direct shortcuts to round details and billing reconciliation, and optional pelican SVG generation with synchronized per-model references. Existing local settings, history and references remain compatible.
