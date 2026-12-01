/** Remove only byte-identical, adjacent system messages. Never rewrite history or differing prompts. */
export function dedupeAdjacentSystemMessages(messages) {
  let removed = 0;
  const result = [];
  for (const message of messages) {
    const prior = result[result.length - 1];
    const plain = m => m && Object.keys(m).every(k => k === 'role' || k === 'content' || k === 'source') &&
      (typeof m.content === 'string' || (Array.isArray(m.content) && m.content.every(b => b.type === 'text' && typeof b.text === 'string' && Object.keys(b).every(k => k === 'type' || k === 'text'))));
    if (message?.role === 'system' && prior?.role === 'system' && plain(message) && plain(prior) &&
        JSON.stringify(message.content) === JSON.stringify(prior.content) &&
        JSON.stringify(message.source) === JSON.stringify(prior.source)) {
      removed++; continue;
    }
    result.push(message);
  }
  return { messages: result, removed };
}
