import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { Context } from '@deepseek-ai/cordis';
import Loader from '@deepseek-ai/cordis-plugin-loader';

test('Cordis loads adapter and unregisters it', async t => {
  const server = createServer((req,res)=>{res.setHeader('content-type','application/json');res.end(JSON.stringify({data:[{id:'fixture/model',context_length:100000,max_completion_tokens:5000}]}))});
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve)); t.after(()=>new Promise(resolve=>server.close(resolve)));
  const ctx=new Context(); ctx.baseUrl=pathToFileURL(resolve('package.json')).href;
  try {
    await ctx.plugin(Loader); await ctx.loader.create({name:'@deepseek-ai/dsh-llm'});
    const id=await ctx.loader.create({name:pathToFileURL(resolve('dist/index.js')).href,config:{baseURL:'http://127.0.0.1:'+server.address().port+'/v1'}});
    await ctx.loader.await(); const entry=ctx.loader.resolve(id); assert.ok(entry.fiber);
    assert.ok(ctx.llm.listProviders().some(p=>p.id==='dsh-9router'));
    const models=await ctx.llm.listModels('dsh-9router'); assert.ok(models.some(m=>m.id==='fixture/model'));
    await entry.fiber.dispose(); assert.ok(!ctx.llm.listProviders().some(p=>p.id==='dsh-9router'));
  } finally { await ctx.fiber.dispose(); }
});
