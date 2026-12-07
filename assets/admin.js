/* لوحة التحكم */
{
'use strict';
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const I = {
  home:'<path d="M3 11 12 4l9 7v9H3z"/><path d="M9 20v-6h6v6"/>', orders:'<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>',
  menu:'<path d="M4 6h16M4 12h16M4 18h10"/>', coupons:'<path d="M3 8a2 2 0 0 0 0 8v3h18v-3a2 2 0 0 0 0-8V5H3z"/><path d="M10 9l4 6M10 15h.01M14 9h.01"/>',
  banks:'<path d="M3 10 12 4l9 6M5 10v8M9 10v8M15 10v8M19 10v8M3 20h18"/>', settings:'<circle cx="12" cy="12" r="3"/><path d="M19 12a7 7 0 0 0-.1-1.2l2-1.6-2-3.4-2.4 1a7 7 0 0 0-2-1.2L14 3h-4l-.5 2.6a7 7 0 0 0-2 1.2l-2.4-1-2 3.4 2 1.6A7 7 0 0 0 5 12c0 .4 0 .8.1 1.2l-2 1.6 2 3.4 2.4-1a7 7 0 0 0 2 1.2L10 21h4l.5-2.6a7 7 0 0 0 2-1.2l2.4 1 2-3.4-2-1.6c.1-.4.1-.8.1-1.2z"/>',
  users:'<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6 6 0 0 1 3.5 6"/>', log:'<path d="M12 8v4l3 2"/><circle cx="12" cy="12" r="9"/>',
  me:'<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>', store:'<path d="M4 10v10h16V10M3 6l2-3h14l2 3v2a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0V6Z"/>',
  edit:'<path d="M4 20h4L19 9l-4-4L4 16z"/>', del:'<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>', up:'<path d="m6 15 6-6 6 6"/>', down:'<path d="m6 9 6 6 6-6"/>',
  plus:'<path d="M12 5v14M5 12h14"/>', img:'<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-9 9"/>',
  eye:'<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>', eyeoff:'<path d="M3 3l18 18M10.6 6.1A10 10 0 0 1 12 6c6 0 10 6 10 6a17 17 0 0 1-3.2 3.8M6.6 6.6C3.9 8.4 2 12 2 12s4 7 10 7a9.8 9.8 0 0 0 4.9-1.3"/>',
  wa:'<path d="M4 20l1.3-4A8 8 0 1 1 8 19z"/>', map:'<path d="M12 21s7-6.5 7-12a7 7 0 0 0-14 0c0 5.5 7 12 7 12Z"/><circle cx="12" cy="9" r="2.5"/>', phone:'<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/>',
};
const ic = n => '<svg viewBox="0 0 24 24">' + I[n] + '</svg>';
let ME = null, CSRF = '', PERMS = {}, STAT = {}, STORE = {}, VIEW = '', maxSeen = +(localStorage.getItem('adm-max') || 0), pollT = null;
const money = n => (Math.round(+n * 100) / 100).toLocaleString('en-US', {maximumFractionDigits: 2}) + ' ' + (STORE.currency || 'ر.س');
addEventListener('unhandledrejection', e => e.preventDefault());
const dt = s => { if (!s) return '—'; const d = new Date(s.replace(' ', 'T')); return d.toLocaleDateString('ar-SA-u-ca-gregory-nu-latn', {month:'short', day:'numeric'}) + ' ' + d.toLocaleTimeString('ar-SA-u-nu-latn', {hour:'numeric', minute:'2-digit'}); };
const can = p => ME && (ME.role === 'owner' || ME.perms.includes(p));
function toast(t, bad){ const el = $('#toast'); el.textContent = t; el.className = 'toast on' + (bad ? ' bad' : ''); clearTimeout(toast.t); toast.t = setTimeout(() => el.className = 'toast', 2600); }

async function api(a, body, opts = {}){
  const init = {method: body !== undefined ? 'POST' : 'GET', headers: {'X-CSRF': CSRF}, credentials:'same-origin'};
  if (body instanceof FormData) init.body = body; else if (body !== undefined){ init.body = JSON.stringify(body); init.headers['Content-Type'] = 'application/json'; }
  let r, j;
  try { r = await fetch('api.php?a=' + a + (opts.qs || ''), init); j = await r.json(); } catch(e){ throw new Error('تعذّر الاتصال بالسيرفر'); }
  if (r.status === 401 && a !== 'login'){ ME = null; renderLogin(); throw new Error(j.error); }
  if (!j.ok) throw new Error(j.error || 'خطأ غير معروف');
  return j;
}
const run = async (fn, okMsg) => { try { const r = await fn(); if (okMsg) toast(okMsg); return r; } catch(e){ toast(e.message, true); throw e; } };

/* ---------- نافذة ---------- */
function modal(title, body, foot, wide){ $('#mTitle').textContent = title; $('#mBody').innerHTML = body; $('#mFoot').innerHTML = foot || ''; $('.mbox').classList.toggle('wide', !!wide); $('#modal').hidden = false; }
function closeModal(){ $('#modal').hidden = true; $('#mBody').innerHTML = ''; }
$('#mX').onclick = closeModal; $('#modal').addEventListener('click', e => { if (e.target.id === 'modal') closeModal(); });
function confirmBox(msg, yes = 'حذف'){ return new Promise(res => { modal('تأكيد', '<p style="padding-top:14px">' + esc(msg) + '</p>', '<button class="btn gh" id="cN">إلغاء</button><button class="btn" style="background:var(--bad)" id="cY">' + esc(yes) + '</button>');
  $('#cN').onclick = () => { closeModal(); res(false); }; $('#cY').onclick = () => { closeModal(); res(true); }; }); }

/* ---------- دخول ---------- */
function renderLogin(){
  clearInterval(pollT);
  $('#app').innerHTML = '<div class="login"><form id="lf"><h1>تسجيل الدخول</h1><p>لوحة تحكم المتجر</p>' + (location.search.includes('installed') ? '<div class="banner">تم التثبيت. ادخل بالحساب اللي أنشأته.</div>' : '') +
    '<div class="f"><label>اسم الدخول</label><input class="in ltr" name="user" autocomplete="username" required></div><div class="f"><label>كلمة المرور</label><input class="in ltr" type="password" name="pass" autocomplete="current-password" required></div>' +
    '<p class="hint" id="lerr" style="color:var(--bad);margin-top:10px"></p><button class="btn wide" style="margin-top:10px">دخول</button></form></div>';
  $('#lf').onsubmit = async e => { e.preventDefault(); const f = new FormData(e.target);
    try { await api('login', {user: f.get('user'), pass: f.get('pass')}); boot(); } catch(err){ $('#lerr').textContent = err.message; } };
}

/* ---------- الهيكل ---------- */
const NAV = [['home','الرئيسية','',null],['orders','الطلبات','orders'],['menu','المنيو','products'],['coupons','الخصومات','coupons'],['banks','الحسابات البنكية','banks'],['settings','الإعدادات','settings'],['users','المستخدمين','users'],['log','سجل النشاط','users'],['account','حسابي','']];
function shell(){
  const items = NAV.filter(n => !n[2] || can(n[2]));
  const nav = items.map(n => '<a class="nav" href="#' + n[0] + '" data-v="' + n[0] + '">' + ic(n[0] === 'account' ? 'me' : n[0]) + '<span>' + n[1] + '</span>' + (n[0] === 'orders' ? '<span class="pill" id="newPill" hidden></span>' : '') + '</a>').join('');
  $('#app').innerHTML = '<div class="shell"><aside class="side"><div class="brand"><span class="lg">' + (STORE.logo ? '<img src="' + esc(STORE.logo) + '" alt="">' : esc((STORE.name || 'م')[0])) + '</span>' + esc(STORE.name) + '</div>' + nav +
    '<div class="sp"></div><a class="nav" href="./" target="_blank">' + ic('store') + '<span>فتح المتجر</span></a><div class="who"><b>' + esc(ME.name) + '</b>' + (ME.role === 'owner' ? 'المالك' : 'موظف') + '</div></aside>' +
    '<nav class="mtop">' + nav + '<a class="nav" href="./" target="_blank">' + ic('store') + '<span>المتجر</span></a></nav><main class="main" id="main"></main></div>';
}
async function boot(){
  try { const j = await api('me'); ME = j.user; CSRF = j.csrf; PERMS = j.perms; STAT = j.statuses; STORE = j.store; } catch(e){ return renderLogin(); }
  shell(); route(); if (can('orders')){ poll(); pollT = setInterval(poll, 15000); }
}
function route(){
  const v = (location.hash.slice(1) || 'home').split('/')[0];
  const n = NAV.find(x => x[0] === v); const view = n && (!n[2] || can(n[2])) ? v : 'home';
  closeModal(); VIEW = view; $$('.nav').forEach(a => a.classList.toggle('on', a.dataset.v === view));
  const m = $('#main'); if (!m) return; m.innerHTML = '<div class="empty">جاري التحميل…</div>'; scrollTo(0, 0);
  ({home, orders, menu, coupons, banks, settings, users, log, account})[view]().catch(e => { m.innerHTML = '<div class="empty">' + esc(e.message) + '</div>'; });
}
addEventListener('hashchange', () => ME && route());

/* ---------- تنبيه الطلبات ---------- */
function beep(){ try { const c = new (window.AudioContext || window.webkitAudioContext)(); [0, .18, .36].forEach((t, i) => { const o = c.createOscillator(), g = c.createGain(); o.frequency.value = [880, 1175, 1568][i]; o.connect(g); g.connect(c.destination); g.gain.setValueAtTime(.0001, c.currentTime + t); g.gain.exponentialRampToValueAtTime(.25, c.currentTime + t + .02); g.gain.exponentialRampToValueAtTime(.0001, c.currentTime + t + .16); o.start(c.currentTime + t); o.stop(c.currentTime + t + .18); }); } catch(e){} }
async function poll(){
  try { const j = await api('poll');
    $$('#newPill').forEach(p => { p.hidden = !j.new; p.textContent = j.new; });
    document.title = (j.new ? '(' + j.new + ') ' : '') + 'لوحة التحكم — ' + STORE.name;
    if (maxSeen && j.max > maxSeen){ beep(); toast('وصلك طلب جديد'); if (VIEW === 'orders' || VIEW === 'home') route(); }
    maxSeen = j.max; localStorage.setItem('adm-max', maxSeen);
  } catch(e){}
}

/* ---------- الرئيسية ---------- */
async function home(){
  const j = await api('dashboard'); const m = $('#main');
  let h = '<div class="ph"><h1>أهلًا ' + esc(ME.name) + '</h1><a class="btn gh sm" href="./" target="_blank">' + ic('store') + 'فتح المتجر</a></div>';
  if (ME.role === 'owner'){ try { const r = await fetch('data/installed.lock', {cache:'no-store'}); if (r.ok) h += '<div class="banner" style="background:#FDECEA;border-color:#F2C4BE;color:#8A1F14">تنبيه أمني: مجلد data مكشوف على الإنترنت. السيرفر ما يقرأ ملف .htaccess — احمِ المجلد من إعدادات الاستضافة أو تواصل مع الدعم.</div>'; } catch(e){} }
  if (ME.role === 'owner' && !STORE_SETUP_OK) h += '<div class="banner">خطوة مهمة: أضف مفتاح Google Maps من <a href="#settings">الإعدادات ← التوصيل والخريطة</a> عشان تشتغل خرائط قوقل الأصلية للعملاء.</div>';
  h += '<div class="stats">';
  if (can('orders')) h += '<div class="stat hl"><small>طلبات جديدة</small><b>' + j.new + '</b></div><div class="stat"><small>طلبات جارية</small><b>' + j.active + '</b></div>';
  if (can('reports')) h += '<div class="stat"><small>مبيعات اليوم</small><b>' + money(j.today_sales) + '</b></div><div class="stat"><small>طلبات اليوم</small><b>' + j.today_orders + '</b></div><div class="stat"><small>مبيعات الشهر</small><b>' + money(j.month_sales) + '</b></div>';
  h += '</div>';
  if (can('reports')){
    const vals = Object.values(j.days), mx = Math.max(1, ...vals);
    h += '<div class="grid"><div class="card"><h2>المبيعات آخر 14 يوم</h2><div class="bars">' + Object.entries(j.days).map(([d, v]) => '<div class="bc" title="' + d + ' — ' + money(v) + '"><div class="b' + (v ? '' : ' z') + '" style="height:' + Math.max(2, v / mx * 100) + '%"></div><small>' + +d.slice(8) + '</small></div>').join('') + '</div></div>' +
      '<div class="card"><h2>الأكثر طلبًا (30 يوم)</h2>' + (Object.keys(j.top).length ? Object.entries(j.top).map(([n, q]) => '<div class="top-l"><span>' + esc(n) + '</span><b>' + q + '</b></div>').join('') : '<p class="empty">ما فيه طلبات بعد</p>') + '</div></div>';
  }
  if (can('orders')) h += '<div class="card"><h2 style="display:flex;justify-content:space-between">آخر الطلبات <a href="#orders" class="hint">عرض الكل</a></h2>' + orderTable(j.latest || []) + '</div>';
  m.innerHTML = h; bindOrderRows();
}
let STORE_SETUP_OK = true;

/* ---------- الطلبات ---------- */
let OF = {status:'active', q:'', page:1};
function orderTable(rows){
  if (!rows.length) return '<p class="empty">لا توجد طلبات</p>';
  return '<div class="scroll"><table class="tbl stack"><thead><tr><th>الطلب</th><th>العميل</th><th>النوع</th><th>الوقت</th><th>الحالة</th><th class="num">الإجمالي</th></tr></thead><tbody>' + rows.map(o =>
    '<tr class="click" data-order="' + o.id + '"><td><b>' + esc(o.code) + '</b></td><td>' + esc(o.customer_name) + '</td><td class="hide-m">' + (o.type === 'pickup' ? 'استلام' : 'توصيل') + (o.preorder_time ? ' · مسبق' : '') + '</td><td class="hide-m">' + dt(o.created_at) + '</td><td><span class="st ' + o.status + '">' + esc(STAT[o.status]) + '</span></td><td class="num">' + money(o.total) + '</td></tr>').join('') + '</tbody></table></div>';
}
function bindOrderRows(){ $$('[data-order]').forEach(r => r.onclick = () => openOrder(r.dataset.order)); }
async function orders(){
  const j = await api('orders', undefined, {qs: '&status=' + OF.status + '&q=' + encodeURIComponent(OF.q) + '&page=' + OF.page});
  const fl = [['active','الجارية'],['new','جديد'],['preparing','قيد التحضير'],['ready','جاهز'],['out','مع المندوب'],['done','مكتمل'],['cancelled','ملغي'],['','الكل']];
  $('#main').innerHTML = '<div class="ph"><h1>الطلبات</h1><input class="in srch" id="oq" placeholder="بحث برقم الطلب أو الاسم أو الجوال" value="' + esc(OF.q) + '"></div>' +
    '<div class="filters">' + fl.map(f => '<button class="chip' + (OF.status === f[0] ? ' on' : '') + '" data-f="' + f[0] + '">' + f[1] + '</button>').join('') + '</div>' +
    '<div class="card" style="padding:4px 14px">' + orderTable(j.rows) + '</div>' +
    (j.pages > 1 ? '<div class="pager">' + Array.from({length: j.pages}, (_, i) => '<button class="chip' + (i + 1 === OF.page ? ' on' : '') + '" data-pg="' + (i + 1) + '">' + (i + 1) + '</button>').join('') + '</div>' : '');
  bindOrderRows();
  $$('[data-f]').forEach(b => b.onclick = () => { OF.status = b.dataset.f; OF.page = 1; orders(); });
  $$('[data-pg]').forEach(b => b.onclick = () => { OF.page = +b.dataset.pg; orders(); });
  let t; $('#oq').oninput = e => { clearTimeout(t); t = setTimeout(() => { OF.q = e.target.value.trim(); OF.page = 1; orders().then(() => { const i = $('#oq'); i.focus(); i.setSelectionRange(99, 99); }); }, 350); };
}
async function openOrder(id){
  const {order: o} = await run(() => api('order_get', undefined, {qs: '&id=' + id}));
  const ph = (o.phone || '').replace(/^0/, '966').replace(/^\+/, '');
  const flow = o.type === 'pickup' ? ['new','preparing','ready','done','cancelled'] : ['new','preparing','out','done','cancelled'];
  const body = '<div class="od-h" style="padding-top:12px"><div><span class="st ' + o.status + '">' + esc(STAT[o.status]) + '</span><div class="hint" style="margin-top:6px">' + dt(o.created_at) + '</div></div><b style="font-size:20px">' + money(o.total) + '</b></div>' +
    '<dl class="kv"><dt>العميل</dt><dd>' + esc(o.customer_name) + '</dd>' + (o.phone ? '<dt>الجوال</dt><dd class="ltr" style="text-align:right">' + esc(o.phone) + '</dd>' : '') +
    '<dt>الاستلام</dt><dd>' + (o.type === 'pickup' ? 'استلام من المحل' : 'توصيل') + '</dd>' + (o.preorder_time ? '<dt>طلب مسبق</dt><dd>' + esc(o.preorder_time) + '</dd>' : '') +
    (o.area ? '<dt>المنطقة</dt><dd>' + esc(o.area) + '</dd>' : '') + (o.distance != null ? '<dt>المسافة</dt><dd>' + (+o.distance).toFixed(1) + ' كم</dd>' : '') + (o.address ? '<dt>وصف البيت</dt><dd>' + esc(o.address) + '</dd>' : '') +
    '<dt>الدفع</dt><dd>' + esc(o.payment || '—') + '</dd>' + (o.notes ? '<dt>ملاحظات</dt><dd>' + esc(o.notes) + '</dd>' : '') + '</dl>' +
    '<div class="items">' + o.items.map(it => '<div class="it"><span>' + it.qty + ' × ' + esc(it.name) + (it.opt ? ' — ' + esc(it.opt) : '') + (it.note ? '<small>' + esc(it.note) + '</small>' : '') + '</span><b>' + money(it.unit * it.qty) + '</b></div>').join('') + '</div>' +
    '<div style="margin-top:10px"><div class="tot"><span>المجموع</span><span>' + money(o.subtotal) + '</span></div>' + (+o.discount ? '<div class="tot"><span>الخصم ' + esc(o.coupon) + '</span><span>−' + money(o.discount) + '</span></div>' : '') +
    (o.type === 'delivery' ? '<div class="tot"><span>التوصيل</span><span>' + (+o.delivery_fee ? money(o.delivery_fee) : 'مجاني') + '</span></div>' : '') + '<div class="tot g"><span>الإجمالي</span><span>' + money(o.total) + '</span></div></div>' +
    '<div class="acts">' + (o.lat ? '<a class="btn gh sm" target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&destination=' + o.lat + ',' + o.lng + '">' + ic('map') + 'الاتجاهات</a>' : '') +
    (o.phone ? '<a class="btn gh sm" target="_blank" rel="noopener" href="https://wa.me/' + esc(ph) + '">' + ic('wa') + 'واتساب العميل</a><a class="btn gh sm" href="tel:' + esc(o.phone) + '">' + ic('phone') + 'اتصال</a>' : '') + '</div>' +
    '<div class="f"><label>ملاحظة داخلية</label><input class="in" id="sNote" value="' + esc(o.staff_note || '') + '" placeholder="تظهر للموظفين فقط"></div>' +
    '<div class="lbl" style="margin-top:14px">تغيير الحالة</div><div class="stbtns">' + flow.map(s => '<button class="chip' + (s === o.status ? ' on' : '') + '" data-s="' + s + '">' + esc(STAT[s]) + '</button>').join('') + '</div>';
  modal('طلب ' + o.code, body, '', true);
  $$('[data-s]').forEach(b => b.onclick = async () => {
    if (b.dataset.s === 'cancelled' && !(await confirmBox('إلغاء الطلب ' + o.code + '؟', 'إلغاء الطلب'))) return openOrder(id);
    await run(() => api('order_status', {id: o.id, status: b.dataset.s, staff_note: $('#sNote') ? $('#sNote').value : undefined}), 'تم تحديث الحالة');
    closeModal(); route(); });
}

/* ---------- المنيو ---------- */
let CAT = null;
async function menu(){
  CAT = await api('catalog'); const m = $('#main');
  let h = '<div class="ph"><h1>المنيو</h1><button class="btn gh" id="addCat">' + ic('plus') + 'قسم جديد</button><button class="btn br" id="addProd">' + ic('plus') + 'منتج جديد</button></div>';
  if (!CAT.cats.length) h += '<div class="card empty">ابدأ بإضافة قسم (مثال: مشروبات، حلا)</div>';
  h += CAT.cats.map((c, ci) => { const ps = CAT.products.filter(p => p.cat_id == c.id);
    return '<div class="cat"><div class="cat-h"><h3>' + esc(c.name) + ' <span class="hint">(' + ps.length + ')</span></h3>' + (c.active == 1 ? '' : '<span class="off">مخفي</span>') +
      (ci ? '<button class="ib" data-cup="' + ci + '" aria-label="لأعلى">' + ic('up') + '</button>' : '') + '<button class="ib" data-cedit="' + c.id + '" aria-label="تعديل">' + ic('edit') + '</button><button class="ib dn" data-cdel="' + c.id + '" aria-label="حذف">' + ic('del') + '</button></div>' +
      (ps.length ? ps.map((p, pi) => '<div class="pr' + (p.available == 1 && p.active == 1 ? '' : ' dim') + '"><div class="th">' + (p.image ? '<img src="' + esc(p.image) + '" alt="">' : ic('img')) + '</div><div class="n"><b>' + esc(p.name) + (p.badge ? '<span class="tag">' + esc(p.badge) + '</span>' : '') + '</b><small>' + money(p.price) +
        (p.options.length ? ' · ' + p.options.map(o => esc(o.label)).join('، ') : '') + (p.active == 1 ? '' : ' · مخفي') + (p.available == 1 ? '' : ' · نفد') + '</small></div>' +
        (pi ? '<button class="ib" data-pup="' + p.id + '" aria-label="لأعلى">' + ic('up') + '</button>' : '') +
        '<button class="ib" data-avail="' + p.id + '" title="' + (p.available == 1 ? 'متوفر — اضغط لإيقافه' : 'نفد — اضغط لإتاحته') + '">' + ic(p.available == 1 ? 'eye' : 'eyeoff') + '</button><button class="ib" data-pedit="' + p.id + '" aria-label="تعديل">' + ic('edit') + '</button><button class="ib dn" data-pdel="' + p.id + '" aria-label="حذف">' + ic('del') + '</button></div>').join('') : '<p class="empty">لا توجد منتجات في هذا القسم</p>') + '</div>'; }).join('');
  m.innerHTML = h;
  $('#addCat').onclick = () => catForm(); $('#addProd').onclick = () => CAT.cats.length ? prodForm() : toast('أضف قسم أولًا', true);
  m.onclick = async e => { const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if (d.cedit) catForm(CAT.cats.find(c => c.id == d.cedit));
    else if (d.cdel){ const c = CAT.cats.find(c => c.id == d.cdel); if (await confirmBox('حذف قسم «' + c.name + '»؟')) { await run(() => api('cat_delete', {id: c.id}), 'تم الحذف'); menu(); } }
    else if (d.cup){ const ids = CAT.cats.map(c => c.id), i = +d.cup; [ids[i - 1], ids[i]] = [ids[i], ids[i - 1]]; await run(() => api('sort', {table:'categories', ids})); menu(); }
    else if (d.pup){ const p = CAT.products.find(p => p.id == d.pup), ids = CAT.products.filter(x => x.cat_id == p.cat_id).map(x => x.id), i = ids.indexOf(p.id); [ids[i - 1], ids[i]] = [ids[i], ids[i - 1]]; await run(() => api('sort', {table:'products', ids})); menu(); }
    else if (d.avail){ await run(() => api('product_toggle', {id: +d.avail})); menu(); }
    else if (d.pedit) prodForm(CAT.products.find(p => p.id == d.pedit));
    else if (d.pdel){ const p = CAT.products.find(p => p.id == d.pdel); if (await confirmBox('حذف «' + p.name + '» نهائيًا؟')) { await run(() => api('product_delete', {id: p.id}), 'تم الحذف'); menu(); } }
  };
}
function catForm(c){
  modal(c ? 'تعديل القسم' : 'قسم جديد', '<div class="f"><label>اسم القسم</label><input class="in" id="cn" value="' + esc(c ? c.name : '') + '" maxlength="40"></div>' + (c ? '<label class="sw"><input type="checkbox" id="ca"' + (c.active == 1 ? ' checked' : '') + '>ظاهر في المتجر</label>' : ''),
    '<button class="btn gh" onclick="document.getElementById(\'mX\').click()">إلغاء</button><button class="btn" id="cs">حفظ</button>');
  $('#cn').focus();
  $('#cs').onclick = async () => { await run(() => api('cat_save', {id: c ? c.id : 0, name: $('#cn').value, active: c ? $('#ca').checked : 1}), 'تم الحفظ'); closeModal(); menu(); };
}
function prodForm(p){
  p = p || {id:0, cat_id: CAT.cats[0].id, name:'', description:'', price:'', options:[], badge:'', image:'', available:1, active:1};
  const optRow = (o = {label:'', add:0}) => '<div class="orow"><input class="in ol" placeholder="مثال: كبير" value="' + esc(o.label) + '" maxlength="40"><input class="in oa" type="number" step="0.5" placeholder="+ السعر" value="' + esc(o.add) + '"><button class="ib dn orm" aria-label="حذف">' + ic('del') + '</button></div>';
  modal(p.id ? 'تعديل المنتج' : 'منتج جديد',
    '<div class="f"><label>الصورة</label><div class="imgbox"><div class="th" id="pth">' + (p.image ? '<img src="' + esc(p.image) + '" alt="">' : ic('img')) + '</div><div><label class="btn gh sm" style="cursor:pointer">' + ic('img') + 'اختيار صورة<input type="file" id="pimg" accept="image/jpeg,image/png,image/webp" hidden></label>' + (p.image ? ' <button class="btn dn sm" id="prm">إزالة</button>' : '') + '<p class="hint" style="margin-top:6px">مربعة أفضل · تنضغط تلقائيًا</p></div></div></div>' +
    '<div class="f"><label>اسم المنتج</label><input class="in" id="pn" value="' + esc(p.name) + '" maxlength="80"></div>' +
    '<div class="row2"><div class="f"><label>السعر الأساسي</label><input class="in" id="pp" type="number" step="0.5" min="0" value="' + esc(p.price) + '"></div><div class="f"><label>القسم</label><select class="in" id="pc">' + CAT.cats.map(c => '<option value="' + c.id + '"' + (c.id == p.cat_id ? ' selected' : '') + '>' + esc(c.name) + '</option>').join('') + '</select></div></div>' +
    '<div class="f"><label>الوصف</label><textarea class="in" id="pd" maxlength="300" rows="2">' + esc(p.description) + '</textarea></div>' +
    '<div class="f"><label>الأحجام / الخيارات <span class="hint">(العميل لازم يختار واحد، والرقم زيادة على السعر الأساسي)</span></label><div class="opts-ed" id="opts">' + p.options.map(optRow).join('') + '</div><button class="btn gh sm" id="oadd">' + ic('plus') + 'إضافة خيار</button></div>' +
    '<div class="f"><label>شارة <span class="hint">(اختياري — مثال: الأكثر طلبًا، جديد)</span></label><input class="in" id="pb" value="' + esc(p.badge) + '" maxlength="24"></div>' +
    '<label class="sw"><input type="checkbox" id="pav"' + (p.available == 1 ? ' checked' : '') + '>متوفر للطلب</label><label class="sw"><input type="checkbox" id="pac"' + (p.active == 1 ? ' checked' : '') + '>ظاهر في المتجر</label>',
    '<button class="btn gh" onclick="document.getElementById(\'mX\').click()">إلغاء</button><button class="btn" id="psave">حفظ</button>', true);
  let file = null;
  $('#oadd').onclick = () => $('#opts').insertAdjacentHTML('beforeend', optRow());
  $('#opts').onclick = e => { const b = e.target.closest('.orm'); if (b) b.parentElement.remove(); };
  $('#pimg').onchange = e => { file = e.target.files[0]; if (file) $('#pth').innerHTML = '<img src="' + URL.createObjectURL(file) + '" alt="">'; };
  if ($('#prm')) $('#prm').onclick = async () => { await run(() => api('product_image_remove', {id: p.id}), 'تمت إزالة الصورة'); $('#pth').innerHTML = ic('img'); $('#prm').remove(); };
  $('#psave').onclick = async () => {
    const b = $('#psave'); b.disabled = true;
    try {
      const options = $$('#opts .orow').map(r => ({label: r.querySelector('.ol').value.trim(), add: +r.querySelector('.oa').value || 0})).filter(o => o.label);
      const j = await run(() => api('product_save', {id: p.id, cat_id: +$('#pc').value, name: $('#pn').value, price: $('#pp').value, description: $('#pd').value, options, badge: $('#pb').value, available: $('#pav').checked, active: $('#pac').checked}));
      if (file){ const fd = new FormData(); fd.append('id', j.id); fd.append('image', file); await run(() => api('product_image', fd)); }
      toast('تم الحفظ'); closeModal(); menu();
    } catch(e){ b.disabled = false; }
  };
}

/* ---------- الخصومات ---------- */
async function coupons(){
  const j = await api('coupons');
  $('#main').innerHTML = '<div class="ph"><h1>أكواد الخصم</h1><button class="btn br" id="addC">' + ic('plus') + 'كود جديد</button></div><div class="card" style="padding:4px 14px">' +
    (j.rows.length ? '<table class="tbl stack"><thead><tr><th>الكود</th><th>الخصم</th><th>الاستخدام</th><th>ينتهي</th><th>الحالة</th><th></th></tr></thead><tbody>' + j.rows.map(c => '<tr><td><b>' + esc(c.code) + '</b></td><td>' + +c.percent + '٪</td><td class="hide-m">' + c.used + (c.max_uses > 0 ? ' / ' + c.max_uses : '') + '</td><td class="hide-m">' + (c.expires || '—') + '</td><td>' + (c.active == 1 ? 'فعّال' : 'موقوف') + '</td><td style="text-align:left;white-space:nowrap"><button class="ib" data-e="' + c.id + '">' + ic('edit') + '</button><button class="ib dn" data-d="' + c.id + '">' + ic('del') + '</button></td></tr>').join('') + '</tbody></table>' : '<p class="empty">ما فيه أكواد. أضف كود وشاركه مع عملائك.</p>') + '</div>';
  const form = c => { c = c || {id:0, code:'', percent:10, max_uses:0, expires:'', active:1};
    modal(c.id ? 'تعديل الكود' : 'كود جديد', '<div class="row2"><div class="f"><label>الكود</label><input class="in" id="k1" value="' + esc(c.code) + '" maxlength="20"></div><div class="f"><label>نسبة الخصم ٪</label><input class="in" id="k2" type="number" min="1" max="100" value="' + esc(c.percent) + '"></div></div>' +
      '<div class="row2"><div class="f"><label>أقصى عدد استخدام (0 = بلا حد)</label><input class="in" id="k3" type="number" min="0" value="' + esc(c.max_uses) + '"></div><div class="f"><label>ينتهي في (اختياري)</label><input class="in" id="k4" type="date" value="' + esc(c.expires) + '"></div></div><label class="sw"><input type="checkbox" id="k5"' + (c.active == 1 ? ' checked' : '') + '>فعّال</label>',
      '<button class="btn" id="ks">حفظ</button>');
    $('#ks').onclick = async () => { await run(() => api('coupon_save', {id: c.id, code: $('#k1').value, percent: $('#k2').value, max_uses: $('#k3').value, expires: $('#k4').value, active: $('#k5').checked}), 'تم الحفظ'); closeModal(); coupons(); }; };
  $('#addC').onclick = () => form();
  $$('[data-e]').forEach(b => b.onclick = () => form(j.rows.find(c => c.id == b.dataset.e)));
  $$('[data-d]').forEach(b => b.onclick = async () => { if (await confirmBox('حذف الكود؟')) { await run(() => api('coupon_delete', {id: +b.dataset.d}), 'تم الحذف'); coupons(); } });
}

/* ---------- الحسابات البنكية ---------- */
async function banks(){
  const j = await api('banks');
  $('#main').innerHTML = '<div class="ph"><h1>الحسابات البنكية</h1><button class="btn br" id="addB">' + ic('plus') + 'إضافة حساب</button><p class="sub">تظهر للعميل لما يختار «تحويل بنكي»، مع زر نسخ الآيبان. تقدر تضيف حساب المحل وحساب المدير.</p></div><div class="card" style="padding:4px 14px">' +
    (j.rows.length ? '<table class="tbl stack"><thead><tr><th>الحساب</th><th>البنك</th><th>اسم المستفيد</th><th>الآيبان</th><th></th></tr></thead><tbody>' + j.rows.map((b, i) => '<tr><td><b>' + esc(b.owner_label || '—') + '</b>' + (b.active == 1 ? '' : ' <span class="hint">(مخفي)</span>') + '</td><td>' + esc(b.bank) + '</td><td class="hide-m">' + esc(b.holder) + '</td><td><span class="iban-t">' + esc(b.iban.replace(/(.{4})/g, '$1 ').trim()) + '</span></td><td style="text-align:left;white-space:nowrap">' + (i ? '<button class="ib" data-u="' + i + '">' + ic('up') + '</button>' : '') + '<button class="ib" data-e="' + b.id + '">' + ic('edit') + '</button><button class="ib dn" data-d="' + b.id + '">' + ic('del') + '</button></td></tr>').join('') + '</tbody></table>' : '<p class="empty">ما فيه حسابات. أضف حساب عشان يظهر خيار التحويل للعملاء.</p>') + '</div>';
  const form = b => { b = b || {id:0, owner_label:'', bank:'', holder:'', iban:'', active:1};
    modal(b.id ? 'تعديل الحساب' : 'حساب جديد', '<div class="f"><label>نوع الحساب</label><select class="in" id="b0"><option>حساب المحل</option><option>حساب المدير</option><option>حساب آخر</option></select></div>' +
      '<div class="row2"><div class="f"><label>اسم البنك</label><input class="in" id="b1" list="bl" value="' + esc(b.bank) + '"><datalist id="bl"><option>مصرف الراجحي<option>البنك الأهلي السعودي<option>بنك الرياض<option>بنك البلاد<option>مصرف الإنماء<option>البنك العربي الوطني<option>بنك الجزيرة<option>البنك السعودي الفرنسي<option>ساب<option>بنك الاستثمار<option>STC Bank<option>D360</datalist></div>' +
      '<div class="f"><label>اسم المستفيد</label><input class="in" id="b2" value="' + esc(b.holder) + '"></div></div>' +
      '<div class="f"><label>رقم الآيبان</label><input class="in ltr" id="b3" value="' + esc(b.iban) + '" placeholder="SA00 0000 0000 0000 0000 0000" maxlength="34"><p class="hint" id="b3h"></p></div><label class="sw"><input type="checkbox" id="b4"' + (b.active == 1 ? ' checked' : '') + '>يظهر للعملاء</label>',
      '<button class="btn" id="bs">حفظ</button>');
    if (b.owner_label) { const s = $('#b0'); if (![...s.options].some(o => o.text === b.owner_label)) s.add(new Option(b.owner_label)); s.value = b.owner_label; }
    $('#b3').oninput = e => { const v = e.target.value.replace(/\s/g, '').toUpperCase(); $('#b3h').textContent = v.length && !/^SA\d{0,22}$/.test(v) ? 'الآيبان السعودي يبدأ بـ SA وبعده 22 رقم' : v.length === 24 ? 'الطول صحيح' : ''; };
    $('#bs').onclick = async () => { await run(() => api('bank_save', {id: b.id, owner_label: $('#b0').value, bank: $('#b1').value, holder: $('#b2').value, iban: $('#b3').value, active: $('#b4').checked}), 'تم الحفظ'); closeModal(); banks(); }; };
  $('#addB').onclick = () => form();
  $$('[data-e]').forEach(x => x.onclick = () => form(j.rows.find(b => b.id == x.dataset.e)));
  $$('[data-d]').forEach(x => x.onclick = async () => { if (await confirmBox('حذف الحساب البنكي؟')) { await run(() => api('bank_delete', {id: +x.dataset.d}), 'تم الحذف'); banks(); } });
  $$('[data-u]').forEach(x => x.onclick = async () => { const ids = j.rows.map(b => b.id), i = +x.dataset.u; [ids[i - 1], ids[i]] = [ids[i], ids[i - 1]]; await run(() => api('sort', {table:'banks', ids})); banks(); });
}

/* ---------- الإعدادات ---------- */
async function settings(){
  const {settings: s} = await api('settings');
  const v = k => esc(s[k] ?? ''), ck = k => s[k] == 1 ? ' checked' : '';
  const brandImg = (k, label) => '<div class="f"><label>' + label + '</label><div class="imgbox"><div class="th" id="th-' + k + '">' + (s[k] ? '<img src="' + esc(s[k]) + '" alt="">' : ic('img')) + '</div><div><label class="btn gh sm" style="cursor:pointer">اختيار<input type="file" accept="image/jpeg,image/png,image/webp" data-brand="' + k + '" hidden></label> <button class="btn dn sm" data-brm="' + k + '">إزالة</button></div></div></div>';
  $('#main').innerHTML = '<div class="ph"><h1>الإعدادات</h1></div><form id="sf">' +
    '<div class="card"><h2>هوية المتجر</h2><div class="row2"><div class="f"><label>اسم المتجر</label><input class="in" name="name" value="' + v('name') + '"></div><div class="f"><label>وصف قصير</label><input class="in" name="tagline" value="' + v('tagline') + '"></div></div>' +
      '<div class="row2">' + brandImg('logo', 'الشعار (مربع)') + brandImg('cover', 'صورة الغلاف (عرضية)') + '</div>' +
      '<div class="row2"><div class="f"><label>لون المتجر</label><input class="in" type="color" name="accent" value="' + v('accent') + '" style="padding:4px"></div><div class="f"><label>العنوان المختصر</label><input class="in" name="address_text" value="' + v('address_text') + '" placeholder="حائل — حي ..."></div></div>' +
      '<label class="sw"><input type="checkbox" name="show_credit"' + ck('show_credit') + '>إظهار اسم المطوّر أسفل المتجر</label></div>' +
    '<div class="card"><h2>الدوام واستقبال الطلبات</h2><p class="hint">الحالة «مفتوح / مغلق» تتحدث تلقائيًا حسب الوقت.</p>' +
      '<div class="row3"><div class="f"><label>يفتح</label><input class="in" type="time" name="open_at" value="' + v('open_at') + '"></div><div class="f"><label>يقفل</label><input class="in" type="time" name="close_at" value="' + v('close_at') + '"></div><div class="f"><label>بادئة رقم الطلب</label><input class="in ltr" name="order_prefix" value="' + v('order_prefix') + '" maxlength="6"></div></div>' +
      '<div class="row3"><div class="f"><label>واتساب الطلبات</label><input class="in ltr" name="phone" value="' + v('phone') + '"></div><div class="f"><label>الحد الأدنى للطلب</label><input class="in" type="number" min="0" name="min_order" value="' + v('min_order') + '"></div><div class="f"><label>العملة</label><input class="in" name="currency" value="' + v('currency') + '"></div></div>' +
      '<label class="sw"><input type="checkbox" name="accepting"' + ck('accepting') + '>المتجر يستقبل طلبات</label><label class="sw"><input type="checkbox" name="preorder"' + ck('preorder') + '>السماح بالطلب المسبق وقت الإغلاق</label><label class="sw"><input type="checkbox" name="require_phone"' + ck('require_phone') + '>جوال العميل إجباري</label></div>' +
    '<div class="card"><h2>التوصيل والخريطة</h2>' +
      '<label class="sw"><input type="checkbox" name="delivery"' + ck('delivery') + '>يوجد توصيل</label><label class="sw"><input type="checkbox" name="pickup"' + ck('pickup') + '>يوجد استلام من المحل</label>' +
      '<div class="f"><label>مفتاح Google Maps API</label><input class="in ltr" name="map_key" value="' + v('map_key') + '" placeholder="AIza…" autocomplete="off"><p class="hint">مع المفتاح يشوف العميل خرائط قوقل الأصلية (قمر صناعي + بحث عن الأحياء + اسم الحي تلقائيًا). بدونه تشتغل خريطة بديلة مجانية.</p></div>' +
      '<div class="row2"><div class="f"><label>موقع المحل — خط العرض</label><input class="in ltr" name="lat" value="' + v('lat') + '"></div><div class="f"><label>خط الطول</label><input class="in ltr" name="lng" value="' + v('lng') + '"></div></div>' +
      '<button type="button" class="btn gh sm" id="pickShop" style="margin-top:10px">' + ic('map') + 'تحديد موقع المحل على الخريطة</button>' +
      '<div class="f"><label>نطاقات التوصيل (كم:الرسوم)</label><input class="in ltr" name="zones" value="' + v('zones') + '" placeholder="2:0, 5:10, 8:15"><p class="hint">مثال «2:0, 5:10» = لين 2 كم مجاني، لين 5 كم بـ10، وأبعد من كذا ما فيه توصيل. فاضي = رسوم ثابتة.</p></div>' +
      '<div class="row2"><div class="f"><label>رسوم ثابتة (لو ما فيه نطاقات)</label><input class="in" type="number" min="0" name="delivery_fee" value="' + v('delivery_fee') + '"></div><div class="f"><label>توصيل مجاني فوق (0 = لا)</label><input class="in" type="number" min="0" name="free_over" value="' + v('free_over') + '"></div></div></div>' +
    '<div class="card"><h2>الدفع</h2><div class="f"><label>طرق الدفع (افصل بفاصلة)</label><input class="in" name="payments" value="' + v('payments') + '"></div><p class="hint">لو كتبت «تحويل بنكي» تظهر للعميل الحسابات من صفحة <a href="#banks">الحسابات البنكية</a>.</p></div>' +
    '<div class="save-bar"><button class="btn br" style="height:46px;padding:0 28px">حفظ الإعدادات</button></div></form>';
  $('#sf').onsubmit = async e => { e.preventDefault(); const f = e.target, out = {};
    [...f.elements].forEach(el => { if (!el.name) return; out[el.name] = el.type === 'checkbox' ? (el.checked ? 1 : 0) : el.value; });
    await run(() => api('settings_save', {settings: out}), 'تم حفظ الإعدادات'); STORE.name = out.name; STORE.accent = out.accent; STORE_SETUP_OK = !!out.map_key; };
  $$('[data-brand]').forEach(inp => inp.onchange = async () => { const fd = new FormData(); fd.append('kind', inp.dataset.brand); fd.append('image', inp.files[0]);
    const j = await run(() => api('brand_image', fd), 'تم رفع الصورة'); $('#th-' + inp.dataset.brand).innerHTML = '<img src="' + esc(j.path) + '" alt="">'; if (inp.dataset.brand === 'logo') STORE.logo = j.path; });
  $$('[data-brm]').forEach(b => b.onclick = async () => { const fd = new FormData(); fd.append('kind', b.dataset.brm); fd.append('remove', '1'); await run(() => api('brand_image', fd), 'تمت الإزالة'); $('#th-' + b.dataset.brm).innerHTML = ic('img'); });
  $('#pickShop').onclick = () => pickShop($('#sf').map_key.value, $('#sf').lat.value, $('#sf').lng.value);
}
function pickShop(key, lat, lng){
  const c = lat && lng ? {lat: +lat, lng: +lng} : {lat: 24.7136, lng: 46.6753};
  modal('موقع المحل', '<p class="hint" style="padding-top:12px">حرّك الخريطة لين يصير الدبوس على المحل.</p><div id="mapPick"><svg viewBox="0 0 40 52" style="position:absolute;left:50%;top:50%;width:34px;height:44px;margin:-44px 0 0 -17px;z-index:9;pointer-events:none;fill:#1C1814;stroke:#fff;stroke-width:2"><path d="M20 51S38 31 38 19A18 18 0 0 0 2 19c0 12 18 32 18 32Z"/></svg></div><p class="hint" id="pc" style="margin-top:8px"></p>', '<button class="btn" id="pOk">اعتماد الموقع</button>', true);
  let cur = [c.lat, c.lng]; const show = () => $('#pc') && ($('#pc').textContent = cur[0].toFixed(6) + ', ' + cur[1].toFixed(6)); show();
  const load = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; document.head.appendChild(s); });
  (async () => { try {
    if (key){ if (!window.google){ await new Promise((ok, no) => { window.__gma = ok; load('https://maps.googleapis.com/maps/api/js?key=' + encodeURIComponent(key) + '&language=ar&region=SA&callback=__gma').catch(no); }); }
      const m = new google.maps.Map($('#mapPick'), {center: c, zoom: 17, mapTypeId:'hybrid', disableDefaultUI:true, zoomControl:true, gestureHandling:'greedy'});
      m.addListener('idle', () => { const x = m.getCenter(); cur = [x.lat(), x.lng()]; show(); });
    } else {
      if (!window.L){ const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css'; document.head.appendChild(l); await load('https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js'); }
      const m = L.map('mapPick').setView([c.lat, c.lng], 17); L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {maxZoom:19, attribution:'Esri'}).addTo(m);
      m.on('moveend', () => { const x = m.getCenter(); cur = [x.lat, x.lng]; show(); });
    } } catch(e){ $('#mapPick').innerHTML = '<p class="empty">تعذّر تحميل الخريطة — تأكد من المفتاح أو اكتب الإحداثيات يدويًا.</p>'; } })();
  $('#pOk').onclick = () => { const f = $('#sf'); closeModal(); f.lat.value = cur[0].toFixed(6); f.lng.value = cur[1].toFixed(6); toast('تم — اضغط «حفظ الإعدادات»'); };
}

/* ---------- المستخدمين ---------- */
async function users(){
  const j = await api('users');
  $('#main').innerHTML = '<div class="ph"><h1>المستخدمين والصلاحيات</h1><button class="btn br" id="addU">' + ic('plus') + 'مستخدم جديد</button><p class="sub">كل موظف يدخل بحسابه، وتحدد له وش يقدر يشوف ويعدّل. كل عملية تنحفظ في سجل النشاط.</p></div><div class="card" style="padding:4px 14px">' +
    '<table class="tbl stack"><thead><tr><th>الاسم</th><th>اسم الدخول</th><th>الصلاحيات</th><th>آخر دخول</th><th></th></tr></thead><tbody>' + j.rows.map(u => '<tr><td><b>' + esc(u.name) + '</b> <span class="role ' + u.role + '">' + (u.role === 'owner' ? 'المالك' : 'موظف') + '</span>' + (u.active == 1 ? '' : ' <span class="hint">(موقوف)</span>') + '</td><td class="ltr hide-m">' + esc(u.username) + '</td><td class="hide-m hint">' + (u.role === 'owner' ? 'كل الصلاحيات' : u.perms.map(p => PERMS[p] ? PERMS[p].split(' ')[0] : p).join('، ') || 'بدون') + '</td><td class="hide-m">' + dt(u.last_login) + '</td><td style="text-align:left;white-space:nowrap"><button class="ib" data-e="' + u.id + '">' + ic('edit') + '</button>' + (u.role === 'owner' ? '' : '<button class="ib dn" data-d="' + u.id + '">' + ic('del') + '</button>') + '</td></tr>').join('') + '</tbody></table></div>';
  const form = u => { const isNew = !u; u = u || {id:0, name:'', username:'', perms:['orders'], active:1, role:'staff'}; const owner = u.role === 'owner';
    modal(isNew ? 'مستخدم جديد' : 'تعديل ' + u.name, '<div class="row2"><div class="f"><label>الاسم</label><input class="in" id="u1" value="' + esc(u.name) + '"></div><div class="f"><label>اسم الدخول (إنجليزي)</label><input class="in ltr" id="u2" value="' + esc(u.username) + '"></div></div>' +
      '<div class="f"><label>' + (isNew ? 'كلمة المرور' : 'كلمة مرور جديدة <span class="hint">(اتركها فاضية لو ما تبي تغيّرها)</span>') + '</label><input class="in ltr" id="u3" type="password" autocomplete="new-password" minlength="8"></div>' +
      (owner ? '<p class="hint" style="margin-top:12px">حساب المالك له كل الصلاحيات دائمًا.</p>' : '<div class="f"><label>الصلاحيات</label><div class="perm-grid">' + Object.entries(PERMS).map(([k, l]) => '<label class="chk"><input type="checkbox" value="' + k + '"' + (u.perms.includes(k) ? ' checked' : '') + '>' + esc(l) + '</label>').join('') + '</div></div><label class="sw"><input type="checkbox" id="u4"' + (u.active == 1 ? ' checked' : '') + '>الحساب مفعّل</label>'),
      '<button class="btn" id="us">حفظ</button>');
    $('#us').onclick = async () => { await run(() => api('user_save', {id: u.id, name: $('#u1').value, username: $('#u2').value, password: $('#u3').value, perms: $$('.perm-grid input:checked').map(i => i.value), active: owner ? 1 : $('#u4').checked}), 'تم الحفظ'); closeModal(); users(); }; };
  $('#addU').onclick = () => form();
  $$('[data-e]').forEach(b => b.onclick = () => form(j.rows.find(u => u.id == b.dataset.e)));
  $$('[data-d]').forEach(b => b.onclick = async () => { if (await confirmBox('حذف المستخدم؟')) { await run(() => api('user_delete', {id: +b.dataset.d}), 'تم الحذف'); users(); } });
}
async function log(){
  const j = await api('log');
  $('#main').innerHTML = '<div class="ph"><h1>سجل النشاط</h1><p class="sub">آخر 200 عملية في لوحة التحكم.</p></div><div class="card" style="padding:4px 14px">' + (j.rows.length ? '<table class="tbl"><tbody>' + j.rows.map(r => '<tr><td style="white-space:nowrap" class="hint">' + dt(r.created_at) + '</td><td><b>' + esc(r.user_name) + '</b></td><td>' + esc(r.action) + (r.detail ? ' <span class="hint">— ' + esc(r.detail) + '</span>' : '') + '</td></tr>').join('') + '</tbody></table>' : '<p class="empty">لا يوجد نشاط</p>') + '</div>';
}
async function account(){
  $('#main').innerHTML = '<div class="ph"><h1>حسابي</h1></div><div class="grid"><div class="card"><h2>' + esc(ME.name) + '</h2><p class="hint">' + esc(ME.username) + ' · ' + (ME.role === 'owner' ? 'المالك' : 'موظف') + '</p><button class="btn dn" id="lo" style="margin-top:14px">تسجيل الخروج</button></div>' +
    '<form class="card" id="pf"><h2>تغيير كلمة المرور</h2><div class="f"><label>الحالية</label><input class="in ltr" type="password" name="old" autocomplete="current-password" required></div><div class="f"><label>الجديدة (8 أحرف أو أكثر)</label><input class="in ltr" type="password" name="new" autocomplete="new-password" minlength="8" required></div><button class="btn" style="margin-top:14px">تحديث</button></form></div>';
  $('#lo').onclick = async () => { await api('logout', {}); ME = null; location.hash = ''; renderLogin(); };
  $('#pf').onsubmit = async e => { e.preventDefault(); const f = new FormData(e.target); await run(() => api('password', {old: f.get('old'), new: f.get('new')}), 'تم تغيير كلمة المرور'); e.target.reset(); };
}

boot();
api('store').then(j => { STORE_SETUP_OK = !!j.store.map_key; }).catch(() => {});
}
