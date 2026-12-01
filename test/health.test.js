import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readAccountHealth } from '../src/health.js';

test('account health strips secrets and never sends inference credentials', async () => {
 let target, options;
 const fetcher=async (url,opts)=>{target=String(url);options=opts;return {ok:true,json:async()=>({connections:[{provider:'fixture',name:'synthetic',isActive:true,testStatus:'ok',apiKey:'secret',providerSpecificData:{token:'secret'}}]})}};
 const result=await readAccountHealth('http://127.0.0.1:20128/v1',fetcher);
 assert.equal(target,'http://127.0.0.1:20128/api/providers'); assert.equal(options.headers,undefined);
 assert.deepEqual(result,{status:'available',connections:[{provider:'fixture',name:'synthetic',active:true,testStatus:'ok'}]});
 assert.equal((await readAccountHealth('https://remote.example/v1',()=>{throw Error('must not call')})).status,'unsupported');
 assert.equal((await readAccountHealth('http://localhost:20128/v1',async()=>({status:401,ok:false}))).status,'authentication-required');
});
