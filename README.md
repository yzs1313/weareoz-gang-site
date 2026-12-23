# #WeAreOz Gang Website (Outlaw)

موقع عصابة `#WeAreOz` في عالم **Outlaw** بتصميم بنفسجي/أسود.

## المميزات
- صفحة رئيسية: نبذة عن العصابة + أعضاء العصابة + قائمة البثوث (Kick) + معرض أفضل الصور.
- نظام رتب للأعضاء: Leader / Co-Leader / Manager / Member.
- دعم لغتين: عربي / English (زر تبديل).
- **دخول الأدمن بالدسكورد (OAuth2)** على `/admin` (بدون كلمة مرور):
  - إعدادات الموقع (الاسم/التاق/النبذة/عنوان الهيرو/اسم العالم/روابط التواصل).
  - الأعضاء (إضافة/تعديل/حذف + صورة + Kick + رتبة).
  - البثوث (إضافة/تعديل/حذف حسابات Kick).
  - معرض الصور (رفع/حذف).
- **تنبيه بث مباشر تلقائي**: يفحص الموقع يوزرات Kick المسجّلة في البثوث والأعضاء؛ إذا أي واحد منهم يبث الآن يظهر تنبيه ("لايف الآن") في أعلى الموقع، وإذا طفّى البث ينحذف التنبيه تلقائياً. الفحص كل 20 ثانية عبر `/api/live`.

## التشغيل
1. ثبّت الاعتماديات:
   ```bash
   npm install
   ```
2. عدّل `.env` (أو انسخ من `.env.example`):
   - `PORT` = المنفذ (افتراضي 4000)
   - `SESSION_SECRET` = مفتاح عشوائي للجلسات
   - `DISCORD_CLIENT_ID` = `1585171326912430162`
   - `DISCORD_CLIENT_SECRET` = السر من بوابة مطوري دسكورد
   - `DISCORD_REDIRECT_URI` = `http://localhost:4000/auth/discord/callback` (وعلى Vercel: `https://ol-oz.vercel.app/auth/discord/callback`)
   - اختياري لتقييد الدخول برتبة: `DISCORD_GUILD_ID`، `DISCORD_ADMIN_ROLE_ID`، `DISCORD_REQUIRED_ROLE_ID`، `DISCORD_BOT_TOKEN`
3. شغّل الموقع:
   ```bash
   npm start
   ```
4. افتح:
   - الموقع: http://localhost:4000
   - دخول الأدمن: http://localhost:4000/login

## إعداد دسكورد
في https://discord.com/developers/applications → التطبيق صاحب الـ Client ID `1585171326912430162`:
- OAuth2 → Redirects: أضف `https://ol-oz.vercel.app/auth/discord/callback` (وللأسبوع المحلي `http://localhost:4000/auth/discord/callback`).
- انسخ `CLIENT SECRET` وضعه في `DISCORD_CLIENT_SECRET` (.env محلياً و Environment Variables على Vercel).
- إذا تبي تقييد الدخول على أعضاء سيرفر معين: حط `DISCORD_GUILD_ID` و `DISCORD_ADMIN_ROLE_ID` (وإن احتجت صلاحية أدق حط `DISCORD_BOT_TOKEN` وأضف البوت للسيرفر). إذا تركتها فاضية، أي حساب دسكورد يقدر يدخل لوحة الأدمن.

## ملاحظات
- الصور المرفوعة تُحفظ في `public/uploads/` (أو `/tmp/uploads` على Vercel).
- قاعدة البيانات SQLite تُحفظ في `data/site.db` (أو `/tmp/site.db` على Vercel).
- على Vercel التخزين مؤقت، فالتعديلات والصور المرفوعة قد تُمسح عند إعادة النشر.
