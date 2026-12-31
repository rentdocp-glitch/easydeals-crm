-- Fake-data test for supabase/proposed/06_direct_connect.sql. Run on a local throwaway database only.
\set ON_ERROR_STOP 1
begin;
truncate dc_messages,dc_help,dc_links,dc_props,dc_people cascade; delete from buyer_history; delete from buyer_leads; delete from properties;
update dc_settings set enabled=false,phone_number_id=null,waba_id=null,only_props=null,daily_cap=200; update dc_templates set status='DRAFT',meta_category=null;
create function pg_temp.ok(c boolean, n text) returns void language plpgsql as $$ begin if c is not true then raise exception 'FAIL %', n; end if; raise notice 'PASS %', n; end $$;
create function pg_temp.flush(good boolean default true, retry boolean default false) returns int language plpgsql as $$ declare x jsonb; n int:=0; begin
  for x in select * from jsonb_array_elements(dc_claim(50)) loop n:=n+1; perform dc_sent((x->>'id')::bigint, good, case when good then 'out-'||(x->>'id') end, case when good then null else 'err' end, retry); end loop; return n; end $$;
create sequence pg_temp.q;
create function pg_temp.say(ph text, t text, pay text default null, ctx text default null, uid text default null) returns text language sql as $$
  select dc_receive(jsonb_build_object('id','in-'||nextval('pg_temp.q'),'from',ph,'type',case when pay is null then 'text' else 'button' end,'text',t,'payload',pay,'context',ctx,'user_id',uid)) $$;
create function pg_temp.prop(i text, ow text, o text, pl text default 'Direct Connect', st text default 'Available - Sale') returns void language sql as $$
  insert into properties(id,status,intent,plan,project,locality,bhk,price,carpet,floor_no,total_floors,furnishing,owner_name,owner_phone,service_till,tour_url,details)
  values(i,st,'Sale',pl,'Test Heights '||i,'Baner','2 BHK',8500000,780,'5','11','Semi Furnished',ow,o,dc_today()+50,'https://example.com/tour',
   jsonb_build_object('facts',jsonb_build_array('1 covered parking','East facing','Lift and backup'),'dc',jsonb_build_object('yes_at',now()-interval '2 days','live_at',now()-interval '1 day'))) $$;
create function pg_temp.lead(c text, p text, n text, ph text, r text default null) returns void language sql as $$
  insert into buyer_leads(code,lead_date,property_id,source,buyer_name,buyer_phone,status,remarks) values(c,dc_today(),p,'99acres',n,ph,'New',r) $$;

select pg_temp.prop('T-1','Test Owner','+91 90000 00001'), pg_temp.prop('T-2','Owner Two','9000000002','Platinum'), pg_temp.prop('T-3','Owner R','9000000003','Direct Connect','Available - Rent'), pg_temp.prop('T-4','Test Owner','9000000001');
select pg_temp.lead('B1','T-1','Test Rahul','9800000001'), pg_temp.lead('B2','T-2','Old Plan','9800000002'), pg_temp.lead('B3','T-3','Rent Lead','9800000003'), pg_temp.lead('B4','T-1','Bad','12345'), pg_temp.lead('B5','T-1','Self','9000000001');
insert into buyer_leads(code,lead_date,property_id,buyer_name,buyer_phone,status) values('B6',dc_today()-20,'T-1','Old import','9800000006','New');

select pg_temp.ok((dc_tick()->>'off')::boolean,'switch off: nothing happens');
do $$ begin update dc_settings set enabled=true; raise exception 'no'; exception when check_violation then raise notice 'PASS cannot switch on without a number'; end $$;
do $$ begin update dc_settings set phone_number_id='1386142974589463'; raise exception 'no'; exception when check_violation then raise notice 'PASS rent number refused'; end $$;
update dc_settings set phone_number_id='111', waba_id='222', enabled=true, open_hour=0, close_hour=24;
select dc_tick(); select pg_temp.ok((select count(*)=0 from dc_links),'no approved template: nothing queued');
update dc_templates set status='APPROVED', meta_category=category;
select dc_tick(); select dc_tick();
select pg_temp.ok((select array_agg(buyer_phone) from dc_links)=array['9800000001'],'only the right lead (no old plan, rent, bad number, owner, old import)');
select pg_temp.ok((select body like '%Hello Test Rahul%₹85 Lakh%East facing%' and template='dc_buyer_details_v1' and body !~ '\{\{' from dc_messages),'full message text');
select pg_temp.ok(pg_temp.flush()=1 and pg_temp.flush()=0,'sent once');
select pg_temp.ok((select state='sent' and sent_at is not null from dc_links),'link sent');
select pg_temp.ok((select status='New' from buyer_leads where code='B1') and (select count(*)=1 from buyer_history),'history note, lead status untouched');

select id l1 from dc_links limit 1 \gset
select pg_temp.ok(pg_temp.say('919800000009','Connect with Owner','dc:connect:'||:l1)='help','another phone cannot use this button');
select pg_temp.ok((select state='sent' from dc_links where id=:l1),'still not connected');
select pg_temp.ok(pg_temp.say('919800000001','Connect with Owner','dc:connect:'||:l1)='connected','button connects');
select pg_temp.flush();
select pg_temp.ok((select body like '%+91 9000000001%' and status='sent' and template is null from dc_messages where purpose='contact'),'buyer got owner number, free reply');
select pg_temp.ok((select body like '%Test Rahul%+91 9800000001%' and phone='9000000001' and status='sent' from dc_messages where purpose='owner_lead'),'owner got buyer number');
select pg_temp.ok((select yes_at is not null and yes_via='button' and buyer_told_at is not null and owner_told_at is not null from dc_links where id=:l1),'proof saved');
select pg_temp.ok((select status='Contacted' from buyer_leads where code='B1'),'lead moved to Contacted');
select pg_temp.ok(pg_temp.say('919800000001','Connect with Owner','dc:connect:'||:l1)='contact_again','second tap'); select pg_temp.flush();
select pg_temp.ok((select count(*)=1 from dc_messages where purpose='owner_lead'),'owner not messaged twice');
select dc_receive('{"id":"dup","from":"919800000001","type":"text","text":"hi"}');
select pg_temp.ok(dc_receive('{"id":"dup","from":"919800000001","type":"text","text":"hi"}')='duplicate','same webhook twice');
select pg_temp.ok(pg_temp.say('919800000001','ok')='help' and pg_temp.say('919800000001','Yes')='help','chat after connection goes to help');
select pg_temp.ok((select count(*)=1 from dc_messages where phone='9800000001' and purpose='ack'),'one automatic thank-you only');

-- typed YES, two properties, STOP
select pg_temp.lead('C1','T-1','Test Priya','9800000011'); select dc_tick(); select pg_temp.flush();
select pg_temp.ok(pg_temp.say('919800000011',' YES!! ')='connected','typed YES');
select pg_temp.lead('C2','T-1','Test Amit','9800000012'),pg_temp.lead('C3','T-4','Test Amit','9800000012'); select dc_tick(); select pg_temp.flush();
select pg_temp.ok(pg_temp.say('919800000012','haan')='which_property','YES with two properties asks which');
select pg_temp.ok(pg_temp.say('919800000012','yes',null,(select wa_msg_id from dc_messages m join dc_links l on l.id=m.link_id where l.property_id='T-4' and l.buyer_phone='9800000012'))='connected','YES as a reply to one message');
select pg_temp.ok((select state='connected' from dc_links where property_id='T-4' and buyer_phone='9800000012') and (select state='sent' from dc_links where property_id='T-1' and buyer_phone='9800000012'),'right property connected');
select pg_temp.flush();
select pg_temp.ok(pg_temp.say('919800000012','STOP')='stopped' and pg_temp.flush()=1,'STOP confirmed');
select pg_temp.lead('C4','T-4','Test Amit','9800000012') ; select dc_tick();
select pg_temp.ok((select count(*)=2 from dc_links where buyer_phone='9800000012'),'nothing new after STOP');

-- hidden phone (username)
select pg_temp.lead('D1','T-1','Test Hidden','9800000021'); select dc_tick(); select pg_temp.flush();
select pg_temp.ok(pg_temp.say(null,'Connect with Owner','dc:connect:'||(select id from dc_links where buyer_phone='9800000021'),(select wa_msg_id from dc_messages where phone='9800000021'),'IN.abc')='connected','hidden phone: matched by the message replied to');
select pg_temp.ok(pg_temp.say(null,'thanks',null,null,'IN.abc')='help','hidden phone: known afterwards');
select pg_temp.ok((select phone='9800000021' from dc_messages where body='thanks'),'hidden phone: known afterwards (saved)');
select pg_temp.ok(pg_temp.say(null,'hello',null,null,'IN.zzz')='unknown_sender','unknown hidden sender goes to help');

-- owner pause / resume / sold
select pg_temp.lead('E1','T-1','Test Wait','9800000031'); select dc_tick();
select pg_temp.ok(pg_temp.say('919000000001','Pause enquiries','dc:pause:'||:l1)='paused','owner pause button');
select pg_temp.ok((select paused_at is not null from dc_props where property_id='T-1') and not exists(select 1 from dc_props where property_id='T-4'),'only that property paused');
select pg_temp.flush();
select pg_temp.ok((select status='cancelled' from dc_messages where phone='9800000031') and (select state='closed' from dc_links where buyer_phone='9800000031'),'queued message to buyer cancelled');
select pg_temp.ok(pg_temp.say('919800000012','start')='started','START');
select pg_temp.ok(pg_temp.say('919800000012','x','dc:connect:'||(select id from dc_links where property_id='T-1' and buyer_phone='9800000012'))='not_live','tap while paused shares nothing');
select pg_temp.ok((select state<>'connected' from dc_links where property_id='T-1' and buyer_phone='9800000012'),'not connected');
select pg_temp.ok(pg_temp.say('919000000001','resume')='resumed','owner resume');
select pg_temp.ok((select paused_at is null from dc_props where property_id='T-1'),'owner resume (saved)');
select pg_temp.ok(pg_temp.say('919000000001','Property sold','dc:sold:'||:l1)='sold','sold goes to admin');
select pg_temp.ok(exists(select 1 from dc_help where reason='owner_sold' and property_id='T-1'),'sold goes to admin (saved)');
select pg_temp.ok((select status='Available - Sale' from properties where id='T-1'),'CRM status is not changed by itself');
select pg_temp.ok(pg_temp.say('919000000001','sold')='sold_which','typed sold with two properties asks');
update dc_props set sold_claim_at=null;

-- reminder and 2-day check
delete from dc_messages where phone='9800000012' and direction='in';
update dc_links set state='sent', sent_at=now()-interval '26 hours' where buyer_phone='9800000012' and property_id='T-1';
select dc_status((select wa_msg_id from dc_messages m join dc_links l on l.id=m.link_id where l.property_id='T-1' and l.buyer_phone='9800000012' and purpose='first'),'delivered');
select pg_temp.ok((dc_tick()->>'reminders')::int=1 and (dc_tick()->>'reminders')::int=0,'one reminder');
update dc_links set yes_at=now()-interval '50 hours' where id=:l1;
select pg_temp.ok((dc_tick()->>'checks')::int=1 and (dc_tick()->>'checks')::int=0,'2-day check once');
select pg_temp.flush();
select pg_temp.ok((select count(*)=2 from dc_messages where link_id=:l1 and purpose='check' and status='sent'),'check to both');
select pg_temp.ok(pg_temp.say('919800000001','Could not connect','dc:noconnect:'||:l1)='answer_noconnect','could not connect goes to help');
select pg_temp.ok(exists(select 1 from dc_help where reason='no_connect'),'could not connect goes to help (saved)');
select pg_temp.ok(pg_temp.say('919000000001','Visit done/planned','dc:visit:'||:l1)='answer_visit','owner answer');

-- failures, office hours, cap, matched, missing details
select pg_temp.flush();
select pg_temp.lead('F1','T-1','Test Fail','9800000041'); select dc_tick(); select pg_temp.flush(false,true);
select pg_temp.ok((select status='queued' and tries=1 and not_before>now() from dc_messages where phone='9800000041'),'temporary error is retried later');
update dc_messages set not_before=now() where phone='9800000041'; select pg_temp.flush(false,false);
select pg_temp.ok((select status='failed' from dc_messages where phone='9800000041') and exists(select 1 from dc_help where reason='not_delivered' and phone='9800000041'),'permanent error goes to help');
select pg_temp.lead('F2','T-1','Test Night','9800000042'); select dc_tick();
update dc_settings set open_hour=(extract(hour from now() at time zone 'Asia/Kolkata')::int+2)%23, close_hour=(extract(hour from now() at time zone 'Asia/Kolkata')::int+2)%23+1;
select pg_temp.ok(pg_temp.flush()=0,'outside hours: held');
update dc_settings set open_hour=0, close_hour=24, daily_cap=0; select pg_temp.ok(pg_temp.flush()=0,'daily limit: held');
update dc_settings set daily_cap=200, only_props=array['T-4']; select pg_temp.flush();
select pg_temp.ok((select status='cancelled' from dc_messages where phone='9800000042'),'trial list respected');
update dc_settings set only_props=null;
select pg_temp.lead('F3','T-1','Test Match','9800000043','Matched buyer from ED-1'); select dc_tick();
select pg_temp.ok((select template='dc_buyer_matched_v1' from dc_messages where phone='9800000043'),'matched buyer gets the marketing text');
update properties set carpet=null, sqft=null where id='T-4'; select pg_temp.lead('F4','T-4','Test Miss','9800000044'); select dc_tick(); select dc_tick();
select pg_temp.ok((select count(*)=1 from dc_help where reason='details_missing'),'missing detail goes to help once');
select dc_template_status('dc_buyer_details_v1','APPROVED','MARKETING');
select pg_temp.lead('F5','T-1','Test Short','9800000045'); select dc_tick();
select pg_temp.ok((select template='dc_buyer_short_v1' from dc_messages where phone='9800000045') and exists(select 1 from dc_help where reason='template_changed'),'category changed by Meta: short version used, admin told');

-- rights
set local role authenticated; set local request.uid='00000000-0000-0000-0000-000000000002';
do $$ begin perform dc_screen(); raise exception 'x'; exception when others then if sqlerrm<>'only admin' then raise; end if; raise notice 'PASS telecaller refused'; end $$;
select pg_temp.ok((select count(*)=0 from dc_messages),'telecaller reads no messages');
do $$ begin perform dc_receive('{}'); raise exception 'x'; exception when insufficient_privilege then raise notice 'PASS app cannot fake a reply'; end $$;
set local request.uid='00000000-0000-0000-0000-000000000001';
select pg_temp.ok(jsonb_array_length(dc_screen()->'links')>5,'admin screen');
do $$ begin update dc_settings set enabled=true; raise exception 'x'; exception when insufficient_privilege then raise notice 'PASS admin only through functions'; end $$;
select dc_say('9800000001','Our team will call you today.');
select pg_temp.ok((dc_chat('9800000001')#>>'{person,can_reply}')::boolean and jsonb_array_length(dc_chat('9800000001')->'messages')>5,'admin chat and reply');
do $$ begin perform dc_say('9800000045','x'); raise exception 'x'; exception when others then if sqlerrm not like '%24 hours%' then raise; end if; raise notice 'PASS no free reply without a message from them'; end $$;
reset role;
select pg_temp.ok((select done_at is not null from dc_help where phone='9800000001' and reason='message' limit 1),'help closed by reply');

-- cross-check of 24 Dec: numbers, languages, repeat enquiries, account problems
reset role; update dc_settings set enabled=true,open_hour=0,close_hour=24,daily_cap=500,only_props=null,allow_marketing=false; update dc_templates set status='APPROVED',meta_category=category;
delete from dc_props; delete from dc_help; update dc_messages set status='cancelled' where status='queued';
select pg_temp.ok(array(select dc_p10(x) from unnest(array['+91 98000 00001','09800000001','919800000001','9800000001/9811111111','98000-00001, 98','+1 650 555 1234','+971 50 123 4567','6505551234 5','12345',null]) x)=array['9800000001','9800000001','9800000001','9800000001','9800000001','','','','',''],'foreign and wrong numbers are never cut to a stranger''s number');
select pg_temp.lead('G1','T-1','Abroad','+1 650 555 1234'); select dc_tick(); select dc_tick();
select pg_temp.ok((select count(*)=2 from dc_help where reason='bad_phone') and not exists(select 1 from dc_messages where phone='6505551234'),'foreign number: admin told once, nothing sent');
update dc_help set done_at=now(); select dc_tick(); select pg_temp.ok((select count(*)=0 from dc_help where done_at is null),'Done stays done');
create function pg_temp.word(i int, w text) returns text language plpgsql as $$ declare ph text:='98100000'||lpad(i::text,2,'0'); r text; begin perform pg_temp.lead('W'||i,'T-1','Test W',ph); perform dc_tick(); perform pg_temp.flush(); r:=pg_temp.say('91'||ph,w); perform pg_temp.flush(); return r; end $$;
select pg_temp.ok(r=e,w||' -> '||r) from (select w,e,pg_temp.word(i::int,w) r from unnest(array['Yes please','haan ji','ho','होय','हाँ','जी','Connect me','YES 👍','no','nako','नाही','Not interested','बंद करा','yes but price is high','I am interested','ok','haha','kitna price hai']) with ordinality a(w,i)
  join unnest(array['connected','connected','connected','connected','connected','connected','connected','connected','closed','closed','closed','closed','stopped','help','help','help','help','help']) with ordinality b(e,j) on i=j) z;
select pg_temp.ok((select buttons->0->>'id' like 'dc:connect:%' from dc_messages where phone='9810000015' and purpose='ack'),'unclear reply: button is offered again, nothing shared');
select pg_temp.lead('X1','T-1','Test Two','9820000001'),pg_temp.lead('X2','T-4','Test Two','9820000001'); update properties set carpet=780 where id='T-4'; select dc_tick(); select pg_temp.flush();
select pg_temp.say('919820000001','yes'); select pg_temp.ok((select jsonb_array_length(buttons)=2 and buttons->0->>'title'<>buttons->1->>'title' and not exists(select 1 from jsonb_array_elements(buttons) b where length(b->>'title')>20) from dc_messages where phone='9820000001' and direction='out' order by id desc limit 1),'two properties: choose by button'); select pg_temp.flush();
-- typed answer to the 2-day check must not share another owner's number
select pg_temp.say('919820000001','x','dc:connect:'||(select id from dc_links where buyer_phone='9820000001' and property_id='T-1')); select pg_temp.flush();
update dc_links set yes_at=now()-interval '50 hours' where buyer_phone='9820000001' and property_id='T-1'; select dc_tick(); select pg_temp.flush();
select pg_temp.ok(pg_temp.say('919820000001','Yes')='answer_spoke','yes to the 2-day check'); select pg_temp.ok((select state='sent' from dc_links where buyer_phone='9820000001' and property_id='T-4'),'other property stays unshared');
-- same buyer asks again
update dc_links set state='closed',closed_reason='buyer closed it' where buyer_phone='9810000009'; update buyer_history set at=now()-interval '1 day';
select pg_temp.lead('Y1','T-1','Test Again','9810000009'); select dc_tick(); select pg_temp.flush(); select dc_tick(); select pg_temp.flush();
select pg_temp.ok((select state='sent' from dc_links where buyer_phone='9810000009') and (select count(*)=2 from dc_messages where phone='9810000009' and purpose='first'),'closed buyer who asks again gets details once more');
select pg_temp.lead('Y2','T-1','Test Dup','9810000009'); select dc_tick(); select pg_temp.ok((select count(*)=2 from dc_messages where phone='9810000009' and purpose='first'),'same enquiry from a second portal: no second message');
-- handled by hand on an earlier row of the same buyer
select pg_temp.lead('Z1','T-1','Test Hand','9830000001'); insert into buyer_history(buyer_id,by_id,status,note) select id,'00000000-0000-0000-0000-000000000001','New','💬 WhatsApp sent: Property details (Direct Connect)' from buyer_leads where code='Z1';
select pg_temp.lead('Z2','T-1','Test Hand','9830000001'); select dc_tick(); select pg_temp.ok(not exists(select 1 from dc_links where buyer_phone='9830000001'),'buyer already handled by hand is not messaged again');
-- account problem keeps the message
select pg_temp.lead('V1','T-1','Test Pay','9840000001'); select dc_tick(); select dc_sent((x->>'id')::bigint,false,null,'131042 payment',false,30) from jsonb_array_elements(dc_claim(50)) x;
select pg_temp.ok((select status='queued' and tries=0 and not_before>now() from dc_messages where phone='9840000001'),'payment problem: message waits, not lost');
-- Meta accepts the message, then reports a payment problem (seen live on 27 Dec 2026)
select pg_temp.lead('V2','T-1','Test Pay Two','9840000002'); select dc_tick(); select dc_sent((x->>'id')::bigint,true,'wamid.pay1',null) from jsonb_array_elements(dc_claim(50)) x where x->>'to'='919840000002';
select dc_status('wamid.pay1','failed','131042 payment');
select pg_temp.ok((select status='queued' and not_before>now() and wa_msg_id is null from dc_messages where phone='9840000002') and (select state='queued' from dc_links where buyer_phone='9840000002') and not exists(select 1 from dc_help where phone='9840000002'),'late payment problem: sent again, buyer not lost');
update dc_messages set not_before=now() where phone='9840000002'; select dc_sent((x->>'id')::bigint,true,'wamid.pay2',null) from jsonb_array_elements(dc_claim(50)) x where x->>'to'='919840000002';
select dc_status('wamid.pay1','failed','131042 payment'); select dc_status('wamid.pay2','delivered',null);
select pg_temp.ok((select status='delivered' and tries=2 from dc_messages where phone='9840000002') and (select state='sent' from dc_links where buyer_phone='9840000002'),'second try delivered, late report of the first try ignored');
-- Meta changes
select dc_template_status('dc_owner_buyer_v1','APPROVED','MARKETING'); select pg_temp.ok(dc_ok('dc_owner_buyer_v1'),'owner is still told even if Meta calls it marketing');
select dc_template_status('dc_buyer_details_v1','APPROVED','MARKETING'); select pg_temp.ok(not dc_ok('dc_buyer_details_v1'),'buyer text stops by default'); update dc_settings set allow_marketing=true; select pg_temp.ok(dc_ok('dc_buyer_details_v1'),'admin may allow it');
select dc_template_status('dc_buyer_short_v1','PAUSED'); select pg_temp.ok(exists(select 1 from dc_help where note like '%is PAUSED%'),'paused template: admin told'); select dc_template_status('dc_buyer_short_v1','REINSTATED'); select pg_temp.ok(dc_ok('dc_buyer_short_v1'),'reinstated works again');
-- owner STOP then START
select pg_temp.say('919000000001','STOP'); select pg_temp.ok((select count(*)=2 from dc_props where paused_at is not null),'owner STOP pauses'); select pg_temp.say('919000000001','START'); select pg_temp.ok((select count(*)=0 from dc_props where paused_at is not null),'owner START resumes');

-- ---------- people who write on their own ----------
create table if not exists leads(id bigint generated by default as identity primary key, name text, phone text, phone2 text, status text not null default 'new', remarks text, bhk text, price_l numeric);
update dc_settings set allow_marketing=false, auto_replies=false; delete from dc_help; delete from dc_messages where status='queued';
insert into properties(id,status,project,locality,bhk,price,sqft,owner_name,owner_phone) values
 ('ED-901','Available - Sale','Sample Residency','Jambhe (Dattawadi)','2 BHK',5200000,738,'Secret Owner','9000000901'),
 ('ED-902','Available - Sale','Sample Heights','Hinjewadi Phase 1','1 BHK',3500000,563,'Secret Two','9000000902'),
 ('ED-903','Available - Sale','Twin One','Narhe','1 BHK',4100000,600,'O','9000000903'),('ED-904','Available - Sale','Twin Two','Narhe','1 BHK',4100000,600,'O','9000000903'),
 ('ED-905','Sold','Gone Court','Wagholi','2 BHK',5100000,700,'O','9000000904'),('ED-906','Available - Rent','Rent Court','Baner','2 BHK',5100000,700,'O','9000000904');
create function pg_temp.last(ph text) returns dc_messages language sql as $$ select * from dc_messages where phone=ph and direction='out' order by id desc limit 1 $$;
\set jam '''Hi, I came across your 2 BHK Apartment listed at Housing.com for ₹ 52.0 L in Jambhe, Pune https://x.link/kA4I1ozBg9b. I am interested'''
\set hin '''Hi, I came across your 1 BHK Flat listed at Housing.com for ₹ 35.0 L in Hinjawadi, Pune https://x.link/K2nWGSlfi9b. I am interested in the property.'''
select pg_temp.ok(pg_temp.say('919700000001',:jam)='help','switched off: works as before'); select pg_temp.ok((pg_temp.last('9700000001')).purpose='ack' and not exists(select 1 from buyer_leads where buyer_phone='9700000001'),'switched off: works as before'||' (saved)');
update dc_settings set auto_replies=true;
select pg_temp.ok(dc_find_prop(:jam)='ED-901' and dc_find_prop(:hin)='ED-902','portal text finds the property, other spelling too');
select pg_temp.ok(dc_find_prop('1 BHK for 41 lakh in Narhe') is null and dc_find_prop('2 BHK in Wagholi 51 lakh') is null and dc_find_prop('2 bhk Baner 51 L') is null and dc_find_prop('2 BHK in Jambhe') is null and dc_find_prop('ED-905') is null and dc_find_prop('ed 901')='ED-901' and dc_find_prop('is Sample Heights available') ='ED-902','two alike, sold, rent or unsure: no guess');
select pg_temp.ok(dc_rupees('₹ 1.25 Cr')=12500000 and dc_rupees('45 lakhs')=4500000 and dc_rupees('Rs 45,00,000')=4500000 and dc_rupees('2 bhk')is null and dc_bhk('2BHK')='2 bhk','price and BHK are read');
select pg_temp.ok(pg_temp.say('919700000002',:jam)='details','buyer gets the details');
select pg_temp.ok((select body like '%2 BHK – Sample Residency%₹52 Lakh%738 sq. ft.%' and body !~ '9000000901|Secret|Carpet|Floor|Tour' and jsonb_array_length(buttons)=2 from pg_temp.last('9700000002')),'right text, no owner name or number, empty lines left out');
select pg_temp.ok((select source='Housing.com' and property_id='ED-901' and status='New' from buyer_leads where buyer_phone='9700000002'),'lead made in the CRM');
select pg_temp.ok(not exists(select 1 from dc_help where phone='9700000002'),'nothing for the admin to do yet');
select pg_temp.flush(); select id b2 from buyer_leads where buyer_phone='9700000002' \gset
select pg_temp.ok(pg_temp.say('919700000003','Book a site visit','ed:visit:'||:b2)<>'want_visit','another phone cannot use this button');
select pg_temp.ok(pg_temp.say('919700000002','Book a site visit','ed:visit:'||:b2)='want_visit','site visit button'); select pg_temp.flush();
select pg_temp.ok(pg_temp.say('919700000002','Sunday 11 am')='visit_time','visit time'); select pg_temp.flush();
select pg_temp.ok((select note like '%SITE VISIT%Sunday 11 am%' and property_id='ED-901' from dc_help where phone='9700000002' and done_at is null),'one help card with the whole story');
select pg_temp.ok(pg_temp.say('919700000002','Ok thank you')='thanks','thank you needs no answer'); select pg_temp.ok(pg_temp.flush()=0,'thank you needs no answer'||' (saved)');
select pg_temp.ok(pg_temp.say('919700000002',:jam)='help','same enquiry again: no second text, no second lead'); select pg_temp.ok(pg_temp.flush()=0 and (select count(*)=1 from buyer_leads where buyer_phone='9700000002'),'same enquiry again: no second text, no second lead'||' (saved)');
select pg_temp.ok(pg_temp.say('919700000001','Can I get details on this?')='details','looks back to the earlier message');
select pg_temp.ok(pg_temp.say('919700000004','Hi EasyDeals, I want to sell my property in Pune.')='seller','seller'); select pg_temp.flush();
select pg_temp.ok((select count(*)=1 from leads where phone='9700000004' and status='new') and not exists(select 1 from buyer_leads where buyer_phone='9700000004'),'owner lead, not a buyer');
select pg_temp.ok(pg_temp.say('919700000004','Baner 2 bhk 85 lakh')='sell_details','seller details saved'); select pg_temp.ok((select bhk='2 BHK' and price_l=85 and remarks like '%Baner%' from leads where phone='9700000004'),'seller details saved'||' (saved)'); select pg_temp.flush();
select pg_temp.ok(pg_temp.say('919700000005','Hello')='menu','hello: three choices, admin sees it'); select pg_temp.ok((select jsonb_array_length(buttons)=3 from pg_temp.last('9700000005')) and exists(select 1 from dc_help where phone='9700000005'),'hello: three choices, admin sees it'||' (saved)'); select pg_temp.flush();
select pg_temp.ok(pg_temp.say('919700000005','Buy a property','ed:buy')='ask_buy','buy'); select pg_temp.flush();
select pg_temp.ok(pg_temp.say('919700000005','Wakad 2bhk 90 lakh')='buy_details','need saved as a lead'); select pg_temp.ok(exists(select 1 from buyer_leads where buyer_phone='9700000005' and property_id is null and source='WhatsApp'),'need saved as a lead'||' (saved)');
select pg_temp.ok(pg_temp.say('919700000006','I want 2 bhk on rent in Baner')='help','rent: only a person answers'); select pg_temp.ok((pg_temp.last('9700000006')).purpose='ack' and not exists(select 1 from buyer_leads where buyer_phone='9700000006'),'rent: only a person answers'||' (saved)');
select pg_temp.ok(pg_temp.say('919000000901','hello')='help','our own owner: only a person answers'); select pg_temp.ok((pg_temp.last('9000000901')).purpose='ack','our own owner: only a person answers'||' (saved)');
select pg_temp.ok(dc_receive('{"id":"img1","from":"919700000007","type":"image","text":"[image]"}')='help','photo: person');
select pg_temp.say('919700000008','STOP'); select pg_temp.ok(pg_temp.say('919700000008',:jam)='help' and not exists(select 1 from buyer_leads where buyer_phone='9700000008'),'after STOP nothing automatic');
-- a live Direct Connect property: its own message goes, once
delete from dc_props; update properties set id='ED-907',project='Live Towers',owner_phone='9000000907' where id='T-1';
select pg_temp.ok(dc_is_live(p),'live again') from properties p where id='ED-907';
select pg_temp.ok(pg_temp.say('919700000009','Is Live Towers 2 BHK available?')='dc_lead','Direct Connect enquiry'); update dc_templates set status='APPROVED',meta_category=category; select dc_tick();
select pg_temp.ok((select count(*)=1 from dc_messages where phone='9700000009' and purpose='first') and (select state='queued' from dc_links where buyer_phone='9700000009'),'gets the Direct Connect message');
select dc_receive('{"id":"nm1","from":"919700000010","type":"text","text":"Hi","name":"Test Nitin"}');
set local request.uid='00000000-0000-0000-0000-000000000001';
select pg_temp.ok((select x->>'name'='Test Nitin' and (x->>'waiting')::boolean and x->>'direction'='out' from jsonb_array_elements(dc_screen()->'chats') x where x->>'phone'='9700000010'),'chat list row');
select pg_temp.ok((select count(*)=count(distinct x->>'phone') and count(*)>10 from jsonb_array_elements(dc_screen()->'chats') x),'one row per person');

-- ---------- new portal buyers of the other properties ----------
update dc_messages set status='cancelled' where status='queued'; update dc_templates set status='APPROVED',meta_category=category;
create function pg_temp.pl(c text,p text,n text,ph text,src text default '99acres',req text default null,d int default 0) returns void language sql as $$ insert into buyer_leads(code,lead_date,property_id,source,buyer_name,buyer_phone,status,requirement) values(c,dc_today()-d,p,src,n,ph,'New',req) $$;
select pg_temp.pl('P0','ED-901','Before On','9750000000'); select dc_tick(); select pg_temp.ok(not exists(select 1 from dc_messages where purpose='portal' and phone like '975%'),'off: nothing');
select dc_set('{"portal_replies":true}'); update dc_settings set portal_replies_at=now()-interval '1 second'; delete from buyer_leads where code='P0';
select pg_temp.pl('P1','ED-901','Test Portal','+91 97500 00001'),pg_temp.pl('P2','ED-901','Test Portal','9750000001','Housing.com'),pg_temp.pl('P3','ED-906','Rent','9750000003'),pg_temp.pl('P4','ED-905','Sold','9750000004'),pg_temp.pl('P5','ED-901','Old','9750000005','99acres',null,9),pg_temp.pl('P6','ED-901','Web','9750000006','Website'),pg_temp.pl('P7','ED-901','Owner','9000000901'),pg_temp.pl('P8','ED-901','Foreign','+1 650 555 1234'),pg_temp.pl('P9','ED-901','Stopped','9700000008'),pg_temp.pl('PA','ED-901','Rent wish','9750000009','99acres','looking for rent'),pg_temp.pl('PB','ED-901','By hand','9750000010');
insert into buyer_history(buyer_id,by_id,status,note) select id,'00000000-0000-0000-0000-000000000001','New','💬 WhatsApp sent: Property details' from buyer_leads where code='PB';
select dc_tick(); select dc_tick();
select pg_temp.ok((select array_agg(phone)=array['9750000001'] from dc_messages where purpose='portal' and phone like '975%'),'only the right buyer, once for two portals');
select pg_temp.ok((select body like '%Hello Test Portal%2 BHK – Sample Residency%₹52 Lakh%738 sq. ft.%' and body !~ '\{\{|Secret|9000000901' and buttons->0->>'id' ~ '^ed:visit:\d+$' and template='ed_enquiry_details_v1' and not urgent from dc_messages where purpose='portal' and phone like '975%'),'text and buttons');
select pg_temp.flush(); select pg_temp.ok((select count(*)=1 from buyer_history h join buyer_leads b on b.id=h.buyer_id where b.buyer_phone like '%97500 00001' and h.note like '💬 WhatsApp sent auto%'),'noted on the lead');
select buttons->0->>'id' vb from dc_messages where purpose='portal' and phone like '975%' \gset
select pg_temp.ok(pg_temp.say('919750000001','Book a site visit',:'vb')='want_visit','button works');
select dc_template_status('ed_enquiry_details_v1','APPROVED','MARKETING'); update dc_settings set allow_marketing=false; select pg_temp.pl('PC','ED-901','Late','9750000011'); select dc_tick(); select pg_temp.ok(not exists(select 1 from dc_messages where phone='9750000011'),'if Meta makes it marketing it stops');
select dc_set('{"portal_replies":false}'); select pg_temp.ok((select portal_replies_at is null from dc_settings),'off again');

-- ---------- rent: its own text and switch ----------
update dc_templates set status='APPROVED',meta_category=category; update dc_messages set status='cancelled' where status='queued'; update dc_settings set portal_replies_at=null;
insert into properties(id,status,intent,project,locality,bhk,price,rent,deposit,furnishing,sqft,owner_name,owner_phone) values('ED-911','Available - Rent','Rent','Rent Heights','Baner','2 BHK',null,125000,75000,'Semi Furnished',780,'Secret R','9000000911'),('ED-912','Available - Rent','Rent','No Deposit','Baner','2 BHK',null,25000,null,'Semi Furnished',780,'O','9000000911'),('ED-913','Available - Rent','Rent','No Furn','Baner','2 BHK',null,25000,5000,null,780,'O','9000000911');
select pg_temp.ok(dc_inr(25000)='₹25,000' and dc_inr(125000)='₹1,25,000' and dc_inr(900)='₹900' and dc_inr(12500000)='₹1,25,00,000','rupees with commas');
select dc_set('{"rent_replies":true}'); update dc_settings set rent_replies_at=now()-interval '1 second';
select pg_temp.pl('R1','ED-911','Test Tenant','9760000001','99acres','Wants 2 BHK for rent'),pg_temp.pl('R2','ED-912','X','9760000002'),pg_temp.pl('R3','ED-913','X','9760000003'),pg_temp.pl('R4','ED-901','Sale is off','9760000004'); select dc_tick(); select dc_tick();
select pg_temp.ok((select array_agg(phone)=array['9760000001'] from dc_messages where purpose='portal' and phone like '976%'),'rent: only with every detail; sale switch stays separate');
select pg_temp.ok((select template='ed_rent_details_v1' and body like '%rental property%Monthly Rent: ₹1,25,000%Deposit: ₹75,000%780 sq. ft.%Semi Furnished%' and body !~* '\{\{|Secret|9000000911|broker' from dc_messages where purpose='portal' and phone='9760000001'),'rent text');
select pg_temp.flush(); select buttons->1->>'id' rb from dc_messages where purpose='portal' and phone='9760000001' \gset
select pg_temp.ok(pg_temp.say('919760000001','Call me',:'rb')='want_call','rent button works');
select pg_temp.ok((select state from dc_links where buyer_phone='9760000001') is null and not exists(select 1 from dc_messages where phone='9000000911'),'owner is never messaged or shared');
rollback;
