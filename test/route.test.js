import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { apply } from '../dist/index.js';

test('catalog route requires trusted browser and strips account secrets', async t => {
 let count=0;
 const server=createServer((req,res)=>{count++;res.setHeader('content-type','application/json');res.end(JSON.stringify(req.url==='/v1/models'?{data:[{id:'test/model',context_length:100000,max_completion_tokens:5000}]}:req.url.startsWith('/api/usage/')?{quotas:[{modelKey:'m1',percentage:30,percentageIsUsed:true,used:70,total:100,unit:'tok',accessToken:'s'}],plan:'pro',message:'m',idToken:'s'}:{connections:[{provider:'test',apiKey:'secret',testStatus:'ok'}]}))});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));t.after(()=>new Promise(resolve=>server.close(resolve)));
 let peer='browser', rejection;const handlers={};const registration=()=>{}; registration.replace=()=>{};
 const ctx={fiber:{}, llm:{registerAdapter:()=>registration},connection:{browserPeer:{id:'browser'},requestRejection:()=>rejection,admit:()=>({peer:{id:peer}})},webServer:{register:route=>{handlers[route.path]=route.handler;return ()=>{}}},inject(deps,fn){if(deps.includes('webServer'))fn(this)},effect(fn){fn()},on(){},emit(){},get(){}};
 const values={enabled:true,baseURL:'http://127.0.0.1:'+server.address().port+'/v1',apiKeyEnv:'',refreshSeconds:60,modelVisibility:{},modelLimits:{}};
 apply(ctx,Object.fromEntries(Object.entries(values).map(([key,value])=>[key,{get:()=>value}])));
 async function call(path='/api/dsh-9router/models',method='GET',url='/'){const res={status:0,writeHead(status){this.status=status;return this},end(body){this.body=body;return this}};await handlers[path]({method,url},res);return res}
 rejection=401;assert.equal((await call()).status,401);assert.equal(count,0);
 rejection=undefined;peer='other';assert.equal((await call()).status,403);assert.equal(count,0);
 peer='browser';assert.equal((await call('/api/dsh-9router/models','POST')).status,403);assert.equal(count,0);
 const response=await call();assert.equal(response.status,200);const body=JSON.parse(response.body);assert.equal(body.models[0].id,'test/model');assert.equal(body.health.connections[0].provider,'test');assert.ok(!response.body.includes('secret'));
 assert.equal((await call('/api/dsh-9router/quota','GET','/?connectionId=not-a-uuid')).status,400);
 rejection=401;assert.equal((await call('/api/dsh-9router/quota','GET','/?connectionId=9d4c0a01-54eb-4230-95ad-771ee2f686f')).status,401);rejection=undefined;
 const qok=await call('/api/dsh-9router/quota','GET','/?connectionId=9d4c0a01-54eb-4230-95ad-771ee2f686f');assert.equal(qok.status,200);const qb=JSON.parse(qok.body);assert.deepEqual(qb.quota.quotas,[{label:'m1',pct:70,used:70,total:100,unit:'tok'}]);assert.ok(!qok.body.includes('accessToken')&&!qok.body.includes('idToken'));
});
