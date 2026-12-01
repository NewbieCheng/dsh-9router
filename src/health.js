/** Read 9Router dashboard status only on the local machine; never send inference keys. */
const ID_PATTERN = /^[0-9a-fA-F-]{8,64}$/;
function gatewayBase(baseURL) {
  let base;
  try { base = new URL(baseURL); } catch { return null; }
  if (!['127.0.0.1','localhost','[::1]'].includes(base.hostname) || !['http:','https:'].includes(base.protocol) || base.username || base.password || base.pathname.replace(/\/+$/,'') !== '/v1') return null;
  return base;
}
export async function readAccountHealth(baseURL, fetcher = fetch) {
  const base = gatewayBase(baseURL);
  if (!base) return {status:'unsupported'};
  try {
    const response=await fetcher(new URL('/api/providers',base),{redirect:'error',signal:AbortSignal.timeout(5000)});
    if (response.status===401 || response.status===403) return {status:'authentication-required'};
    if (!response.ok) return {status:'unavailable'};
    const data=await response.json();
    if (!Array.isArray(data.connections)) return {status:'unavailable'};
    const connections=data.connections.filter(c=>c && typeof c.provider==='string').map(c=>({
      id: typeof c.id==='string' && ID_PATTERN.test(c.id) ? c.id : undefined,
      provider:c.provider, name:typeof c.name==='string'?c.name:(typeof c.displayName==='string'?c.displayName:c.provider),
      active:c.isActive!==false, testStatus:typeof c.testStatus==='string'?c.testStatus:'unknown'
    }));
    return {status:'available',connections};
  } catch { return {status:'unavailable'}; }
}
/** Remaining share mirroring the dashboard quota math; null when unknowable. */
function remainingPct(q) {
  if (typeof q?.percentage === 'number') {
    const v = q.percentageIsUsed === true ? 100 - q.percentage : q.percentage;
    return Math.max(0, Math.round(v));
  }
  if (typeof q?.remaining === 'number') return Math.max(0, Math.round(q.remaining));
  if (typeof q?.remainingPercentage === 'number') return Math.round(q.remainingPercentage);
  if (typeof q?.used === 'number' && typeof q?.total === 'number' && q.total > 0) return Math.max(0, Math.round((1 - q.used / q.total) * 100));
  return null;
}
const num = v => typeof v === 'number' && Number.isFinite(v) ? v : undefined;
const str = v => typeof v === 'string' ? v : undefined;
/** Fetch one connection's quota and reduce it to display-only fields. */
export async function readQuota(baseURL, connectionId, fetcher = fetch) {
  const base = gatewayBase(baseURL);
  if (!base || typeof connectionId !== 'string' || !ID_PATTERN.test(connectionId)) return {status:'unsupported'};
  try {
    const response=await fetcher(new URL('/api/usage/'+connectionId,base),{redirect:'error',signal:AbortSignal.timeout(15000)});
    if (response.status===401 || response.status===403) return {status:'authentication-required'};
    if (!response.ok) return {status:'unavailable'};
    const data=await response.json();
    const rows=Array.isArray(data?.quotas)?data.quotas:(Array.isArray(data)?data:[]);
    const quotas=rows.filter(q=>q&&typeof q==='object').map(q=>({
      label:str(q.modelKey)||str(q.name)||str(q.label)||'额度',
      pct:remainingPct(q), used:num(q.used), total:num(q.total), unit:str(q.unit),
    }));
    return {status:'available',quotas,plan:str(data?.plan),message:str(data?.message)};
  } catch { return {status:'unavailable'}; }
}
