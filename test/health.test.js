import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readAccountHealth, readQuota } from '../src/health.js';

test('account health strips secrets and never sends inference credentials', async () => {
 let target, options;
 const fetcher=async (url,opts)=>{target=String(url);options=opts;return {ok:true,json:async()=>({connections:[{provider:'fixture',id:'9d4c0a01-54eb-4230-95ad-771ee2f686f',name:'synthetic',isActive:true,testStatus:'ok',apiKey:'secret',providerSpecificData:{token:'secret'}}]})}};
 const result=await readAccountHealth('http://127.0.0.1:20128/v1',fetcher);
 assert.equal(target,'http://127.0.0.1:20128/api/providers'); assert.equal(options.headers,undefined);
 assert.deepEqual(result,{status:'available',connections:[{provider:'fixture',id:'9d4c0a01-54eb-4230-95ad-771ee2f686f',name:'synthetic',active:true,testStatus:'ok'}]});
 assert.equal((await readAccountHealth('https://remote.example/v1',()=>{throw Error('must not call')})).status,'unsupported');
 assert.equal((await readAccountHealth('http://localhost:20128/v1',async()=>({status:401,ok:false}))).status,'authentication-required');
});

test('quota reader validates ids and returns display-only fields', async () => {
 let called=false;
 const fetcher=async url=>{called=true;return {ok:true,json:async()=>({quotas:[{modelKey:'m1',percentage:30,percentageIsUsed:true},{name:'m2',used:20,total:100,unit:'tok'}],plan:'pro',accessToken:'secret'})}};
 assert.equal((await readQuota('http://127.0.0.1:20128/v1','nope',()=>{throw Error('must not call')})).status,'unsupported');
 assert.equal(called,false);
 const q=await readQuota('http://127.0.0.1:20128/v1','9d4c0a01-54eb-4230-95ad-771ee2f686f',fetcher);
 assert.equal(q.status,'available'); assert.equal(q.plan,'pro');
 assert.deepEqual(q.quotas,[{label:'m1',pct:70,used:undefined,total:undefined,unit:undefined},{label:'m2',pct:80,used:20,total:100,unit:'tok'}]);
 assert.ok(!JSON.stringify(q).includes('accessToken'));
});
