# #WeAreOz Gang Website (FiveM)

موقع عصابة FiveM بتصميم بنفسجي/أسود.

## المميزات
- صفحة رئيسية فيها: نبذة عن العصابة + أعضاء العصابة + قائمة البثوث (Kick) + معرض أفضل الصور.
- نظام رتب للأعضاء: Leader / Co-Leader / Manager / Member.
- دعم لغتين: عربي / English (زر تبديل).
- تسجيل دخول Discord OAuth2.
- لوحة أدمن محمية برتبة ديسكورد محددة لإدارة:
  - إعدادات الموقع (الاسم/النبذة/النصوص).
  - الأعضاء (إضافة/تعديل/حذف + صورة + Kick + Discord + رتبة).
  - البثوث (إضافة/تعديل/حذف حسابات Kick).
  - معرض الصور (رفع/حذف).

## التشغيل
1. ثبّت الاعتماديات (موجودة غالباً):
   ```bash
   npm install
   ```
2. انسخ ملف البيئة وعدّل القيم:
   - الملف: `.env`
3. شغّل الموقع:
   ```bash
   npm start
   ```
4. افتح:
   - http://localhost:4000

## إعداد Discord (مهم لتسجيل الدخول/الأدمن)
في https://discord.com/developers/applications أنشئ Application ثم:

- OAuth2 -> Redirects:
  - `http://localhost:4000/auth/discord/callback` (أو نفس قيمة `DISCORD_REDIRECT_URI`)
- خذ:
  - `DISCORD_CLIENT_ID`
  - `DISCORD_CLIENT_SECRET`

ضع القيم في `.env`:
- `DISCORD_GUILD_ID` = آيدي سيرفر الدسكورد
- `DISCORD_REQUIRED_ROLE_ID` = الرتبة المسموح لها بالدخول
- `DISCORD_ADMIN_ROLE_ID` = رتبة الأدمن (لو نفسها حط نفس الآيدي)

### ملاحظة مهمة عن التحقق من الرتب
الكود يحاول جلب عضوية المستخدم عبر OAuth (`guilds.members.read`). لضمان أفضل نتيجة:
- أضف بوت للتطبيق وضعه داخل السيرفر.
- ضع `DISCORD_BOT_TOKEN` في `.env`.
بهذا يقدر الموقع يتحقق من رتب العضو بشكل موثوق.

## ملاحظات
- الصور المرفوعة تُحفظ في `public/uploads/`.
- قاعدة البيانات SQLite تُحفظ في `data/site.db`.
- لتغيير المنفذ عدّل `PORT` في `.env`.
