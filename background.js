import {randomUUID} from 'node:crypto';
import {setTimeout as sleep} from 'node:timers/promises';

// Only public snapshots survive completion. Never store credentials or prompts in them.
export function scheduler(signal,request,validate,pause=sleep){
  const active=new Map(),finished=new Map(),seen=new Set();
  let launching=false;
  const snapshot=owner=>({tasks:[...active.values(),...finished.values()].filter(t=>t.owner===owner).map(t=>t.view)});
  function end(t,state,reason){
    if(!active.delete(t.view.id))return;
    Object.assign(t.view,{state,reason,next:0});
    if(state==='stopped')for(const item of t.view.svgResults||[])if(item.status==='pending')Object.assign(item,{status:'not-run',error:'未运行 · '+(reason||'任务已停止')});
    t.jobs=null;
    finished.set(t.view.id,{owner:t.owner,view:t.view});
    if(finished.size>100)finished.delete(finished.keys().next().value);
  }
  function stop(t,reason){
    t.reason=reason;
    if(t.view.state==='queued')end(t,'stopped',reason);
    else {t.view.state='stopping';t.controller.abort();}
  }
  signal.addEventListener('abort',()=>{for(const t of active.values())stop(t,'后台退出');},{once:true});
  async function execute(t){
    const {view:v,controller}=t, abort=controller.signal;
    let last=0,previousFailure='';
    try{
      for(const job of t.jobs){
        let streak=0,failure='';
        for(let i=0;i<job.rounds.length;i++){
          abort.throwIfAborted();
          const {messages,caseName,wait}=job.rounds[i];
          v.model=job.model;v.next=last?last+wait*1000:0;
          if(v.next>Date.now()){v.state='waiting';await pause(v.next-Date.now(),undefined,{signal:abort});}
          abort.throwIfAborted();v.state='running';v.next=0;
          const startedAt=Date.now(),gap=last?Math.round((startedAt-last)/100)/10:null;
          const row=await request({...job,messages,caseName},controller);
          last=Date.now();
          v.results.push({...row,title:job.title,model:job.model,round:i+1,revision:job.revision,startedAt,wait,gap});
          v.completedRequests++;
          abort.throwIfAborted();
          if(!row.error&&row.hasResponse){streak=0;continue;}
          streak++;
          const reason=job.title+' · '+(row.error||'无有效响应');
          if(row.status===429){
            for(const other of active.values())if(other!==t&&other.origin===t.origin)stop(other,'同一站点限流，已停止');
            return end(t,'stopped',reason);
          }
          if(row.stop==='group')return end(t,'stopped',reason);
          if(row.stop==='model'||streak>=2){
            v.stops.push({id:job.id,detail:reason+'，跳过剩余 '+(job.rounds.length-i-1)+' 轮'});
            if(row.stop!=='model')failure=String(row.status||row.error||'empty');
            break;
          }
        }
        if(failure&&failure===previousFailure)return end(t,'stopped','连续两个模型出现相同服务故障');
        previousFailure=failure;
        if(job.svgTest){
          abort.throwIfAborted();v.model=job.model;v.state='running';v.next=0;
          const result=v.svgResults.find(item=>item.id===job.id);
          if(result)result.startedAt=Date.now();
          const row=await request({...job,svgMode:true,messages:[{role:'user',content:'Generate an SVG of a pelican riding a bicycle'}],caseName:job.title+' / 鹈鹕测试'},controller);
          v.completedRequests++;
          abort.throwIfAborted();
          if(result)Object.assign(result,{status:row.error?'failed':row.svgContent?'received':'missing',svgContent:row.svgContent||'',error:row.error||(!row.svgContent?'模型未返回文字 SVG':null)});
          if(row.status===429){for(const other of active.values())if(other!==t&&other.origin===t.origin)stop(other,'同一站点限流，已停止');return end(t,'stopped',job.title+' · SVG 请求限流，已停止');}
          if(row.stop==='group')return end(t,'stopped',job.title+' · '+(row.error||'SVG 请求失败'));
        }
      }
      const bad=v.results.find(r=>r.error||!r.hasResponse);
      end(t,'done',bad?(bad.error||'部分请求失败'):'');
    }catch{end(t,'stopped',t.reason||'后台任务中断');}
    finally{pump();}
  }
  async function pump(){
    if(launching||signal.aborted)return;
    const list=[...active.values()],running=list.filter(t=>t.view.state!=='queued');
    if(running.length>=3||running.some(t=>!t.parallel))return;
    const next=list.find(t=>t.view.state==='queued'&&(!running.length||t.parallel&&running.filter(r=>r.origin===t.origin||r.link===t.link).length<2));
    if(!next)return;
    launching=true;next.view.state='running';next.view.at=new Date().toISOString();
    void execute(next);
    try{await pause(2300,undefined,{signal});}catch{}finally{launching=false;pump();}
  }
  return input=>{
    const {owner,operation,groups,token}=input;
    if(typeof owner!=='string'||!/^[a-f0-9-]{36}$/i.test(owner))throw Error('缺少本机任务标识');
    if(operation==='start'){
      if(typeof token!=='string'||!/^[a-f0-9-]{36}$/i.test(token)||signal.aborted)throw Error('任务标识无效');
      if(seen.has(token))return snapshot(owner);
      if(!Array.isArray(groups)||!groups.length||groups.length+active.size>40)throw Error('后台最多排队 40 组');
      const keys=new Set([...active.values()].map(t=>t.view.groupKey));let total=0;
      const tasks=groups.map(g=>{
        if(typeof g.key!=='string'||!g.key||keys.has(g.key))throw Error('分组已在后台运行，请勿重复启动');
        keys.add(g.key);
        if(!Array.isArray(g.jobs)||!g.jobs.length||![11,30,'pair'].includes(g.pace))throw Error('测试计划无效');
        if(g.svgTest!==undefined&&typeof g.svgTest!=='boolean')throw Error('SVG 测试标记无效');
        const origin=new URL(g.jobs[0].baseUrl).origin;
        const jobs=g.jobs.map(j=>{
          if(j.baseUrl!==g.jobs[0].baseUrl||j.key!==g.jobs[0].key||j.rounds.length!==(g.pace==='pair'?4:5))throw Error('分组参数不一致');
          const rounds=j.rounds.map((r,i)=>{
            validate({jobs:[{...j,...r,reasoning_effort:g.effort}]});
            if(++total>200||i&&!(g.pace==='pair'?[11,30].includes(r.wait):r.wait===g.pace))throw Error('请求数量或间隔无效');
            return {...r,wait:i?r.wait:total===1?0:g.pace==='pair'?11:g.pace};
          });
          const svgTest=g.svgTest===true&&g.pace!=='pair';
          if(svgTest&&++total>200)throw Error('请求数量超过 200');
          return {...j,rounds,svgTest,reasoning_effort:g.effort};
        });
        const view={id:randomUUID(),groupKey:g.key,name:g.name,pace:g.pace,effort:g.effort,standard:g.standard,five:g.pace!=='pair',svgTest:jobs.some(j=>j.svgTest),requests:jobs.reduce((n,j)=>n+j.rounds.length+(j.svgTest?1:0),0),completedRequests:0,results:[],svgResults:jobs.filter(j=>j.svgTest).map(j=>({id:j.id,model:j.model,title:j.title,status:'pending'})),stops:[],state:'queued',rate:g.rate,rates:g.rates,verified:g.verified};
        return {view,owner,origin,link:g.key.split(':')[0],jobs,parallel:input.parallel===true,controller:new AbortController()};
      });
      seen.add(token);for(const t of tasks)active.set(t.view.id,t);pump();
    }else if(operation==='stop'){
      for(const t of active.values())if(t.owner===owner&&(input.id===t.view.id||input.id==='all'))stop(t,'手动停止');
      pump();
    }else if(operation==='ack'){
      for(const id of input.ids)if(finished.get(id)?.owner===owner)finished.delete(id);
    }else if(operation!=='status')throw Error('未知任务操作');
    return snapshot(owner);
  };
}
