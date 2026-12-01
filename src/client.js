import React, { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
const h=React.createElement;
const TABBAR={display:'flex',gap:4,background:'var(--dsw-alias-bg-layer-2)',borderRadius:10,padding:4,margin:'12px 0'};
const TAB=(active)=>({flex:1,border:0,borderRadius:7,padding:'7px 0',cursor:'pointer',background:active?'var(--dsw-alias-bg-layer-3)':'transparent',color:'var(--dsw-alias-label-primary)',fontWeight:active?700:400,fontSize:13});
const CARD={border:'1px solid var(--dsw-alias-border-default)',borderRadius:10,padding:10,margin:'8px 0'};
const PILL={border:'1px solid var(--dsw-alias-border-default)',borderRadius:7,padding:'3px 10px',cursor:'pointer',background:'transparent',color:'var(--dsw-alias-label-primary)',fontSize:12,whiteSpace:'nowrap'};
const PILL_ON={...PILL,background:'var(--dsw-alias-bg-layer-3)',fontWeight:700};
const TAG={border:'1px solid var(--dsw-alias-border-default)',borderRadius:5,padding:'0 6px',marginRight:4,fontSize:11,color:'var(--dsw-alias-label-secondary)',whiteSpace:'nowrap'};
const TAG_HL={...TAG,color:'var(--dsw-alias-label-primary)',borderColor:'var(--dsw-alias-border-strong, #888)'};
const INPUT={display:'block',width:'100%',marginTop:6,borderRadius:7,padding:'6px 8px',fontSize:13};
const SELECT={borderRadius:7,padding:'5px 6px',fontSize:12,maxWidth:130};
const TRACK=(on)=>({position:'relative',flex:'none',width:30,height:17,borderRadius:9,border:0,cursor:'pointer',background:on?'#4d7cfe':'var(--dsw-alias-bg-layer-3, #555)',transition:'background 120ms ease',padding:0});
const KNOB=(on)=>({position:'absolute',top:2,left:on?15:2,width:13,height:13,borderRadius:'50%',background:'#fff',transition:'left 120ms ease',boxShadow:'0 1px 2px rgba(0,0,0,.4)'});
const ROW=(sel)=>({textAlign:'left',width:'100%',border:'1px solid var(--dsw-alias-border-default)',borderRadius:9,padding:'8px 10px',margin:'0 0 6px',cursor:'pointer',background:sel?'var(--dsw-alias-bg-layer-2)':'transparent',borderColor:sel?'#4d7cfe':undefined,color:'var(--dsw-alias-label-primary)'});
const fmt=(n)=>typeof n==='number'?n.toLocaleString('en-US'):null;
function modalities(caps){const t=['文本'];if(caps.vision)t.push('图像');if(caps.audioInput)t.push('音频');if(caps.videoInput)t.push('视频');if(caps.pdf)t.push('PDF');return t;}
function Switch({on,label,onToggle}){return h('button',{type:'button',role:'switch','aria-checked':on,'aria-label':label,style:TRACK(on),onClick:(e)=>{e.stopPropagation();onToggle(!on);}},h('span',{style:KNOB(on)}));}
function Section({scope,initialTab}) {
  const store=useMemo(()=>({subscribe:(l)=>scope.subscribe(l),getSnapshot:()=>scope.getSnapshot()}),[scope]);
  const snapshot=useSyncExternalStore(store.subscribe,store.getSnapshot,store.getSnapshot);
  const values=snapshot.value??{};
  const [tab,setTab]=useState(initialTab||'overview');
  const [models,setModels]=useState([]),[health,setHealth]=useState(null),[error,setError]=useState(''),[busy,setBusy]=useState(false);
  const [url,setUrl]=useState(values.baseURL??''),[keyRef,setKeyRef]=useState(values.apiKeyEnv??'');
  const [search,setSearch]=useState(''),[filter,setFilter]=useState('enabled'),[provider,setProvider]=useState('all'),[cap,setCap]=useState('all'),[sort,setSort]=useState('default'),[selectedId,setSelectedId]=useState(null),[connectedOnly,setConnectedOnly]=useState(false);
  const [refreshSec,setRefreshSec]=useState(String(values.refreshSeconds??60));
  const [quotas,setQuotas]=useState({}),[quotaBusy,setQuotaBusy]=useState(false),[quotaStarted,setQuotaStarted]=useState(false);
  const looksRawKey=/^\s*sk-/.test(keyRef)||(keyRef.trim().length>=40&&/^[A-Za-z0-9_\-\.]+$/.test(keyRef.trim()));
  const supplierById=useMemo(()=>{const map={};for(const m of models){const id=m.supplierId||m.provider;if(id&&!map[id])map[id]=m.supplier||m.provider||id;}return map;},[models]);
  useEffect(()=>setUrl(values.baseURL??''),[values.baseURL]);
  useEffect(()=>setKeyRef(values.apiKeyEnv??''),[values.apiKeyEnv]);
  useEffect(()=>setRefreshSec(String(values.refreshSeconds??60)),[values.refreshSeconds]);
  async function fetchCatalog(){const r=await fetch('/api/dsh-9router/models',{credentials:'same-origin',cache:'no-store'});const body=await r.json();if(!r.ok)throw new Error(body.error||'读取失败');return body;}
  async function refresh(){setBusy(true);setError('');try{let last=null;for(let a=0;a<2;a++){try{last=await fetchCatalog();break;}catch(e){last=e;if(a===0)await new Promise((r)=>setTimeout(r,1200));else throw last;}}setModels(last.models||[]);setHealth(last.health||null);}catch(e){setError(String(e.message||e));}finally{setBusy(false)}}
  function barColor(pct){if(pct==null)return '#888';if(pct>=50)return '#4caf50';if(pct>=20)return '#e6a23c';return '#e55';}
  async function fetchQuota(id){if(!id)return;setQuotas((p)=>({...p,[id]:{phase:'loading'}}));try{const r=await fetch('/api/dsh-9router/quota?connectionId='+encodeURIComponent(id),{credentials:'same-origin',cache:'no-store'});const body=await r.json();if(!r.ok)throw new Error(body.error||'读取失败');setQuotas((p)=>({...p,[id]:{phase:'ok',data:body.quota}}));}catch(e){setQuotas((p)=>({...p,[id]:{phase:'error',message:String(e.message||e)}}));}}
  async function refreshAllQuotas(){const list=(health?.status==='available'?health.connections||[]:[]).filter((c)=>c&&c.id&&c.active!==false);if(!list.length)return;setQuotaBusy(true);try{for(const c of list){await fetchQuota(c.id);}}finally{setQuotaBusy(false)}}
  function quotaRow(row,ri){const pctText=row.pct==null?'未知':row.pct+'%';const useText=row.used!=null&&row.total!=null?(' '+row.used+'/'+row.total+(row.unit||'')):'';
    return h('div',{key:ri,style:{display:'flex',gap:8,alignItems:'center',marginTop:6}},[
      h('small',{style:{flex:'0 0 100px',overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap',fontSize:11}},row.label),
      h('div',{style:{flex:1,height:6,borderRadius:3,background:'var(--dsw-alias-bg-layer-3)'}},h('div',{style:{width:(row.pct??0)+'%',height:6,borderRadius:3,background:barColor(row.pct)}})),
      h('small',{style:{flex:'0 0 96px',textAlign:'right',fontSize:11}},pctText+useText)]);}
  function accountCard(c,i){const q=quotas[c.id||''];const rows=q?.phase==='ok'?(q.data?.quotas||[]):[];
    return h('div',{key:c.id||String(i),style:CARD},
      h('div',{style:{display:'flex',gap:8,alignItems:'center'}},h('span',{style:{width:8,height:8,borderRadius:4,flex:'none',background:c.active?'#4caf50':'#888'}}),h('strong',{style:{flex:1,minWidth:0,fontSize:13,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}},c.name),h('small',{style:TAG},supplierById[c.provider]||c.provider),h('small',{style:{fontSize:11}},c.testStatus),h('button',{style:PILL,disabled:!c.id||q?.phase==='loading',onClick:()=>fetchQuota(c.id)},q?.phase==='loading'?'查询中…':'刷新额度')),
      q?.phase==='ok'?(rows.length?rows.map(quotaRow):h('p',{style:{fontSize:11,color:'var(--dsw-alias-label-secondary)'}},(q.data&&q.data.message)||'暂无额度数据')):null,
      q?.phase==='error'?h('p',{role:'alert',style:{fontSize:11,color:'var(--dsw-alias-status-danger, #e55)'}},'额度查询失败：'+q.message):null);}
  useEffect(()=>{void refresh();},[]);
  async function update(field,value){try{const ok=await scope.set(field,value);if(ok===false||ok?.ok===false)throw new Error('保存失败');}catch(e){setError(String(e.message||e));}}
  const vis=values.modelVisibility||{},limits=values.modelLimits||{};
  const enabledOf=(m)=>vis[m.id]!==false;
  const total=models.length,enabledCount=models.filter(enabledOf).length,disabledCount=total-enabledCount;
  const providers=useMemo(()=>[...new Set(models.map((m)=>m.provider||'other'))].sort(),[models]);
  const supplierName=useMemo(()=>{const map={};for(const m of models){const p=m.provider||'other';if(!map[p])map[p]=m.supplier||p;}return map;},[models]);
  const connectedIds=useMemo(()=>new Set((health?.status==='available'?health.connections||[]:[]).filter((c)=>c&&c.active!==false&&typeof c.provider==='string').map((c)=>c.provider)),[health]);
  const providerCount=useMemo(()=>{const c={};for(const m of models){const p=m.provider||'other';c[p]=(c[p]||0)+1;}return c;},[models]);
  const filtered=useMemo(()=>{const q=search.trim().toLowerCase();
    const list=models.filter((m)=>{
      if(filter==='enabled'&&!enabledOf(m))return false;
      if(filter==='disabled'&&enabledOf(m))return false;
      if(provider!=='all'&&(m.provider||'other')!==provider)return false;
      if(connectedOnly&&!connectedIds.has(m.supplierId||m.provider||'other'))return false;
      if(cap==='reasoning'&&!m.capabilities?.reasoning)return false;
      if(cap==='vision'&&!m.capabilities?.vision)return false;
      if(cap==='tools'&&!m.capabilities?.tools)return false;
      if(cap==='search'&&!m.capabilities?.search)return false;
      if(q&&!(String(m.name||'').toLowerCase().includes(q)||String(m.id).toLowerCase().includes(q)))return false;
      return true;});
    if(sort==='context')return [...list].sort((a,b)=>(b.declaredContext??b.contextWindow??0)-(a.declaredContext??a.contextWindow??0));
    if(sort==='output')return [...list].sort((a,b)=>(b.declaredOutput??b.maxOutput??0)-(a.declaredOutput??a.maxOutput??0));
    return list;},[models,search,filter,provider,cap,sort,vis]);
  const selected=filtered.find((m)=>m.id===selectedId)||filtered[0]||null;
  function enable(id,checked){return update('modelVisibility',{...vis,[id]:checked});}
  function enableFiltered(next){const patch={...vis};for(const m of filtered)patch[m.id]=next;return update('modelVisibility',patch);}
  function limit(id,key,value){const next={...limits};const cur={...(next[id]||{})};if(value==='')delete cur[key];else{const n=Number(value);if(!Number.isSafeInteger(n)||n<1){setError('请输入正整数');return;}cur[key]=n;}if(Object.keys(cur).length)next[id]=cur;else delete next[id];return update('modelLimits',next);}
  function resetLimits(){return update('modelLimits',{});}
  const overview=h('div',null,
    h('label',{style:{display:'flex',gap:8,alignItems:'center',fontSize:13}},h('input',{type:'checkbox',checked:values.enabled!==false,onChange:(e)=>update('enabled',e.target.checked)}),'启用 9Router'),
    h('div',{style:CARD},
      h('label',{style:{fontSize:12}},'9Router API 地址',h('input',{style:INPUT,value:url,onChange:(e)=>setUrl(e.target.value),onBlur:()=>{if(url!==values.baseURL)void update('baseURL',url)}})),
      h('label',{style:{display:'block',marginTop:8,fontSize:12}},'API Key 凭据引用（可留空）',h('input',{style:INPUT,value:keyRef,onChange:(e)=>setKeyRef(e.target.value),onBlur:()=>{if(keyRef!==(values.apiKeyEnv||''))void update('apiKeyEnv',keyRef)}}))),
    h('div',{style:{display:'flex',gap:8,alignItems:'center',margin:'12px 0 4px'}},h('h2',{style:{fontSize:14,margin:0}},'账号状态'),h('span',{style:{flex:1}}),health?.status==='available'&&h('button',{style:PILL,disabled:quotaBusy,onClick:()=>{setQuotaStarted(true);void refreshAllQuotas();}},quotaBusy?'查询中…':'全部刷新额度')),
    looksRawKey&&h('p',{role:'alert',style:{...CARD,borderColor:'#e55',fontSize:12}},'检测到疑似原始密钥：该框应填写 DSH 凭据引用名而非密钥明文。请换成引用名并立即在 9Router 侧轮换该密钥。'),
    health?.status==='available'?(health.connections||[]).map(accountCard):h('p',{style:{fontSize:12}},health?.status==='authentication-required'?'9Router 管理接口需要登录请在 9Router 仪表盘查看。':'本地账号状态暂不可用请在 9Router 仪表盘查看。'),
    h('p',{style:{fontSize:12}},total?('模型 '+enabledCount+'/'+total+' 已开启默认隐藏已关闭。'):'模型目录加载中……'));
  function rowCard(m){const sel=selected&&selected.id===m.id;const on=enabledOf(m);
    const tags=(m.capabilities?.reasoning?['推理']:[]).concat(m.capabilities?.vision?['视觉']:[]).concat(m.capabilities?.tools?['工具']:[]).concat(m.capabilities?.search?['搜索']:[]);
    return h('div',{key:m.id,style:ROW(sel),role:'button',tabIndex:0,onClick:()=>setSelectedId(m.id),onKeyDown:(e)=>{if(e.key==='Enter')setSelectedId(m.id);}},[
      h('div',{style:{display:'flex',alignItems:'center',gap:8}},h('strong',{style:{flex:1,minWidth:0,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap',fontSize:13}},m.name),h(Switch,{on,label:m.id+' 开关',onToggle:(v)=>enable(m.id,v)})),
      h('div',{style:{display:'flex',gap:4,alignItems:'center',marginTop:5}},h('small',{style:{flex:1,minWidth:0,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap',fontSize:11,color:'var(--dsw-alias-label-secondary)'}},m.id),h('small',{style:TAG},m.supplier||m.provider||'other')),
      h('div',{style:{marginTop:5,display:'flex',flexWrap:'wrap',gap:4}},...tags.map((t)=>h('small',{key:t,style:TAG},t)))])}
  const listPane=h('div',{style:{maxHeight:480,overflowY:'auto',paddingRight:2}},...filtered.map(rowCard));
  const detailPane=selected?h('div',{style:{...CARD,margin:'0 0 6px'}},
    h('h3',{style:{margin:'0 0 2px',fontSize:14}},selected.name),
    h('small',{style:{fontSize:11,color:'var(--dsw-alias-label-secondary)'}},selected.id,' · ',selected.supplier||selected.provider||'other'),
    h('div',{style:{display:'flex',gap:10,marginTop:8,flexWrap:'wrap'}},
      h('label',{style:{fontSize:12,flex:'1 1 120px'}},'上下文窗口',h('input',{type:'number',min:1,style:INPUT,defaultValue:limits[selected.id]?.contextWindow??'',placeholder:'跟随目录',onBlur:(e)=>limit(selected.id,'contextWindow',e.target.value)})),
      h('label',{style:{fontSize:12,flex:'1 1 120px'}},'最大输出',h('input',{type:'number',min:1,style:INPUT,defaultValue:limits[selected.id]?.maxOutput??'',placeholder:'跟随目录',onBlur:(e)=>limit(selected.id,'maxOutput',e.target.value)}))),
    h('p',{style:{fontSize:12,margin:'8px 0'}},'默认：'+(fmt(selected.declaredContext??selected.contextWindow)??'未知')+' tokens · 模型上限：'+(fmt(selected.declaredOutput??selected.maxOutput)??'未知')+' tokens'),
    h('div',{style:{fontSize:12}},h('span',null,'输入模态： '),...modalities(selected.capabilities||{}).map((t)=>h('span',{key:t,style:TAG},t))),
    selected.thinkingLevels?.length?h('p',{style:{fontSize:12,margin:'8px 0 0'}},'推理级别：'+selected.thinkingLevels.join(' / ')):null,
    h('p',{style:{fontSize:12,margin:'8px 0 0'}},selected.capabilities?.reasoning?('推理格式：'+(selected.capabilities.thinkingFormat||'未声明')):'非推理模型'),
    (!selected.declaredContext||!selected.declaredOutput)&&h('small',{style:{fontSize:11}},'声明不完整：将使用保守默认值可手动覆盖。'),
    selected.warnings?.includes('output-not-below-context')&&h('p',{role:'status',style:{fontSize:12}},'输出声明不小于窗口暂用保守输出上限可在此覆盖。'),
    h('button',{style:{...PILL,marginTop:8},onClick:()=>{limit(selected.id,'contextWindow','');limit(selected.id,'maxOutput','');}},'恢复跟随目录')):h('p',{style:{fontSize:12}},'无匹配模型。');
  const modelsTab=h('div',null,
    h('div',{style:{display:'flex',gap:6,alignItems:'center',flexWrap:'wrap'}},
      h('strong',{style:{fontSize:13}},'9Router '+total),
      h('span',{style:{fontSize:11,color:'var(--dsw-alias-label-secondary)'}},busy?'加载中…':provider==='all'?'':('供应商：'+(supplierName[provider]||provider))),
      h('span',{style:{flex:1}}),
      h('button',{style:PILL,onClick:refresh,disabled:busy},'刷新'),
      h('button',{style:PILL,onClick:()=>enableFiltered(true)},'批量开启'),
      h('button',{style:PILL,onClick:()=>enableFiltered(false)},'批量关闭')),
    h('div',{style:{display:'flex',gap:6,margin:'8px 0',flexWrap:'wrap'}},
      h('input',{style:{flex:'1 1 160px',minWidth:140,fontSize:12,borderRadius:7,padding:'5px 8px'},placeholder:'按模型名称或 ID 搜索…',value:search,onChange:(e)=>setSearch(e.target.value)}),
      h('select',{value:provider,onChange:(e)=>setProvider(e.target.value),'aria-label':'供应商',style:SELECT},[h('option',{key:'all',value:'all'},'供应商：全部'),...providers.map((p)=>h('option',{key:p,value:p},(supplierName[p]||p)+'（'+(providerCount[p]||0)+'）'))]),
      h('select',{value:cap,onChange:(e)=>setCap(e.target.value),'aria-label':'能力',style:SELECT},[['all','全部能力'],['reasoning','推理'],['vision','视觉'],['tools','工具'],['search','搜索']].map(([v,l])=>h('option',{key:v,value:v},l))),
      h('select',{value:sort,onChange:(e)=>setSort(e.target.value),'aria-label':'排序',style:SELECT},[['default','默认排序'],['context','窗口高→低'],['output','输出高→低']].map(([v,l])=>h('option',{key:v,value:v},l)))),
    h('div',{style:{display:'flex',gap:6,margin:'4px 0'}},[['all','全部 '+total],['enabled','已开 '+enabledCount],['disabled','已关 '+disabledCount]].map(([v,l])=>h('button',{key:v,style:filter===v?PILL_ON:PILL,onClick:()=>setFilter(v)},l))),
    error?h('p',{role:'alert',style:{color:'var(--dsw-alias-status-danger, #e55)',fontSize:12}},error):null,
    h('div',{style:{display:'grid',gridTemplateColumns:'minmax(180px, 2fr) minmax(240px, 3fr)',gap:8,marginTop:6}},listPane,detailPane));
  const advancedTab=h('div',{style:CARD},
    h('h2',{style:{fontSize:14,margin:'0 0 4px'}},'高级设置'),
    h('label',{style:{fontSize:12}},'目录刷新间隔（秒）',h('input',{type:'number',min:10,max:86400,style:{...INPUT,maxWidth:160},value:refreshSec,onChange:(e)=>setRefreshSec(e.target.value),onBlur:()=>{const n=Number(refreshSec);if(!Number.isSafeInteger(n)||n<10||n>86400){setError('刷新间隔需要 10–86400 秒');return;}if(n!==(values.refreshSeconds??60))void update('refreshSeconds',n);}})),
    h('div',{style:{marginTop:10,display:'flex',gap:6}},h('button',{style:PILL,onClick:resetLimits},'重置全部自定义参数')),
    h('p',{style:{fontSize:11,color:'var(--dsw-alias-label-secondary)'}},'说明：模型开关与参数覆盖即改即生效；关闭的模型默认不显示可切换到“已关”查看。'));
  useEffect(()=>{if(health?.status==='available'&&!quotaStarted){setQuotaStarted(true);void refreshAllQuotas();}},[health]);
  const body=tab==='models'?modelsTab:tab==='advanced'?advancedTab:overview;
  return h('div',{style:{padding:'16px 20px',maxWidth:980,color:'var(--dsw-alias-label-primary)',fontSize:13}},
    h('h1',{style:{fontSize:20,margin:'0 0 4px'}},'9Router'),
    h('p',{style:{fontSize:12,margin:'0 0 4px'}},'自动发现 9Router 模型；窗口和能力随目录更新单个模型可覆盖。'),
    h('div',{style:TABBAR,role:'tablist'},[['overview','概览'],['models','模型'],['advanced','高级设置']].map(([id,label])=>h('button',{key:id,role:'tab','aria-selected':tab===id,style:TAB(tab===id),onClick:()=>setTab(id)},label))),
    body);
}
export const name='dsh-9router-client';
export const inject=['slots'];
export function apply(ctx){ctx.inject(['configForms'],child=>{const scope=child.configForms.get('9router');child.slots.inject('settings.section',()=>child.slots.register({name:'settings.section',id:'9router',order:21,label:()=>'9Router',inject:()=>({scope})},Section));});}
