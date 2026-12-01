/** OpenAI-compatible prompt_tokens includes cached_tokens. Do not guess other dialects. */
export function normalizeUsage(usage) {
  const valid = n => Number.isSafeInteger(n) && n >= 0;
  const prompt = usage?.prompt_tokens;
  const cached = usage?.prompt_tokens_details?.cached_tokens;
  const output = usage?.completion_tokens;
  if (!valid(prompt) || !valid(output)) return undefined;
  if (cached !== undefined && (!valid(cached) || cached > prompt)) return undefined;
  return { inputTokens: prompt - (cached ?? 0), cacheReadTokens: cached ?? 0,
    outputTokens: output, totalTokens: prompt + output };
}
