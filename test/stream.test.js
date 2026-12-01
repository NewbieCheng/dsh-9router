import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { RouterAdapter } from '../dist/index.js';

test('prepared chat streams through 9Router and reports disjoint cache tokens', async t => {
  let request;
  const server=createServer(async (req,res) => {
    if(req.url==='/v1/models'){res.setHeader('content-type','application/json');res.end(JSON.stringify({data:[{id:'cbcn/test',context_length:100000,max_completion_tokens:5000,capabilities:{reasoning:true,thinkingFormat:'openai',thinkingCanDisable:true}}]}));return;}
    let body=''; for await(const chunk of req) body+=chunk; request=JSON.parse(body);
    res.writeHead(200,{'content-type':'text/event-stream'});
    res.write('data: '+JSON.stringify({id:'test',object:'chat.completion.chunk',created:1,model:'cbcn/test',choices:[{index:0,delta:{role:'assistant',content:'hello'},finish_reason:null}]})+'\n\n');
    res.write('data: '+JSON.stringify({id:'test',object:'chat.completion.chunk',created:1,model:'cbcn/test',choices:[{index:0,delta:{},finish_reason:'stop'}],usage:{prompt_tokens:100,completion_tokens:10,total_tokens:110,prompt_tokens_details:{cached_tokens:40}}})+'\n\n');
    res.end('data: [DONE]\n\n');
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve)); t.after(()=>new Promise(resolve=>server.close(resolve)));
  const config={enabled:true,baseURL:'http://127.0.0.1:'+server.address().port+'/v1',apiKeyEnv:'',refreshSeconds:60,modelVisibility:{},modelLimits:{}};
  const adapter=new RouterAdapter({get:()=>undefined},()=>config);
  const prepared=await adapter.prepareCall('dsh-9router','cbcn/test');
  const s={role:'system',content:[{type:'text',text:'same'}]};
  const chunks=[]; for await(const chunk of prepared.stream({provider:'dsh-9router',model:'cbcn/test',reasoningEffort:'high',messages:[s,s,{role:'user',content:[{type:'text',text:'hello'}]}]})) chunks.push(chunk);
  assert.equal(request.messages.filter(m=>m.role==='system').length,1);
  assert.equal(request.reasoning_effort,'high');
  const usage=chunks.find(c=>c.type==='usage')?.usage;
  assert.equal(usage?.inputTokens,60); assert.equal(usage?.cacheReadTokens,40); assert.equal(usage?.outputTokens,10);
});
