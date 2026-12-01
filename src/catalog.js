import { ALIAS_SUPPLIERS } from './suppliers.js';
/** Adapt 9Router's OpenAI-compatible model list without inventing capacities. */
const positive = value => Number.isSafeInteger(value) && value > 0 ? value : undefined;

export function parseCatalog(payload, overrides = {}) {
  if (!payload || !Array.isArray(payload.data)) throw new TypeError('Invalid 9Router model list');
  const seen = new Set();
  return payload.data.flatMap(row => {
    if (!row || typeof row.id !== 'string' || !row.id.trim() || seen.has(row.id)) return [];
    seen.add(row.id);
    const custom = overrides[row.id] ?? {};
    const declaredContext = positive(row.context_length) ?? positive(row.capabilities?.contextWindow);
    const declaredOutput = positive(row.max_completion_tokens) ?? positive(row.capabilities?.maxOutput);
    const contextWindow = positive(custom.contextWindow) ?? declaredContext;
    const maxOutput = positive(custom.maxOutput) ?? declaredOutput;
    const provider = typeof row.owned_by === 'string' && row.owned_by.trim() ? row.owned_by.trim() : String(row.id).split('/')[1] ? String(row.id).split('/')[0] : 'other';
    const thinkingLevels = Array.isArray(row.thinking_levels) ? row.thinking_levels.filter(v => typeof v === 'string') : [];
    const meta = ALIAS_SUPPLIERS[provider];
    return [{ id: row.id, name: typeof row.name === 'string' ? row.name : row.id, provider, thinkingLevels,
      supplier: meta?.name ?? provider, supplierId: meta?.provider ?? provider,
      enabled: custom.enabled !== false, contextWindow, maxOutput,
      declaredContext, declaredOutput, capabilities: row.capabilities ?? {},
      warnings: maxOutput && contextWindow && maxOutput >= contextWindow ? ['output-not-below-context'] : [] }];
  });
}
