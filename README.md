# سوليد فرايد تشيكن | Solid Fried Chicken

موقع مطعم سوليد فرايد تشيكن (الفشن، بني سويف) — React + Vite + Tailwind CSS + GSAP.
المنيو كامل مع سلة طلب تبعث الطلب واتساب على 01010926702.

## التشغيل
```bash
npm install
npm run dev
```

## البناء للنشر
```bash
npm run build   # الناتج في dist/
```
انشر محتويات `dist/` على روت الدومين (المسارات مطلقة `/assets/...`).

## ملاحظات
- الصور في `public/images` بصيغة WebP، والخطوط WOFF2. الأصول الأصلية محفوظة في `assets-original/` (لا تُنشر).
- بعد اختيار الدومين: أضف canonical وحوّل `og:image` و`twitter:image` في `index.html` إلى روابط مطلقة.
- لينك صفحة فيسبوك غير مضاف بعد (يُضاف في `src/components/Footer.tsx` عند توفره).
