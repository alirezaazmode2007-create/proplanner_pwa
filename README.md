# پلنر حرفه‌ای

PWA برنامه‌ریزی روزانه و ماهانه شمسی — مدیریت مطالعه، نقشه‌های راه، مسیر تحصیلی و پیگیری اهداف به‌صورت کاملاً آفلاین.

## آدرس نهایی

```
https://alirezaazmode2007-create.github.io/proplanner_pwa/
```

## Deploy

تغییرات را به شاخه `main` push کنید؛ workflow خودکار (`deploy.yml`) deploy می‌کند.

## CACHE_NAME

با `Date.now()` خودکار نسخه‌بندی می‌شود. بعد از هر آپدیت مهم، کاربران باید یک بار اپ را refresh کنند تا Service Worker جدید فعال شود.

## چک‌لیست تست Lighthouse PWA

- [ ] Manifest بدون خطا در DevTools → Application → Manifest بارگذاری می‌شود
- [ ] Service Worker در وضعیت activated است (Application → Service Workers)
- [ ] Lighthouse PWA score ≥ 90
- [ ] در حالت آفلاین (DevTools → Network → Offline) اپ باز می‌شود
- [ ] دکمه «نصب اپلیکیشن» روی موبایل کار می‌کند
- [ ] مسیرها در زیرمسیر GitHub Pages به درستی کار می‌کنند
- [ ] فونت وزیرمتن و آیکون‌ها بارگذاری می‌شوند
