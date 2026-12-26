import {scheduler} from './background.js';
const MAX_BODY = 1024 * 1024;
const MAX_REQUESTS = 200;
export const inject = ['webServer'];

function endpointFor(baseUrl) {
  const url = new URL(baseUrl);
  if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password) {
    throw new Error('Base URL 必须是无内嵌凭据的 HTTP(S) 地址');
  }
  url.search = ''; url.hash = '';
  const path = url.pathname.replace(/\/+$/, '');
  url.pathname = path.endsWith('/chat/completions') ? path
    : `${path || '/v1'}/chat/completions`;
  return url;
}
function validate(input) {
  if (!input || !Array.isArray(input.jobs) || input.jobs.length < 1 || input.jobs.length > MAX_REQUESTS) {
    throw new Error('jobs 必须包含 1–200 个请求');
  }
  for (const job of input.jobs) {
    if (!job || ['baseUrl', 'model', 'key', 'caseName', 'id'].some(k => typeof job[k] !== 'string')
      || !job.model.trim() || !job.key.trim() || !Array.isArray(job.messages) || !job.messages.length
      || job.messages.some(m => !m || !['system', 'user', 'assistant'].includes(m.role) || typeof m.content !== 'string')) {
      throw new Error('连接参数不完整');
    }
    if(job.reasoning_effort!==undefined&&!['none','low','medium','high'].includes(job.reasoning_effort))throw new Error('无效推理强度');
    endpointFor(job.baseUrl);
  }
  return input.jobs;
}
function send(res, status, value) {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  res.end(JSON.stringify(value));
}

// Public catalog only. No connection details or keys are sent to pricing sites.
export async function pricesFor(ids,signal){
  const read=async url=>{
    const response=await fetch(url,{signal:AbortSignal.any([signal,AbortSignal.timeout(6000)]),redirect:'error',cache:'no-store'});
    if(!response.ok) throw Error('catalog unavailable');
    return (await response.text()).replace(/\*\*/g,'');
  };
  const prices=Object.create(null);
  const usd=line=>Number(line?.match(/\$([\d.]+)/)?.[1]);
  const good=(a,b)=>Number.isFinite(a)&&a>0&&Number.isFinite(b)&&b>=0&&b<=a;
  await Promise.allSettled(ids.filter(id=>/^(?:gpt-|o[134])[a-z0-9.-]+$/.test(id)).map(async id=>{
    const url=`https://developers.openai.com/api/docs/models/${id}.md`;
    const doc=await read(url);
    if(!doc.includes('`'+id+'`'))return;
    const table=doc.split(/### Text tokens/i)[1]?.split(/\n##/)[0]||'';
    const line=name=>table.split('\n').find(l=>l.split('|')[1]?.trim().toLowerCase()===name && /1M tokens/i.test(l));
    const a=usd(line('input')),b=usd(line('cached input'));
    if(good(a,b))prices[id]={a,b,currency:'$',url,at:Date.now()};
  }));
  if(ids.some(id=>id.startsWith('deepseek-'))){
    try{
      const url='https://api-docs.deepseek.com/zh-cn/quick_start/pricing.md';
      const lines=(await read(url)).split('\n').filter(l=>l.includes('|')).map(l=>l.split('|').map(c=>c.trim()));
      const header=lines.find(row=>row.includes('模型')&&row.some(c=>c.startsWith('deepseek-')));
      for(const id of ids){
        const index=header?.findIndex(c=>c.replace(/\(\d+\)$/,'')===id)??-1;
        if(index<0)continue;
        const price=(type,period)=>Number(lines.find(row=>row.includes(period)&&row.some(c=>c.includes(type)))?.[index]?.match(/^([\d.]+)元$/)?.[1]);
        const a=price('缓存未命中','空闲时段'),b=price('缓存命中','空闲时段'),peak=price('缓存未命中','高峰时段'),hit=price('缓存命中','高峰时段');
        if(good(a,b)&&good(peak,hit))prices[id]={a,b,peak,hit,currency:'¥',url,at:Date.now()};
      }
    }catch{}
  }
  return prices;
}
export function apply(ctx) {
  let busy = false;
  const lifetime = new AbortController();
  async function request(job,cancelled){
    const results=[];
    const cancelSignal=cancelled?.signal??cancelled;
  const started = Date.now();
  const timeoutSeconds=job.svgMode?300:180;
  const deadline=AbortSignal.timeout(timeoutSeconds*1000);
  const row = { id: job.id, caseName: job.caseName };
  try {
    const response = await fetch(endpointFor(job.baseUrl), {
      method: 'POST', redirect: 'error',
      signal: AbortSignal.any([lifetime.signal, cancelSignal, deadline]),
      headers: { authorization: `Bearer ${job.key}`, 'content-type': 'application/json' },
      body: JSON.stringify({ model: job.model, messages: job.messages, reasoning_effort:job.reasoning_effort==='none'?undefined:(job.reasoning_effort??'medium'), max_tokens: job.svgMode?16384:1, stream: false })
    });
    let data;
    try { data = await response.json(); }
    catch (error) { if(deadline.aborted||error.name==='TimeoutError')throw error; data=null; }
    const code=String(data?.error?.code||data?.error?.type||'').toLowerCase();
    const info=String(data?.error?.message||'');
    const auth=response.status===401||['invalid_api_key','authentication_error'].includes(code);
    const funds=response.status===402||['insufficient_balance','insufficient_quota','balance_not_enough'].includes(code)||/余额不足|insufficient balance|insufficient funds/i.test(info);
    const missing=['model_not_found','unsupported_model','model_not_supported','invalid_model'].includes(code)||/模型不存在|不支持该模型|model .{0,90}(not found|does not exist|not supported)/i.test(info);
    const param=(String(data?.error?.param||'')+' '+info).match(/reasoning_effort|max_completion_tokens|max_tokens/i)?.[0];
    const incompatible=[400,422].includes(response.status)&&(param||/unsupported_parameter|invalid_parameter/.test(code));
    row.status=response.status;
    row.stop=auth||funds?'group':missing||incompatible?'model':null;
    const usage = data?.usage;
    const choice=data?.choices?.[0];
    const content=choice?.message?.content;
    const svgText=job.svgMode?((typeof content==='string'?content:Array.isArray(content)?content.map(part=>typeof part==='string'?part:typeof part?.text==='string'?part.text:'').join(''):'').trim() || (typeof choice?.text==='string'?choice.text.trim():'')):'';
    // Whitelist numeric usage fields: never retain credentials, prompts or response text.
    const numeric = object => Object.fromEntries(Object.entries(object || {}).filter(([, v]) => typeof v === 'number' && Number.isFinite(v)));
    const safeUsage = usage && typeof usage === 'object' ? numeric(usage) : null;
    if (safeUsage) for (const key of ['prompt_tokens_details', 'input_tokens_details', 'completion_tokens_details']) {
      if (usage[key] && typeof usage[key] === 'object') safeUsage[key] = numeric(usage[key]);
    }
    const cached = usage?.prompt_tokens_details?.cached_tokens ?? usage?.input_tokens_details?.cached_tokens ?? usage?.prompt_cache_hit_tokens;
    results.push({ ...row, status: response.status, elapsedMs: Date.now() - started,
      usage: safeUsage, cachedTokens: typeof cached === 'number' ? cached : null,
      // A one-token reasoning probe may end at its length limit without visible text.
      hasResponse: Array.isArray(data?.choices) && data.choices.some(c=>c?.finish_reason==='length'||
        [c?.message?.content,c?.message?.reasoning_content,c?.text].some(v=>typeof v==='string'?!!v.trim():Array.isArray(v)&&v.some(p=>typeof p?.text==='string'&&p.text.trim()))),
      ...(job.svgMode?{svgContent:svgText.length<=200000?svgText:'',svgIssue:svgText.length>200000?'oversize':choice?.finish_reason==='content_filter'?'filtered':choice?.finish_reason==='length'?'length':null}:{}),
      error: auth?'认证失败，请检查本组 Key':funds?'余额或额度不足':missing?`模型「${job.model}」不存在或不支持`:incompatible?`模型「${job.model}」参数不兼容：${param||'请求参数'}${param==='reasoning_effort'?'，可选不指定':''}`:response.status===429?'请求限流，已停止，请稍后再试':!response.ok||data?.error?`HTTP ${response.status}（请检查接口或额度）`:!data?'上游未返回有效 JSON':null });
  } catch (error) {
    results.push({ ...row, elapsedMs: Date.now() - started,
      error: deadline.aborted || error.name === 'TimeoutError' ? `上游请求超时（${timeoutSeconds} 秒）` : '请求失败：连接、上游格式或请求取消，请检查地址和网络' });
  }
    return results[0];
  }
  const schedule=scheduler(lifetime.signal,request,validate);
  ctx.effect(() => () => lifetime.abort(), 'cache-probe:cancel-on-unload');
  ctx.effect(() => ctx.webServer.register({
    kind: 'exact', path: '/plugins/dsh-cache-check/run', auth: 'required',
    async handler(req, res) {
      if (req.method !== 'POST') return send(res, 405, { error: '仅支持 POST' });
      // JSON + same-origin checks prevent third-party pages from triggering paid requests.
      if (!String(req.headers['content-type'] || '').toLowerCase().startsWith('application/json')) {
        return send(res, 415, { error: '需要 application/json' });
      }
      const expected = new URL(ctx.webServer.getOrigin());
      const origin = req.headers.origin;
      if (req.headers['sec-fetch-site'] === 'cross-site'
        || (origin && origin !== expected.origin)) {
        return send(res, 403, { error: '仅允许 DSH 同源页面发起测试' });
      }
      if (busy) return send(res, 409, { error: '已有批测运行中，请等待完成' });
      let jobs;
      try {
        const chunks = []; let bytes = 0;
        for await (const chunk of req) {
          const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
          bytes += buffer.length;
          if (bytes > MAX_BODY) return send(res, 413, { error: '批测数据超过 1 MiB，请减少连接数量' });
          chunks.push(buffer);
        }
        const input = JSON.parse(Buffer.concat(chunks).toString('utf8'));
        if(['start','status','stop','ack'].includes(input?.operation))return send(res,200,schedule(input));
        if(input?.operation==='prices'){
          if(!Array.isArray(input.ids)||input.ids.length>12||input.ids.some(v=>typeof v!=='string'||v.length>100))return send(res,400,{error:'无效型号'});
          return send(res,200,{prices:await pricesFor([...new Set(input.ids)],lifetime.signal)});
        }
        if (input?.operation === 'models') {
          if (typeof input.baseUrl !== 'string' || typeof input.key !== 'string' || !input.key.trim()) {
            return send(res, 400, { error: '请先填写 Base URL 和 API Key' });
          }
          const endpoint = endpointFor(input.baseUrl);
          endpoint.pathname = endpoint.pathname.replace(/\/chat\/completions$/, '/models');
          try {
            const response = await fetch(endpoint, {
              headers: { authorization: `Bearer ${input.key}` }, redirect: 'error',
              signal: AbortSignal.any([lifetime.signal, AbortSignal.timeout(20000)])
            });
            if (!response.ok) return send(res, 502, { error: `获取模型失败，接口返回 HTTP ${response.status}；可继续手动填写模型 ID` });
            const listing = await response.json();
            if (!Array.isArray(listing?.data)) return send(res, 502, { error: '模型列表格式不受支持，可手动填写模型 ID' });
            const models = [...new Set(listing.data.map(model => model?.id).filter(id => typeof id === 'string' && id.length > 0))].sort();
            return send(res, 200, { models });
          } catch {
            return send(res, 502, { error: '获取模型列表失败或超时，可手动填写模型 ID' });
          }
        }
        jobs = validate(input);
      } catch (error) { return send(res, 400, { error: error instanceof SyntaxError ? '无效 JSON' : error.message }); }
      if (busy) return send(res, 409, { error: '已有批测运行中，请等待完成' });
      busy = true;
      const cancelled = new AbortController();
      const onClose = () => { if (!res.writableEnded) cancelled.abort(); };
      res.on('close', onClose);
      try {
        const results = [];
        for (const job of jobs) {
          if (lifetime.signal.aborted || cancelled.signal.aborted) break;
          results.push(await request(job,cancelled));
        }
        if (!res.destroyed) send(res, 200, { results });
      } finally { busy = false; res.off('close', onClose); }
    }
  }), 'cache-probe:authenticated-run');
}
