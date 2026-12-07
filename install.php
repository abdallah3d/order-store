<?php
require __DIR__ . '/inc/bootstrap.php';
require __DIR__ . '/inc/schema.php';
if (installed()) { header('Location: admin.php'); exit; }
$err = '';
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
  $store = trim($_POST['store'] ?? ''); $name = trim($_POST['name'] ?? ''); $user = trim($_POST['user'] ?? '');
  $pass = (string)($_POST['pass'] ?? ''); $phone = wa_number($_POST['phone'] ?? '');
  if (!$store || !$name || !preg_match('/^[A-Za-z0-9_.]{3,30}$/', $user)) $err = 'عبّ الحقول كلها. اسم الدخول بالإنجليزي (3 أحرف أو أكثر).';
  elseif (mb_strlen($pass) < 8) $err = 'كلمة المرور 8 أحرف على الأقل.';
  elseif (!preg_match('/^9665\d{8}$/', $phone)) $err = 'رقم الواتساب غير صحيح (مثال 05XXXXXXXX).';
  else {
    if (!is_dir(DATA)) mkdir(DATA, 0755, true);
    if (!is_writable(DATA)) $err = 'مجلد data غير قابل للكتابة. غيّر صلاحياته إلى 755.';
    else {
      create_schema();
      $seed = !empty($_POST['seed']) ? require __DIR__ . '/inc/seed.php' : ['settings'=>[], 'cats'=>[]];
      foreach (default_settings(array_merge($seed['settings'], ['name'=>$store, 'phone'=>$phone])) as $k => $v) set_setting($k, $v);
      $ci = 0;
      foreach ($seed['cats'] as $cname => $items) {
        q('INSERT INTO categories(name,sort) VALUES(?,?)', [$cname, $ci++]); $cid = db()->lastInsertId(); $pi = 0;
        foreach ($items as $p) q('INSERT INTO products(cat_id,name,description,price,options,badge,sort,created_at) VALUES(?,?,?,?,?,?,?,?)', [$cid, $p[0], $p[1], $p[2], json_encode($p[3] ?? [], JSON_UNESCAPED_UNICODE), $p[4] ?? '', $pi++, now()]);
      }
      q('INSERT INTO users(name,username,pass,role,perms,created_at) VALUES(?,?,?,?,?,?)', [$name, $user, password_hash($pass, PASSWORD_DEFAULT), 'owner', json_encode(array_keys(PERMS)), now()]);
      file_put_contents(DATA . '/installed.lock', now());
      header('Location: admin.php?installed=1'); exit;
    }
  }
}
?><!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>تثبيت المتجر</title>
<link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@400;500;600;700&display=swap" rel="stylesheet">
<style>
body{margin:0;font-family:"IBM Plex Sans Arabic",system-ui,sans-serif;background:#F4F1EC;color:#1E1712;display:grid;place-items:center;min-height:100vh;padding:20px;box-sizing:border-box}
form{background:#fff;border-radius:16px;padding:28px;width:100%;max-width:440px;box-shadow:0 1px 2px rgba(0,0,0,.06),0 8px 30px rgba(0,0,0,.06)}
h1{font-size:22px;margin:0 0 4px}p{color:#6E645B;margin:0 0 18px;font-size:14px}
label{display:block;font-size:13px;font-weight:600;margin:14px 0 6px}
input[type=text],input[type=password],input[type=tel]{width:100%;box-sizing:border-box;padding:12px 14px;border:1px solid #DDD5CB;border-radius:10px;font:inherit;font-size:16px}
input:focus{outline:2px solid #D9952B;border-color:transparent}
.chk{display:flex;gap:8px;align-items:center;margin-top:16px;font-size:14px}
button{margin-top:22px;width:100%;padding:14px;border:0;border-radius:10px;background:#1E1712;color:#fff;font:inherit;font-weight:700;font-size:16px;cursor:pointer}
.err{background:#FDECEA;color:#A3261B;padding:10px 12px;border-radius:10px;font-size:14px;margin-bottom:8px}
</style></head><body>
<form method="post">
  <h1>تثبيت المتجر</h1><p>خطوة واحدة ويصير متجرك ولوحة التحكم جاهزين.</p>
  <?php if ($err): ?><div class="err"><?= e($err) ?></div><?php endif ?>
  <label>اسم المتجر</label><input type="text" name="store" required value="<?= e($_POST['store'] ?? '') ?>">
  <label>رقم واتساب الطلبات</label><input type="tel" name="phone" required placeholder="05XXXXXXXX" value="<?= e($_POST['phone'] ?? '') ?>">
  <label>اسم المدير</label><input type="text" name="name" required value="<?= e($_POST['name'] ?? '') ?>">
  <label>اسم الدخول (إنجليزي)</label><input type="text" name="user" required dir="ltr" value="<?= e($_POST['user'] ?? 'admin') ?>">
  <label>كلمة المرور</label><input type="password" name="pass" required minlength="8" dir="ltr">
  <label class="chk"><input type="checkbox" name="seed" value="1" checked> تعبئة المنيو التجريبي (تقدر تعدّله أو تحذفه بعدين)</label>
  <button>تثبيت</button>
</form></body></html>
