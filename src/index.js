import z from '@deepseek-ai/schemastery';
import { LlmAdapter, LlmError, resolveImageAttachmentAccess } from '@deepseek-ai/dsh-llm';
import { PiAiAdapter } from '@deepseek-ai/dsh-llm-pi-ai';
import { credentialRef } from '@deepseek-ai/dsh-credentials';
import { launchEnvironmentOf } from '@deepseek-ai/dsh-launch-environment';
import { resolveProfiles, credentialStoreFrom, authContextFrom } from './sdk-bridge.js';
import { parseCatalog } from './catalog.js';
import { dedupeAdjacentSystemMessages } from './prompts.js';
import { readAccountHealth, readQuota } from './health.js';

export const name = 'llm-9router';
export const inject = ['llm'];
const ROUTE = 'dsh-9router';
const fields = {
  enabled: z.boolean().default(true),
  baseURL: z.string().default('http://127.0.0.1:20128/v1'),
  apiKeyEnv: z.string().role('credential-ref').default(''),
  refreshSeconds: z.number().min(10).max(86400).default(60),
  modelVisibility: z.dict(z.boolean().required()).default({}),
  modelLimits: z.dict(z.object({ contextWindow: z.number().min(1), maxOutput: z.number().min(1) })).default({}),
};
export const Config = z.object(Object.fromEntries(Object.entries(fields).map(([key, schema]) => [key, schema.volatile()])));

function endpoint(value) {
  const url = new URL(value);
  if (url.username || url.password || url.search || url.hash) throw new Error('9Router URL must not contain credentials, query or fragment');
  if (url.protocol !== 'https:' && !(url.protocol === 'http:' && ['localhost','127.0.0.1','[::1]'].includes(url.hostname)))
    throw new Error('9Router requires HTTPS except on loopback');
  url.pathname = url.pathname.replace(/\/+$/, '');
  return url;
}

export class RouterAdapter extends LlmAdapter {
  constructor(ctx, current) {
    super(); this.ctx = ctx; this.current = current; this.snapshot = undefined; this.pending = undefined;
  }
  adapterFor(snapshot) {
    const ctx = this.ctx;
    return new PiAiAdapter({
      profiles: () => snapshot.profiles,
      resolveApiKey: async (_provider, profile) => await this.key({ apiKeyEnv: profile.apiKeyEnv }) || '9router-no-key',
      auth: { credentials: credentialStoreFrom(ctx), authContext: authContextFrom(ctx) },
      resolveAttachments: () => ctx.get('attachments'),
      resolveImageAccess: (attachments, ref) => resolveImageAttachmentAccess(attachments, p => ctx.get('fs')?.processPathFromHostPath(p), ref),
    });
  }
  async key(config) {
    if (!config.apiKeyEnv) return undefined;
    const ref = credentialRef(config.apiKeyEnv);
    const credentials = this.ctx.get('credentials');
    const value = credentials ? (await credentials.resolve(ref))?.value : launchEnvironmentOf(this.ctx).get(ref)?.value;
    if (!value) throw new LlmError('9Router API key reference is not configured', 'MISSING_CREDENTIAL');
    return value;
  }
  async refresh(force = false) {
    const config = structuredClone(this.current());
    if (!config.enabled) throw new LlmError('9Router is disabled', 'UNKNOWN_MODEL');
    const base = endpoint(config.baseURL);
    const signature = JSON.stringify([base.href,config.apiKeyEnv,config.modelVisibility,config.modelLimits]);
    if (!force && this.snapshot?.signature === signature && Date.now() < this.snapshot.expires) return this.snapshot;
    if (this.pending?.signature === signature) return this.pending.promise;
    const promise = (async () => {
      const key = await this.key(config);
      const url = new URL(base.href + '/models');
      const response = await fetch(url, { headers: key ? { authorization: 'Bearer ' + key } : {}, redirect:'error', signal: AbortSignal.timeout(15000) });
      if (!response.ok) throw new Error('9Router model discovery failed (HTTP ' + response.status + ')');
      const overrides = Object.fromEntries(Object.entries(config.modelLimits).map(([id, limits]) => [id, { ...limits, enabled: config.modelVisibility[id] !== false }]));
      for (const [id, enabled] of Object.entries(config.modelVisibility)) overrides[id] = { ...overrides[id], enabled };
      const catalog = parseCatalog(await response.json(), overrides);
      const models = catalog.filter(m => m.enabled).map(m => {
        const contextWindow = m.contextWindow ?? 32768;
        const requestedOutput = m.maxOutput ?? 4096;
        const maxOutput = requestedOutput >= contextWindow ? Math.max(1, Math.min(4096, Math.floor(contextWindow / 4))) : requestedOutput;
        return { ...m, contextWindow, maxOutput };
      });
      const rows = models.map(m => ({ id:m.id, name:m.name, contextWindow:m.contextWindow, maxTokens:m.maxOutput,
        input:m.capabilities.vision ? ['text','image'] : ['text'],
        ...(m.capabilities.reasoning === true && m.capabilities.thinkingFormat === 'openai' ? { reasoningEfforts:{ ...(m.capabilities.thinkingCanDisable === true ? {off:'none'} : {}), low:'low', medium:'medium', high:'high' }, compat:{thinkingFormat:'openai'} } : {}) }));
      const profiles = resolveProfiles({ [ROUTE]: { displayName:'9Router', api:'openai-completions', baseURL:base.href, ...(config.apiKeyEnv ? { apiKeyEnv:config.apiKeyEnv } : {}), models:rows } }, 'deferred');
      const result = { signature, profiles, models, catalog, expires:Date.now() + config.refreshSeconds * 1000 };
      if (this.pending?.promise === promise) this.snapshot = result;
      return result;
    })();
    this.pending = { signature, promise };
    try { return await promise; } finally { if (this.pending?.promise === promise) this.pending = undefined; }
  }
  providerInfo() { return { id:ROUTE, name:'9Router' }; }
  async listModels() { if (!this.current().enabled) return []; const snapshot = await this.refresh(); return this.adapterFor(snapshot).listModels(ROUTE); }
  async resolveModel(provider, model, signal) { const snapshot = await this.refresh(); return this.adapterFor(snapshot).resolveModel(provider, model, signal); }
  async prepareCall(provider, model, signal) {
    const snapshot = await this.refresh();
    const prepared = await this.adapterFor(snapshot).prepareCall(provider, model, signal);
    return { ...prepared, stream: options => prepared.stream({ ...options, messages:dedupeAdjacentSystemMessages(options.messages).messages }) };
  }
  async *stream(options) { const snapshot = await this.refresh(); yield* this.adapterFor(snapshot).stream({ ...options, messages:dedupeAdjacentSystemMessages(options.messages).messages }); }
}

export function apply(ctx, config) {
  const current = () => Object.fromEntries(Object.keys(fields).map(key => [key, config[key].get()]));
  const adapter = new RouterAdapter(ctx, current);
  const registration = ctx.llm.registerAdapter([ROUTE], adapter);
  ctx.effect(() => () => registration(), '9router: provider');
  ctx.on('loader/volatile-update', () => registration.replace([ROUTE]));
  ctx.inject(['settings'], child => child.effect(() => child.settings.configure({ auto:false }, ctx.fiber)));
  ctx.inject(['webServer','connection'], child => {
    const guard = (req, res) => {
      const rejection = child.connection.requestRejection(req);
      if (rejection !== undefined) { res.writeHead(rejection).end(); return false; }
      const admitted = child.connection.admit(req);
      if ('rejection' in admitted) { res.writeHead(admitted.rejection).end(); return false; }
      if (admitted.peer.id !== child.connection.browserPeer.id || req.method !== 'GET') { res.writeHead(403).end(); return false; }
      return true;
    };
    const disposeModels = child.webServer.register({ kind:'exact', path:'/api/dsh-9router/models', async handler(req,res) {
      if (!guard(req, res)) return;
      try {
        const [snapshot, health] = await Promise.all([adapter.refresh(true), readAccountHealth(current().baseURL)]);
        child.emit('llm/models-updated', ROUTE);
        res.writeHead(200, {'content-type':'application/json','cache-control':'no-store'}).end(JSON.stringify({models:snapshot.catalog, health}));
      } catch { res.writeHead(503, {'content-type':'application/json','cache-control':'no-store'}).end(JSON.stringify({error:'无法连接 9Router，请检查地址与凭据'})); }
    }});
    const disposeQuota = child.webServer.register({ kind:'exact', path:'/api/dsh-9router/quota', async handler(req,res) {
      if (!guard(req, res)) return;
      let id = null;
      try { id = new URL(req.url, 'http://localhost').searchParams.get('connectionId'); } catch { id = null; }
      try {
        const quota = await readQuota(current().baseURL, id);
        if (quota.status === 'unsupported') { res.writeHead(400, {'content-type':'application/json','cache-control':'no-store'}).end(JSON.stringify({error:'无效的连接标识'})); return; }
        res.writeHead(200, {'content-type':'application/json','cache-control':'no-store'}).end(JSON.stringify({quota}));
      } catch { res.writeHead(503, {'content-type':'application/json','cache-control':'no-store'}).end(JSON.stringify({error:'无法读取额度请稍后重试'})); }
    }});
    child.effect(() => () => { disposeModels(); disposeQuota(); }, '9router: model catalog');
  });
}
