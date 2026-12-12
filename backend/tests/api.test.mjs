// Run with the API started on a freshly seeded database:  npm run seed -- --reset  ->  npm run dev  ->  npm test
//
// ---- WHO TO LOG IN AS -------------------------------------------------------------------------------------------
// Every role has its own name / email / password. Edit the defaults below, or override them without touching the file:
//   ADMIN_NAME, ADMIN_EMAIL, ADMIN_PASSWORD   RECEPTION_NAME, RECEPTION_EMAIL, RECEPTION_PASSWORD
//   GUEST_NAME, GUEST_EMAIL, GUEST_PASSWORD   GUEST2_NAME, GUEST2_EMAIL, GUEST2_PASSWORD  (2nd guest; defaults to GUEST)
// e.g.  ADMIN_EMAIL=me@hotel.pk ADMIN_PASSWORD=Secret123 npm test
const B=process.env.API||'http://localhost:5000/api'; let pass=0, fail=0;
const E=process.env, DEF_PW='Waypoint@123';
const USERS={
  admin:     { name:E.ADMIN_NAME||'Admin',                email:E.ADMIN_EMAIL||'admin@gmail.com',         password:E.ADMIN_PASSWORD||DEF_PW },
  reception: { name:E.RECEPTION_NAME||'Receptionist',     email:E.RECEPTION_EMAIL||'reception@gmail.com', password:E.RECEPTION_PASSWORD||DEF_PW },
  guest:     { name:E.GUEST_NAME||'Guest',                email:E.GUEST_EMAIL||'guest@gmail.com',         password:E.GUEST_PASSWORD||DEF_PW },
};
USERS.guest2={ name:E.GUEST2_NAME||USERS.guest.name, email:E.GUEST2_EMAIL||USERS.guest.email, password:E.GUEST2_PASSWORD||USERS.guest.password };
const call=async(m,p,body,tok)=>{const r=await fetch(B+p,{method:m,headers:{'Content-Type':'application/json',...(tok?{Authorization:'Bearer '+tok}:{})},body:body?JSON.stringify(body):undefined});return {s:r.status,j:await r.json().catch(()=>({}))}};
const t=(name,ok,extra='')=>{ok?pass++:fail++;console.log((ok?'PASS ':'FAIL ')+name+(ok?'':' -> '+extra))};
const login=async role=>{const u=USERS[role];const x=await call('POST','/auth/login',{email:u.email,password:u.password});
  if(!x.j.token){console.log(`FAIL login as ${role} (${u.name} <${u.email}>) -> HTTP ${x.s}: ${x.j.message||'no token'}\nCheck the email/password in USERS at the top of this file (or the *_EMAIL / *_PASSWORD env vars).`);process.exit(1)}
  console.log(`login ${role.padEnd(9)} ${u.name} <${u.email}>`);return x.j.token};
const today=new Date().toISOString().slice(0,10); const add=n=>{const d=new Date(today+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)};
let r;
// auth
r=await call('POST','/auth/register',{name:'A1',email:'bad',password:'short'}); t('register rejects bad input',r.s===400,JSON.stringify(r));
r=await call('POST','/auth/register',{name:'Test User',email:'test.user@example.pk',password:'password',phone:'0300 1234567'}); t('register rejects no-number password',r.s===400,r.j.message);
r=await call('POST','/auth/register',{name:'Test User',email:'test.user@example.pk',password:'Pass1234',phone:'abc'}); t('register rejects bad phone',r.s===400,r.j.message);
r=await call('POST','/auth/register',{name:'Test User',email:'test.user@example.pk',password:'Pass1234',phone:'0300 1234567'}); t('register ok',r.s===201,JSON.stringify(r.j)); const gtok=r.j.token;
r=await call('POST','/auth/register',{name:'Test User',email:'test.user@example.pk',password:'Pass1234'}); t('duplicate email 409',r.s===409);
const guest=await login('guest'), admin=await login('admin'), rec=await login('reception');
t('logins',!!guest&&!!admin&&!!rec);
// profile
r=await call('PUT','/auth/profile',{phone:'xx'},guest); t('profile bad phone',r.s===400);
r=await call('PUT','/auth/profile',{photo:'data:image/jpeg;base64,/9j/4AAQ'},guest); t('profile photo saved',r.s===200&&r.j.user.photo);
r=await call('PUT','/auth/profile',{photo:'http://x/y.png'},guest); t('profile bad photo rejected',r.s===400);
r=await call('GET','/auth/me',null,guest); t('me returns photo',!!r.j.user.photo);
r=await call('POST','/auth/change-password',{currentPassword:'Waypoint@123',newPassword:'Waypoint@123'},gtok); t('change pw wrong current',r.s===400);
// hotels / cafe
const hotels=(await call('GET','/hotels')).j.data; t('28 hotels',hotels.length===28);
const h=hotels[5]; const am=(await call('GET','/amenities?hotel='+h._id)).j.data; t('6 amenities incl Cafe',am.length===6&&am.some(a=>a.type==='Cafe'),am.map(a=>a.type)+'');
const menu=(await call('GET','/menu?hotel='+h._id)).j.data; t('menu has cafe+restaurant',menu.some(m=>m.venue==='Cafe')&&menu.some(m=>m.venue==='Restaurant')&&menu.length===18,menu.length+'');
t('no Romantic package',!(await call('GET','/packages')).j.data.some(p=>/romantic/i.test(p.name)));
// guest orders at ANY hotel (not staying)
const cafe=menu.filter(m=>m.venue==='Cafe').slice(0,2);
r=await call('POST','/orders',{hotel:h._id,items:cafe.map(m=>({id:m._id,qty:2}))},guest); t('guest orders cafe at other hotel',r.s===201&&r.j.data.total>0,JSON.stringify(r.j));
r=await call('POST','/orders',{hotel:h._id,items:[]},guest); t('empty order rejected',r.s===400);
// tables
const tb={hotel:h._id,date:add(2),time:'20:00',guests:4,venue:'Cafe'};
r=await call('POST','/tables',tb,guest); t('table cafe ok',r.s===201&&r.j.data.venue==='Cafe',JSON.stringify(r.j));
r=await call('POST','/tables',{...tb,date:'2020-01-01'},guest); t('table past date rejected',r.s===400,r.j.message);
r=await call('POST','/tables',{...tb,guests:99},guest); t('table 99 guests rejected',r.s===400);
r=await call('POST','/tables',{...tb,time:'7pm'},guest); t('table bad time rejected',r.s===400);
r=await call('POST','/tables',{...tb,hotel:undefined},guest); t('table no hotel rejected',r.s===400);
// booking + payment
r=await call('POST','/bookings/book',{hotel:h._id,checkIn:add(10),checkOut:add(12),guests:2,datesConfirmed:true},guest); t('guest books',r.s===201,JSON.stringify(r.j)); const bk=r.j.data;
r=await call('POST','/bookings/book',{hotel:h._id,checkIn:add(10),checkOut:add(12),guests:0,datesConfirmed:true},guest); t('0 guests rejected',r.s===400);
r=await call('POST','/bookings/book',{hotel:h._id,checkIn:'2020-01-01',checkOut:'2020-01-03',guests:2,datesConfirmed:true},guest); t('past dates rejected',r.s===400);
r=await call('POST','/payments/pay',{booking:bk._id,method:'Card',card:{number:'4242424242424241',expiry:'12/30',cvv:'123'}},guest); t('bad luhn rejected',r.s===400,r.j.message);
r=await call('POST','/payments/pay',{booking:bk._id,method:'Card',card:{number:'4242424242424242',expiry:'01/20',cvv:'123'}},guest); t('expired card rejected',r.s===400,r.j.message);
r=await call('POST','/payments/pay',{booking:bk._id,method:'Card',card:{number:'4000000000000002',expiry:'12/30',cvv:'123'}},guest); t('decline card 402',r.s===402);
r=await call('POST','/payments/pay',{booking:bk._id,method:'Card',card:{number:'4242424242424242',expiry:'12/30',cvv:'123'}},guest); t('good card pays',r.s===201&&r.j.booking.paymentStatus==='Paid',JSON.stringify(r.j).slice(0,200));
// staff booking validation
const rh=(await call('GET','/auth/me',null,rec)).j.user.hotel;
r=await call('POST','/bookings/book',{checkIn:add(20),checkOut:add(21),guests:2,guestName:'X',guestEmail:'nope'},rec); t('staff booking bad name/email',r.s===400,r.j.message);
// model validation through CRUD
r=await call('PUT','/hotels/'+h._id,{stars:9,taxRate:150},admin); t('hotel stars/tax limits',r.s===400,r.j.message);
const room=(await call('GET','/rooms?hotel='+h._id)).j.data[0]; r=await call('PUT','/rooms/'+room._id,{price:-5},admin); t('negative room price rejected',r.s===400,r.j.message);
r=await call('POST','/menu',{hotel:h._id,name:'Test',price:-1,venue:'Cafe'},admin); t('negative dish price rejected',r.s===400);
r=await call('POST','/menu',{hotel:h._id,name:'Test',price:100,venue:'Bar'},admin); t('bad venue rejected',r.s===400);
r=await call('POST','/users',{name:'Zed',email:'zed@x.pk',role:'receptionist',hotel:h._id,phone:'abc'},admin); t('user bad phone rejected',r.s===400,r.j.message);
r=await call('POST','/amenities',{hotel:h._id,name:'Spa',type:'Spa',openTime:'25:00'},admin); t('bad amenity time rejected',r.s===400);
// guest can't see others / role security
r=await call('GET','/users',null,guest); t('guest cannot list users',r.s===403);
r=await call('GET','/bookings',null,guest); t('guest sees only own bookings',r.j.data.every(b=>b.guestEmail===USERS.guest.email));

// ---- round 2
const rec2=await login('reception'), guest2=await login('guest2');
const myh=(await call('GET','/auth/me',null,rec2)).j.user.hotel;
const all=(await call('GET','/bookings',null,rec2)).j.data; const A=all.find(b=>b.status==='Confirmed');
r=await call('PUT','/bookings/'+A._id,{checkIn:A.checkOut,checkOut:A.checkIn},rec2); t('edit booking: checkout before checkin rejected',r.s===400,r.j.message);
const rm=(await call('GET','/rooms?hotel='+myh,null,rec2)).j.data[3];
const mk=(i,o)=>call('POST','/bookings/book',{room:rm._id,checkIn:add(i),checkOut:add(o),guests:1,guestName:'Walk In'},rec2);
const b1=await mk(40,42), b2=await mk(50,52); t('two walk-ins',b1.s===201&&b2.s===201,JSON.stringify(b1.j).slice(0,150));
r=await call('PUT','/bookings/'+b2.j.data._id,{checkIn:add(41),checkOut:add(43)},rec2); t('edit into clash rejected 409',r.s===409,r.j.message);
r=await call('PUT','/bookings/'+b2.j.data._id,{checkIn:add(60),checkOut:add(63)},rec2); t('edit to free dates ok, nights=3',r.s===200&&r.j.data.nights===3,JSON.stringify(r.j).slice(0,160));
const g=(await call('GET','/users?role=guest',null,rec2)).j.data[0];
r=await call('PUT','/users/'+g._id,{name:g.name,phone:'0301 1112223'},rec2); t('partial guest edit keeps email',r.s===200&&r.j.data.email===g.email,r.j.message);
const near=await call('POST','/bookings/book',{hotel:h._id,checkIn:add(1),checkOut:add(2),guests:1,datesConfirmed:true},guest2);
r=await call('POST','/bookings/'+near.j.data._id+'/cancel',{},guest2); t('late cancel flagged',r.s===200&&r.j.lateCancellation===true,JSON.stringify(r.j).slice(0,150));
const far=await call('POST','/bookings/book',{hotel:h._id,checkIn:add(30),checkOut:add(31),guests:1,datesConfirmed:true},guest2);
r=await call('POST','/bookings/'+far.j.data._id+'/cancel',{},guest2); t('early cancel is free',r.s===200&&r.j.lateCancellation===false);
const cm=menu.find(m=>m.venue==='Cafe'), rmn=menu.find(m=>m.venue==='Restaurant');
r=await call('POST','/orders',{hotel:h._id,items:[{id:cm._id,qty:1},{id:rmn._id,qty:1}]},guest2); t('mixed order venue Both',r.j.data?.venue==='Both',JSON.stringify(r.j).slice(0,120));
r=await call('POST','/orders',{hotel:h._id,items:[{id:cm._id,qty:1}]},guest2); t('cafe order venue Cafe',r.j.data?.venue==='Cafe');
// offers & discounts (server-side)
{
  const hs=(await call('GET','/hotels')).j.data; const hh=hs[2]; const rm=(await call('GET',`/rooms/search?hotel=${hh._id}&checkIn=${add(30)}&checkOut=${add(33)}&guests=2`)).j.data?.[0];
  const q=await call('POST','/bookings/quote',{hotel:hh._id,room:rm?._id,checkIn:add(30),checkOut:add(33),guests:2,promo:'WELCOME10'},guest);
  t('quote applies offers',q.s===200&&q.j.data.discount>0&&q.j.data.total<Math.round(q.j.data.subtotal*(1+q.j.data.tax/100)),JSON.stringify(q.j));
  r=await call('POST','/bookings/quote',{hotel:hh._id,room:rm?._id,checkIn:add(30),checkOut:add(33),guests:2,promo:'NOPE'},guest); t('bad promo reported',r.s===200&&!!r.j.data.error);
  r=await call('POST','/bookings/book',{hotel:hh._id,room:rm?._id,checkIn:add(30),checkOut:add(33),guests:2,promo:'NOPE',datesConfirmed:true},guest); t('book with bad promo rejected',r.s===400);
  r=await call('POST','/bookings/book',{hotel:hh._id,room:rm?._id,checkIn:add(30),checkOut:add(33),guests:2,promo:'WELCOME10',datesConfirmed:true},guest); t('book saves discount',r.s===201&&r.j.data.discount>0&&r.j.data.offers.length>0,JSON.stringify(r.j));
  r=await call('POST','/payments/pay',{booking:'x',method:'Bank transfer'},guest); t('bank transfer not accepted',r.s>=400);
}
// date confirmation + verified reviews (only real guests, only after check-out)
{
  const h0=hotels[0]; const base={hotel:h0._id,checkIn:add(200),checkOut:add(202),guests:2};
  t('seeded hotels carry no invented ratings',hotels.every(x=>(x.reviews||0)===0&&(x.rating||0)===0),hotels.slice(0,2).map(x=>x.rating+'/'+x.reviews)+'');
  r=await call('POST','/bookings/book',base,guest); t('guest booking without date confirmation rejected',r.s===400&&/confirm/i.test(r.j.message),r.j.message);
  r=await call('POST','/bookings/book',{...base,datesConfirmed:'yes'},guest); t('date confirmation must be exactly true',r.s===400);
  r=await call('POST','/bookings/book',{...base,datesConfirmed:true},guest); t('guest booking with confirmed dates ok',r.s===201,JSON.stringify(r.j)); const id=r.j.data?._id;
  r=await call('POST',`/bookings/${id}/review`,{rating:5,comment:'Wonderful stay, lovely staff.'},guest); t('review before the stay rejected',r.s===403,r.j.message);
  r=await call('POST',`/bookings/${id}/check-in`,{},rec); t('check-in ok',r.s===200,r.j.message);
  r=await call('POST',`/bookings/${id}/review`,{rating:5,comment:'Wonderful stay, lovely staff.'},guest); t('review while still checked-in rejected',r.s===403,r.j.message);
  r=await call('GET','/reviews/pending',null,guest); t('nothing pending before check-out',!r.j.data.some(x=>x._id===id));
  r=await call('POST',`/bookings/${id}/check-out`,{},rec); t('check-out asks guest for a review',r.s===200&&r.j.reviewRequested===true,JSON.stringify(r.j).slice(0,120));
  r=await call('GET','/reviews/pending',null,guest); t('stay shows up as waiting for review after check-out',r.s===200&&r.j.data.some(x=>x._id===id));
  r=await call('POST',`/bookings/${id}/review`,{rating:7},guest); t('bad rating rejected',r.s===400);
  r=await call('POST',`/bookings/${id}/review`,{rating:4,comment:'ok'},guest); t('one-word comment rejected',r.s===400);
  r=await call('POST',`/bookings/${id}/review`,{rating:5,comment:'Fake review attempt from another guest'},guest2); t("another guest cannot review someone else's stay",r.s===404);
  r=await call('POST',`/bookings/${id}/review`,{rating:5,comment:'Staff writing a review'},rec); t('staff cannot post reviews',r.s===403);
  r=await call('POST',`/bookings/${id}/review`,{rating:4,title:'Clean and calm',comment:'Clean room and a friendly front desk team.',scores:{cleanliness:5,staff:4,comfort:9}},guest); t('review after check-out accepted',r.s===201,JSON.stringify(r.j)); 
  r=await call('POST',`/bookings/${id}/review`,{rating:1,comment:'Trying to post a second review'},guest); t('second review for same stay rejected',r.s===409);
  r=await call('GET','/reviews?hotel='+h0._id); const rv=r.j.data||[];
  t('public list shows the verified review without private data',r.s===200&&rv.length===1&&rv[0].verified===true&&!('guest' in rv[0])&&/^\w+ \w\.$|^\w+$/.test(rv[0].name),JSON.stringify(rv[0]));
  t('summary counts real reviews only',r.j.summary.count===1&&r.j.summary.average===4&&r.j.summary.categories.cleanliness===5&&r.j.summary.categories.comfort===null,JSON.stringify(r.j.summary));
  r=await call('GET','/hotels/'+h0._id); t('hotel rating + count updated from the review',r.j.data.rating===4&&r.j.data.reviews===1,r.j.data.rating+'/'+r.j.data.reviews);
  r=await call('POST','/feedback',{hotel:h0._id,target:'Stay',rating:5,comment:'Typed-in stay rating'},guest); t('stay rating cannot be typed in as free feedback',r.s===400,r.j.message);
  r=await call('PUT','/reviews/'+rv[0]._id,{reply:'Thank you for staying with us!'},rec); t('receptionist cannot moderate reviews',r.s===403);
  r=await call('PUT','/reviews/'+rv[0]._id,{reply:'Thank you for staying with us!'},admin); t('admin can reply',r.s===200&&r.j.data.reply);
  r=await call('PUT','/reviews/'+rv[0]._id,{hidden:true},admin); t('admin can hide',r.s===200);
  r=await call('GET','/hotels/'+h0._id); t('hidden review leaves the rating',r.j.data.reviews===0&&r.j.data.rating===0,r.j.data.rating+'/'+r.j.data.reviews);
  await call('PUT','/reviews/'+rv[0]._id,{hidden:false},admin);
}
console.log(`\nTOTAL ${pass} passed, ${fail} failed`);
