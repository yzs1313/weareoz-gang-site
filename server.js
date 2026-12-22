const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const express = require('express');
const session = require('express-session');
const SqliteStoreFactory = require('express-session-sqlite').default;
const SqliteStore = SqliteStoreFactory(session);
const sqlite3 = require('sqlite3');
const multer = require('multer');

const { getConfig, discordConfigured, missingDiscordKeys } = require('./src/config');
const { initDb, all, get, run, getSettings, setSetting, DB_PATH, DATA_DIR } = require('./src/db');
const { makeAuthorizeUrl, exchangeCode, getDiscordUser, getGuildMember, hasRole, avatarUrl } = require('./src/discord');

const app = express();
const config = getConfig();

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.use(express.urlencoded({ extended: true }));
app.use(express.json());
const UPLOAD_DIR = process.env.VERCEL ? path.join('/tmp', 'uploads') : path.join(__dirname, 'public', 'uploads');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });
app.use('/public', express.static(path.join(__dirname, 'public')));
app.use('/public/uploads', express.static(UPLOAD_DIR));

const SESSION_DB = process.env.VERCEL ? path.join('/tmp', 'sessions.sqlite') : path.join(__dirname, 'data', 'sessions.sqlite');
app.use(session({
  store: new SqliteStore({
    driver: sqlite3.Database,
    path: SESSION_DB,
    ttl: 1000 * 60 * 60 * 24 * 7
  }),
  secret: config.sessionSecret,
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, sameSite: 'lax' }
}));

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR),
  filename: (req, file, cb) => {
    const ext = (path.extname(file.originalname) || '.jpg').toLowerCase().replace(/[^a-z0-9.]/g, '');
    cb(null, `${Date.now()}-${crypto.randomBytes(4).toString('hex')}${ext}`);
  }
});
const upload = multer({
  storage,
  limits: { fileSize: 8 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (/^image\/(png|jpe?g|webp|gif)$/i.test(file.mimetype)) cb(null, true);
    else cb(new Error('يسمح فقط برفع الصور'));
  }
});

const I18N = {
  ar: {
    lang: 'ar', dir: 'rtl', label: 'AR', switchTo: 'en', switchLabel: 'EN',
    nav_about: 'عن العصابة', nav_members: 'الأعضاء', nav_streams: 'البثوث', nav_gallery: 'أفضل الصور', nav_admin: 'لوحة التحكم',
    login: 'دخول بالدسكورد', logout: 'خروج',
    hero_eyebrow: '• عصابة رسمية', hero_members: 'الأعضاء', hero_gallery: 'أفضل الصور', hero_streams: 'البثوث',
    scroll: 'اسحب للأسفل',
    about_eyebrow: 'من نحن', about_title: 'عن', about_desc_fallback: '',
    about_c1_t: 'الهيبة', about_c1_d: 'نفرض حضورنا في المدينة بأسلوب نظيف واحترافي.',
    about_c2_t: 'الولاء', about_c2_d: 'العصابة عائلة وحدة، نوقف مع بعض في كل موقف.',
    about_c3_t: 'الاحتراف', about_c3_d: 'تنظيم عالي ولعب نظيف يخلي اسمنا دايم فوق.',
    members_eyebrow: 'الطاقم', members_title: 'أعضاء', members_title2: 'العصابة', members_desc: 'تعرف على شخصيات العصابة وحساباتهم ورتبهم.',
    members_empty_t: 'لا يوجد أعضاء بعد', members_empty_d: 'سيتم إضافة الأعضاء قريباً من لوحة التحكم.',
    streams_eyebrow: 'لايف', streams_title: 'بثوث', streams_title2: 'العصابة', streams_desc: 'تابع ستريمرز العصابة على Kick. اضغط على أي بطاقة لفتح البث.',
    streams_empty_t: 'ما فيه بثوث مضافة', streams_empty_d: 'أضف حسابات الستريمرز من لوحة التحكم.',
    watch: 'شاهد البث',
    gallery_eyebrow: 'اللحظات', gallery_title: 'أفضل', gallery_title2: 'الصور', gallery_desc: 'لقطات من أجواء العصابة داخل السيرفر.',
    gallery_empty_t: 'ما فيه صور حالياً', gallery_empty_d: 'صور العصابة بتنزل هنا من لوحة التحكم.',
    footer_made: 'صُنع للفخامة', footer_rights: 'كل الحقوق محفوظة.',
    rank_leader: 'ليدر', rank_coleader: 'كو ليدر', rank_manager: 'منجر', rank_member: 'ممبر',
    role_label: 'الرتبة'
  },
  en: {
    lang: 'en', dir: 'ltr', label: 'EN', switchTo: 'ar', switchLabel: 'AR',
    nav_about: 'About', nav_members: 'Members', nav_streams: 'Streams', nav_gallery: 'Gallery', nav_admin: 'Admin',
    login: 'Login with Discord', logout: 'Logout',
    hero_eyebrow: '• OFFICIAL GANG', hero_members: 'Members', hero_gallery: 'Shots', hero_streams: 'Streams',
    scroll: 'Scroll down',
    about_eyebrow: 'WHO WE ARE', about_title: 'About',
    about_c1_t: 'Prestige', about_c1_d: 'We make our presence known in the city with a clean, professional style.',
    about_c2_t: 'Loyalty', about_c2_d: 'The gang is one family. We stand together in every situation.',
    about_c3_t: 'Professionalism', about_c3_d: 'High organization and clean gameplay that keeps our name on top.',
    members_eyebrow: 'THE CREW', members_title: 'Gang', members_title2: 'Members', members_desc: 'Meet the gang characters, their ranks and socials.',
    members_empty_t: 'No members yet', members_empty_d: 'Members will be added soon from the admin panel.',
    streams_eyebrow: 'LIVE', streams_title: 'Gang', streams_title2: 'Streams', streams_desc: 'Follow our streamers on Kick. Click a card to open the stream.',
    streams_empty_t: 'No streams added', streams_empty_d: 'Add streamer accounts from the admin panel.',
    watch: 'Watch stream',
    gallery_eyebrow: 'MOMENTS', gallery_title: 'Best', gallery_title2: 'Shots', gallery_desc: 'Shots from the gang vibes inside the server.',
    gallery_empty_t: 'No photos yet', gallery_empty_d: 'Gang photos will be uploaded here from the admin panel.',
    footer_made: 'Built for prestige', footer_rights: 'All rights reserved.',
    rank_leader: 'Leader', rank_coleader: 'Co-Leader', rank_manager: 'Manager', rank_member: 'Member',
    role_label: 'RANK'
  }
};

function attachUser(req, res, next) {
  res.locals.user = req.session.user || null;
  res.locals.isAdmin = !!(req.session.user && req.session.user.isAdmin);
  res.locals.discordConfigured = discordConfigured();
  const lang = req.session.lang === 'en' ? 'en' : 'ar';
  req.lang = lang;
  res.locals.lang = lang;
  res.locals.t = I18N[lang];
  res.locals.rankLabel = (rank) => {
    const r = String(rank || 'member').toLowerCase();
    if (r === 'leader') return res.locals.t.rank_leader;
    if (r === 'co-leader' || r === 'coleader') return res.locals.t.rank_coleader;
    if (r === 'manager') return res.locals.t.rank_manager;
    return res.locals.t.rank_member;
  };
  res.locals.rankClass = (rank) => {
    const r = String(rank || 'member').toLowerCase();
    if (r === 'leader') return 'leader';
    if (r === 'co-leader' || r === 'coleader') return 'coleader';
    if (r === 'manager') return 'manager';
    return 'member';
  };
  next();
}
app.use(attachUser);

app.get('/lang/:lang', (req, res) => {
  const lang = req.params.lang === 'en' ? 'en' : 'ar';
  req.session.lang = lang;
  const back = req.get('referer') || '/';
  res.redirect(back);
});

async function injectSettings(req, res, next) {
  try {
    await ready;
    res.locals.settings = await getSettings();
    next();
  } catch (e) { next(e); }
}
app.use(injectSettings);

function requireAdmin(req, res, next) {
  if (req.session.user && req.session.user.isAdmin) return next();
  return res.status(403).render('error', { title: 'غير مصرح', message: 'تحتاج تسجيل دخول بحساب دسكورد يملك الرتبة المطلوبة.' });
}

function rankWeight(rank) {
  const r = String(rank || 'member').toLowerCase();
  if (r === 'leader') return 0;
  if (r === 'co-leader' || r === 'coleader') return 1;
  if (r === 'manager') return 2;
  return 3;
}
function sortMembers(list) {
  return list.slice().sort((a,b) => {
    const rw = rankWeight(a.rank) - rankWeight(b.rank);
    if (rw !== 0) return rw;
    const so = (Number(a.sort_order)||0) - (Number(b.sort_order)||0);
    if (so !== 0) return so;
    return (b.id||0) - (a.id||0);
  });
}

app.get('/', async (req, res, next) => {
  try {
    const membersRaw = await all('SELECT * FROM members ORDER BY sort_order ASC, id DESC');
    const members = sortMembers(membersRaw);
    const gallery = await all('SELECT * FROM gallery ORDER BY sort_order ASC, id DESC');
    const streams = await all('SELECT * FROM streams ORDER BY sort_order ASC, id DESC');
    res.render('home', { title: res.locals.settings.gang_name || '#WeAreOz', members, gallery, streams });
  } catch (e) { next(e); }
});

app.get('/login', (req, res) => {
  if (!discordConfigured()) {
    return res.status(400).render('error', {
      title: 'الإعداد مطلوب',
      message: 'لم يتم إعداد Discord OAuth بعد. القيم الناقصة في .env: ' + missingDiscordKeys().join(', ') + '. بعد تعبئتها أعد تشغيل الموقع.'
    });
  }
  const state = crypto.randomBytes(16).toString('hex');
  req.session.oauthState = state;
  res.redirect(makeAuthorizeUrl(state));
});

app.get('/auth/discord/callback', async (req, res, next) => {
  try {
    if (!discordConfigured()) return res.redirect('/');
    const { code, state } = req.query;
    if (!code || !state || state !== req.session.oauthState) {
      return res.status(400).render('error', { title: 'خطأ', message: 'فشل التحقق من تسجيل الدخول (state mismatch).' });
    }
    delete req.session.oauthState;
    const token = await exchangeCode(code);
    const user = await getDiscordUser(token.access_token);
    let member;
    try {
      member = await getGuildMember(token.access_token, user.id);
    } catch (err) {
      return res.status(403).render('error', {
        title: 'تعذر التحقق',
        message: 'تم تسجيل الدخول لكن تعذر التحقق من رتبتك في السيرفر. تأكد أن البوت داخل السيرفر أو أن صلاحيات OAuth صحيحة. التفاصيل: ' + err.message
      });
    }
    const cfg = getConfig();
    const canAccess = hasRole(member, cfg.discord.requiredRoleId) || hasRole(member, cfg.discord.adminRoleId);
    const isAdmin = hasRole(member, cfg.discord.adminRoleId);
    if (!canAccess) {
      return res.status(403).render('error', { title: 'ممنوع', message: 'حسابك لا يملك الرتبة المطلوبة للدخول.' });
    }
    req.session.user = {
      id: user.id,
      username: user.global_name || user.username,
      discriminator: user.discriminator,
      avatar: avatarUrl(user),
      isAdmin
    };
    res.redirect(isAdmin ? '/admin' : '/');
  } catch (e) { next(e); }
});

app.post('/logout', (req, res) => {
  req.session.destroy(() => res.redirect('/'));
});

app.get('/admin', requireAdmin, async (req, res, next) => {
  try {
    const membersRaw = await all('SELECT * FROM members ORDER BY sort_order ASC, id DESC');
    const members = sortMembers(membersRaw);
    const gallery = await all('SELECT * FROM gallery ORDER BY sort_order ASC, id DESC');
    const streams = await all('SELECT * FROM streams ORDER BY sort_order ASC, id DESC');
    res.render('admin', { title: 'لوحة التحكم', members, gallery, streams, q: req.query });
  } catch (e) { next(e); }
});

app.post('/admin/settings', requireAdmin, async (req, res, next) => {
  try {
    const fields = ['gang_name','gang_tag','about','about_en','hero_title','hero_subtitle','hero_subtitle_en','discord_invite','server_name'];
    for (const f of fields) {
      if (typeof req.body[f] === 'string') await setSetting(f, req.body[f].trim());
    }
    res.redirect('/admin?saved=1');
  } catch (e) { next(e); }
});

app.post('/admin/members', requireAdmin, upload.single('image'), async (req, res, next) => {
  try {
    const { name, character_name, kick, discord, bio, sort_order, rank } = req.body;
    if (!name || !character_name) return res.status(400).render('error', { title: 'خطأ', message: 'الاسم واسم الشخصية مطلوبان.' });
    const image = req.file ? `/public/uploads/${req.file.filename}` : (req.body.existing_image || '');
    const safeRank = ['leader','co-leader','manager','member'].includes(rank) ? rank : 'member';
    await run(
      `INSERT INTO members (name, character_name, kick, discord, image, bio, rank, sort_order) VALUES (?,?,?,?,?,?,?,?)`,
      [name.trim(), character_name.trim(), (kick||'').trim(), (discord||'').trim(), image, (bio||'').trim(), safeRank, Number(sort_order||0)]
    );
    res.redirect('/admin?member_added=1');
  } catch (e) { next(e); }
});

app.post('/admin/members/:id/edit', requireAdmin, upload.single('image'), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const existing = await get('SELECT * FROM members WHERE id=?', [id]);
    if (!existing) return res.status(404).render('error', { title: 'غير موجود', message: 'العضو غير موجود.' });
    let image = existing.image;
    if (req.file) {
      image = `/public/uploads/${req.file.filename}`;
      if (existing.image && existing.image.startsWith('/public/uploads/')) {
        const old = path.join(__dirname, existing.image.replace(/^\//,''));
        if (fs.existsSync(old)) fs.unlinkSync(old);
      }
    }
    const { name, character_name, kick, discord, bio, sort_order, rank } = req.body;
    const safeRank = ['leader','co-leader','manager','member'].includes(rank) ? rank : (existing.rank || 'member');
    await run(`UPDATE members SET name=?, character_name=?, kick=?, discord=?, image=?, bio=?, rank=?, sort_order=? WHERE id=?`,
      [name.trim(), character_name.trim(), (kick||'').trim(), (discord||'').trim(), image, (bio||'').trim(), safeRank, Number(sort_order||0), id]);
    res.redirect('/admin?member_saved=1');
  } catch (e) { next(e); }
});

app.post('/admin/members/:id/delete', requireAdmin, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const existing = await get('SELECT * FROM members WHERE id=?', [id]);
    if (existing && existing.image && existing.image.startsWith('/public/uploads/')) {
      const old = path.join(__dirname, existing.image.replace(/^\//,''));
      if (fs.existsSync(old)) fs.unlinkSync(old);
    }
    await run('DELETE FROM members WHERE id=?', [id]);
    res.redirect('/admin?member_deleted=1');
  } catch (e) { next(e); }
});

app.post('/admin/streams', requireAdmin, upload.single('image'), async (req, res, next) => {
  try {
    const { name, kick_username, sort_order } = req.body;
    if (!name || !kick_username) return res.status(400).render('error', { title: 'خطأ', message: 'الاسم ويوزر الكيك مطلوبان.' });
    const image = req.file ? `/public/uploads/${req.file.filename}` : '';
    await run(`INSERT INTO streams (name, kick_username, image, sort_order) VALUES (?,?,?,?)`,
      [name.trim(), kick_username.trim().replace(/^@/,''), image, Number(sort_order||0)]);
    res.redirect('/admin?stream_added=1');
  } catch (e) { next(e); }
});

app.post('/admin/streams/:id/edit', requireAdmin, upload.single('image'), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const existing = await get('SELECT * FROM streams WHERE id=?', [id]);
    if (!existing) return res.status(404).render('error', { title: 'غير موجود', message: 'البث غير موجود.' });
    let image = existing.image;
    if (req.file) {
      image = `/public/uploads/${req.file.filename}`;
      if (existing.image && existing.image.startsWith('/public/uploads/')) {
        const old = path.join(__dirname, existing.image.replace(/^\//,''));
        if (fs.existsSync(old)) fs.unlinkSync(old);
      }
    }
    const { name, kick_username, sort_order } = req.body;
    await run(`UPDATE streams SET name=?, kick_username=?, image=?, sort_order=? WHERE id=?`,
      [(name||'').trim(), (kick_username||'').trim().replace(/^@/,''), image, Number(sort_order||0), id]);
    res.redirect('/admin?stream_saved=1');
  } catch (e) { next(e); }
});

app.post('/admin/streams/:id/delete', requireAdmin, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const existing = await get('SELECT * FROM streams WHERE id=?', [id]);
    if (existing && existing.image && existing.image.startsWith('/public/uploads/')) {
      const old = path.join(__dirname, existing.image.replace(/^\//,''));
      if (fs.existsSync(old)) fs.unlinkSync(old);
    }
    await run('DELETE FROM streams WHERE id=?', [id]);
    res.redirect('/admin?stream_deleted=1');
  } catch (e) { next(e); }
});

app.post('/admin/gallery', requireAdmin, upload.single('image'), async (req, res, next) => {
  try {
    if (!req.file) return res.status(400).render('error', { title: 'خطأ', message: 'اختر صورة أولاً.' });
    const { title, sort_order } = req.body;
    await run(`INSERT INTO gallery (title, image, sort_order) VALUES (?,?,?)`,
      [(title||'').trim(), `/public/uploads/${req.file.filename}`, Number(sort_order||0)]);
    res.redirect('/admin?photo_added=1');
  } catch (e) { next(e); }
});

app.post('/admin/gallery/:id/delete', requireAdmin, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const existing = await get('SELECT * FROM gallery WHERE id=?', [id]);
    if (existing && existing.image && existing.image.startsWith('/public/uploads/')) {
      const old = path.join(__dirname, existing.image.replace(/^\//,''));
      if (fs.existsSync(old)) fs.unlinkSync(old);
    }
    await run('DELETE FROM gallery WHERE id=?', [id]);
    res.redirect('/admin?photo_deleted=1');
  } catch (e) { next(e); }
});

app.use((err, req, res, next) => {
  console.error(err);
  if (res.headersSent) return next(err);
  res.status(500).render('error', { title: 'خطأ', message: err.message || 'حدث خطأ غير متوقع.' });
});

const ready = initDb().catch((err) => {
  console.error('DB init failed:', err);
});

if (require.main === module) {
  ready.then(() => {
    app.listen(config.port, () => {
      console.log(`#WeAreOz site running on http://localhost:${config.port}`);
    });
  });
}

module.exports = app;
