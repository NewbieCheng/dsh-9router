/** Read 9Router dashboard status only on the local machine; never send inference keys. */
export async function readAccountHealth(baseURL, fetcher = fetch) {
  let base;
  try { base = new URL(baseURL); } catch { return {status:'unavailable'}; }
  if (!['127.0.0.1','localhost','[::1]'].includes(base.hostname) || !['http:','https:'].includes(base.protocol) || base.username || base.password || base.pathname.replace(/\/+$/,'') !== '/v1') return {status:'unsupported'};
  try {
    const response=await fetcher(new URL('/api/providers',base),{redirect:'error',signal:AbortSignal.timeout(5000)});
    if (response.status===401 || response.status===403) return {status:'authentication-required'};
    if (!response.ok) return {status:'unavailable'};
    const data=await response.json();
    if (!Array.isArray(data.connections)) return {status:'unavailable'};
    const connections=data.connections.filter(c=>c && typeof c.provider==='string').map(c=>({
      provider:c.provider, name:typeof c.name==='string'?c.name:c.provider,
      active:c.isActive!==false, testStatus:typeof c.testStatus==='string'?c.testStatus:'unknown'
    }));
    return {status:'available',connections};
  } catch { return {status:'unavailable'}; }
}
