import { isIP } from 'node:net';

const isoDay = (d: Date) => d.toISOString().slice(0, 10);
const dayMillis = 86400000;
const encoder = new TextEncoder();

export function periodsAt(now: number) {
  const local = new Date(now + 9 * 3600000);
  const today = isoDay(local);
  const monday = local.getTime() - (local.getUTCDay() + 6) % 7 * dayMillis;
  const nextMonth = new Date(Date.UTC(local.getUTCFullYear(),local.getUTCMonth()+1,1));
  return {today, periods:[
    {name:'all', expires:null},
    {name:'day:' + today, expires:isoDay(new Date(+local + dayMillis))},
    {name:'week:' + isoDay(new Date(monday)), expires:isoDay(new Date(monday + 7 * dayMillis))},
    {name:'month:' + today.slice(0,7), expires:isoDay(nextMonth)},
  ]};
}

// Use the edge-provided connecting address only. Do not infer a person or use client-supplied fallbacks.
export function edgeAddress(h: Headers): string | null {
  let address = h.get('cf-connecting-ip')?.trim() || '';
  if (isIP(address) === 4 && Number(address.split('.')[0]) >= 240)
    address = h.get('cf-connecting-ipv6') || '';
  if (isIP(address) === 6 && !address.includes('%')) {
    const normalized = new URL('https://[' + address + ']/').hostname.slice(1,-1);
    if (normalized.startsWith('::ffff:')) {
      const [a,b] = normalized.slice(7).split(':').map(s=>parseInt(s,16));
      address = [a>>>8,a&255,b>>>8,b&255].join('.');
    } else {
      if (!/^[23]/.test(normalized) || normalized === '2a06:98c0:3600::103' || normalized.startsWith('2001:db8:')) return null;
      return normalized;
    }
  }
  if (isIP(address) !== 4) return null;
  const [a,b,c] = address.split('.').map(Number);
  if (a===0 || a===10 || a===127 || a>=224 || (a===169 && b===254)
    || (a===172 && b>=16 && b<=31) || (a===192 && b===168)
    || (a===100 && b>=64 && b<=127) || (a===198 && (b===18 || b===19))
    || (a===192 && b===0 && c===2) || (a===198 && b===51 && c===100)
    || (a===203 && b===0 && c===113)) return null;
  return address;
}

export function eligible(req: Request) {
  const h = req.headers;
  if (req.method !== 'POST' || h.get('X-Atlas-View') !== '1') return false;
  if (h.get('Origin') !== new URL(req.url).origin) return false;
  if (h.has('Sec-Fetch-Site') && h.get('Sec-Fetch-Site') !== 'same-origin') return false;
  if (h.get('DNT') === '1' || h.get('Sec-GPC') === '1') return false;
  if (/prefetch|prerender/i.test((h.get('Sec-Purpose') || '') + (h.get('Purpose') || ''))) return false;
  return !/bot\b|spider|crawler|preview|headless|lighthouse|slurp|facebookexternalhit/i.test(h.get('User-Agent') || '');
}

async function tagFor(key: CryptoKey, period: string, address: string) {
  const bytes = await crypto.subtle.sign('HMAC',key,encoder.encode('brain-vessels-v1|' + period + '|' + address));
  return Array.from(new Uint8Array(bytes,0,16), b=>b.toString(16).padStart(2,'0')).join('');
}

const upsert = `INSERT INTO traffic_summary
  (period, pageviews, unique_ips, ip_unavailable_views, first_day_kst, last_day_kst)
  VALUES (?1,1,
    CASE WHEN ?2 IS NULL THEN 0 ELSE NOT EXISTS (SELECT 1 FROM traffic_dedup WHERE tag=?2) END,
    CASE WHEN ?2 IS NULL THEN 1 ELSE 0 END, ?3, ?3)
  ON CONFLICT(period) DO UPDATE SET
    pageviews=pageviews+1,
    unique_ips=unique_ips+excluded.unique_ips,
    ip_unavailable_views=ip_unavailable_views+excluded.ip_unavailable_views,
    first_day_kst=min(first_day_kst,excluded.first_day_kst),
    last_day_kst=max(last_day_kst,excluded.last_day_kst)`;

export async function recordView(db: D1Database, secret: string | undefined, req: Request, now = Date.now()) {
  if (!eligible(req)) return;
  const {today, periods} = periodsAt(now);
  const ip = edgeAddress(req.headers);
  const key = ip && secret && secret.length>=32
    ? await crypto.subtle.importKey('raw',encoder.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign'])
    : null;
  const statements: D1PreparedStatement[] = [];
  for (const {name, expires} of periods) {
    const tag = key && ip ? await tagFor(key,name,ip) : null;
    statements.push(db.prepare(upsert).bind(name,tag,today));
    if (tag) statements.push(db.prepare('INSERT OR IGNORE INTO traffic_dedup (tag,expires_kst) VALUES (?,?)').bind(tag,expires));
  }
  // A bounded sweep runs on each view. One day of grace avoids races with late requests around midnight.
  statements.push(db.prepare('DELETE FROM traffic_dedup WHERE rowid IN (SELECT rowid FROM traffic_dedup WHERE expires_kst < ? ORDER BY expires_kst LIMIT 128)').bind(today));
  // Counters and membership checks are serialized together in one D1 transaction.
  await db.batch(statements);
}

export async function handleVisit(req: Request, env: Cloudflare.Env) {
  const headers = {'Cache-Control':'no-store'};
  if (req.method !== 'POST') return new Response(null,{status:405, headers:{...headers,Allow:'POST'}});
  if (!env.DB) return new Response(null,{status:503,headers});
  try {
    await recordView(env.DB,env.ATLAS_STATS_KEY,req);
    return new Response(null,{status:204,headers});
  } catch {
    console.error('Atlas counter update failed');
    return new Response(null,{status:503,headers});
  }
}
