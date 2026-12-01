import React, { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
const h=React.createElement;
const TABBAR={display:'flex',gap:4,background:'var(--dsw-alias-bg-layer-2)',borderRadius:10,padding:4,margin:'12px 0 16px'};
const TAB=(active)=>({flex:1,border:0,borderRadius:7,padding:'8px 0',cursor:'pointer',background:active?'var(--dsw-alias-bg-layer-3)':'transparent',color:'var(--dsw-alias-label-primary)',fontWeight:active?700:400});
const CARD={border:'1px solid var(--dsw-alias-border-default)',borderRadius:10,padding:12,margin:'10px 0'};
const PILL={border:'1px solid var(--dsw-alias-border-default)',borderRadius:7,padding:'4px 10px',cursor:'pointer',background:'transparent',color:'var(--dsw-alias-label-primary)'};
const PILL_ON={...PILL,background:'var(--dsw-alias-bg-layer-3)',fontWeight:700};
const TAG={border:'1px solid var(--dsw-alias-border-default)',borderRadius:6,padding:'2px 8px',marginRight:6,fontSize:12};
const fmt=(n)=>typeof n==='number'?n.toLocaleString('en-US'):null;
function modalities(caps){const t=['文本'];if(caps.vision)t.push('图像');if(caps.audioInput)t.push('音频');if(caps.videoInput)t.push('视频');if(caps.pdf)t.push('PDF');return t;}
function Section({scope,initialTab}) {
  const store=useMemo(()=>({subscribe:(l)=>scope.subscribe(l),getSnapshot:()=>scope.getSnapshot()}),[scope]);
  const snapshot=useSyncExternalStore(store.subscribe,store.getSnapshot,store.getSnapshot);
  const values=snapshot.value??{};
  const [tab,setTab]=useState(initialTab||'overview');
  const [models,setModels]=useState([]),[health,setHealth]=useState(null),[error,setError]=useState(''),[busy,setBusy]=useState(false);
  const [url,setUrl]=useState(values.baseURL??''),[keyRef,setKeyRef]=useState(values.apiKeyEnv??'');
  const [search,setSearch]=useState(''),[filter,setFilter]=useState('enabled'),[provider,setProvider]=useState('all'),[cap,setCap]=useState('all'),[sort,setSort]=useState('default'),[selectedId,setSelectedId]=useState(null);
  const [refreshSec,setRefreshSec]=useState(String(values.refreshSeconds??60));
  useEffect(()=>setUrl(values.baseURL??''),[values.baseURL]);
  useEffect(()=>setKeyRef(values.apiKeyEnv??''),[values.apiKeyEnv]);
  useEffect(()=>setRefreshSec(String(values.refreshSeconds??60)),[values.refreshSeconds]);
  async function refresh(){setBusy(true);setError('');try{const r=await fetch('/api/dsh-9router/models',{credentials:'same-origin',cache:'no-store'});const body=await r.json();if(!r.ok)throw new Error(body.error||'读取失败');setModels(body.models||[]);setHealth(body.health||null);}catch(e){setError(String(e.message||e));}finally{setBusy(false)}}
  useEffect(()=>{void refresh();},[]);
  async function update(field,value){try{const ok=await scope.set(field,value);if(ok===false||ok?.ok===false)throw new Error('保存失败');}catch(e){setError(String(e.message||e));}}
  const vis=values.modelVisibility||{},limits=values.modelLimits||{};
  const enabledOf=(m)=>vis[m.id]!==false;
  const total=models.length,enabledCount=models.filter(enabledOf).length,disabledCount=total-enabledCount;
  const providers=useMemo(()=>[...new Set(models.map((m)=>m.provider||'other'))].sort(),[models]);
  const filtered=useMemo(()=>{const q=search.trim().toLowerCase();
    const list=models.filter((m)=>{
      if(filter==='enabled'&&!enabledOf(m))return false;
      if(filter==='disabled'&&enabledOf(m))return false;
      if(provider!=='all'&&(m.provider||'other')!==provider)return false;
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
    h('label',{style:{display:'flex',gap:8,alignItems:'center'}},h('input',{type:'checkbox',checked:values.enabled!==false,onChange:(e)=>update('enabled',e.target.checked)}),'启用 9Router'),
    h('div',{style:CARD},
      h('label',null,'9Router API 地址',h('input',{style:{display:'block',width:'100%',marginTop:8},value:url,onChange:(e)=>setUrl(e.target.value),onBlur:()=>{if(url!==values.baseURL)void update('baseURL',url)}})),
      h('label',{style:{display:'block',marginTop:8}},'API Key 凭据引用（可留空）',h('input',{style:{display:'block',width:'100%',marginTop:8},value:keyRef,onChange:(e)=>setKeyRef(e.target.value),onBlur:()=>{if(keyRef!==(values.apiKeyEnv||''))void update('apiKeyEnv',keyRef)}}))),
    h('h2',null,'账号状态'),
    health?.status==='available'?h('div',null,...health.connections.map((c,i)=>h('p',{key:i},c.name,' · ',c.provider,' · ',c.active?'启用':'停用',' · ',c.testStatus))):h('p',null,health?.status==='authentication-required'?'9Router 管理接口需要登录，请在 9Router 仪表盘查看。':'本地账号状态暂不可用请在 9Router 仪表盘查看。'),
    h('p',null,total?('模型 '+enabledCount+'/'+total+' 已开启默认隐藏已关闭。'):'模型目录加载中……'));
  const listPane=h('div',{style:{maxHeight:520,overflowY:'auto'}},
    ...filtered.map((m)=>h('div',{key:m.id,style:{...CARD,borderColor:selected&&selected.id===m.id?'var(--dsw-alias-border-active, #4d7cfe)':undefined,background:selected&&selected.id===m.id?'var(--dsw-alias-bg-layer-2)':undefined}},
      h('div',{style:{display:'flex',alignItems:'center',gap:8}},h('strong',{style:{flex:1,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}},m.name),h('input',{type:'checkbox','aria-label':m.id+' 开关',checked:enabledOf(m),onChange:(e)=>enable(m.id,e.target.checked)})),
      h('div',{style:{display:'flex',gap:6,alignItems:'center',marginTop:4}},h('small',{style:{flex:1,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}},m.id),m.provider&&h('small',{style:TAG},m.provider)),
      h('button',{style:{...PILL,marginTop:8},onClick:()=>setSelectedId(m.id)},'参数'))));
  const detailPane=selected?h('div',{style:CARD},
    h('h3',{style:{margin:'0 0 4px'}},selected.name),
    h('small',null,selected.id,' · ',selected.provider||'other'),
    h('div',{style:{display:'flex',gap:12,marginTop:10,flexWrap:'wrap'}},
      h('label',null,'上下文窗口',h('input',{type:'number',min:1,style:{display:'block',width:150},defaultValue:limits[selected.id]?.contextWindow??'',placeholder:'跟随目录',onBlur:(e)=>limit(selected.id,'contextWindow',e.target.value)})),
      h('label',null,'最大输出',h('input',{type:'number',min:1,style:{display:'block',width:150},defaultValue:limits[selected.id]?.maxOutput??'',placeholder:'跟随目录',onBlur:(e)=>limit(selected.id,'maxOutput',e.target.value)}))),
    h('p',null,'默认：'+(fmt(selected.declaredContext??selected.contextWindow)??'未知')+' tokens · 模型上限：'+(fmt(selected.declaredOutput??selected.maxOutput)??'未知')+' tokens'),
    h('div',null,h('span',null,'输入模态： '),...modalities(selected.capabilities||{}).map((t)=>h('span',{key:t,style:TAG},t))),
    selected.thinkingLevels?.length?h('p',null,'推理级别：'+selected.thinkingLevels.join(' / ')):null,
    selected.capabilities?.reasoning?h('p',null,'推理格式：'+(selected.capabilities.thinkingFormat||'未声明')):h('p',null,'非推理模型'),
    (!selected.declaredContext||!selected.declaredOutput)&&h('small',null,'声明不完整：将使用保守默认值可手动覆盖。'),
    selected.warnings?.includes('output-not-below-context')&&h('p',{role:'status'},'输出声明不小于窗口暂用保守输出上限可在此覆盖。'),
    h('button',{style:{...PILL,marginTop:8},onClick:()=>{limit(selected.id,'contextWindow','');limit(selected.id,'maxOutput','');}},'恢复跟随目录')):h('p',null,'无匹配模型。');
  const modelsTab=h('div',null,
    h('div',{style:{display:'flex',gap:8,alignItems:'center',flexWrap:'wrap'}},
      h('span',null,'9Router '+total),
      h('span',{style:{color:'var(--dsw-alias-label-secondary)'}},busy?'加载中…':''),
      h('span',{style:{flex:1}}),
      h('button',{style:PILL,onClick:refresh,disabled:busy},'刷新'),
      h('button',{style:PILL,onClick:()=>enableFiltered(true)},'批量开启'),
      h('button',{style:PILL,onClick:()=>enableFiltered(false)},'批量关闭')),
    h('div',{style:{display:'flex',gap:8,margin:'10px 0',flexWrap:'wrap'}},
      h('input',{style:{flex:'1 1 200px',minWidth:180},placeholder:'按模型名称或 ID 搜索…',value:search,onChange:(e)=>setSearch(e.target.value)}),
      h('select',{value:provider,onChange:(e)=>setProvider(e.target.value),'aria-label':'分组'},[h('option',{key:'all',value:'all'},'全部分组'),...providers.map((p)=>h('option',{key:p,value:p},p))]),
      h('select',{value:cap,onChange:(e)=>setCap(e.target.value),'aria-label':'能力'},[['all','全部能力'],['reasoning','推理'],['vision','视觉'],['tools','工具'],['search','搜索']].map(([v,l])=>h('option',{key:v,value:v},l))),
      h('select',{value:sort,onChange:(e)=>setSort(e.target.value),'aria-label':'排序'},[['default','默认排序'],['context','上下文窗口高→低'],['output','最大输出高→低']].map(([v,l])=>h('option',{key:v,value:v},l)))),
    h('div',{style:{display:'flex',gap:8,margin:'6px 0'}},[['all','全部 '+total],['enabled','已开 '+enabledCount],['disabled','已关 '+disabledCount]].map(([v,l])=>h('button',{key:v,style:filter===v?PILL_ON:PILL,onClick:()=>setFilter(v)},l))),
    error?h('p',{role:'alert',style:{color:'var(--dsw-alias-status-danger, #e55)'}},error):null,
    h('div',{style:{display:'grid',gridTemplateColumns:'minmax(220px, 5fr) minmax(280px, 7fr)',gap:12}},listPane,detailPane));
  const advancedTab=h('div',{style:CARD},
    h('h2',null,'高级设置'),
    h('label',null,'目录刷新间隔（秒）',h('input',{type:'number',min:10,max:86400,style:{display:'block',width:160,marginTop:8},value:refreshSec,onChange:(e)=>setRefreshSec(e.target.value),onBlur:()=>{const n=Number(refreshSec);if(!Number.isSafeInteger(n)||n<10||n>86400){setError('刷新间隔需要 10–86400 秒');return;}if(n!==(values.refreshSeconds??60))void update('refreshSeconds',n);}})),
    h('div',{style:{marginTop:12,display:'flex',gap:8}},h('button',{style:PILL,onClick:resetLimits},'重置全部自定义参数')),
    h('p',{style:{color:'var(--dsw-alias-label-secondary)'}},'说明：模型开关与参数覆盖即改即生效；关闭的模型默认不显示可切换到“已关”查看。'));
  const body=tab==='models'?modelsTab:tab==='advanced'?advancedTab:overview;
  return h('div',{style:{padding:'20px 24px',maxWidth:980,color:'var(--dsw-alias-label-primary)'}},
    h('h1',null,'9Router'),
    h('p',null,'自动发现 9Router 模型；窗口和能力随目录更新单个模型可覆盖。'),
    h('div',{style:TABBAR,role:'tablist'},[['overview','概览'],['models','模型'],['advanced','高级设置']].map(([id,label])=>h('button',{key:id,role:'tab','aria-selected':tab===id,style:TAB(tab===id),onClick:()=>setTab(id)},label))),
    body);
}
export const name='dsh-9router-client';
export const inject=['slots'];
export function apply(ctx){ctx.inject(['configForms'],child=>{const scope=child.configForms.get('9router');child.slots.inject('settings.section',()=>child.slots.register({name:'settings.section',id:'9router',order:21,label:()=>'9Router',inject:()=>({scope})},Section));});}
