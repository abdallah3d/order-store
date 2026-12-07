/* متجر الطلبات — منطق الواجهة */
{
'use strict';
const D = JSON.parse(document.getElementById('data').textContent);
const S = D.store, P = D.products, CATS = D.categories.filter(c => P.some(p => p.cat_id == c.id));
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const num = n => (Math.round(+n * 100) / 100).toLocaleString('en-US', {maximumFractionDigits: 2});
const money = n => num(n) + ' ' + (S.currency || 'ر.س');
const K = 'ws3:' + location.pathname;
const store = {get(k, d){ try { const v = localStorage.getItem(K + k); return v == null ? d : JSON.parse(v); } catch(e){ return d; } },
               set(k, v){ try { localStorage.setItem(K + k, JSON.stringify(v)); } catch(e){} }};
const byId = id => P.find(p => p.id == id);
const ICON = {
  clock:'<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
  bike:'<svg viewBox="0 0 24 24"><circle cx="6" cy="17" r="3"/><circle cx="18" cy="17" r="3"/><path d="M6 17h5l3-6h3l1 6M14 11l-2-4H9"/></svg>',
  bag:'<svg viewBox="0 0 24 24"><path d="M5 8h14l-1 12H6L5 8Z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/></svg>',
  pin:'<svg viewBox="0 0 24 24"><path d="M12 21s7-6.5 7-12a7 7 0 0 0-14 0c0 5.5 7 12 7 12Z"/><circle cx="12" cy="9" r="2.5"/></svg>',
  store:'<svg viewBox="0 0 24 24"><path d="M4 10v10h16V10M3 6l2-3h14l2 3v2a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0V6Z"/></svg>',
  hex:'<svg viewBox="0 0 24 24"><path d="M12 2.5 20.2 7v10L12 21.5 3.8 17V7L12 2.5Z"/><path d="M12 8.2 15.3 10v4L12 15.8 8.7 14v-4L12 8.2Z"/></svg>',
};

let cart = store.get('cart', {});       // key -> {id, opt, note, qty}
let me = store.get('me', {name:'', phone:'', addr:'', lat:null, lng:null, area:''});
let type = S.delivery == 1 ? 'delivery' : 'pickup', pay = '', coupon = null, cur = null;

function toast(t){ const el = $('#toast'); el.textContent = t; el.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('on'), 2200); }

/* ---------- الوقت ---------- */
const toMin = t => { const m = /^(\d{1,2}):(\d{2})/.exec(t || ''); return m ? +m[1] * 60 + +m[2] : null; };
const fmt12 = t => { const v = toMin(t); if (v == null) return ''; let h = Math.floor(v / 60), m = v % 60; const s = h >= 12 ? 'م' : 'ص'; h = h % 12 || 12; return h + (m ? ':' + String(m).padStart(2, '0') : '') + ' ' + s; };
function openNow(){ const o = toMin(S.open_at), c = toMin(S.close_at); if (o == null || c == null || o === c) return true;
  const d = new Date(), n = d.getHours() * 60 + d.getMinutes(); return c > o ? (n >= o && n < c) : (n >= o || n < c); }
const accepting = () => S.accepting == 1;
const isPre = () => accepting() && !openNow() && S.preorder == 1;
const canOrder = () => accepting() && (openNow() || S.preorder == 1);

/* ---------- المسافة والتوصيل ---------- */
function km(a, b, c, d){ const r = x => x * Math.PI / 180, x = Math.sin(r(c - a) / 2) ** 2 + Math.cos(r(a)) * Math.cos(r(c)) * Math.sin(r(d - b) / 2) ** 2; return 12742 * Math.asin(Math.sqrt(x)); }
const hasShop = () => S.lat !== '' && S.lng !== '' && !isNaN(+S.lat) && !isNaN(+S.lng);
function zoneFor(lat, lng){
  if (!S.zones.length || !hasShop() || lat == null) return null;
  const dist = km(+S.lat, +S.lng, lat, lng), z = S.zones.find(z => dist <= z.km);
  return {dist, ok: !!z, fee: z ? z.fee : null, max: S.zones[S.zones.length - 1].km};
}
function totals(){
  let sub = 0, n = 0;
  for (const k in cart){ const it = cart[k], p = byId(it.id); if (!p) continue; sub += unit(p, it.opt) * it.qty; n += it.qty; }
  const disc = coupon ? Math.round(sub * coupon.percent) / 100 : 0;
  let fee = 0, need = false, ok = true, z = null;
  if (type === 'delivery'){
    if (S.zones.length && hasShop()){ z = zoneFor(me.lat, me.lng); if (!z) need = true; else if (!z.ok) ok = false; else fee = z.fee; }
    else fee = +S.delivery_fee || 0;
    if (fee && +S.free_over > 0 && sub >= +S.free_over) fee = 0;
  }
  return {sub, n, disc, fee, need, ok, z, total: sub - disc + fee};
}
const unit = (p, opt) => p.price + (p.options.length ? (p.options[opt] || p.options[0]).add : 0);

/* ---------- الرأس ---------- */
function renderFacts(){
  const f = [], on = openNow();
  if (!accepting()) f.push('<span class="fact"><i class="dot off"></i><b>لا يستقبل طلبات حاليًا</b></span>');
  else if (S.open_at && S.close_at) f.push('<span class="fact"><i class="dot' + (on ? '' : ' off') + '"></i>' + (on ? '<b>مفتوح</b> يقفل ' + fmt12(S.close_at) : '<b>مغلق</b> يفتح ' + fmt12(S.open_at)) + '</span>');
  if (S.delivery == 1) f.push('<span class="fact">' + ICON.bike + (S.zones.length && hasShop() ? 'توصيل حتى <b>' + num(S.zones[S.zones.length - 1].km) + ' كم</b>' : 'التوصيل <b>' + (+S.delivery_fee ? money(S.delivery_fee) : 'مجاني') + '</b>') + '</span>');
  if (+S.min_order > 0) f.push('<span class="fact">' + ICON.bag + 'أقل طلب <b>' + money(S.min_order) + '</b></span>');
  if (hasShop()) f.push('<span class="fact">' + ICON.pin + '<a href="https://maps.google.com/?q=' + S.lat + ',' + S.lng + '" target="_blank" rel="noopener">' + esc(S.address_text || 'موقع المحل') + '</a></span>');
  $('#facts').innerHTML = f.join('');
  $('#foot').innerHTML = '© ' + new Date().getFullYear() + ' ' + esc(S.name) + (S.phone ? ' · <a href="https://wa.me/' + S.phone + '" target="_blank" rel="noopener">تواصل معنا</a>' : '') + (S.show_credit == 1 ? '<br>تطوير <a href="https://wa.me/966531273297" target="_blank" rel="noopener">أبو سند للتقنية</a>' : '');
}

/* ---------- المنيو ---------- */
const art = () => '<div class="ph-art">' + ICON.hex + '</div>';
const pic = p => p.image ? '<img loading="lazy" src="' + esc(p.image) + '" alt="">' : art();
const inCart = id => Object.values(cart).filter(it => it.id == id).reduce((s, it) => s + it.qty, 0);
function renderMenu(){
  const q = $('#q').value.trim();
  const html = CATS.map(c => {
    const items = P.filter(p => p.cat_id == c.id && (!q || (p.name + ' ' + p.description).includes(q)));
    if (!items.length) return '';
    return '<section class="sec" id="c' + c.id + '" data-cat="' + c.id + '"><h2>' + esc(c.name) + '<span class="cnt-l">' + items.length + '</span></h2>' + items.map(p => {
      const n = inCart(p.id), from = p.options.some(o => o.add > 0);
      const min = p.price + (p.options.length ? Math.min(...p.options.map(o => o.add)) : 0);
      return '<article class="item' + (p.available ? '' : ' off') + '" data-open="' + p.id + '"><div class="txt">' + (p.badge ? '<span class="badge">' + esc(p.badge) + '</span>' : '') +
        '<h3>' + esc(p.name) + '</h3>' + (p.description ? '<p class="d">' + esc(p.description) + '</p>' : '') +
        '<div class="pr">' + (from ? '<span class="from">يبدأ من</span>' : '') + money(min) + (p.available ? '' : '<span class="out-l">نفد حاليًا</span>') + '</div></div>' +
        '<div class="thumb"><div class="im">' + pic(p) + '</div>' + (p.available ? '<button class="add' + (n ? ' has' : '') + '" data-quick="' + p.id + '" aria-label="أضف ' + esc(p.name) + '">' + (n || '+') + '</button>' : '') + '</div></article>';
    }).join('') + '</section>';
  }).join('');
  $('#menu').innerHTML = html || '<p class="empty">ما فيه نتائج لـ «' + esc(q) + '»</p>';
  spy();
}
function renderTabs(){ $('#tabsList').innerHTML = CATS.map((c, i) => '<button class="tab' + (i ? '' : ' on') + '" data-tab="' + c.id + '">' + esc(c.name) + '</button>').join(''); }
let io;
function spy(){
  io && io.disconnect();
  io = new IntersectionObserver(es => { es.forEach(e => { if (e.isIntersecting){ const id = e.target.dataset.cat; $$('.tab').forEach(t => t.classList.toggle('on', t.dataset.tab == id)); const t = $('.tab.on'); t && t.scrollIntoView({block:'nearest', inline:'center', behavior:'smooth'}); } }); }, {rootMargin:'-70px 0px -70% 0px'});
  $$('.sec').forEach(s => io.observe(s));
}

/* ---------- صفحة الصنف ---------- */
function openProduct(id){
  const p = byId(id); if (!p) return;
  cur = {id: p.id, opt: 0, qty: 1};
  $('#pImg').innerHTML = p.image ? pic(p) : ''; $('#pImg').classList.toggle('noimg', !p.image); $('#pName').textContent = p.name; $('#pDesc').textContent = p.description || ''; $('#pNote').value = '';
  $('#pOpts').innerHTML = p.options.length ? '<div class="grp"><div class="grp-h">اختر<span class="req">مطلوب</span></div>' + p.options.map((o, i) =>
    '<button class="radio' + (i ? '' : ' on') + '" data-opt="' + i + '"><span class="c"></span><span class="l">' + esc(o.label) + '</span><span class="p">' + money(p.price + o.add) + '</span></button>').join('') + '</div>' : '';
  updProduct(); show('#prodSheet');
}
function updProduct(){ const p = byId(cur.id); $('#pQty').textContent = cur.qty; $('#pAdd').disabled = !p.available || !canOrder();
  $('#pAdd').textContent = !p.available ? 'نفد حاليًا' : !canOrder() ? 'المتجر مغلق' : 'أضف · ' + money(unit(p, cur.opt) * cur.qty); }
function addToCart(id, opt, qty, note){
  const p = byId(id); if (!p || !p.available) return;
  if (!canOrder()){ toast('المتجر لا يستقبل طلبات الآن'); return; }
  const k = id + '|' + (p.options.length ? opt : '') + '|' + (note || '');
  cart[k] = cart[k] || {id, opt: p.options.length ? opt : null, note: note || '', qty: 0};
  cart[k].qty = Math.min(50, cart[k].qty + qty); save(); renderCart(); renderMenu();
  const b = $('#cartbar'); b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump');
}
const save = () => store.set('cart', cart);

/* ---------- السلة ---------- */
function renderCart(){
  for (const k in cart) if (!byId(cart[k].id)) delete cart[k];
  const t = totals();
  $('#cartbar').hidden = !t.n; $('#cnt').textContent = t.n; $('#cartTotal').textContent = money(t.sub);
  if (!$('#checkout').classList.contains('on')) return;
  const keys = Object.keys(cart);
  if (!keys.length){ closePage(); return; }
  $('#lines').innerHTML = keys.map(k => { const it = cart[k], p = byId(it.id), o = p.options.length ? (p.options[it.opt] || p.options[0]).label : '';
    return '<div class="line"><div class="n">' + esc(p.name) + '<small>' + [o, it.note].filter(Boolean).map(esc).join(' · ') + '</small></div><div class="stepper sm"><button data-dec="' + esc(k) + '" aria-label="نقص">−</button><b>' + it.qty + '</b><button data-inc="' + esc(k) + '" aria-label="زيادة">+</button></div><div class="v">' + money(unit(p, it.opt) * it.qty) + '</div></div>'; }).join('');
  const types = []; if (S.delivery == 1) types.push(['delivery', ICON.bike + 'توصيل']); if (S.pickup == 1) types.push(['pickup', ICON.store + 'استلام من المحل']);
  if (types.length && !types.some(x => x[0] === type)) type = types[0][0];
  $('#typeCard').hidden = types.length < 2;
  $('#typeSeg').innerHTML = types.map(x => '<button class="' + (x[0] === type ? 'on' : '') + '" data-type="' + x[0] + '">' + x[1] + '</button>').join('');
  const del = type === 'delivery'; $('#addrCard').hidden = !del;
  const lb = $('#locBtn'); lb.className = 'loc' + (me.lat != null ? ' set' : '') + (del && !t.ok ? ' bad' : '');
  lb.innerHTML = '<span class="ic">' + ICON.pin + '</span><span class="t">' + (me.lat != null ? (me.area ? esc(me.area) : 'تم تحديد موقع البيت') + '<small>' +
    (t.z ? num(Math.round(t.z.dist * 10) / 10) + ' كم عن المحل' + (t.z.ok ? '' : ' — خارج نطاق التوصيل (حتى ' + num(t.z.max) + ' كم)') : 'الموقع محفوظ') + '</small>' : 'حدّد موقع البيت على الخريطة<small>عشان يوصلك المندوب بدون اتصالات</small>') +
    '</span><span class="go">' + (me.lat != null ? 'تغيير' : 'تحديد') + '</span>';
  $('#preCard').hidden = !isPre(); $('#preTxt').textContent = 'المحل مغلق الآن ويفتح ' + fmt12(S.open_at) + '. متى تبي طلبك؟';
  const pays = String(S.payments || '').split(/[,،]/).map(s => s.trim()).filter(Boolean);
  if (pays.length && !pays.includes(pay)) pay = pays[0];
  $('#payCard').hidden = !pays.length;
  $('#pays').innerHTML = pays.map(x => '<button class="pay radio' + (x === pay ? ' on' : '') + '" data-pay="' + esc(x) + '"><span class="c"></span><span class="l">' + esc(x) + '</span></button>').join('');
  $('#bankBox').innerHTML = /تحويل/.test(pay) && D.banks.length ? '<p class="muted small" style="margin-top:12px">حوّل المبلغ لأحد الحسابات، وأرسل صورة التحويل في محادثة الواتساب.</p>' + D.banks.map(b =>
    '<div class="bank"><div class="bh"><span><b>' + esc(b.bank) + '</b>' + (b.owner_label ? ' · ' + esc(b.owner_label) : '') + '</span><span>' + esc(b.holder) + '</span></div><div class="iban"><code>' + esc(b.iban) + '</code><button class="copy" data-copy="' + esc(b.iban.replace(/\s/g, '')) + '">نسخ</button></div></div>').join('') : '';
  $('#cpCard').hidden = !D.store.has_coupons;
  let fee = del ? (t.need ? 'بعد تحديد الموقع' : !t.ok ? '—' : t.fee ? money(t.fee) : 'مجاني') : null;
  $('#sum').innerHTML = '<div class="r"><span>المجموع</span><span>' + money(t.sub) + '</span></div>' + (t.disc ? '<div class="r disc"><span>خصم ' + esc(coupon.code) + '</span><span>−' + money(t.disc) + '</span></div>' : '') +
    (del ? '<div class="r"><span>التوصيل</span><span>' + fee + '</span></div>' : '') + '<div class="r t"><span>الإجمالي</span><span>' + money(t.total) + '</span></div>';
  let w = '';
  if (!canOrder()) w = accepting() ? 'المحل مغلق ويفتح ' + fmt12(S.open_at) : 'المتجر لا يستقبل طلبات حاليًا';
  else if (+S.min_order > 0 && t.sub < +S.min_order) w = 'الحد الأدنى للطلب ' + money(S.min_order) + ' — باقي ' + money(S.min_order - t.sub);
  else if (del && !t.ok) w = 'موقعك خارج نطاق التوصيل' + (S.pickup == 1 ? '، تقدر تختار الاستلام من المحل' : '');
  $('#err').textContent = w; $('#send').disabled = !!w;
}

/* ---------- الإرسال ---------- */
async function send(){
  const t = totals(), del = type === 'delivery';
  me.name = $('#cName').value.trim(); me.phone = $('#cPhone').value.replace(/\s/g, ''); me.addr = $('#cAddr').value.trim(); store.set('me', me);
  const fail = (m, el) => { $('#err').textContent = m; if (el){ el.focus(); el.scrollIntoView({block:'center', behavior:'smooth'}); } };
  if (del && t.need) return openMap();
  if (del && me.lat == null && !me.addr) return fail('حدّد موقعك على الخريطة أو اكتب العنوان', $('#cAddr'));
  if (isPre() && !$('#cTime').value.trim()) return fail('حدّد وقت الطلب', $('#cTime'));
  if (!me.name) return fail('اكتب اسمك', $('#cName'));
  if ((S.require_phone == 1 || me.phone) && !/^(05\d{8}|\+?9665\d{8})$/.test(me.phone)) return fail('اكتب رقم جوال صحيح يبدأ بـ 05', $('#cPhone'));
  const btn = $('#send'); btn.disabled = true; btn.lastChild.textContent = 'جاري الإرسال…';
  try {
    const r = await fetch('api.php?a=order', {method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({
      items: Object.values(cart).map(it => ({id: it.id, opt: it.opt, qty: it.qty, note: it.note})),
      name: me.name, phone: me.phone, type, address: del ? me.addr : '', lat: del ? me.lat : null, lng: del ? me.lng : null, area: del ? me.area : '',
      preorder_time: isPre() ? $('#cTime').value.trim() : '', payment: pay, coupon: coupon ? coupon.code : '', notes: $('#cNote').value.trim()})});
    const j = await r.json();
    if (!j.ok) throw new Error(j.error || 'تعذّر إرسال الطلب');
    store.set('last', cart); store.set('track', {code: j.code, url: j.track, at: Date.now()});
    cart = {}; coupon = null; save(); $('#cNote').value = ''; $('#cCode').value = '';
    closePage(); renderCart(); renderMenu(); trackBanner();
    $('#dCode').textContent = j.code; $('#dWa').href = j.wa; $('#dTrack').href = j.track; show('#doneSheet');
    setTimeout(() => { location.href = j.wa; }, 500);
  } catch (e){ fail(e.message === 'Failed to fetch' ? 'تأكد من الاتصال بالإنترنت' : e.message); }
  finally { btn.disabled = false; btn.lastChild.textContent = 'إرسال الطلب عبر واتساب'; }
}

/* ---------- متابعة الطلب ---------- */
async function trackBanner(){
  const t = store.get('track', null), el = $('#track-banner');
  if (!t || Date.now() - t.at > 864e5){ el.hidden = true; return; }
  el.hidden = false;
  el.innerHTML = '<a class="tb" href="' + esc(t.url) + '"><span class="ic">' + ICON.bag + '</span><span class="t">طلبك ' + esc(t.code) + '<small>اضغط لمتابعة الحالة</small></span><span class="st" id="tbSt"></span></a>';
  try { const u = new URL(t.url); const r = await fetch('api.php?a=track&c=' + encodeURIComponent(u.searchParams.get('c')) + '&t=' + encodeURIComponent(u.searchParams.get('t'))); const j = await r.json();
    if (j.ok){ $('#tbSt').textContent = j.order.status_label; if (['done', 'cancelled'].includes(j.order.status) && Date.now() - t.at > 36e5) el.hidden = true; } } catch(e){}
}

/* ---------- الخريطة ---------- */
const M = {ready:false, loading:false, kind:null, map:null, c:null, want:null, sat:true, geo:null, area:''};
function loadScript(src){ return new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.async = true; s.onload = ok; s.onerror = no; document.head.appendChild(s); }); }
function mapMsg(t){ const m = $('#mapMsg'); m.hidden = !t; m.innerHTML = t || ''; }
async function initMap(center){
  if (M.ready || M.loading) return; M.loading = true; mapMsg('');
  const timer = setTimeout(() => { if (!M.ready) mapFailed(); }, 15000);
  try {
    if (S.map_key){
      await new Promise((ok, no) => { window.__gm = ok; window.gm_authFailure = () => no(new Error('auth')); loadScript('https://maps.googleapis.com/maps/api/js?key=' + encodeURIComponent(S.map_key) + '&libraries=places&language=ar&region=SA&callback=__gm').catch(no); });
      const g = google.maps; M.kind = 'g';
      M.map = new g.Map($('#map'), {center:{lat:center[0], lng:center[1]}, zoom:17, mapTypeId:'hybrid', disableDefaultUI:true, zoomControl:true, gestureHandling:'greedy', clickableIcons:false, tilt:0});
      M.map.addListener('dragstart', () => $('#pin').classList.add('up'));
      M.map.addListener('idle', () => { $('#pin').classList.remove('up'); const c = M.map.getCenter(); M.c = [c.lat(), c.lng()]; info(); geocode(); });
      M.geo = new g.Geocoder();
      try { const ac = new g.places.Autocomplete($('#mapSearch'), {componentRestrictions:{country:'sa'}, fields:['geometry','name']});
        if (hasShop()) ac.setBounds(new g.Circle({center:{lat:+S.lat, lng:+S.lng}, radius:30000}).getBounds());
        ac.addListener('place_changed', () => { const pl = ac.getPlace(); if (pl.geometry){ M.map.setCenter(pl.geometry.location); M.map.setZoom(17); } });
      } catch(e){ $('#mapSearch').hidden = true; }
    } else {
      $('#mapSearch').hidden = true;
      const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css'; document.head.appendChild(css);
      await loadScript('https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js');
      M.kind = 'l';
      const m = L.map('map', {zoomControl:false, attributionControl:true}).setView(center, 17);
      M.layers = {sat: L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {maxZoom:19, attribution:'Esri'}),
                  road: L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {maxZoom:19, attribution:'© OpenStreetMap'})};
      M.layers.sat.addTo(m); M.map = m;
      m.on('movestart', () => $('#pin').classList.add('up'));
      m.on('moveend', () => { $('#pin').classList.remove('up'); const c = m.getCenter(); M.c = [c.lat, c.lng]; M.area = ''; info(); });
    }
    clearTimeout(timer); M.ready = true; M.loading = false; M.c = center;
    if (M.want){ setCenter(M.want); M.want = null; }
    info();
  } catch(e){ clearTimeout(timer); mapFailed(); }
}
function mapFailed(){ M.loading = false; if (M.ready) return; M.failed = true;
  mapMsg('ما قدرنا نحمّل الخريطة.<br>اضغط زر «موقعي» عشان نرسل موقعك الحالي، أو ارجع واكتب وصف البيت.'); M.c = M.want; info(); }
function setCenter(c){ M.c = c; if (!M.ready) return info(); if (M.kind === 'g') M.map.setCenter({lat:c[0], lng:c[1]}); else M.map.setView(c, Math.max(M.map.getZoom(), 17)); }
let gt;
function geocode(){ if (!M.geo || !M.c) return; clearTimeout(gt); gt = setTimeout(() => {
  M.geo.geocode({location:{lat:M.c[0], lng:M.c[1]}}, (res, st) => {
    if (st !== 'OK' || !res || !res[0]) { M.area = ''; return info(); }
    const comp = res[0].address_components || [], get = t => (comp.find(c => c.types.includes(t)) || {}).long_name || '';
    M.area = [get('sublocality_level_1') || get('neighborhood') || get('sublocality'), get('route')].filter(Boolean).join('، ') || res[0].formatted_address.split(',').slice(0, 2).join('،');
    info(); }); }, 450); }
function info(){
  const el = $('#mapInfo'); if (!M.c){ el.innerHTML = M.failed ? 'استخدم زر «موقعي» لتحديد مكانك' : 'جاري تحميل الخريطة…'; $('#mapOk').disabled = true; return; }
  $('#mapOk').disabled = false;
  const z = zoneFor(M.c[0], M.c[1]); let h = M.area ? '<b>' + esc(M.area) + '</b><br>' : '';
  if (z) h += 'يبعد عن المحل <b>' + num(Math.round(z.dist * 10) / 10) + ' كم</b>' + (z.ok ? ' · التوصيل <b>' + (z.fee ? money(z.fee) : 'مجاني') + '</b>' : ' · <span class="bad">خارج نطاق التوصيل (حتى ' + num(z.max) + ' كم)</span>');
  else h += 'حرّك الخريطة وحط الدبوس على باب بيتك';
  el.innerHTML = h;
}
function myLocation(silent){
  if (!navigator.geolocation){ silent || toast('جهازك ما يدعم تحديد الموقع'); return; }
  $('#myLoc').style.opacity = .5;
  navigator.geolocation.getCurrentPosition(p => { $('#myLoc').style.opacity = 1; const c = [p.coords.latitude, p.coords.longitude]; if (M.ready) setCenter(c); else { M.want = c; M.c = c; info(); } },
    () => { $('#myLoc').style.opacity = 1; silent || toast('فعّل خدمة الموقع في الجوال أو حرّك الخريطة بنفسك'); }, {enableHighAccuracy:true, timeout:12000, maximumAge:30000});
}
function openMap(){
  const shop = hasShop() ? [+S.lat, +S.lng] : [24.7136, 46.6753], c = me.lat != null ? [me.lat, me.lng] : shop;
  $('#mapview').classList.add('on'); history.pushState({v:'map'}, '');
  if (!M.ready){ if (!M.loading){ M.failed = false; initMap(c); } }
  else { if (M.kind === 'l') setTimeout(() => M.map.invalidateSize(), 60); setCenter(c); }
  if (me.lat == null) myLocation(true);
  info();
}
function closeMap(){ $('#mapview').classList.remove('on'); }
function confirmMap(){
  if (!M.c) return;
  me.lat = +M.c[0].toFixed(6); me.lng = +M.c[1].toFixed(6); me.area = M.area || ''; store.set('me', me);
  history.back(); renderCart();
}

/* ---------- التنقل ---------- */
function show(s){ $('#scrim').classList.add('on'); $(s).classList.add('on'); history.pushState({v:'sheet'}, ''); }
function hideSheets(){ $$('.sheet.on').forEach(e => e.classList.remove('on')); $('#scrim').classList.remove('on'); }
function openPage(){ $('#checkout').classList.add('on'); history.pushState({v:'page'}, ''); $('#cName').value = me.name || ''; $('#cPhone').value = me.phone || ''; $('#cAddr').value = me.addr || ''; renderCart(); }
function closePage(){ $('#checkout').classList.remove('on'); }
addEventListener('popstate', () => {
  if ($('#mapview').classList.contains('on')) return closeMap();
  if ($('.sheet.on')) return hideSheets();
  if ($('#checkout').classList.contains('on')) return closePage();
});

/* ---------- الأحداث ---------- */
document.addEventListener('click', e => {
  const t = e.target.closest('[data-quick],[data-open],[data-opt],[data-tab],[data-inc],[data-dec],[data-type],[data-pay],[data-copy],[data-close],[data-back]'); if (!t) return;
  const d = t.dataset;
  if (d.quick){ e.stopPropagation(); const p = byId(d.quick); p.options.length ? openProduct(d.quick) : addToCart(p.id, null, 1, ''); }
  else if (d.open){ openProduct(d.open); }
  else if (d.opt != null){ cur.opt = +d.opt; $$('#pOpts .radio').forEach((b, i) => b.classList.toggle('on', i === cur.opt)); updProduct(); }
  else if (d.tab){ const s = $('#c' + d.tab); s && scrollTo({top: s.getBoundingClientRect().top + scrollY - 62, behavior:'smooth'}); }
  else if (d.inc){ cart[d.inc].qty = Math.min(50, cart[d.inc].qty + 1); save(); renderCart(); renderMenu(); }
  else if (d.dec){ if (--cart[d.dec].qty <= 0) delete cart[d.dec]; save(); renderCart(); renderMenu(); }
  else if (d.type){ type = d.type; renderCart(); }
  else if (d.pay){ pay = d.pay; renderCart(); }
  else if (d.copy){ (navigator.clipboard ? navigator.clipboard.writeText(d.copy) : Promise.reject()).then(() => toast('تم نسخ الآيبان'), () => toast(d.copy)); }
  else if (d.close != null || d.back != null){ history.back(); }
});
$('#scrim').onclick = () => history.back();
$('#pPlus').onclick = () => { cur.qty = Math.min(50, cur.qty + 1); updProduct(); };
$('#pMinus').onclick = () => { if (cur.qty > 1) cur.qty--; updProduct(); };
$('#pAdd').onclick = () => { addToCart(cur.id, cur.opt, cur.qty, $('#pNote').value.trim()); history.back(); };
$('#openCart').onclick = openPage;
$('#send').onclick = send;
$('#locBtn').onclick = openMap;
$('#mapBack').onclick = () => history.back();
$('#mapOk').onclick = confirmMap;
$('#myLoc').onclick = () => myLocation(false);
$('#mapType').onclick = () => { if (!M.ready) return; M.sat = !M.sat;
  if (M.kind === 'g') M.map.setMapTypeId(M.sat ? 'hybrid' : 'roadmap'); else { M.map.removeLayer(M.sat ? M.layers.road : M.layers.sat); (M.sat ? M.layers.sat : M.layers.road).addTo(M.map); } };
$('#srchBtn').onclick = () => { $('#srchBox').hidden = false; $('#q').focus(); };
$('#srchX').onclick = () => { $('#q').value = ''; $('#srchBox').hidden = true; renderMenu(); };
$('#q').oninput = renderMenu;
$('#cpBtn').onclick = async () => {
  const code = $('#cCode').value.trim(); if (!code) return;
  try { const r = await fetch('api.php?a=coupon', {method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({code})}); const j = await r.json();
    if (!j.ok) throw new Error(j.error); coupon = j; toast('تم تطبيق خصم ' + num(j.percent) + '٪'); } catch(e){ coupon = null; toast(e.message || 'الكود غير صحيح'); }
  renderCart();
};
['cName', 'cPhone', 'cAddr'].forEach(id => $('#' + id).addEventListener('change', () => { me.name = $('#cName').value.trim(); me.phone = $('#cPhone').value.trim(); me.addr = $('#cAddr').value.trim(); store.set('me', me); }));

renderFacts(); renderTabs(); renderMenu(); renderCart(); trackBanner();
setInterval(renderFacts, 60000);
}
