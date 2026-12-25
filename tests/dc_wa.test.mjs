// End-to-end check with fake data: real edge function + real SQL on a local Postgres + a pretend Meta server.
// Run: node --experimental-strip-types tests/dc_wa.test.mjs   (needs a throwaway local database "edz" with 06_direct_connect.sql)
import { createHmac } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import assert from 'node:assert';
const E = { SUPABASE_URL: 'http://db', SUPABASE_ANON_KEY: 'anon', SUPABASE_SERVICE_ROLE_KEY: 'service', DC_WA_TOKEN: 'tok', DC_APP_SECRET: 'sec', DC_VERIFY_TOKEN: 'verify', DC_PIN: '123456' };
const NEWK = process.argv.includes('--new-keys');
if (NEWK) Object.assign(E, { SUPABASE_SECRET_KEYS: '{"default":"sb_secret_x"}', SUPABASE_PUBLISHABLE_KEYS: '{"default":"sb_publishable_x"}' });
let handle; globalThis.Deno = { env: { get: k => E[k] }, serve: h => { handle = h } };
const sql = q => execFileSync('su', ['postgres', '-c', 'psql -qAt -v ON_ERROR_STOP=1 -d edz'], { input: q, encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] }).trim();
const lit = v => v == null ? 'null' : typeof v == 'object' ? `'${JSON.stringify(v).replace(/'/g, "''")}'::jsonb` : typeof v == 'string' ? `'${v.replace(/'/g, "''")}'` : String(v);
const sent = [], tpl = [], conn = []; let n = 0, metaFail = null;
globalThis.fetch = async (u, o = {}) => {
  u = String(u); const b = o.body ? JSON.parse(o.body) : null;
  if (u.startsWith('http://db/')) {
    const p = u.split('/rest/v1/')[1], who = o.headers.Authorization;
    if (p == 'rpc/ed_is_admin') return Response.json(who == 'Bearer admin-jwt');
    if (NEWK ? !(o.headers.apikey == 'sb_secret_x' && !who) : who != 'Bearer service') return new Response('no', { status: 401 });
    if (JSON.stringify(b).includes('POISON')) return new Response('no', { status: 500 });
    try {
      if (p.startsWith('rpc/')) { const r = sql(`select to_json(${p.slice(4)}(${Object.entries(b).map(([k, v]) => `${k} => ${lit(v)}`).join(',')}))`); return new Response(r || 'null') }
      const t = p.split('?')[0]; return new Response(sql(`select coalesce(json_agg(x),'[]') from ${t} x`));
    } catch (e) { return new Response(String(e.stderr || e), { status: 400 }) }
  }
  assert(u.startsWith('https://graph.facebook.com/')); assert.equal(o.headers.Authorization, u.endsWith('/subscriptions') ? 'Bearer 333|sec' : 'Bearer tok');
  if (u.endsWith('/app?fields=id')) return Response.json({ id: '333' });
  if (u.endsWith('/subscriptions')) { assert(b.callback_url == 'http://db/functions/v1/dc-wa' && b.verify_token == 'verify' && b.fields.includes('messages')); conn.push('333/subscriptions'); return Response.json({ success: true }) }
  if (u.endsWith('/messages')) { if (metaFail) return Response.json({ error: metaFail }, { status: 400 }); sent.push(b); return Response.json({ messages: [{ id: 'wamid.' + ++n }] }) }
  if (/\/(register|subscribed_apps)$/.test(u)) { conn.push(u.split('v26.0/')[1]); return Response.json({ success: true }) }
  if (/\/111\?/.test(u)) return Response.json({ display_phone_number: '+91 90000 00000' });
  if (b) { tpl.push(b); return Response.json({ id: '1', status: 'PENDING', category: b.category }) }
  return Response.json({ data: tpl.map(t => ({ name: t.name, status: 'APPROVED', category: t.category })) });
};
await import('../supabase/functions/dc-wa/index.ts');
const call = (path, body, headers = {}, method = 'POST') => handle(new Request('https://x/functions/v1/dc-wa' + path, { method, body: body == null ? undefined : typeof body == 'string' ? body : JSON.stringify(body), headers }));
let k = 0; const hook = (msg, pid = '111', extra) => { const b = JSON.stringify({ entry: [{ id: '222', changes: [extra || { field: 'messages', value: { metadata: { phone_number_id: pid }, contacts: [{ wa_id: msg.from }], messages: [{ id: 'in.' + ++k, ...msg }] } }] }] }); return call('', b, { 'x-hub-signature-256': 'sha256=' + createHmac('sha256', 'sec').update(b).digest('hex') }) };
const tick = () => call('/tick', {}, { 'x-dc-key': 'cron' }).then(r => r.json());
const ok = (c, t) => { assert(c, t); console.log('PASS', t) };

sql(`truncate dc_messages,dc_help,dc_links,dc_props,dc_people cascade; delete from buyer_history; delete from buyer_leads; delete from properties; update dc_templates set status='DRAFT',meta_category=null;
 update dc_settings set phone_number_id='111',waba_id='222',enabled=true,open_hour=0,close_hour=24,daily_cap=200,only_props=null;
 insert into properties(id,status,intent,plan,project,locality,bhk,price,carpet,floor_no,total_floors,furnishing,owner_name,owner_phone,service_till,tour_url,details) values
 ('T-1','Available - Sale','Sale','Direct Connect','Sample Heights','Baner','2 BHK',8500000,780,'5','11','Semi Furnished','Test Owner','9000000001',dc_today()+50,'https://example.com/tour',
 '{"facts":["1 covered parking","East facing","Lift and backup"],"dc":{"yes_at":"2026-01-01T00:00:00Z","live_at":"2026-01-01T00:00:00Z"}}');`);

ok((await call('?hub.mode=subscribe&hub.verify_token=verify&hub.challenge=42', null, {}, 'GET').then(r => r.text())) == '42', 'Meta address check');
ok((await call('?hub.mode=subscribe&hub.verify_token=bad', null, {}, 'GET')).status == 403, 'wrong check word refused');
ok((await call('', '{}', { 'x-hub-signature-256': 'sha256=00' })).status == 401 && (await call('', '{}')).status == 401, 'fake reply refused');
ok((await call('/tick', {})).status == 403, 'timer needs its key');
ok((await call('/tick', {}, { 'x-dc-key': 'wrong' })).status == 403, 'timer refuses a wrong key');
ok((await call('/admin', { action: 'submit_templates' }, { authorization: 'Bearer telecaller' })).status == 403, 'only admin');
const adm = a => call('/admin', { action: a }, { authorization: 'Bearer admin-jwt' }).then(r => r.json());
ok((await adm('connect')).display_phone_number && conn.join() == '111/register,222/subscribed_apps,333/subscriptions', 'connect number');
await adm('submit_templates');
ok(tpl.length == 7 && tpl.every(t => t.components[0].text.length <= 1024 && !/^\{\{|\}\}$/.test(t.components[0].text) && (t.components[0].text.match(/\{\{\d+\}\}/g) || []).length == t.components[0].example.body_text[0].length && t.components[1].buttons.every(b => b.text.length <= 20)), '7 templates in the shape Meta asks for');
await adm('templates'); await adm('submit_templates');
ok(tpl.length == 7 && sql(`select count(*) from dc_templates where status='APPROVED'`) == '7', 'approval read back, not submitted twice');

sql(`insert into buyer_leads(code,lead_date,property_id,source,buyer_name,buyer_phone,status) values('B1',dc_today(),'T-1','99acres','Test Rahul','9800000001','New')`);
await tick(); await tick();
ok(sent.length == 1 && sent[0].to == '919800000001' && sent[0].template.name == 'dc_buyer_details_v1' && sent[0].template.components[0].parameters.length == 14, 'enquiry -> buyer gets property details once');
const pay = sent[0].template.components[1].parameters[0].payload;
await hook({ from: '919800000001', type: 'button', button: { payload: pay, text: 'Connect with Owner' }, context: { id: 'wamid.1' } }, '999');
ok(sent.length == 1, 'message for another number is ignored');
await hook({ from: '919800000001', type: 'button', button: { payload: pay, text: 'Connect with Owner' }, context: { id: 'wamid.1' } });
const b = sent.find(x => x.type == 'text'), o = sent.find(x => x.to == '919000000001');
ok(sent.length == 3 && b.to == '919800000001' && b.text.body.includes('+91 9000000001'), 'tap -> buyer gets the owner number at once');
ok(o.template.name == 'dc_owner_buyer_v1' && o.template.components[0].parameters.some(p => p.text == '+91 9800000001'), 'tap -> owner gets the buyer number');
await hook({ from: '919000000001', type: 'button', button: { payload: o.template.components[2].parameters[0].payload, text: 'Property sold' } });
ok(sql(`select count(*) from dc_help where reason='owner_sold'`) == '1' && sent.length == 4, 'owner says sold -> admin list');
sql(`update dc_props set sold_claim_at=null; update dc_links set yes_at=now()-interval '50 hours'`);
await tick();
ok(sent.slice(4).length == 2 && sent.slice(4).every(x => x.type == 'interactive' && x.interactive.action.buttons.every(q => q.reply.title.length <= 20)), '2-day check: inside 24 hours it goes as a free message with buttons');
await hook({ from: '919800000001', type: 'interactive', interactive: { button_reply: { id: sent.slice(4).find(x => x.to == '919800000001').interactive.action.buttons[1].reply.id, title: 'Could not connect' } } });
ok(sql(`select count(*) from dc_help where reason='no_connect'`) == '1', 'could not connect -> admin list');
await hook({ from: '919800000001', type: 'image', image: { caption: 'my papers' } });
ok(sql(`select count(*) from dc_messages where body='[image] my papers'`) == '1', 'photo is noted');
const c0 = sent.length; await hook({ from: '919800000001', type: 'text', text: { body: 'STOP' } });
ok(sent.length == c0 + 1 && /not receive/.test(sent.at(-1).text.body), 'STOP');
sql(`insert into buyer_leads(code,lead_date,property_id,buyer_name,buyer_phone,status) values('B2',dc_today(),'T-1','Test Two','9800000002','New')`);
metaFail = { code: 190, message: 'token expired' }; await tick(); metaFail = null;
ok(sql(`select status||tries from dc_messages where phone='9800000002'`) == 'queued0' && sql(`select count(*) from dc_help where reason='account_problem'`) == '1', 'account problem: message is kept, admin told');
sql(`update dc_messages set not_before=now() where status='queued'`); await tick();
await hook(null, null, { field: 'messages', value: { metadata: { phone_number_id: '111' }, statuses: [{ id: 'wamid.' + n, status: 'failed', errors: [{ code: 131026, title: 'Undeliverable' }] }] } });
ok(sql(`select status||':'||error from dc_messages where phone='9800000002'`) == 'failed:131026 Undeliverable' && sql(`select count(*) from dc_help where phone='9800000002'`) == '1', 'number not on WhatsApp -> admin list');
// one unreadable message must not hold back the next one
const nb = +sql('select count(*) from dc_messages');
const rr = await hook(null, null, { field: 'messages', value: { metadata: { phone_number_id: '111' }, contacts: [], messages: [{ id: 'bad.1', from: '919800000001', type: 'text', text: { body: 'POISON' } }, { id: 'good.1', from: '919800000001', type: 'text', text: { body: 'next one' } }] } });
ok(rr.status == 500 && sql(`select count(*) from dc_messages where body='next one'`) == '1', 'bad message does not block the next, Meta is asked to repeat');
await hook(null, null, { field: 'template_category_update', value: { message_template_name: 'dc_buyer_details_v1', new_category: 'MARKETING' } });
ok(sql(`select dc_ok('dc_buyer_details_v1')`) == 'f', 'Meta moves a template to marketing -> it stops');
console.log('ALL OK');
