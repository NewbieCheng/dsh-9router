import { test } from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToString } from 'react-dom/server';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import { createRequire } from 'node:module';

test('client bundle registers and renders settings using bound form methods', async () => {
  let module; const source=await readFile(new URL('../dist/client.js',import.meta.url),'utf8');
  vm.runInNewContext(source,{window:{__ModuleLoader__:{load(value){module=value}}}});
  assert.equal(module.id,'dsh-9router');
  const client=module.factory(createRequire(import.meta.url));
  let section; const state={status:'ready',writable:true,value:{enabled:true,baseURL:'http://127.0.0.1:20128/v1'}};
  class Form { getSnapshot(){return this.state} subscribe(){return ()=>{}} constructor(){this.state=state} }
  const form=new Form(); const ctx={configForms:{get(id){assert.equal(id,'9router');return form}},slots:{inject(id,fn){assert.equal(id,'settings.section');fn()},register(info,component){section={info,component}}},inject(names,fn){fn(this)}};
  client.apply(ctx); assert.equal(section.info.id,'9router');
  const html=renderToString(React.createElement(section.component,section.info.inject()));
  assert.match(html,/9Router/);assert.match(html,/20128/);assert.match(html,/模型/);
});

test('model tab defaults to enabled-only with search and batch controls', async () => {
  let module; const source=await readFile(new URL('../dist/client.js',import.meta.url),'utf8');
  vm.runInNewContext(source,{window:{__ModuleLoader__:{load(value){module=value}}}});
  const client=module.factory(createRequire(import.meta.url));
  let section; const state={status:'ready',writable:true,value:{enabled:true,baseURL:'http://127.0.0.1:20128/v1',modelVisibility:{'ag/a':false},modelLimits:{}}};
  class Form { getSnapshot(){return this.state} subscribe(){return ()=>{}} constructor(){this.state=state} }
  const form=new Form(); const ctx={configForms:{get(){return form}},slots:{inject(id,fn){fn()},register(info,component){section={info,component}}},inject(names,fn){fn(this)}};
  client.apply(ctx);
  const html=renderToString(React.createElement(section.component,{...section.info.inject(),initialTab:'models'}));
  assert.match(html,/\u6982\u89c8/); assert.match(html,/\u9ad8\u7ea7\u8bbe\u7f6e/);
  assert.match(html,/\u6309\u6a21\u578b\u540d\u79f0\u6216 ID \u641c\u7d22/);
  assert.match(html,/\u6279\u91cf\u5f00\u542f/);
  const adv=renderToString(React.createElement(section.component,{...section.info.inject(),initialTab:'advanced'}));
  assert.match(adv,/\u9ed8\u8ba4\u4e0d\u663e\u793a/); assert.match(adv,/\u91cd\u7f6e\u5168\u90e8\u81ea\u5b9a\u4e49\u53c2\u6570/);
});
