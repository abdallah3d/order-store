<?php
declare(strict_types=1);
/*  متجر الطلبات — النواة
 *  قاعدة البيانات SQLite في مجلد data/ (محمي من التصفح)
 */
define('ROOT', dirname(__DIR__));
define('DATA', ROOT . '/data');
define('UPLOADS', ROOT . '/uploads');
define('DB_FILE', DATA . '/store.sqlite');
date_default_timezone_set('Asia/Riyadh');
error_reporting(E_ALL);
ini_set('display_errors', '0');

const PERMS = [
  'orders'   => 'الطلبات (عرض وتغيير الحالة)',
  'products' => 'المنتجات والأقسام',
  'coupons'  => 'أكواد الخصم',
  'settings' => 'إعدادات المتجر والتوصيل والدفع',
  'banks'    => 'الحسابات البنكية',
  'reports'  => 'التقارير والمبيعات',
  'users'    => 'المستخدمين والصلاحيات',
];
const STATUSES = ['new'=>'جديد','preparing'=>'قيد التحضير','ready'=>'جاهز','out'=>'مع المندوب','done'=>'مكتمل','cancelled'=>'ملغي'];

if (session_status() === PHP_SESSION_NONE) {
  session_name('wsid');
  session_set_cookie_params(['lifetime'=>0,'path'=>'/','httponly'=>true,'samesite'=>'Lax','secure'=>!empty($_SERVER['HTTPS'])]);
  session_start();
}

function db(): PDO {
  static $pdo = null;
  if ($pdo) return $pdo;
  if (!is_dir(DATA)) mkdir(DATA, 0755, true);
  $pdo = new PDO('sqlite:' . DB_FILE, null, null, [PDO::ATTR_ERRMODE=>PDO::ERRMODE_EXCEPTION, PDO::ATTR_DEFAULT_FETCH_MODE=>PDO::FETCH_ASSOC]);
  $pdo->exec('PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL; PRAGMA busy_timeout=4000;');
  return $pdo;
}
function q(string $sql, array $p = []): PDOStatement { $s = db()->prepare($sql); $s->execute($p); return $s; }
function installed(): bool { return is_file(DATA . '/installed.lock') && is_file(DB_FILE); }

/* ---------- الإعدادات ---------- */
function settings(): array {
  static $c = null;
  if ($c !== null) return $c;
  $c = [];
  foreach (q('SELECT k,v FROM settings')->fetchAll() as $r) $c[$r['k']] = $r['v'];
  return $c;
}
function setting(string $k, $d = '') { $s = settings(); return $s[$k] ?? $d; }
function set_setting(string $k, $v): void { q('INSERT INTO settings(k,v) VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v', [$k, (string)$v]); }

/* ---------- أدوات ---------- */
function e($s): string { return htmlspecialchars((string)$s, ENT_QUOTES, 'UTF-8'); }
function json_out($d, int $code = 200): void { http_response_code($code); header('Content-Type: application/json; charset=utf-8'); header('Cache-Control: no-store'); echo json_encode($d, JSON_UNESCAPED_UNICODE); exit; }
function fail(string $msg, int $code = 400): void { json_out(['ok'=>false,'error'=>$msg], $code); }
function body(): array { static $b = null; if ($b === null) { $b = json_decode(file_get_contents('php://input') ?: '[]', true); if (!is_array($b)) $b = []; } return $b; }
function now(): string { return date('Y-m-d H:i:s'); }
function wa_number(string $p): string { $p = preg_replace('/\D/', '', $p); $p = preg_replace('/^00/', '', $p); if (preg_match('/^05\d{8}$/', $p)) $p = '966' . substr($p, 1); return $p; }
function money($n): string { $n = round((float)$n, 2); return rtrim(rtrim(number_format($n, 2), '0'), '.') . ' ' . setting('currency', 'ر.س'); }
function km(float $a, float $b, float $c, float $d): float { $r = M_PI / 180; $x = sin(($c-$a)*$r/2)**2 + cos($a*$r)*cos($c*$r)*sin(($d-$b)*$r/2)**2; return 12742 * asin(sqrt($x)); }
function zones(): array {
  $z = [];
  foreach (preg_split('/[,،]/u', setting('zones')) as $p) { $m = explode(':', trim($p)); if (count($m) == 2 && is_numeric($m[0]) && is_numeric($m[1]) && $m[0] > 0) $z[] = ['km'=>(float)$m[0], 'fee'=>(float)$m[1]]; }
  usort($z, fn($a, $b) => $a['km'] <=> $b['km']);
  return $z;
}
function to_min(string $t): ?int { return preg_match('/^(\d{1,2}):(\d{2})/', $t, $m) ? (int)$m[1]*60 + (int)$m[2] : null; }
function open_now(): bool {
  $o = to_min(setting('open_at')); $c = to_min(setting('close_at'));
  if ($o === null || $c === null || $o === $c) return true;
  $n = (int)date('G')*60 + (int)date('i');
  return $c > $o ? ($n >= $o && $n < $c) : ($n >= $o || $n < $c);
}
function valid_iban(string $iban): bool {
  $i = strtoupper(preg_replace('/\s+/', '', $iban));
  if (!preg_match('/^SA\d{22}$/', $i)) return false;
  $r = substr($i, 4) . substr($i, 0, 4); $n = '';
  foreach (str_split($r) as $ch) $n .= ctype_alpha($ch) ? (string)(ord($ch) - 55) : $ch;
  $mod = 0; foreach (str_split($n, 7) as $part) $mod = (int)(($mod . $part) % 97);
  return $mod === 1;
}
function fmt_iban(string $i): string { return trim(chunk_split(strtoupper(preg_replace('/\s+/', '', $i)), 4, ' ')); }
function base_url(): string {
  $https = !empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off' || ($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https';
  $dir = rtrim(str_replace('\\', '/', dirname($_SERVER['SCRIPT_NAME'] ?? '/')), '/');
  return ($https ? 'https' : 'http') . '://' . ($_SERVER['HTTP_HOST'] ?? 'localhost') . $dir;
}

/* ---------- الدخول والصلاحيات ---------- */
function csrf(): string { if (empty($_SESSION['csrf'])) $_SESSION['csrf'] = bin2hex(random_bytes(16)); return $_SESSION['csrf']; }
function check_csrf(): void { $t = $_SERVER['HTTP_X_CSRF'] ?? ''; if (!$t || !hash_equals($_SESSION['csrf'] ?? '', $t)) fail('انتهت الجلسة، حدّث الصفحة', 419); }
function me(): ?array {
  static $u = false;
  if ($u !== false) return $u;
  $u = null;
  if (!empty($_SESSION['uid'])) {
    $u = q('SELECT * FROM users WHERE id=? AND active=1', [$_SESSION['uid']])->fetch() ?: null;
    if ($u) { $u['perms'] = json_decode($u['perms'] ?: '[]', true) ?: []; unset($u['pass']); }
  }
  return $u;
}
function can(string $perm): bool { $u = me(); return $u && ($u['role'] === 'owner' || in_array($perm, $u['perms'], true)); }
function need(string $perm = ''): array {
  $u = me(); if (!$u) fail('سجّل الدخول', 401);
  if ($perm && !can($perm)) fail('ما عندك صلاحية لهذا القسم', 403);
  return $u;
}
function logit(string $action, string $detail = ''): void { $u = me(); q('INSERT INTO log(user_id,user_name,action,detail,created_at) VALUES(?,?,?,?,?)', [$u['id'] ?? null, $u['name'] ?? 'النظام', $action, mb_substr($detail, 0, 500), now()]); }
function ip(): string { return substr($_SERVER['REMOTE_ADDR'] ?? '0', 0, 64); }
function throttle(string $key, int $max, int $sec): void {
  q('DELETE FROM rate WHERE ts < ?', [time() - 3600]);
  $n = (int)q('SELECT COUNT(*) FROM rate WHERE k=? AND ts > ?', [$key, time() - $sec])->fetchColumn();
  if ($n >= $max) fail('محاولات كثيرة، انتظر شوي وحاول مرة ثانية', 429);
  q('INSERT INTO rate(k,ts) VALUES(?,?)', [$key, time()]);
}

/* ---------- رفع الصور ---------- */
function save_image(string $field, int $max = 1000): string {
  if (empty($_FILES[$field]) || $_FILES[$field]['error'] !== UPLOAD_ERR_OK) fail('ما وصلت الصورة');
  $f = $_FILES[$field];
  if ($f['size'] > 8 * 1024 * 1024) fail('الصورة أكبر من 8 ميقا');
  $mime = (new finfo(FILEINFO_MIME_TYPE))->file($f['tmp_name']);
  $ok = ['image/jpeg'=>'jpg', 'image/png'=>'png', 'image/webp'=>'webp'];
  if (!isset($ok[$mime]) || !@getimagesize($f['tmp_name'])) fail('نوع الصورة غير مدعوم (JPG / PNG / WEBP)');
  if (!is_dir(UPLOADS)) mkdir(UPLOADS, 0755, true);
  $name = date('ym') . '-' . bin2hex(random_bytes(6)) . '.jpg';
  $dest = UPLOADS . '/' . $name;
  if (function_exists('imagecreatefromstring')) {
    $src = @imagecreatefromstring(file_get_contents($f['tmp_name']));
    if (!$src) fail('تعذّر قراءة الصورة');
    $w = imagesx($src); $h = imagesy($src); $s = min(1, $max / max($w, $h));
    $nw = (int)round($w * $s); $nh = (int)round($h * $s);
    $dst = imagecreatetruecolor($nw, $nh);
    imagefill($dst, 0, 0, imagecolorallocate($dst, 255, 255, 255));
    imagecopyresampled($dst, $src, 0, 0, 0, 0, $nw, $nh, $w, $h);
    imagejpeg($dst, $dest, 82);
  } else {
    $name = date('ym') . '-' . bin2hex(random_bytes(6)) . '.' . $ok[$mime];
    $dest = UPLOADS . '/' . $name;
    move_uploaded_file($f['tmp_name'], $dest);
  }
  return 'uploads/' . $name;
}
function drop_image(?string $path): void { if ($path && preg_match('#^uploads/[\w.-]+$#', $path) && is_file(ROOT . '/' . $path)) @unlink(ROOT . '/' . $path); }

/* ---------- بيانات المتجر للواجهة ---------- */
function public_store(): array {
  $s = settings();
  $cats = q('SELECT id,name FROM categories WHERE active=1 ORDER BY sort,id')->fetchAll();
  $prods = q('SELECT p.id,p.cat_id,p.name,p.description,p.price,p.options,p.badge,p.image,p.available FROM products p JOIN categories c ON c.id=p.cat_id WHERE p.active=1 AND c.active=1 ORDER BY p.sort,p.id')->fetchAll();
  foreach ($prods as &$p) { $p['options'] = json_decode($p['options'] ?: '[]', true) ?: []; $p['price'] = (float)$p['price']; $p['available'] = (int)$p['available']; }
  $banks = q('SELECT owner_label,bank,holder,iban FROM bank_accounts WHERE active=1 ORDER BY sort,id')->fetchAll();
  foreach ($banks as &$b) $b['iban'] = fmt_iban($b['iban']);
  $keys = ['name','tagline','logo','cover','currency','accent','open_at','close_at','accepting','preorder','delivery','pickup','delivery_fee','free_over','min_order','lat','lng','map_key','payments','require_phone','show_credit','address_text'];
  $out = []; foreach ($keys as $k) $out[$k] = $s[$k] ?? '';
  $out['phone'] = wa_number($s['phone'] ?? '');
  $out['zones'] = zones();
  $out['has_coupons'] = (int)q('SELECT COUNT(*) FROM coupons WHERE active=1')->fetchColumn() > 0;
  $out['open_now'] = open_now();
  return ['store'=>$out, 'categories'=>$cats, 'products'=>$prods, 'banks'=>$banks];
}
