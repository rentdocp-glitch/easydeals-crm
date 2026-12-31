# Admin delete on the Buyers page: safety copy first, owners box, failed copy stops the delete, team cannot open the page.
import asyncio,json,os,sys
from playwright.async_api import async_playwright
BASE='http://127.0.0.1:8765/'
MOCK=open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'mock.js')).read()
SEED="""const mk=(id,o)=>Object.assign({id,code:'L-'+id,lead_date:today(),source:'Website',buyer_name:'N'+id,buyer_phone:'91234567'+id,status:'New',assignees:[],property_id:null,requirement:'',remarks:''},o);
BL=[mk(10,{requirement:'Email: a | Listing intent: Sale'}),mk(11,{remarks:"x; Not a buyer: owner's own number",property_id:'ED-001'}),mk(12,{buyer_phone:'9876543220',property_id:'ED-001'}),
mk(13,{buyer_phone:'9876543220',property_id:'ED-001',status:'Site Visit Scheduled'}),mk(14,{}),mk(15,{property_id:'ED-001',requirement:'Intent: Buy'})];
const of=sb.from.bind(sb);window.FAILH=false;window.DEL=[];
sb.from=t=>{let op='select',ids=[];const q={select(){return q},in(c,v){ids=v;return q},eq(){return q},order(){return q},delete(){op='delete';return q},then(a,b){
 if(op=='delete'){DEL.push([t,ids]);return Promise.resolve({data:ids.map(id=>({id})),error:null}).then(a,b)}
 if(t=='buyer_history'&&FAILH)return Promise.resolve({data:null,error:{message:'no net'}}).then(a,b);
 return Promise.resolve({data:t=='buyer_leads'?BL.filter(x=>ids.includes(x.id)):[],error:null}).then(a,b)}};return ['buyer_leads','buyer_history','dc_links'].includes(t)?q:of(t)};
go('un');"""
async def main():
  async with async_playwright() as p:
    br=await p.chromium.launch(**({'executable_path':'/usr/bin/google-chrome'} if os.path.exists('/usr/bin/google-chrome') else {}),args=['--no-sandbox'])
    async def page(role):
      ctx=await br.new_context(viewport={'width':360,'height':800},accept_downloads=True)
      async def route(r):
        u=r.request.url
        if 'supabase-js' in u: return await r.fulfill(body=MOCK,content_type='application/javascript')
        if u.startswith(BASE): return await r.continue_()
        return await r.fulfill(body='',content_type='text/plain')
      await ctx.route('**/*',route); await ctx.add_init_script(f"localStorage.setItem('mockrole','{role}')")
      pg=await ctx.new_page(); pg.errs=[]; pg.on('pageerror',lambda e:pg.errs.append(str(e)))
      await pg.goto(BASE+'buyers.html'); await pg.wait_for_timeout(1200); return pg
    pg=await page('admin'); msgs=[]; ans={'ok':False}
    async def dlg(d): msgs.append(d.message); await (d.accept() if ans['ok'] else d.dismiss())
    pg.on('dialog',dlg)
    await pg.evaluate(SEED); await pg.wait_for_timeout(300)
    assert await pg.evaluate("BL.filter(isOwnerLead).map(b=>b.id).join()")=='10,11,12,13'
    await pg.click('#ownbox summary')
    assert await pg.evaluate("[...document.querySelectorAll('.owncb:checked')].map(c=>c.value).join()")=='10,11,12'
    assert await pg.evaluate('document.documentElement.scrollWidth-innerWidth')<=2
    if len(sys.argv)>1: await pg.screenshot(path=sys.argv[1])
    await pg.click('text=Delete ticked'); assert await pg.evaluate('DEL.length')==0 and 'Delete 3 lead' in msgs[-1]   # cancel
    ans['ok']=True; await pg.evaluate('FAILH=true'); await pg.click('text=Delete ticked'); await pg.wait_for_timeout(300)
    assert await pg.evaluate('DEL.length')==0 and 'Delete stopped' in await pg.inner_text('#toast')                    # no copy, no delete
    await pg.evaluate('FAILH=false')
    async with pg.expect_download() as d: await pg.click('text=Delete ticked')
    c=json.load(open(await (await d.value).path())); assert [x['id'] for x in c['buyer_leads']]==[10,11,12]
    await pg.wait_for_timeout(300); assert await pg.evaluate('JSON.stringify(DEL)')=='[["buyer_leads",[10,11,12]]]'
    assert await pg.evaluate("BL.map(b=>b.id).join()")=='13,14,15'
    await pg.evaluate("openB=14;render()"); 
    async with pg.expect_download() as d: await pg.click('text=Delete this lead')
    await pg.wait_for_timeout(300); assert await pg.evaluate("BL.map(b=>b.id).join()")=='13,15'
    await pg.evaluate("window.EDApp={saveFile:()=>'error'};openB=15;fQ='';go('buyers');openB=15;render()"); await pg.click('text=Delete this lead'); await pg.wait_for_timeout(300)
    assert await pg.evaluate("BL.map(b=>b.id).join()")=='13,15'                                                        # app could not save the file
    await pg.evaluate("window.EDApp={saveFile:()=>'ok'}"); await pg.wait_for_timeout(200); await pg.click('text=Delete this lead'); await pg.wait_for_timeout(300)
    assert await pg.evaluate("BL.map(b=>b.id).join()")=='13'
    assert not pg.errs,pg.errs
    for r in ('telecaller','fe'):
      t=await page(r); x=await t.inner_text('#app'); assert 'admin only' in x and 'Delete' not in x
    print('ALL OK'); await br.close()
asyncio.run(main())
