<?php
require __DIR__ . '/inc/bootstrap.php';
if (!installed()) { header('Location: install.php'); exit; }
header('X-Robots-Tag: noindex');
$v = '3';
?><!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="robots" content="noindex">
<title>لوحة التحكم — <?= e(setting('name')) ?></title>
<link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@400;500;600;700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="assets/admin.css?v=<?= $v ?>">
<style>:root{--brand:<?= e(setting('accent', '#D9952B')) ?>}</style>
</head>
<body>
<div id="app"><div class="boot">جاري التحميل…</div></div>
<div class="modal" id="modal" hidden><div class="mbox" role="dialog" aria-modal="true"><div class="mhead"><h3 id="mTitle"></h3><button class="ib" id="mX" aria-label="إغلاق"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div><div class="mbody" id="mBody"></div><div class="mfoot" id="mFoot"></div></div></div>
<div class="toast" id="toast" role="status"></div>
<script src="assets/admin.js?v=<?= $v ?>"></script>
</body>
</html>
