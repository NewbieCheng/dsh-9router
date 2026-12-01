import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { RouterAdapter } from '../dist/index.js';

test('provider discovers and resolves changing per-model capacity', async t => {
  let context = 100000; let output=5000;
  const server = createServer((req,res) => {
    if (req.url === '/v1/models') { res.setHeader('Content-Type','application/json'); res.end(JSON.stringify({data:[{id:'cbcn/example', context_length:context, max_completion_tokens:output, capabilities:{vision:true}}]})); }
    else { res.writeHead(404); res.end(); }
  });
  await new Promise(resolve => server.listen(0,'127.0.0.1',resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const config={enabled:true,baseURL:'http://127.0.0.1:'+server.address().port+'/v1',apiKeyEnv:'',refreshSeconds:60,modelVisibility:{},modelLimits:{}};
  const adapter=new RouterAdapter({get:()=>undefined},()=>config);
  const list=await adapter.listModels(); assert.equal(list[0].id,'cbcn/example');
  assert.equal((await adapter.resolveModel('dsh-9router','cbcn/example')).context.contextWindow,100000);
  context=200000; await adapter.refresh(true);
  assert.equal((await adapter.resolveModel('dsh-9router','cbcn/example')).context.contextWindow,200000);
  output=200000; await adapter.refresh(true);
  const inconsistent=await adapter.resolveModel('dsh-9router','cbcn/example');
  assert.equal(inconsistent.context.contextWindow,200000); assert.equal((await adapter.refresh()).models[0].maxOutput,4096);
  config.modelVisibility['cbcn/example']=false; assert.equal((await adapter.listModels()).length,0);
  config.enabled=false; assert.deepEqual(await adapter.listModels(),[]);
});
