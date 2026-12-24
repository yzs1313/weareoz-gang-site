# #WeAreOz Gang Website (Outlaw)

موقع عصابة `#WeAreOz` في عالم **Outlaw** بتصميم بنفسجي/أسود.

## المميزات
- صفحة رئيسية: نبذة عن العصابة + أعضاء العصابة + قائمة البثوث (Kick) + معرض أفضل الصور.
- نظام رتب للأعضاء: Leader / Co-Leader / Manager / Member.
- دعم لغتين: عربي / English (زر تبديل).
- **دخول بالدسكورد (OAuth2)** للأدمن وأعضاء العصابة:
  - إعدادات الموقع (الاسم/التاق/النبذة/عنوان الهيرو/اسم العالم/روابط التواصل).
  - الأعضاء (إضافة/تعديل/حذف + صورة + Kick + رتبة).
  - البثوث (إضافة/تعديل/حذف حسابات Kick).
  - معرض الصور (رفع/حذف).
  - بيانات العضو: آيدي دسكورد، الموجة (Wave)، اللبس (Outfit) — والعضو يشوفها بعد تسجيل الدخول في صفحة `/me`.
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
   - تقييد الدخول بالسيرفر/الرتب (مضبوطة):
     - `DISCORD_GUILD_ID=1584407172220063807`
     - `DISCORD_REQUIRED_ROLE_ID=1584720428742615050` (رتبة العضو)
     - `DISCORD_ADMIN_ROLE_ID=1585051506766381086` (رتبة الأدمن)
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
- رتبة الأدمن → لوحة `/admin`.
- رتبة العضو → صفحة `/me` (لازم الأدمن يربط العضو بـ Discord ID أو يوزر الدسكورد في لوحة الأدمن).

## التخزين والجلسات
- محلياً: قاعدة البيانات `data/site.db` والصور في `public/uploads/`.
- على Vercel: قاعدة البيانات والصور تُحفظ في **Vercel Blob** (`BLOB_READ_WRITE_TOKEN`) مع نسخة مؤقتة في `/tmp` لكل طلب، فالتعديلات والصور **لا تضيع** عند إعادة النشر أو تبديل السيرفر.
- الجلسات موقّعة في كوكي آمن (`oz_sid`) بدون قاعدة جلسات، عشان تسجيل الدخول يشتغل على كل نسخ Vercel.
