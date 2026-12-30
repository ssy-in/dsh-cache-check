# 缓存测试 / Cache Check

在 DeepSeek Harness 左侧栏比较多个 OpenAI 兼容接口和模型的缓存表现。每组可选 Chat Completions（默认）或 Responses。五轮小游戏开发对话分别测连续追问和原样重复。

## 快速开始

- 配置连接、分组、API Key 与模型。
- 选择协议和推理强度。每个模型响应后至少等 11 秒，其他模型可交错执行。前四轮为预热、需求、读文件和修复，第五轮原样重复。对话命中率按第 2–4 轮输入量加权。两轮有效可按原始值排名，仅一轮有效只供参考。
- 点「测试本组」只测缓存（每模型 5 次请求）。右侧箭头可选只测鹈鹕（1 次）或联合测试（6 次）。展开结果卡可查看各轮数据和账单核对。
- 在结果卡点「复测」只测缓存。过期复测可勾选「鹈鹕测试」，异常复测只测缓存。
- 点击「设为参考图」将生成图保存为同模型共用的本地参考，不代表官方认证。

## 去注入命中率估算

默认开启，可按分组关闭。插件在本机估算各轮输入，与接口报告的总输入比较，不额外发请求。至少有 3 轮可比、额外输入中位数超过 100 Token 且偏差比例中位数至少为 2% 时，才尝试调整。假设额外输入全部未命中，保留命中量，按各轮估算输入重算命中率。数据不足或偏差冲突时，相关指标保留原始值。

结果卡同时显示估算值和原始值。推荐可采用估算值，卡片标注最近一次调整时每轮额外输入的中位数。普通排名仍用原始值。分词方式和协议转换也可能造成差异，不能据此认定注入或多收费。

## 开工前怎么选线路

- **成绩有效期**：在分组设置里选 2、4、8、12 小时，默认 4 小时。默认首小时显示「刚测过」，满 4 小时显示「较旧」，满 8 小时显示「已过期」，满 24 小时显示「历史」。调整后「较旧」和「已过期」分别从有效期和两倍有效期开始。此设置不代表服务商缓存寿命。
- **线路推荐**：最新成绩在有效期内、五轮成功且第 2–4 轮各自命中率均 ≥90%，即可获「本次优秀」。近 24 小时取最近 5 次，至少 3 次且全部达标，升级为「稳定推荐」。每模型每档优选一条，先比最低命中率，再比本次命中率和耗时。样本不足和近期波动分开提示。
- **时间筛选**：可看近 2、4、8、24 小时，今天、昨天、7 天或全部。筛选决定展示哪些成绩，但不截断稳定性统计。仅查看昨天时，不会把已被今天成绩替代的旧记录推荐或列入过期复测。
- **工作记忆**：筛选、连接分组和结果卡展开状态保留到本地跨天或连续 4 小时未操作。语言、视图、排序、成绩有效期和模拟用量长期保存。「重置筛选」回到今天和全部线路；「恢复显示默认值」还恢复按分组、命中率降序、展开状态和模拟用量，不清除配置、有效期、历史或参考图。
- **单次选择**：分组、批量及复测的鹈鹕选项彼此独立，不会自动发起测试。
- **费用模拟**：填写不含注入的输入量和预计输出量。去注入估算可用时，按估算命中率计算正常输入，每次另加固定的额外输入中位数，假设这部分全部未命中。总价已包含这部分费用，计费总输入超过门槛时整次按长档计价。关闭或无法估算时使用原始命中率。模拟不发请求，不含另收的缓存写入费。
- **过期复测**：最近测试已达到有效期时可手动复测。每条线路默认 5 次请求，确认前勾选「鹈鹕测试」变为 6 次，仅本次有效。**异常复测**：请求未完成、追加数据不全或命中率低于 80%，只测缓存。两者都受当前筛选限制。
- **协议切换**：历史记录保留，推荐和排名只使用当前协议下的成绩。
- **零值推定**：默认缺失不算零。授权分组后仍逐模型检查近 7 天的证据。推定值带星号，参与评分和估算，不改原始用量。遇到明确报零或连续两次完全未报告会暂停推定。

鹈鹕提示词：`Generate an SVG of a pelican riding a bicycle. You do not need to run any tests.` 插件不限制绘图输出 Token，模型和服务商仍可能限制输出，较长输出可能增加费用。请求最多等待 300 秒，本地预览最多处理 200,000 个字符。

![鹈鹕 SVG 参考图](pelican-bicycle.svg)

## 界面预览

![线路推荐与排行 · Route overview · Demo data](01-overview.png)

![五轮测试分析 · Cache analysis · Demo data](02-analysis.png)

![鹈鹕对比 · Pelican gallery · Demo data](03-gallery.png)

![发起测试 · Test setup · Demo data](04-launch.png)

## 本地数据

历史保留 100 批。旧版内嵌生成图会在写入 IndexedDB 并读回核对后更新索引。清空历史会清理对应生成图，不影响单独保存的参考图。替换同模型参考图前请确认。

一次最多提交 200 次请求（含鹈鹕），后台队列最多 40 组。运行中和待保存的分组合计最多 100 组。达到上限时请先回到面板同步结果，不要清理站点数据。后台队列仅在当前 DSH 进程内有效，重启前请等成绩保存完成。已发出的请求仍可能计费。

连接设置、API Key 和测试历史保存在当前 DSH 浏览器 profile 的 localStorage；参考 SVG 与图片保存在 IndexedDB。不同浏览器 profile 之间不会自动同步。插件兼容旧版和发布版存储键，合并已有设置与历史，不删除原存储键。获取模型列表和运行测试都会向配置的服务商发送 Key。清理站点数据会删除本地记录。

## SVG 安全处理

保留常见几何图形、文字、渐变、裁剪、遮罩、纹理、复用、marker、动画和滤镜；支持受限 CSS 与有限大小的内嵌 PNG/JPEG。仅接受本地 `#id` 引用和无外部加载的内容。脚本、事件属性、`foreignObject`、外部链接、外部字体与网络资源会被拒绝。

## 使用边界

本工具只提供抽样观测。命中率和费用估算不构成服务商承诺；每次上游测试都可能产生费用。API Key 在浏览器本地明文保存。核对价格时会访问 OpenAI 或 DeepSeek 官方文档，OpenAI 查询地址包含型号，不带 API Key。鹈鹕测试可单独运行或与缓存测试一起运行，每个模型发一次可能计费的绘图请求，供目测对比，不是智力评分。请使用低额度专用 API Key，不要使用生产密钥。

## Cache Check

Compare models and routes in the DeepSeek Harness sidebar. Choose Chat Completions (default) or Responses for each group. Switching protocols keeps your history separate for rankings and recommendations. The main button runs five cache requests per model. Use the arrow to run just the pelican test (one request) or both tests (six requests).

**Adjusted cache hit rates** are on by default and can be turned off per group. The panel compares local input estimates with provider counts without sending more requests. It needs at least three comparable rounds, a median excess above 100 tokens and a median relative difference of at least 2%. Assuming the extra input was uncached, it keeps the hit count and adjusts the input count for each eligible round. If data is insufficient or inconsistent, affected metrics keep their raw values.

The result card shows adjusted and raw rates side by side. Recommendations can use adjusted rates. The extra token count is the median per request in the most recent adjusted run. Rankings use raw rates. Tokenization and protocol conversion can also explain a difference. The estimate does not prove that a relay added input or overcharged you.

**Cost estimates** use your input before any extra tokens. When available, the adjusted rate applies to your input, and the total includes the median extra input once per request at the uncached price. If total billable input exceeds the threshold, the long tier applies to the entire request. Disabled or unavailable adjustments fall back to the raw rate. Estimates run locally and exclude separate cache write fees.

The five-round game development task ends with an exact repeat. Models can take turns while each waits at least 11 seconds after a reply. The follow-up rate is weighted by input tokens in rounds 2–4. Two usable follow-ups qualify for ranking; one is for reference only. Results remain current for 2, 4 (default), 8 or 12 hours. “Excellent now” requires five successful calls with at least 90% on each follow-up. “Stable pick” requires at least three runs in 24 hours, with all of the latest five available runs in that window qualifying. Time filters do not shorten this window.

Filters and panel expansion reset at local midnight or after four idle hours. Language, view, sorting, result validity and estimated token counts are saved. Resetting the display keeps validity settings, connections, history and reference images. Retrying stale routes takes five calls per model, or six with Pelican. Retrying incomplete runs, missing counts or hit rates below 80% runs the cache test only.

The pelican prompt is `Generate an SVG of a pelican riding a bicycle. You do not need to run any tests.` The plugin sets no output token cap for drawings. Model and provider limits still apply, and longer responses may cost more. Requests time out after 300 seconds. Local previews accept up to 200,000 characters. You can save a drawing as a shared local reference for that model. This is a visual comparison, not an intelligence score. Listing models and running tests send the group’s API key to the configured provider. Keys are stored in plain text in browser storage. Use a dedicated key with a spending limit. Price checks access OpenAI or DeepSeek documentation without your API key and may include the model ID.

Settings, keys and history remain in the current DSH browser profile. Reference files use IndexedDB. Existing legacy and published storage keys are read and merged without deleting either key. Clearing browser site data removes local data. Results are samples, not provider guarantees, and upstream requests may incur charges.

History retains 100 batches. Generated images and reference images use separate IndexedDB stores. Clearing history keeps reference images. Each submission allows 200 calls including SVGs; the queue allows 40 groups, with 100 groups running or awaiting local save in total. Return to the panel to sync pending results before restarting DSH. Calls already sent may still be billed.

SVG handling preserves common drawing features while rejecting scripts, event handlers, embedded HTML and external resources.
