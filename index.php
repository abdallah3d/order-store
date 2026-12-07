<?php
require __DIR__ . '/inc/bootstrap.php';
if (!installed()) { header('Location: install.php'); exit; }
$D = public_store(); $S = $D['store'];
$v = '3';
?><!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title><?= e($S['name']) ?></title>
<meta name="description" content="<?= e($S['tagline'] ?: 'اطلب أونلاين من ' . $S['name']) ?>">
<meta property="og:title" content="<?= e($S['name']) ?>">
<meta property="og:description" content="<?= e($S['tagline']) ?>">
<?php if ($S['cover'] || $S['logo']): ?><meta property="og:image" content="<?= e(base_url() . '/' . ($S['cover'] ?: $S['logo'])) ?>"><?php endif ?>
<meta name="theme-color" content="#24170E">
<?php if ($S['logo']): ?><link rel="icon" href="<?= e($S['logo']) ?>"><?php endif ?>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@400;500;600;700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="assets/store.css?v=<?= $v ?>">
<style>:root{--brand:<?= e($S['accent'] ?: '#D9952B') ?>}</style>
</head>
<body>
<header class="top">
  <div class="cover"<?= $S['cover'] ? ' style="background-image:url(' . e($S['cover']) . ')"' : '' ?>></div>
  <div class="wrap head">
    <div class="logo"><?= $S['logo'] ? '<img src="' . e($S['logo']) . '" alt="">' : '<span>' . e(mb_substr($S['name'], 0, 1)) . '</span>' ?></div>
    <div class="ttl">
      <h1><?= e($S['name']) ?></h1>
      <?php if ($S['tagline']): ?><p><?= e($S['tagline']) ?></p><?php endif ?>
    </div>
  </div>
  <div class="wrap facts" id="facts"></div>
</header>

<div id="track-banner" class="wrap" hidden></div>

<nav class="tabs" id="tabs"><div class="wrap tabs-in"><button class="srch" id="srchBtn" aria-label="بحث"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg></button><div class="tabs-list" id="tabsList"></div></div>
  <div class="wrap srchbox" id="srchBox" hidden><input id="q" type="search" placeholder="ابحث في المنيو" autocomplete="off"><button id="srchX" aria-label="إغلاق البحث">إلغاء</button></div>
</nav>

<main class="wrap" id="menu"></main>
<footer class="foot wrap" id="foot"></footer>

<div class="cartbar" id="cartbar" hidden><button id="openCart"><span class="cnt" id="cnt">0</span><span>عرض السلة</span><b id="cartTotal"></b></button></div>

<div class="scrim" id="scrim"></div>

<!-- المنتج -->
<section class="sheet" id="prodSheet" aria-modal="true" role="dialog">
  <button class="close" data-close aria-label="إغلاق"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg></button>
  <div class="ph" id="pImg"></div>
  <div class="sh-body">
    <h2 id="pName"></h2>
    <p class="muted" id="pDesc"></p>
    <div id="pOpts"></div>
    <label class="lbl" for="pNote">ملاحظة على الصنف <span class="opt-l">اختياري</span></label>
    <input class="in" id="pNote" maxlength="120" placeholder="مثال: الصوص على جنب">
  </div>
  <div class="sh-foot">
    <div class="stepper"><button id="pMinus" aria-label="نقص">−</button><b id="pQty">1</b><button id="pPlus" aria-label="زيادة">+</button></div>
    <button class="btn" id="pAdd"></button>
  </div>
</section>

<!-- السلة والإتمام -->
<section class="page" id="checkout" aria-modal="true" role="dialog">
  <div class="pg-head"><button class="back" data-back aria-label="رجوع"><svg viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg></button><h2>إتمام الطلب</h2></div>
  <div class="pg-body wrap">
    <div class="card"><h3>طلبك</h3><div id="lines"></div></div>

    <div class="card" id="typeCard"><h3>طريقة الاستلام</h3><div class="seg" id="typeSeg"></div></div>

    <div class="card" id="addrCard">
      <h3>عنوان التوصيل</h3>
      <button class="loc" id="locBtn"></button>
      <label class="lbl" for="cAddr">وصف البيت <span class="opt-l">رقم البيت، لون الباب، أقرب معلم</span></label>
      <textarea class="in" id="cAddr" rows="2" maxlength="300"></textarea>
    </div>

    <div class="card" id="preCard" hidden>
      <h3>طلب مسبق</h3><p class="muted" id="preTxt"></p>
      <input class="in" id="cTime" maxlength="40" placeholder="مثال: الساعة 5 العصر">
    </div>

    <div class="card">
      <h3>بياناتك</h3>
      <div class="two">
        <div><label class="lbl" for="cName">الاسم</label><input class="in" id="cName" autocomplete="name" maxlength="60"></div>
        <div><label class="lbl" for="cPhone">الجوال</label><input class="in ltr" id="cPhone" type="tel" inputmode="tel" autocomplete="tel" placeholder="05XXXXXXXX" maxlength="14"></div>
      </div>
    </div>

    <div class="card" id="payCard"><h3>طريقة الدفع</h3><div id="pays"></div><div id="bankBox"></div></div>

    <div class="card" id="cpCard" hidden>
      <h3>كود الخصم</h3>
      <div class="cp"><input class="in" id="cCode" maxlength="20" placeholder="اكتب الكود"><button class="btn ghost" id="cpBtn">تطبيق</button></div>
    </div>

    <div class="card"><label class="lbl" for="cNote">ملاحظات على الطلب <span class="opt-l">اختياري</span></label><textarea class="in" id="cNote" rows="2" maxlength="300"></textarea></div>

    <div class="card sum" id="sum"></div>
  </div>
  <div class="pg-foot"><p class="err" id="err" role="alert"></p><button class="btn wa" id="send"><svg viewBox="0 0 24 24" class="wa-i"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm5.3 14.1c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .1-3.3-.9-2.8-1.2-4.5-4-4.7-4.2-.1-.2-1.1-1.5-1.1-2.9s.7-2 1-2.3c.2-.3.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.8 2c.1.2.1.4 0 .5l-.4.6-.4.4c-.1.1-.3.3-.1.6.2.3.8 1.3 1.7 2.1 1.1 1 2.1 1.3 2.4 1.5.3.1.5.1.6-.1l.9-1c.2-.3.4-.2.6-.1l1.9.9c.3.1.5.2.5.3.1.1.1.6-.1 1.2Z"/></svg><span>إرسال الطلب عبر واتساب</span></button></div>
</section>

<!-- الخريطة -->
<section class="mapview" id="mapview" aria-modal="true" role="dialog">
  <div class="map-top"><button class="back" id="mapBack" aria-label="رجوع"><svg viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg></button><input id="mapSearch" class="in" placeholder="ابحث عن حي أو شارع" autocomplete="off"></div>
  <div class="map-wrap">
    <div id="map"></div>
    <div class="map-msg" id="mapMsg" hidden></div>
    <svg class="pin" id="pin" viewBox="0 0 40 52" aria-hidden="true"><path d="M20 51S38 31 38 19A18 18 0 0 0 2 19c0 12 18 32 18 32Z"/><circle cx="20" cy="19" r="6.5"/></svg>
    <span class="pin-shadow"></span>
    <div class="map-tools"><button id="mapType" aria-label="نوع الخريطة"><svg viewBox="0 0 24 24"><path d="M12 3 3 8l9 5 9-5-9-5Z"/><path d="m3 13 9 5 9-5"/></svg></button><button id="myLoc" aria-label="موقعي"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/></svg></button></div>
  </div>
  <div class="map-foot"><div class="map-info" id="mapInfo">حرّك الخريطة وحط الدبوس على باب بيتك</div><button class="btn" id="mapOk">تأكيد الموقع</button></div>
</section>

<!-- تم الإرسال -->
<section class="sheet" id="doneSheet" aria-modal="true" role="dialog">
  <div class="sh-body done">
    <div class="done-i"><svg viewBox="0 0 24 24"><path d="m5 12 5 5 9-10"/></svg></div>
    <h2>تم تسجيل طلبك</h2>
    <p class="muted">رقم الطلب <b id="dCode"></b></p>
    <p class="muted small">إذا ما انفتح واتساب تلقائيًا اضغط الزر تحت عشان توصل الرسالة للمحل.</p>
    <a class="btn wa" id="dWa" target="_blank" rel="noopener">فتح واتساب وإرسال الطلب</a>
    <a class="btn ghost" id="dTrack">متابعة حالة الطلب</a>
  </div>
</section>

<div class="toast" id="toast" role="status"></div>
<script id="data" type="application/json"><?= json_encode($D, JSON_UNESCAPED_UNICODE | JSON_HEX_TAG | JSON_HEX_AMP) ?></script>
<script src="assets/store.js?v=<?= $v ?>"></script>
</body>
</html>
