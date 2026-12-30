import {randomUUID} from 'node:crypto';
import {setTimeout as sleep} from 'node:timers/promises';

// Only public snapshots survive completion. Never store credentials or prompts in them.
export function scheduler(signal,request,validate,pause=sleep){
  const active=new Map(),finished=new Map(),seen=new Map();
  const serverEpoch=randomUUID();let snapshotSeq=0;
  // Active and unacknowledged submissions never expire. Only trim receipts after ack.
  function trimReceipts(){
    const cutoff=Date.now()-86400000;
    for(const [id,b] of seen)if(!b.pending&&(b.ackedAt<cutoff||seen.size>2048))seen.delete(id);
  }
  let launching=false;
  // Each batch retains only counters for groups already acknowledged by the client.
  function snapshot(owner){
    const live=[...active.values()].filter(t=>t.owner===owner);
    const progress={total:0,completed:0,skipped:0,startedAt:null,remainingMs:0,svgPending:0};
    for(const b of new Set(live.map(t=>t.batch))){
      progress.total+=b.total;progress.completed+=b.completed;progress.skipped+=b.skipped;
      progress.startedAt=Math.min(progress.startedAt??Infinity,b.startedAt);
    }
    const slots=[],now=Date.now();let svgTime=0;
    const bySlot=[...live].sort((a,b)=>Number(a.view.state==='queued')-Number(b.view.state==='queued'));
    for(const t of bySlot){
      const v=t.view;
      progress.completed+=v.completedRequests;progress.skipped+=v.skipped;
      const pending=v.svgResults.filter(r=>r.status==='pending');
      progress.svgPending+=pending.length;
      for(const r of pending)svgTime+=Math.max(1000,(t.batch.svgMean||30000)-(r.startedAt?now-r.startedAt:0));
      if(v.phase!=='cache')continue;
      // Replay remaining model deadlines with observed response times, not request-count percentages.
      const avg=t.batch.mean||3000;
      const lanes=t.lanes.filter(l=>!l.done).map(l=>({...l}));
      const limit=t.parallel?3:1;
      let start=0;
      while(true){
        const busy=slots.filter(r=>r.until>start),same=busy.filter(r=>r.origin===t.origin||r.link===t.link);
        if(busy.length<limit&&same.length<2)break;
        start=Math.min(...(same.length>=2?same:busy).map(r=>r.until));
      }
      let time=now+start;
      while(lanes.length){
        lanes.sort((a,b)=>a.due-b.due);
        const l=lanes[0];time=Math.max(time,l.due)+Math.max(500,avg-(l.started==null?0:now-l.started));
        l.started=null;
        if(++l.i===l.job.rounds.length)lanes.shift();else l.due=time+l.job.rounds[l.i].wait*1000;
      }
      slots.push({until:time-now,origin:t.origin,link:t.link});
    }
    progress.remainingMs=Math.round(Math.max(0,...slots.map(r=>r.until))+svgTime);
    const seq=++snapshotSeq;
    return {serverEpoch,progress,tasks:[...live,...[...finished.values()].filter(t=>t.owner===owner)].map(t=>({...t.view,serverEpoch,snapshotSeq:seq}))};
  }
  function end(t,state,reason){
    if(!active.delete(t.view.id))return;
    Object.assign(t.view,{state,reason,next:0});
    if(state==='stopped')for(const item of t.view.svgResults||[])if(item.status==='pending')Object.assign(item,{status:'not-run',error:'未运行 · '+(reason||'任务已停止')});
    t.batch.completed+=t.view.completedRequests;
    t.view.skipped=t.view.requests-t.view.completedRequests;
    t.batch.skipped+=t.view.skipped;
    t.jobs=t.lanes=null;
    finished.set(t.view.id,{owner:t.owner,view:t.view,batch:t.batch});
  }
  function stop(t,reason){
    t.reason=reason;
    if(t.view.state==='queued')end(t,'stopped',reason);
    else {t.view.state='stopping';t.controller.abort();}
  }
  signal.addEventListener('abort',()=>{for(const t of active.values())stop(t,'后台退出');},{once:true});
  function limited(t,row,reason){
    const limited=row.status===429||row.rateLimited;
    if(!limited&&row.stop!=='group')return false;
    if(limited)for(const other of active.values()){
      if(other===t||other.origin!==t.origin)continue;
      // Compare credentials only in the live queue. Never expose them in snapshots.
      if(row.siteLimited)stop(other,'同一站点限流，已停止');
      else if(other.jobs[0].key===t.jobs[0].key)stop(other,'此 Key 请求限流，已停止');
    }
    end(t,'stopped',reason);return true;
  }
  function observe(batch,key,ms){batch[key]=batch[key]?batch[key]*.75+ms*.25:ms;}
  async function cache(t){
    const {view:v,controller,lanes}=t,abort=controller.signal;
    while(true){
      abort.throwIfAborted();
      const lane=lanes.filter(l=>!l.done).sort((a,b)=>a.due-b.due)[0];
      if(!lane)break;
      const {job,i,last}=lane,{messages,caseName,wait}=job.rounds[i];
      v.model=job.model;v.round=i+1;v.next=lane.due;
      for(let delay=lane.due-Date.now();delay>0;delay=lane.due-Date.now()){
        v.state='waiting';await pause(delay,undefined,{signal:abort});abort.throwIfAborted();
      }
      v.state='running';v.next=0;
      const startedAt=lane.started=Date.now(),gap=last==null?null:Math.round((startedAt-last)/100)/10;
      const row=await request({...job,messages,caseName},controller);
      abort.throwIfAborted();
      lane.last=Date.now();lane.started=null;observe(t.batch,'mean',lane.last-startedAt);
      v.results.push({...row,title:job.title,model:job.model,round:i+1,revision:job.revision,startedAt,wait,gap});
      v.completedRequests++;lane.i++;
      const reason=job.title+' · '+(row.error||'无有效响应');
      if(limited(t,row,reason))return;
      lane.streak=!row.error&&row.hasResponse?0:lane.streak+1;
      if(row.stop==='model'||lane.streak>=3){
        const skipped=job.rounds.length-lane.i;
        v.stops.push({id:job.id,detail:reason+(skipped?'，跳过剩余 '+skipped+' 轮':'')});
        v.skipped+=skipped;lane.done=true;
        const svg=v.svgResults.find(r=>r.id===job.id);
        // An empty cache probe does not invalidate a separately requested drawing.
        if(svg&&row.stop==='model'){Object.assign(svg,{status:'not-run',error:reason});v.skipped++;}
      }else if(lane.i===job.rounds.length)lane.done=true;
      else lane.due=lane.last+job.rounds[lane.i].wait*1000;
    }
    v.cacheDone=true;
    if(v.svgResults.some(r=>r.status==='pending')){
      Object.assign(v,{phase:'svg',state:'queued',model:'',round:null,next:0});
    }else finish(t);
  }
  function finish(t){
    const bad=t.view.results.find(r=>r.error||!r.hasResponse);
    end(t,'done',bad?(bad.error||'部分请求失败'):'');
  }
  const drawing=job=>({...job,svgMode:true,messages:[{role:'user',content:'Generate an SVG of a pelican riding a bicycle. You do not need to run any tests.'}],caseName:job.title+' / 鹈鹕测试'});
  async function svg(t){
    const {view:v,controller}=t;
    controller.signal.throwIfAborted();
    const result=v.svgResults.find(r=>r.status==='pending'),job=t.jobs.find(j=>j.id===result.id);
    v.model=job.model;result.startedAt=Date.now();
    const row=await request(drawing(job),controller);
    controller.signal.throwIfAborted();
    observe(t.batch,'svgMean',Date.now()-result.startedAt);v.completedRequests++;
    const issue=row.error?null:row.svgIssue||(!row.svgContent?'blank':null);
    const error=row.error||(issue==='oversize'?'返回内容超过 200000 字符':issue==='filtered'?'上游拦截了输出':!row.svgContent?(issue==='length'?'接口报告输出被截断，未返回 SVG':'模型未返回文字 SVG'):null);
    const output=row.usage?.completion_tokens??row.usage?.output_tokens;
    Object.assign(result,{elapsedMs:row.elapsedMs??Date.now()-result.startedAt,outputTokens:Number.isSafeInteger(output)&&output>=0?output:null,status:row.error?'failed':error?'missing':'received',svgContent:error?'':row.svgContent,svgIssue:issue,error});
    if(limited(t,row,job.title+' · '+(row.error||'SVG 请求失败')))return;
    if(v.svgResults.some(r=>r.status==='pending')){v.state='queued';v.model='';}else finish(t);
  }
  async function pump(){
    if(signal.aborted)return;
    const list=[...active.values()],running=list.filter(t=>t.view.state!=='queued');
    const cacheFirst=list.some(t=>t.view.phase==='cache');
    if(cacheFirst&&launching||running.length>=3||running.some(t=>!t.parallel))return;
    const next=list.find(t=>t.view.state==='queued'&&(cacheFirst?t.view.phase==='cache':!running.length)&&
      (!running.length||t.parallel&&running.filter(r=>r.origin===t.origin||r.link===t.link).length<2));
    if(!next)return;
    if(cacheFirst)launching=true;
    next.view.state='running';next.view.at??=new Date().toISOString();
    void (cacheFirst?cache(next):svg(next)).catch(()=>end(next,'stopped',next.reason||'后台任务中断')).finally(pump);
    if(cacheFirst){try{await pause(2300,undefined,{signal});}catch{}finally{launching=false;pump();}}
  }
  return input=>{
    const {owner,operation,groups,token}=input;
    if(typeof owner!=='string'||!/^[a-f0-9-]{36}$/i.test(owner))throw Error('缺少本机任务标识');
    if(operation==='start'){
      if(typeof token!=='string'||!/^[a-f0-9-]{36}$/i.test(token)||signal.aborted)throw Error('任务标识无效');
      trimReceipts();
      if(seen.has(token))return snapshot(owner);
      if(!Array.isArray(groups)||!groups.length||groups.length+active.size>40)throw Error('后台最多排队 40 组');
      if(groups.length+active.size+finished.size>100)throw Error('后台未保存结果已达容量限制，请先同步成绩再测试');
      const keys=new Set([...active.values()].map(t=>t.view.groupKey));let total=0;
      const batch={startedAt:Date.now(),total:0,completed:0,skipped:0};
      const tasks=groups.map(g=>{
        if(typeof g.key!=='string'||!g.key||keys.has(g.key))throw Error('分组已在后台运行，请勿重复启动');
        keys.add(g.key);
        if(!Array.isArray(g.jobs)||!g.jobs.length||g.pace!==11||g.standard==='delay-pair-v1')throw Error('测试计划无效');
        if(g.svgTest!==undefined&&typeof g.svgTest!=='boolean')throw Error('SVG 测试标记无效');
        const svgOnly=g.svgOnly===true;
        const protocol=g.protocol===undefined?'chat':g.protocol;
        if(!['chat','responses'].includes(protocol))throw Error('无效接口协议');
        if((g.svgOnly!==undefined&&typeof g.svgOnly!=='boolean')||(svgOnly&&(!g.svgTest||g.pace!==11||g.standard!=='pelican-v1'))||(!svgOnly&&g.standard==='pelican-v1'))throw Error('测试模式不一致');
        const origin=new URL(g.jobs[0].baseUrl).origin;
        const ids=new Set(),models=new Set();
        const jobs=g.jobs.map(j=>{
          if(ids.has(j.id)||models.has(j.model.trim()))throw Error('同组模型重复');
          ids.add(j.id);models.add(j.model.trim());
          if(j.baseUrl!==g.jobs[0].baseUrl||j.key!==g.jobs[0].key||!Array.isArray(j.rounds)||j.rounds.length!==(svgOnly?0:5))throw Error('分组参数不一致');
          const rounds=j.rounds.map((r,i)=>{
            validate({jobs:[{...j,...r,reasoning_effort:g.effort}]});
            if(++total>200||i&&r.wait!==g.pace)throw Error('请求数量或间隔无效');
            return {...r,wait:i?r.wait:0};
          });
          const svgTest=g.svgTest===true;
          if(svgTest)validate({jobs:[drawing({...j,reasoning_effort:g.effort})]});
          if(svgTest&&++total>200)throw Error('请求数量超过 200');
          return {...j,protocol,rounds,svgMode:false,svgTest,reasoning_effort:g.effort};
        });
        const view={svgOnly,phase:svgOnly?'svg':'cache',schedule:'interleaved-v1',skipped:0,id:randomUUID(),groupKey:g.key,name:g.name,pace:g.pace,effort:g.effort,standard:g.standard,five:true,svgTest:jobs.some(j=>j.svgTest),requests:jobs.reduce((n,j)=>n+j.rounds.length+(j.svgTest?1:0),0),completedRequests:0,results:[],svgResults:jobs.filter(j=>j.svgTest).map(j=>({id:j.id,model:j.model,title:j.title,revision:j.revision||0,status:'pending'})),stops:[],state:'queued',rate:g.rate,rates:g.rates,verified:g.verified};
        view.protocol=protocol;
        const lanes=jobs.map(job=>({job,i:0,due:0,streak:0}));
        return {view,owner,origin,batch,lanes,link:g.key.split(':')[0],jobs,parallel:input.parallel===true,controller:new AbortController()};
      });
      batch.total=total;batch.pending=tasks.length;seen.set(token,batch);for(const t of tasks)active.set(t.view.id,t);pump();
    }else if(operation==='stop'){
      for(const t of active.values())if(t.owner===owner&&(input.id===t.view.id||input.id==='all'))stop(t,'手动停止');
      pump();
    }else if(operation==='ack'){
      for(const id of input.ids){
        const task=finished.get(id);if(task?.owner!==owner)continue;
        if(input.receipts&&!input.receipts.some(r=>r.id===id&&r.state===task.view.state&&r.rows===task.view.results.length&&r.completedRequests===task.view.completedRequests))continue;
        finished.delete(id);if(--task.batch.pending===0)task.batch.ackedAt=Date.now();
      }
      trimReceipts();
    }else if(operation!=='status')throw Error('未知任务操作');
    return snapshot(owner);
  };
}
