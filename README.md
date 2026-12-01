# dsh-9router

9Router provider for DeepSeek Harness (DSH).

- Dynamic `/v1/models` discovery: per-model context window and output limits follow the router; stale budgets refresh automatically.
- Per-model enable switches plus per-model `contextWindow` / `maxOutput` overrides.
- Correct OpenAI usage accounting (cached prompt tokens are not double-counted).
- Local-only account health (no inference keys sent; secrets stripped).
- Only byte-identical adjacent system messages are deduped; differing instructions are never merged.
- Settings page appears in the DSH Settings sidebar as **9Router**, with tabs (\u6982\u89c8/\u6a21\u578b/\u9ad8\u7ea7\u8bbe\u7f6e), search, provider/capability filters, sorting, and per-model parameter editing. Disabled models are hidden by default.

## Install

```sh
dsh plugin --profile desktop add ./dsh-9router-0.2.0.tgz
```

Then restart the DSH desktop app and open Settings → 9Router.

## Develop

```sh
cd integrations/dsh-9router
npm install --ignore-scripts --no-audit --no-fund
npm test
```
