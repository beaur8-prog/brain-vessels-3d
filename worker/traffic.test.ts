import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { edgeAddress, eligible, handleVisit, periodsAt, recordView } from './traffic';
const secret=randomBytes(32).toString('hex');
const origin='https://example.com';
const visit=(ip?:string,extra:Record<string,string>={},method='POST')=>new Request(origin+'/api/visit',{method,headers:{
  origin,'user-agent':'test','sec-fetch-site':'same-origin','x-atlas-view':'1',
  ...(ip?{'cf-connecting-ip':ip}:{}),...extra
}});
function setup() {
 const sql=new DatabaseSync(':memory:');
 sql.exec(readFileSync('drizzle/0000_mushy_freak.sql','utf8'));
 const db={
  prepare:(s:string)=>({bind:(...values:(string|null)[])=>()=>sql.prepare(s).run(...values)}),
  batch:async (steps:(()=>unknown)[])=>{sql.exec('BEGIN');try{steps.forEach(s=>s());sql.exec('COMMIT')}catch(e){sql.exec('ROLLBACK');throw e}}
 } as unknown as D1Database;
 const summary=(key='all')=>Object.values(sql.prepare('select pageviews, unique_ips, ip_unavailable_views from traffic_summary where period=?').get(key) || {});
 return {sql,db,summary};
}
test('Seoul day, Monday and calendar month boundaries',()=>{
 assert.deepEqual(periodsAt(Date.parse('2027-01-31T15:00Z')).periods.map(i=>i.name),['all','day:2027-02-01','week:2027-02-01','month:2027-02']);
 assert.equal(periodsAt(Date.parse('2026-12-31T15:00Z')).periods[2].name,'week:2026-12-28');
 assert.equal(periodsAt(Date.parse('2028-02-28T15:00Z')).today,'2028-02-29');
});
test('same-origin visible loads only, no read route or plain address fallbacks',async()=>{
 const {db,summary}=setup();
 const invalid:Record<string,string>[] = [{Origin:'https://other.example'},{'sec-fetch-site':'cross-site'},{DNT:'1'},{'sec-gpc':'1'},{purpose:'prefetch'},{'user-agent':'ExampleBot'},{'x-atlas-view':'0'}];
 for(const hdr of invalid)
  assert.equal(eligible(visit(undefined,hdr)),false);
 assert.equal((await handleVisit(visit(undefined,{},'GET'),{DB:db})).status,405);
 assert.deepEqual(summary(),[]);
 for (const ip of ['2a06:98c0:3600::103','127.0.0.1','::1','10.0.0.1','192.0.2.9','not-ip','8.8.8.8, 1.1.1.1'])
  assert.equal(edgeAddress(visit(ip).headers),null);
 assert.equal(edgeAddress(visit(undefined,{'X-Forwarded-For':'8.8.8.8'}).headers),null);
 assert.equal(edgeAddress(visit('::ffff:808:808').headers),'8.8.8.8');
});
test('concurrent reloads, distinct IPs, missing IPs and dedup without request history',async()=>{
 const {db,sql,summary}=setup();
 const at=Date.parse('2026-12-16T00:00Z');
 await Promise.all(Array.from({length:30},()=>recordView(db,secret,visit('8.8.8.8'),at)));
 for(const ip of ['1.1.1.1','2606:4700:4700::1111','2606:4700:4700:0000:0000:0000:0000:1111',undefined])
  await recordView(db,secret,visit(ip),at);
 await recordView(db,undefined,visit('9.9.9.9'),at);
 for(const k of ['all','day:2026-12-16','week:2026-12-14','month:2026-12'])assert.deepEqual(summary(k),[35,3,2]);
 const tags=sql.prepare('SELECT * FROM traffic_dedup').all();
 assert.equal(tags.length,12);
 assert(tags.every(x=>JSON.stringify(Object.keys(x))==='["tag","expires_kst"]'&&/^[0-9a-f]{32}$/.test(String(x.tag))));
 await recordView(db,secret,visit('8.8.8.8'),Date.parse('2026-12-16T15:00Z'));
 assert.deepEqual(summary('day:2026-12-17'),[1,1,0]);
 assert.deepEqual(summary('week:2026-12-14'),[36,3,2]);
 await recordView(db,secret,visit('8.8.8.8'),Date.parse('2027-01-03T15:00Z'));
 assert.deepEqual(summary('month:2027-01'),[1,1,0]);
 assert.deepEqual(summary('week:2027-01-04'),[1,1,0]);
 assert.deepEqual(summary(),[37,3,2]);
 assert.equal(sql.prepare('SELECT * FROM traffic_dedup').all().length,6);
});
