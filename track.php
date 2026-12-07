<?php
require __DIR__ . '/inc/bootstrap.php';
if (!installed()) { header('Location: install.php'); exit; }
$o = q('SELECT * FROM orders WHERE code=? AND token=?', [$_GET['c'] ?? '', $_GET['t'] ?? ''])->fetch();
$name = setting('name'); $accent = setting('accent', '#D9952B');
$steps = $o && $o['type'] === 'pickup' ? ['new'=>'استلمنا طلبك', 'preparing'=>'قيد التحضير', 'ready'=>'جاهز للاستلام', 'done'=>'تم الاستلام'] : ['new'=>'استلمنا طلبك', 'preparing'=>'قيد التحضير', 'out'=>'مع المندوب', 'done'=>'تم التوصيل'];
$keys = array_keys($steps);
$pos = $o ? array_search($o['status'] === 'ready' && $o['type'] !== 'pickup' ? 'preparing' : $o['status'], $keys, true) : false;
?><!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>متابعة الطلب — <?= e($name) ?></title>
<?php if ($o && !in_array($o['status'], ['done','cancelled'], true)): ?><meta http-equiv="refresh" content="30"><?php endif ?>
<link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@400;500;600;700&display=swap" rel="stylesheet">
<style>
:root{--brand:<?= e($accent) ?>}
body{margin:0;font-family:"IBM Plex Sans Arabic",system-ui,sans-serif;background:#F7F4F0;color:#1E1712}
.w{max-width:520px;margin:0 auto;padding:24px 16px}
.top{display:flex;justify-content:space-between;align-items:center;margin-bottom:18px}
.top a{color:#4A4038;font-weight:600;text-decoration:none;font-size:14px}
.card{background:#fff;border-radius:16px;padding:22px;box-shadow:0 1px 2px rgba(40,25,10,.06),0 6px 24px rgba(40,25,10,.06)}
h1{font-size:22px;margin:0}.muted{color:#80756B;font-size:14px;margin:4px 0 0}
ol{list-style:none;padding:0;margin:26px 0 0;position:relative}
li{display:flex;gap:14px;align-items:flex-start;padding-bottom:26px;position:relative}
li:last-child{padding-bottom:0}
li::before{content:"";position:absolute;right:13px;top:30px;bottom:2px;width:2px;background:#ECE5DC}
li:last-child::before{display:none}
li.done::before{background:var(--brand)}
.b{width:28px;height:28px;border-radius:50%;border:2px solid #DDD3C7;background:#fff;flex:none;display:grid;place-items:center;position:relative;z-index:1}
li.done .b{background:var(--brand);border-color:var(--brand)}
li.now .b{border-color:var(--brand);box-shadow:0 0 0 5px color-mix(in srgb,var(--brand) 20%,transparent)}
li.done .b::after{content:"";width:8px;height:12px;border:solid #fff;border-width:0 2.5px 2.5px 0;transform:rotate(45deg) translate(-1px,-1px)}
.l{padding-top:3px;font-weight:600;color:#9A8F85}li.done .l,li.now .l{color:#1E1712}
.x{background:#FDECEA;color:#A3261B;padding:14px;border-radius:12px;font-weight:600;margin-top:18px}
.sum{margin-top:18px;border-top:1px solid #ECE5DC;padding-top:14px;display:flex;justify-content:space-between;font-weight:700}
</style></head><body><div class="w">
<div class="top"><b><?= e($name) ?></b><a href="./">العودة للمتجر</a></div>
<div class="card">
<?php if (!$o): ?>
  <h1>الطلب غير موجود</h1><p class="muted">تأكد من الرابط.</p>
<?php else: ?>
  <h1>طلب <?= e($o['code']) ?></h1>
  <p class="muted"><?= e(date('Y/m/d — g:i', strtotime($o['created_at']))) ?> · <?= $o['type'] === 'pickup' ? 'استلام من المحل' : 'توصيل' ?></p>
  <?php if ($o['status'] === 'cancelled'): ?><div class="x">تم إلغاء الطلب. للاستفسار تواصل مع المحل.</div>
  <?php else: ?><ol><?php foreach ($keys as $i => $k): $cls = $pos !== false && $i < $pos ? 'done' : ($i === $pos ? ($k === 'done' ? 'done' : 'now') : ''); ?>
    <li class="<?= $cls ?>"><span class="b"></span><span class="l"><?= e($steps[$k]) ?></span></li><?php endforeach ?></ol><?php endif ?>
  <div class="sum"><span>الإجمالي</span><span><?= e(money($o['total'])) ?></span></div>
<?php endif ?>
</div></div></body></html>
