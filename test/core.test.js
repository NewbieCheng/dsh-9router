import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseCatalog } from '../src/catalog.js';
import { normalizeUsage } from '../src/usage.js';
import { dedupeAdjacentSystemMessages } from '../src/prompts.js';

test('model metadata follows router while explicit overrides remain per model', () => {
  const rows = { data: [{ id:'cbcn/model', context_length: 100000, max_completion_tokens: 12000 }, { id:'other' }] };
  let m = parseCatalog(rows, { 'cbcn/model': { maxOutput: 8000 } });
  assert.equal(m[0].contextWindow, 100000); assert.equal(m[0].maxOutput, 8000);
  rows.data[0].context_length = 200000;
  m = parseCatalog(rows, { 'cbcn/model': { maxOutput: 8000 } });
  assert.equal(m[0].contextWindow, 200000); assert.equal(m[1].contextWindow, undefined);
  assert.equal(parseCatalog(rows, { other: { enabled:false } })[1].enabled, false);
});

test('catalog resolves dashboard supplier names with alias fallback', () => {
  const m = parseCatalog({ data: [{ id: 'ag/model-x', owned_by: 'ag' }, { id: 'zz/model', owned_by: 'zz' }] });
  assert.equal(m[0].supplier, 'Antigravity'); assert.equal(m[0].supplierId, 'antigravity');
  assert.equal(m[1].supplier, 'zz'); assert.equal(m[1].supplierId, 'zz');
});
test('catalog keeps provider grouping and thinking levels without inventing data', () => {
  const m = parseCatalog({ data: [{ id: 'ag/model-x', owned_by: 'ag', thinking_levels: ['low', 'high'] }, { id: 'bare-model' }] });
  assert.equal(m[0].provider, 'ag'); assert.deepEqual(m[0].thinkingLevels, ['low', 'high']);
  assert.equal(m[1].provider, 'other'); assert.deepEqual(m[1].thinkingLevels, []);
});

test('cached prompt tokens are not double-counted', () => {
  assert.deepEqual(normalizeUsage({ prompt_tokens:100, completion_tokens:10, prompt_tokens_details:{ cached_tokens:40 } }),
    { inputTokens:60, cacheReadTokens:40, outputTokens:10, totalTokens:110 });
  assert.equal(normalizeUsage({ prompt_tokens:5, completion_tokens:2, prompt_tokens_details:{cached_tokens:8} }), undefined);
});

test('only identical adjacent plain system messages are removed', () => {
  const a={ role:'system',content:'alpha' }, b={ role:'system',content:'beta' }, u={role:'user',content:'x'};
  const source=[a,{...a},u,{...a},b,{...a}];
  const result=dedupeAdjacentSystemMessages(source);
  assert.equal(result.removed,1); assert.deepEqual(result.messages,[a,u,{...a},b,{...a}]); assert.equal(source.length,6);
});
