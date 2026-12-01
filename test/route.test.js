import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { apply } from '../dist/index.js';

test('catalog route requires trusted browser and strips account secrets', async t => {
 let count=0;
 const server=createServer((req,res)=>{count++;res.setHeader('content-type','application/json');res.end(JSON.stringify(req.url==='/v1/models'?{data:[{id:'test/model',context_length:100000,max_completion_tokens:5000}]}:{connections:[{provider:'test',apiKey:'secret',testStatus:'ok'}]}))});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));t.after(()=>new Promise(resolve=>server.close(resolve)));
 let handler, peer='browser', rejection;const registration=()=>{}; registration.replace=()=>{};
 const ctx={fiber:{}, llm:{registerAdapter:()=>registration},connection:{browserPeer:{id:'browser'},requestRejection:()=>rejection,admit:()=>({peer:{id:peer}})},webServer:{register:route=>{handler=route.handler;return ()=>{}}},inject(deps,fn){if(deps.includes('webServer'))fn(this)},effect(fn){fn()},on(){},emit(){},get(){}};
 const values={enabled:true,baseURL:'http://127.0.0.1:'+server.address().port+'/v1',apiKeyEnv:'',refreshSeconds:60,modelVisibility:{},modelLimits:{}};
 apply(ctx,Object.fromEntries(Object.entries(values).map(([key,value])=>[key,{get:()=>value}])));
 async function call(method='GET'){const res={status:0,writeHead(status){this.status=status;return this},end(body){this.body=body;return this}};await handler({method},res);return res}
 rejection=401;assert.equal((await call()).status,401);assert.equal(count,0);
 rejection=undefined;peer='other';assert.equal((await call()).status,403);assert.equal(count,0);
 peer='browser';assert.equal((await call('POST')).status,403);assert.equal(count,0);
 const response=await call();assert.equal(response.status,200);const body=JSON.parse(response.body);assert.equal(body.models[0].id,'test/model');assert.equal(body.health.connections[0].provider,'test');assert.ok(!response.body.includes('secret'));
});
