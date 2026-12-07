<?php
require __DIR__ . '/inc/bootstrap.php';
if (!installed()) fail('المتجر غير مثبت', 503);
$a = $_GET['a'] ?? '';
$post = $_SERVER['REQUEST_METHOD'] === 'POST';
$B = body();

/* =========================== عام =========================== */
switch ($a) {
case 'store': json_out(['ok'=>true] + public_store());

case 'coupon':
  throttle('cp:' . ip(), 20, 600);
  $c = find_coupon((string)($B['code'] ?? ''));
  $c ? json_out(['ok'=>true, 'code'=>$c['code'], 'percent'=>(float)$c['percent']]) : fail('الكود غير صحيح أو منتهي');

case 'track':
  $o = q('SELECT code,status,type,total,created_at,updated_at FROM orders WHERE code=? AND token=?', [$_GET['c'] ?? '', $_GET['t'] ?? ''])->fetch();
  $o ? json_out(['ok'=>true, 'order'=>$o + ['status_label'=>STATUSES[$o['status']] ?? $o['status']]]) : fail('الطلب غير موجود', 404);

case 'order':
  if (!$post) fail('طريقة غير صحيحة', 405);
  throttle('or:' . ip(), 6, 600);
  json_out(create_order($B));

case 'login':
  if (!$post) fail('طريقة غير صحيحة', 405);
  throttle('lg:' . ip(), 8, 900);
  $u = q('SELECT * FROM users WHERE username=? AND active=1', [trim((string)($B['user'] ?? ''))])->fetch();
  if (!$u || !password_verify((string)($B['pass'] ?? ''), $u['pass'])) fail('اسم الدخول أو كلمة المرور غير صحيحة', 401);
  session_regenerate_id(true); $_SESSION['uid'] = $u['id']; unset($_SESSION['csrf']);
  q('UPDATE users SET last_login=? WHERE id=?', [now(), $u['id']]);
  logit('تسجيل دخول');
  json_out(['ok'=>true]);
}

/* =========================== لوحة التحكم =========================== */
$u = need();
if ($post) check_csrf();

switch ($a) {
case 'me':
  json_out(['ok'=>true, 'user'=>$u, 'csrf'=>csrf(), 'perms'=>PERMS, 'statuses'=>STATUSES, 'store'=>['name'=>setting('name'), 'currency'=>setting('currency'), 'accent'=>setting('accent'), 'logo'=>setting('logo')]]);

case 'logout': logit('تسجيل خروج'); session_destroy(); json_out(['ok'=>true]);

case 'password':
  $row = q('SELECT pass FROM users WHERE id=?', [$u['id']])->fetch();
  if (!password_verify((string)($B['old'] ?? ''), $row['pass'])) fail('كلمة المرور الحالية غير صحيحة');
  if (mb_strlen((string)($B['new'] ?? '')) < 8) fail('كلمة المرور الجديدة 8 أحرف على الأقل');
  q('UPDATE users SET pass=? WHERE id=?', [password_hash($B['new'], PASSWORD_DEFAULT), $u['id']]); logit('تغيير كلمة المرور');
  json_out(['ok'=>true]);

/* ---------- الرئيسية ---------- */
case 'dashboard':
  $today = date('Y-m-d');
  $r = ['new'=>0, 'active'=>0];
  if (can('orders')) {
    $r['new'] = (int)q("SELECT COUNT(*) FROM orders WHERE status='new'")->fetchColumn();
    $r['active'] = (int)q("SELECT COUNT(*) FROM orders WHERE status IN ('new','preparing','ready','out')")->fetchColumn();
    $r['latest'] = q("SELECT id,code,customer_name,type,total,status,created_at FROM orders ORDER BY id DESC LIMIT 6")->fetchAll();
  }
  if (can('reports')) {
    $t = q("SELECT COUNT(*) n, COALESCE(SUM(total),0) s FROM orders WHERE status!='cancelled' AND substr(created_at,1,10)=?", [$today])->fetch();
    $r['today_orders'] = (int)$t['n']; $r['today_sales'] = (float)$t['s'];
    $m = q("SELECT COUNT(*) n, COALESCE(SUM(total),0) s FROM orders WHERE status!='cancelled' AND substr(created_at,1,7)=?", [date('Y-m')])->fetch();
    $r['month_orders'] = (int)$m['n']; $r['month_sales'] = (float)$m['s'];
    $days = [];
    for ($i = 13; $i >= 0; $i--) { $d = date('Y-m-d', strtotime("-$i day")); $days[$d] = 0; }
    foreach (q("SELECT substr(created_at,1,10) d, SUM(total) s FROM orders WHERE status!='cancelled' AND created_at>=? GROUP BY d", [array_key_first($days)])->fetchAll() as $x) $days[$x['d']] = (float)$x['s'];
    $r['days'] = $days;
    $top = [];
    foreach (q("SELECT items FROM orders WHERE status!='cancelled' AND created_at>=?", [date('Y-m-d', strtotime('-30 day'))])->fetchAll() as $o)
      foreach (json_decode($o['items'], true) ?: [] as $it) { $top[$it['name']] = ($top[$it['name']] ?? 0) + $it['qty']; }
    arsort($top); $r['top'] = array_slice($top, 0, 6, true);
  }
  json_out(['ok'=>true] + $r);

/* ---------- الطلبات ---------- */
case 'orders':
  need('orders');
  $w = []; $p = [];
  $st = $_GET['status'] ?? '';
  if ($st === 'active') $w[] = "status IN ('new','preparing','ready','out')"; elseif (isset(STATUSES[$st])) { $w[] = 'status=?'; $p[] = $st; }
  if ($s = trim($_GET['q'] ?? '')) { $w[] = '(code LIKE ? OR customer_name LIKE ? OR phone LIKE ?)'; array_push($p, "%$s%", "%$s%", "%$s%"); }
  $page = max(1, (int)($_GET['page'] ?? 1));
  $sql = 'FROM orders' . ($w ? ' WHERE ' . implode(' AND ', $w) : '');
  $total = (int)q("SELECT COUNT(*) $sql", $p)->fetchColumn();
  $rows = q("SELECT id,code,customer_name,phone,type,total,payment,status,created_at,preorder_time $sql ORDER BY id DESC LIMIT 30 OFFSET " . (($page - 1) * 30), $p)->fetchAll();
  json_out(['ok'=>true, 'rows'=>$rows, 'total'=>$total, 'pages'=>max(1, (int)ceil($total / 30)), 'max'=>(int)q('SELECT COALESCE(MAX(id),0) FROM orders')->fetchColumn()]);

case 'order_get':
  need('orders');
  $o = q('SELECT * FROM orders WHERE id=?', [(int)($_GET['id'] ?? 0)])->fetch() ?: fail('غير موجود', 404);
  $o['items'] = json_decode($o['items'], true);
  json_out(['ok'=>true, 'order'=>$o]);

case 'order_status':
  need('orders');
  $id = (int)($B['id'] ?? 0); $st = (string)($B['status'] ?? '');
  if (!isset(STATUSES[$st])) fail('حالة غير صحيحة');
  $o = q('SELECT code FROM orders WHERE id=?', [$id])->fetch() ?: fail('غير موجود', 404);
  q('UPDATE orders SET status=?, staff_note=COALESCE(?,staff_note), updated_at=? WHERE id=?', [$st, isset($B['staff_note']) ? mb_substr((string)$B['staff_note'], 0, 500) : null, now(), $id]);
  logit('تحديث طلب', $o['code'] . ' ← ' . STATUSES[$st]);
  json_out(['ok'=>true]);

case 'poll':
  need('orders');
  json_out(['ok'=>true, 'max'=>(int)q('SELECT COALESCE(MAX(id),0) FROM orders')->fetchColumn(), 'new'=>(int)q("SELECT COUNT(*) FROM orders WHERE status='new'")->fetchColumn()]);

/* ---------- المنتجات والأقسام ---------- */
case 'catalog':
  need('products');
  $cats = q('SELECT c.*, (SELECT COUNT(*) FROM products p WHERE p.cat_id=c.id) n FROM categories c ORDER BY sort,id')->fetchAll();
  $prods = q('SELECT * FROM products ORDER BY sort,id')->fetchAll();
  foreach ($prods as &$p) $p['options'] = json_decode($p['options'] ?: '[]', true) ?: [];
  json_out(['ok'=>true, 'cats'=>$cats, 'products'=>$prods]);

case 'cat_save':
  need('products');
  $name = trim((string)($B['name'] ?? '')); if ($name === '') fail('اكتب اسم القسم');
  if (!empty($B['id'])) { q('UPDATE categories SET name=?, active=? WHERE id=?', [$name, empty($B['active']) ? 0 : 1, (int)$B['id']]); logit('تعديل قسم', $name); }
  else { q('INSERT INTO categories(name,sort) VALUES(?,(SELECT COALESCE(MAX(sort),0)+1 FROM categories))', [$name]); logit('إضافة قسم', $name); }
  json_out(['ok'=>true]);

case 'cat_delete':
  need('products');
  $id = (int)($B['id'] ?? 0);
  if ((int)q('SELECT COUNT(*) FROM products WHERE cat_id=?', [$id])->fetchColumn()) fail('القسم فيه منتجات — انقلها أو احذفها أولًا');
  $n = q('SELECT name FROM categories WHERE id=?', [$id])->fetchColumn();
  q('DELETE FROM categories WHERE id=?', [$id]); logit('حذف قسم', (string)$n);
  json_out(['ok'=>true]);

case 'sort':
  $t = ($B['table'] ?? '') === 'categories' ? 'categories' : (($B['table'] ?? '') === 'banks' ? 'bank_accounts' : 'products');
  need($t === 'bank_accounts' ? 'banks' : 'products');
  db()->beginTransaction();
  foreach (array_values((array)($B['ids'] ?? [])) as $i => $id) q("UPDATE $t SET sort=? WHERE id=?", [$i, (int)$id]);
  db()->commit();
  json_out(['ok'=>true]);

case 'product_save':
  need('products');
  $name = trim((string)($B['name'] ?? '')); $cat = (int)($B['cat_id'] ?? 0); $price = (float)($B['price'] ?? 0);
  if ($name === '') fail('اكتب اسم المنتج');
  if (!q('SELECT 1 FROM categories WHERE id=?', [$cat])->fetch()) fail('اختر القسم');
  if ($price < 0) fail('السعر غير صحيح');
  $opts = [];
  foreach ((array)($B['options'] ?? []) as $o) { $l = trim((string)($o['label'] ?? '')); if ($l !== '') $opts[] = ['label'=>mb_substr($l, 0, 40), 'add'=>round((float)($o['add'] ?? 0), 2)]; }
  $v = [$cat, mb_substr($name, 0, 80), mb_substr(trim((string)($B['description'] ?? '')), 0, 300), $price, json_encode($opts, JSON_UNESCAPED_UNICODE), mb_substr(trim((string)($B['badge'] ?? '')), 0, 24), empty($B['available']) ? 0 : 1, isset($B['active']) && !$B['active'] ? 0 : 1];
  if (!empty($B['id'])) { q('UPDATE products SET cat_id=?,name=?,description=?,price=?,options=?,badge=?,available=?,active=? WHERE id=?', [...$v, (int)$B['id']]); $id = (int)$B['id']; logit('تعديل منتج', $name); }
  else { q('INSERT INTO products(cat_id,name,description,price,options,badge,available,active,sort,created_at) VALUES(?,?,?,?,?,?,?,?,(SELECT COALESCE(MAX(sort),0)+1 FROM products),?)', [...$v, now()]); $id = (int)db()->lastInsertId(); logit('إضافة منتج', $name); }
  json_out(['ok'=>true, 'id'=>$id]);

case 'product_toggle':
  need('products');
  q('UPDATE products SET available=1-available WHERE id=?', [(int)($B['id'] ?? 0)]);
  $p = q('SELECT name,available FROM products WHERE id=?', [(int)($B['id'] ?? 0)])->fetch();
  if ($p) logit($p['available'] ? 'إتاحة منتج' : 'إيقاف منتج', $p['name']);
  json_out(['ok'=>true]);

case 'product_image':
  need('products');
  $id = (int)($_POST['id'] ?? 0);
  $old = q('SELECT image FROM products WHERE id=?', [$id])->fetchColumn(); if ($old === false) fail('غير موجود', 404);
  $path = save_image('image', 1000); drop_image($old);
  q('UPDATE products SET image=? WHERE id=?', [$path, $id]); logit('صورة منتج', (string)$id);
  json_out(['ok'=>true, 'image'=>$path]);

case 'product_image_remove':
  need('products');
  $id = (int)($B['id'] ?? 0); drop_image(q('SELECT image FROM products WHERE id=?', [$id])->fetchColumn() ?: null);
  q("UPDATE products SET image='' WHERE id=?", [$id]); json_out(['ok'=>true]);

case 'product_delete':
  need('products');
  $p = q('SELECT name,image FROM products WHERE id=?', [(int)($B['id'] ?? 0)])->fetch() ?: fail('غير موجود', 404);
  drop_image($p['image']); q('DELETE FROM products WHERE id=?', [(int)$B['id']]); logit('حذف منتج', $p['name']);
  json_out(['ok'=>true]);

/* ---------- الكوبونات ---------- */
case 'coupons': need('coupons'); json_out(['ok'=>true, 'rows'=>q('SELECT * FROM coupons ORDER BY id DESC')->fetchAll()]);
case 'coupon_save':
  need('coupons');
  $code = trim((string)($B['code'] ?? '')); $pc = (float)($B['percent'] ?? 0);
  if (!preg_match('/^[\p{L}\p{N}_-]{2,20}$/u', $code)) fail('الكود حروف وأرقام بدون مسافات');
  if ($pc <= 0 || $pc > 100) fail('النسبة بين 1 و100');
  $exp = trim((string)($B['expires'] ?? '')); if ($exp && !preg_match('/^\d{4}-\d{2}-\d{2}$/', $exp)) fail('تاريخ الانتهاء غير صحيح');
  $dup = q('SELECT id FROM coupons WHERE code=?', [$code])->fetchColumn(); if ($dup && $dup != ($B['id'] ?? 0)) fail('الكود موجود مسبقًا');
  $v = [$code, $pc, max(0, (int)($B['max_uses'] ?? 0)), $exp, empty($B['active']) ? 0 : 1];
  if (!empty($B['id'])) q('UPDATE coupons SET code=?,percent=?,max_uses=?,expires=?,active=? WHERE id=?', [...$v, (int)$B['id']]); else q('INSERT INTO coupons(code,percent,max_uses,expires,active) VALUES(?,?,?,?,?)', $v);
  logit('حفظ كوبون', $code); json_out(['ok'=>true]);
case 'coupon_delete':
  need('coupons'); q('DELETE FROM coupons WHERE id=?', [(int)($B['id'] ?? 0)]); logit('حذف كوبون', (string)($B['id'] ?? '')); json_out(['ok'=>true]);

/* ---------- الحسابات البنكية ---------- */
case 'banks': need('banks'); json_out(['ok'=>true, 'rows'=>q('SELECT * FROM bank_accounts ORDER BY sort,id')->fetchAll()]);
case 'bank_save':
  need('banks');
  $iban = strtoupper(preg_replace('/\s+/', '', (string)($B['iban'] ?? '')));
  if (!valid_iban($iban)) fail('رقم الآيبان غير صحيح — لازم يبدأ بـ SA وبعده 22 رقم');
  $v = [mb_substr(trim((string)($B['owner_label'] ?? '')), 0, 40), mb_substr(trim((string)($B['bank'] ?? '')), 0, 60), mb_substr(trim((string)($B['holder'] ?? '')), 0, 80), $iban, empty($B['active']) ? 0 : 1];
  if (!empty($B['id'])) q('UPDATE bank_accounts SET owner_label=?,bank=?,holder=?,iban=?,active=? WHERE id=?', [...$v, (int)$B['id']]);
  else q('INSERT INTO bank_accounts(owner_label,bank,holder,iban,active,sort) VALUES(?,?,?,?,?,(SELECT COALESCE(MAX(sort),0)+1 FROM bank_accounts))', $v);
  logit('حفظ حساب بنكي', $v[1] . ' ' . substr($iban, -4)); json_out(['ok'=>true]);
case 'bank_delete':
  need('banks'); q('DELETE FROM bank_accounts WHERE id=?', [(int)($B['id'] ?? 0)]); logit('حذف حساب بنكي'); json_out(['ok'=>true]);

/* ---------- الإعدادات ---------- */
case 'settings': need('settings'); json_out(['ok'=>true, 'settings'=>settings()]);
case 'settings_save':
  need('settings');
  $allowed = ['name','tagline','phone','currency','accent','open_at','close_at','accepting','preorder','delivery','pickup','delivery_fee','zones','free_over','min_order','lat','lng','map_key','payments','require_phone','show_credit','order_prefix','address_text'];
  $in = (array)($B['settings'] ?? []);
  if (isset($in['phone'])) { $in['phone'] = wa_number((string)$in['phone']); if (!preg_match('/^9665\d{8}$/', $in['phone'])) fail('رقم الواتساب غير صحيح'); }
  if (isset($in['accent']) && !preg_match('/^#[0-9a-fA-F]{6}$/', (string)$in['accent'])) fail('اللون غير صحيح');
  foreach (['open_at','close_at'] as $k) if (isset($in[$k]) && $in[$k] !== '' && to_min((string)$in[$k]) === null) fail('الوقت غير صحيح');
  foreach (['lat','lng'] as $k) if (isset($in[$k]) && $in[$k] !== '' && !is_numeric($in[$k])) fail('الإحداثيات غير صحيحة');
  if (isset($in['name']) && trim((string)$in['name']) === '') fail('اسم المتجر مطلوب');
  foreach ($in as $k => $v) if (in_array($k, $allowed, true)) set_setting($k, is_bool($v) ? (int)$v : mb_substr(trim((string)$v), 0, 600));
  logit('تعديل الإعدادات', implode('، ', array_intersect(array_keys($in), $allowed)));
  json_out(['ok'=>true]);
case 'brand_image':
  need('settings');
  $kind = ($_POST['kind'] ?? '') === 'cover' ? 'cover' : 'logo';
  if (!empty($_POST['remove'])) { drop_image(setting($kind)); set_setting($kind, ''); json_out(['ok'=>true, 'path'=>'']); }
  $path = save_image('image', $kind === 'cover' ? 1600 : 400); drop_image(setting($kind)); set_setting($kind, $path);
  logit($kind === 'cover' ? 'تغيير الغلاف' : 'تغيير الشعار');
  json_out(['ok'=>true, 'path'=>$path]);

/* ---------- المستخدمين ---------- */
case 'users': need('users'); json_out(['ok'=>true, 'rows'=>array_map(fn($r) => ['perms'=>json_decode($r['perms'] ?: '[]', true)] + $r, q('SELECT id,name,username,role,perms,active,created_at,last_login FROM users ORDER BY id')->fetchAll())]);
case 'user_save':
  need('users');
  $id = (int)($B['id'] ?? 0); $name = trim((string)($B['name'] ?? '')); $un = trim((string)($B['username'] ?? '')); $pw = (string)($B['password'] ?? '');
  if ($name === '' || !preg_match('/^[A-Za-z0-9_.]{3,30}$/', $un)) fail('الاسم واسم الدخول (إنجليزي 3 أحرف+) مطلوبين');
  $dup = q('SELECT id FROM users WHERE username=?', [$un])->fetchColumn(); if ($dup && $dup != $id) fail('اسم الدخول مستخدم');
  $perms = array_values(array_intersect((array)($B['perms'] ?? []), array_keys(PERMS)));
  $active = empty($B['active']) ? 0 : 1;
  if ($id) {
    $t = q('SELECT role FROM users WHERE id=?', [$id])->fetch() ?: fail('غير موجود', 404);
    if ($t['role'] === 'owner' && $u['role'] !== 'owner') fail('ما تقدر تعدّل حساب المالك');
    if ($t['role'] === 'owner') { $active = 1; $perms = array_keys(PERMS); }
    if ($id === (int)$u['id']) $active = 1;
    if (!in_array('users', $perms, true) && $id === (int)$u['id'] && $u['role'] !== 'owner') fail('ما تقدر تشيل صلاحية المستخدمين عن نفسك');
    q('UPDATE users SET name=?,username=?,perms=?,active=? WHERE id=?', [$name, $un, json_encode($perms), $active, $id]);
    if ($pw !== '') { if (mb_strlen($pw) < 8) fail('كلمة المرور 8 أحرف على الأقل'); q('UPDATE users SET pass=? WHERE id=?', [password_hash($pw, PASSWORD_DEFAULT), $id]); }
    logit('تعديل مستخدم', $un);
  } else {
    if (mb_strlen($pw) < 8) fail('كلمة المرور 8 أحرف على الأقل');
    q('INSERT INTO users(name,username,pass,role,perms,active,created_at) VALUES(?,?,?,?,?,?,?)', [$name, $un, password_hash($pw, PASSWORD_DEFAULT), 'staff', json_encode($perms), $active, now()]);
    logit('إضافة مستخدم', $un);
  }
  json_out(['ok'=>true]);
case 'user_delete':
  need('users');
  $id = (int)($B['id'] ?? 0); $t = q('SELECT role,username FROM users WHERE id=?', [$id])->fetch() ?: fail('غير موجود', 404);
  if ($t['role'] === 'owner') fail('ما ينحذف حساب المالك'); if ($id === (int)$u['id']) fail('ما تقدر تحذف نفسك');
  q('DELETE FROM users WHERE id=?', [$id]); logit('حذف مستخدم', $t['username']); json_out(['ok'=>true]);
case 'log':
  need('users');
  json_out(['ok'=>true, 'rows'=>q('SELECT * FROM log ORDER BY id DESC LIMIT 200')->fetchAll()]);
}
fail('طلب غير معروف', 404);

/* =========================== إنشاء الطلب =========================== */
function find_coupon(string $code): ?array {
  $code = trim($code); if ($code === '') return null;
  $c = q('SELECT * FROM coupons WHERE code=? AND active=1', [$code])->fetch();
  if (!$c) return null;
  if ($c['expires'] && $c['expires'] < date('Y-m-d')) return null;
  if ($c['max_uses'] > 0 && $c['used'] >= $c['max_uses']) return null;
  return $c;
}
function create_order(array $B): array {
  $S = settings();
  if (empty($S['accepting'])) fail('المتجر لا يستقبل طلبات حاليًا');
  $open = open_now();
  if (!$open && empty($S['preorder'])) fail('المحل مغلق الآن');
  $pre = !$open ? trim((string)($B['preorder_time'] ?? '')) : '';
  if (!$open && $pre === '') fail('حدّد وقت الطلب المسبق');

  $name = trim((string)($B['name'] ?? '')); $phone = preg_replace('/[^\d+]/', '', (string)($B['phone'] ?? ''));
  if ($name === '' || mb_strlen($name) > 60) fail('اكتب اسمك');
  if (($S['require_phone'] ?? '') || $phone !== '') if (!preg_match('/^(05\d{8}|\+?9665\d{8})$/', $phone)) fail('رقم الجوال غير صحيح');

  // الأصناف — الأسعار تُحسب من قاعدة البيانات فقط
  $items = []; $sub = 0;
  foreach (array_slice((array)($B['items'] ?? []), 0, 60) as $it) {
    $p = q('SELECT p.* FROM products p JOIN categories c ON c.id=p.cat_id WHERE p.id=? AND p.active=1 AND c.active=1', [(int)($it['id'] ?? 0)])->fetch();
    if (!$p) fail('أحد المنتجات لم يعد متوفرًا — حدّث الصفحة');
    if (!$p['available']) fail('«' . $p['name'] . '» نفد حاليًا');
    $qty = max(1, min(50, (int)($it['qty'] ?? 1)));
    $opts = json_decode($p['options'] ?: '[]', true) ?: []; $opt = null;
    if ($opts) { $i = (int)($it['opt'] ?? 0); $opt = $opts[$i] ?? fail('خيار غير صحيح'); }
    $unit = (float)$p['price'] + (float)($opt['add'] ?? 0);
    $items[] = ['id'=>(int)$p['id'], 'name'=>$p['name'], 'opt'=>$opt['label'] ?? '', 'qty'=>$qty, 'unit'=>$unit, 'note'=>mb_substr(trim((string)($it['note'] ?? '')), 0, 120)];
    $sub += $unit * $qty;
  }
  if (!$items) fail('السلة فاضية');
  if ((float)($S['min_order'] ?? 0) > 0 && $sub < (float)$S['min_order']) fail('الحد الأدنى للطلب ' . money($S['min_order']));

  // الاستلام
  $type = ($B['type'] ?? '') === 'pickup' ? 'pickup' : 'delivery';
  if ($type === 'delivery' && empty($S['delivery'])) fail('التوصيل غير متاح');
  if ($type === 'pickup' && empty($S['pickup'])) fail('الاستلام غير متاح');
  $lat = is_numeric($B['lat'] ?? null) ? (float)$B['lat'] : null; $lng = is_numeric($B['lng'] ?? null) ? (float)$B['lng'] : null;
  $addr = mb_substr(trim((string)($B['address'] ?? '')), 0, 300); $area = mb_substr(trim((string)($B['area'] ?? '')), 0, 120);
  $fee = 0.0; $dist = null;
  if ($type === 'delivery') {
    $hasShop = is_numeric($S['lat'] ?? '') && is_numeric($S['lng'] ?? '');
    if ($lat !== null && $hasShop) $dist = round(km((float)$S['lat'], (float)$S['lng'], $lat, $lng), 2);
    $z = zones();
    if ($z && $hasShop) {
      if ($dist === null) fail('حدّد موقع البيت على الخريطة');
      $hit = null; foreach ($z as $x) if ($dist <= $x['km']) { $hit = $x; break; }
      if (!$hit) fail('موقعك خارج نطاق التوصيل');
      $fee = $hit['fee'];
    } else {
      if ($lat === null && $addr === '') fail('حدّد موقعك أو اكتب العنوان');
      $fee = (float)($S['delivery_fee'] ?? 0);
    }
    if ((float)($S['free_over'] ?? 0) > 0 && $sub >= (float)$S['free_over']) $fee = 0;
  } else { $lat = $lng = null; $addr = $area = ''; }

  // الخصم والدفع
  $disc = 0.0; $cc = null;
  if (!empty($B['coupon'])) { $cc = find_coupon((string)$B['coupon']); if (!$cc) fail('كود الخصم غير صالح'); $disc = round($sub * $cc['percent'] / 100, 2); }
  $pays = array_values(array_filter(array_map('trim', preg_split('/[,،]/u', $S['payments'] ?? ''))));
  $pay = trim((string)($B['payment'] ?? '')); if ($pays && !in_array($pay, $pays, true)) $pay = $pays[0];
  $notes = mb_substr(trim((string)($B['notes'] ?? '')), 0, 300);
  $total = round($sub - $disc + $fee, 2);

  db()->beginTransaction();
  $n = (int)q("SELECT v FROM settings WHERE k='next_order'")->fetchColumn() ?: 1001;
  set_setting('next_order', $n + 1);
  $code = ($S['order_prefix'] ?? '') . $n; $token = bin2hex(random_bytes(8));
  q('INSERT INTO orders(code,token,customer_name,phone,type,address,area,lat,lng,distance,items,subtotal,discount,coupon,delivery_fee,total,payment,preorder_time,notes,status,created_at,updated_at,ip) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
    [$code, $token, $name, $phone, $type, $addr, $area, $lat, $lng, $dist, json_encode($items, JSON_UNESCAPED_UNICODE), $sub, $disc, $cc['code'] ?? '', $fee, $total, $pay, $pre, $notes, 'new', now(), now(), ip()]);
  if ($cc) q('UPDATE coupons SET used=used+1 WHERE id=?', [$cc['id']]);
  db()->commit();

  // رسالة واتساب — نص فقط بدون إيموجي (تظهر سليمة على كل الجوالات)
  $L = ['*طلب جديد - ' . $S['name'] . '*', 'رقم الطلب: ' . $code, ''];
  $L[] = '*العميل*'; $L[] = 'الاسم: ' . $name; if ($phone) $L[] = 'الجوال: ' . $phone; $L[] = '';
  $L[] = '*الاستلام*'; $L[] = $type === 'delivery' ? 'توصيل' : 'استلام من المحل';
  if ($pre) $L[] = 'طلب مسبق - الوقت: ' . $pre;
  if ($type === 'delivery') {
    if ($lat !== null) $L[] = 'الموقع: https://maps.google.com/?q=' . number_format($lat, 6, '.', '') . ',' . number_format($lng, 6, '.', '');
    if ($area) $L[] = 'المنطقة: ' . $area;
    if ($dist !== null) $L[] = 'المسافة: ' . number_format($dist, 1) . ' كم تقريبًا';
    if ($addr) $L[] = 'وصف البيت: ' . $addr;
  }
  $L[] = ''; $L[] = '*الطلبات*';
  foreach ($items as $i => $it) { $L[] = ($i + 1) . ') ' . $it['name'] . ($it['opt'] ? ' - ' . $it['opt'] : '') . ' × ' . $it['qty'] . ' = ' . money($it['unit'] * $it['qty']); if ($it['note']) $L[] = '    ملاحظة: ' . $it['note']; }
  $L[] = ''; $L[] = 'المجموع: ' . money($sub);
  if ($disc) $L[] = 'الخصم (' . $cc['code'] . '): -' . money($disc);
  if ($type === 'delivery') $L[] = 'التوصيل: ' . ($fee ? money($fee) : 'مجاني');
  $L[] = '*الإجمالي: ' . money($total) . '*';
  if ($pay) $L[] = 'الدفع: ' . $pay;
  if ($notes) { $L[] = ''; $L[] = 'ملاحظات: ' . $notes; }
  $track = base_url() . '/track.php?c=' . rawurlencode($code) . '&t=' . $token;
  $L[] = ''; $L[] = 'متابعة الطلب: ' . $track;
  return ['ok'=>true, 'code'=>$code, 'track'=>$track, 'wa'=>'https://wa.me/' . wa_number($S['phone'] ?? '') . '?text=' . rawurlencode(implode("\n", $L)), 'total'=>$total];
}
