const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const express = require('express');
const multer = require('multer');

const { getConfig, discordConfigured, missingDiscordKeys } = require('./src/config');
const { makeAuthorizeUrl, exchangeCode, getDiscordUser, getGuildMember, hasRole, avatarUrl } = require('./src/discord');
const { initDb, all, get, run, getSettings, setSetting, syncDb } = require('./src/db');
const blobStore = require('./src/blob-store');
const createSessionMiddleware = require('./src/session');
const { getLiveStreams } = require('./src/live');

const app = express();
const config = getConfig();

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.use(express.urlencoded({ extended: true }));
app.use(express.json());

const USE_BLOB_UPLOADS = blobStore.enabled();
const UPLOAD_DIR = path.join(__dirname, 'public', 'uploads');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });
app.use('/public', express.static(path.join(__dirname, 'public')));
app.use('/public/uploads', express.static(UPLOAD_DIR));

app.use(createSessionMiddleware(config.sessionSecret));

function makeFilename(originalname) {
  const ext = (path.extname(originalname) || '.jpg').toLowerCase().replace(/[^a-z0-9.]/g, '');
  return `${Date.now()}-${crypto.randomBytes(4).toString('hex')}${ext}`;
}
const storage = USE_BLOB_UPLOADS
  ? multer.memoryStorage()
  : multer.diskStorage({
      destination: (req, file, cb) => cb(null, UPLOAD_DIR),
      filename: (req, file, cb) => cb(null, makeFilename(file.originalname))
    });
const upload = multer({
  storage,
  limits: { fileSize: 8 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (/^image\/(png|jpe?g|webp|gif)$/i.test(file.mimetype)) cb(null, true);
    else cb(new Error('\u064A\u0633\u0645\u062D \u0628\u0631\u0641\u0639 \u0635\u0648\u0631 \u0641\u0642\u0637 (png, jpg, webp, gif).'));
  }
});

async function saveImage(req) {
  if (!req.file) return '';
  if (USE_BLOB_UPLOADS) {
    return blobStore.putUpload(makeFilename(req.file.originalname), req.file.buffer, req.file.mimetype);
  }
  return `/public/uploads/${req.file.filename}`;
}
async function removeImage(image) {
  if (!image) return;
  if (String(image).startsWith('/uploads/')) {
    return blobStore.deleteUpload(decodeURIComponent(String(image).slice('/uploads/'.length)));
  }
  if (String(image).startsWith('/public/uploads/')) {
    const old = path.join(__dirname, String(image).replace(/^\//, ''));
    if (fs.existsSync(old)) fs.unlinkSync(old);
  }
}

app.get('/uploads/:name', async (req, res, next) => {
  try {
    const f = await blobStore.getUpload(req.params.name);
    if (!f) return res.sendStatus(404);
    res.set('Content-Type', f.contentType);
    res.set('Cache-Control', 'public, max-age=31536000, immutable');
    res.send(f.buffer);
  } catch (e) { next(e); }
});

const I18N = {
  ar: {
    lang: 'ar', dir: 'rtl', label: 'AR', switchTo: 'en', switchLabel: 'EN',
    nav_about: '\u0639\u0646 \u0627\u0644\u0639\u0635\u0627\u0628\u0629', nav_members: '\u0627\u0644\u0623\u0639\u0636\u0627\u0621', nav_streams: '\u0627\u0644\u0628\u062B\u0648\u062B', nav_gallery: '\u0623\u0641\u0636\u0644 \u0627\u0644\u0635\u0648\u0631', nav_admin: '\u0644\u0648\u062D\u0629 \u0627\u0644\u0623\u062F\u0645\u0646',
    login: '\u062A\u0633\u062C\u064A\u0644 \u0627\u0644\u062F\u062E\u0648\u0644', logout: '\u062E\u0631\u0648\u062C',
    hero_eyebrow: '\u2022 OUTLAW GANG \u2022', hero_members: '\u0627\u0644\u0623\u0639\u0636\u0627\u0621', hero_gallery: '\u0623\u0641\u0636\u0644 \u0627\u0644\u0635\u0648\u0631', hero_streams: '\u0627\u0644\u0628\u062B\u0648\u062B',
    scroll: '\u0627\u0633\u062D\u0628 \u0644\u0644\u0623\u0633\u0641\u0644',
    about_eyebrow: '\u0645\u0646 \u0646\u062D\u0646', about_title: '\u0639\u0646',
    about_c1_t: '\u0627\u0644\u0647\u064A\u0628\u0629', about_c1_d: '\u0646\u0641\u0631\u0636 \u062D\u0636\u0648\u0631\u0646\u0627 \u0641\u064A \u0627\u0644\u0645\u062F\u064A\u0646\u0629 \u0628\u0623\u0633\u0644\u0648\u0628 \u0646\u0638\u064A\u0641 \u0648\u0627\u062D\u062A\u0631\u0627\u0641\u064A.',
    about_c2_t: '\u0627\u0644\u0648\u0644\u0627\u0621', about_c2_d: '\u0627\u0644\u0639\u0635\u0627\u0628\u0629 \u0639\u0627\u0626\u0644\u0629 \u0648\u062D\u062F\u0629\u060C \u0646\u0648\u0642\u0641 \u0645\u0639 \u0628\u0639\u0636 \u0641\u064A \u0643\u0644 \u0645\u0648\u0642\u0641.',
    about_c3_t: '\u0627\u0644\u0627\u062D\u062A\u0631\u0627\u0641', about_c3_d: '\u062A\u0646\u0638\u064A\u0645 \u0639\u0627\u0644\u064A \u0648\u0644\u0639\u0628 \u0646\u0638\u064A\u0641 \u064A\u062E\u0644\u064A \u0627\u0633\u0645\u0646\u0627 \u062F\u0627\u064A\u0645 \u0641\u0648\u0642.',
    members_eyebrow: '\u0627\u0644\u0637\u0627\u0642\u0645', members_title: '\u0623\u0639\u0636\u0627\u0621', members_title2: '\u0627\u0644\u0639\u0635\u0627\u0628\u0629', members_desc: '\u062A\u0639\u0631\u0641 \u0639\u0644\u0649 \u0634\u062E\u0635\u064A\u0627\u062A \u0627\u0644\u0639\u0635\u0627\u0628\u0629 \u0648\u062D\u0633\u0627\u0628\u0627\u062A\u0647\u0645 \u0648\u0631\u062A\u0628\u0647\u0645.',
    members_empty_t: '\u0644\u0627 \u064A\u0648\u062C\u062F \u0623\u0639\u0636\u0627\u0621 \u0628\u0639\u062F', members_empty_d: '\u0633\u064A\u062A\u0645 \u0625\u0636\u0627\u0641\u0629 \u0627\u0644\u0623\u0639\u0636\u0627\u0621 \u0642\u0631\u064A\u0628\u0627\u064B \u0645\u0646 \u0644\u0648\u062D\u0629 \u0627\u0644\u0623\u062F\u0645\u0646.',
    streams_eyebrow: '\u0644\u0627\u064A\u0641', streams_title: '\u0628\u062B\u0648\u062B', streams_title2: '\u0627\u0644\u0639\u0635\u0627\u0628\u0629', streams_desc: '\u062A\u0627\u0628\u0639 \u0633\u062A\u0631\u064A\u0645\u0631\u0632 \u0627\u0644\u0639\u0635\u0627\u0628\u0629 \u0639\u0644\u0649 Kick. \u0627\u0636\u063A\u0637 \u0639\u0644\u0649 \u0627\u0644\u0628\u0637\u0627\u0642\u0629 \u0644\u0641\u062A\u062D \u0627\u0644\u0628\u062B.',
    streams_empty_t: '\u0645\u0627 \u0641\u064A\u0647 \u0628\u062B\u0648\u062B \u0645\u0636\u0627\u0641\u0629', streams_empty_d: '\u0623\u0636\u0641 \u062D\u0633\u0627\u0628\u0627\u062A \u0627\u0644\u0633\u062A\u0631\u064A\u0645\u0631\u0632 \u0645\u0646 \u0644\u0648\u062D\u0629 \u0627\u0644\u0623\u062F\u0645\u0646.',
    watch: '\u0634\u0627\u0647\u062F \u0627\u0644\u0628\u062B',
    gallery_eyebrow: '\u0627\u0644\u0644\u0642\u0637\u0627\u062A', gallery_title: '\u0623\u0641\u0636\u0644', gallery_title2: '\u0627\u0644\u0635\u0648\u0631', gallery_desc: '\u0644\u0642\u0637\u0627\u062A \u0645\u0646 \u0623\u062C\u0648\u0627\u0621 \u0627\u0644\u0639\u0635\u0627\u0628\u0629 \u062F\u0627\u062E\u0644 \u0627\u0644\u0633\u064A\u0631\u0641\u0631.',
    gallery_empty_t: '\u0645\u0627 \u0641\u064A\u0647 \u0635\u0648\u0631 \u062D\u0627\u0644\u064A\u0627\u064B', gallery_empty_d: '\u0635\u0648\u0631 \u0627\u0644\u0639\u0635\u0627\u0628\u0629 \u0628\u062A\u0646\u0632\u0644 \u0647\u0646\u0627 \u0645\u0646 \u0644\u0648\u062D\u0629 \u0627\u0644\u0623\u062F\u0645\u0646.',
    footer_made: '\u0635\u0646\u0639 \u0644\u0644\u0641\u062E\u0627\u0645\u0629', footer_rights: '\u0643\u0644 \u0627\u0644\u062D\u0642\u0648\u0642 \u0645\u062D\u0641\u0648\u0638\u0629.',
    rank_leader: '\u0644\u064A\u062F\u0631', rank_coleader: '\u0643\u0648 \u0644\u064A\u062F\u0631', rank_manager: '\u0645\u0646\u062C\u0631', rank_member: '\u0645\u0645\u0628\u0631',
    role_label: '\u0627\u0644\u0631\u062A\u0628\u0629',
    live_now: '\u0644\u0627\u064A\u0641 \u0627\u0644\u0622\u0646', live_watch: '\u0634\u0627\u0647\u062F \u0627\u0644\u0628\u062B',
    live_viewers: '\u0645\u0634\u0627\u0647\u062F', live_more: '\u0628\u062B\u0648\u062B \u0645\u0628\u0627\u0634\u0629',
    live_streaming: '\u064A\u0628\u062B \u0627\u0644\u0622\u0646 \u0639\u0644\u0649 Kick'
  },
  en: {
    lang: 'en', dir: 'ltr', label: 'EN', switchTo: 'ar', switchLabel: 'AR',
    nav_about: 'About', nav_members: 'Members', nav_streams: 'Streams', nav_gallery: 'Gallery', nav_admin: 'Admin',
    login: 'Login', logout: 'Logout',
    hero_eyebrow: '\u2022 OUTLAW GANG \u2022', hero_members: 'Members', hero_gallery: 'Shots', hero_streams: 'Streams',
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
    role_label: 'RANK',
    live_now: 'LIVE NOW', live_watch: 'Watch stream',
    live_viewers: 'viewers', live_more: 'more live',
    live_streaming: 'is live now on Kick'
  }
};

function attachUser(req, res, next) {
  res.locals.user = req.session.user || null;
  res.locals.isAdmin = !!(req.session.user && req.session.user.isAdmin);
  res.locals.isMember = !!(req.session.user && req.session.user.memberId);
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
    await syncDb();
    res.locals.settings = await getSettings();
    next();
  } catch (e) { next(e); }
}
app.use(injectSettings);

function requireAdmin(req, res, next) {
  if (req.session.user && req.session.user.isAdmin) return next();
  if (req.session.user && req.session.user.memberId) return res.redirect('/me');
  return res.redirect('/login');
}

function requireMember(req, res, next) {
  if (req.session.user && (req.session.user.memberId || req.session.user.isAdmin)) return next();
  return res.redirect('/login');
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
function groupMembersByRank(list) {
  const groups = { leader: [], coleader: [], manager: [], member: [] };
  for (const m of sortMembers(list)) {
    const r = String(m.rank || 'member').toLowerCase();
    if (r === 'leader') groups.leader.push(m);
    else if (r === 'co-leader' || r === 'coleader') groups.coleader.push(m);
    else if (r === 'manager') groups.manager.push(m);
    else groups.member.push(m);
  }
  return groups;
}

app.get('/api/live', async (req, res, next) => {
  try {
    const live = await getLiveStreams(req.query.refresh === '1');
    res.set('Cache-Control', 'no-store');
    res.json({ live, updatedAt: new Date().toISOString() });
  } catch (e) { next(e); }
});

app.get('/', async (req, res, next) => {
  try {
    const [membersRaw, gallery, streams, live] = await Promise.all([
      all('SELECT * FROM members ORDER BY sort_order ASC, id DESC'),
      all('SELECT * FROM gallery ORDER BY sort_order ASC, id DESC'),
      all('SELECT * FROM streams ORDER BY sort_order ASC, id DESC'),
      getLiveStreams()
    ]);
    const members = sortMembers(membersRaw);
    const memberTree = groupMembersByRank(membersRaw);
    res.render('home', { title: res.locals.settings.gang_name || '#WeAreOz', members, memberTree, gallery, streams, live });
  } catch (e) { next(e); }
});

app.get('/login', (req, res) => {
  if (!discordConfigured()) {
    return res.status(400).render('error', {
      title: '\u0627\u0644\u0625\u0639\u062F\u0627\u062F \u0645\u0637\u0644\u06488',
      message: '\u0644\u0645 \u064A\u062A\u0645 \u0625\u0639\u062F\u0627\u062F Discord OAuth \u0628\u0639\u062F. \u0627\u0644\u0642\u064A\u0645 \u0627\u0644\u0646\u0627\u0642\u0635\u0629: ' + missingDiscordKeys().join(', ') + '. \u0628\u0639\u062F \u062A\u0639\u0628\u0626\u062A\u0647\u0627 \u0623\u0639\u062F \u0627\u0644\u0646\u0634\u0631/\u0627\u0644\u062A\u0634\u063A\u064A\u0644.'
    });
  }
  const state = crypto.randomBytes(16).toString('hex');
  req.session.oauthState = state;
  res.redirect(makeAuthorizeUrl(state));
});

function findMemberByDiscordUser(discordUser, members) {
  const id = String(discordUser.id || '');
  const uname = String(discordUser.username || '').toLowerCase();
  const globalName = String(discordUser.global_name || '').toLowerCase();
  return (members || []).find(m => {
    const mid = String(m.discord_id || '').trim();
    if (mid && mid === id) return true;
    const d = String(m.discord || '').trim().toLowerCase().replace(/^@/, '');
    if (!d) return false;
    return d === uname || d === globalName || d === String(discordUser.id);
  }) || null;
}

app.get('/auth/discord/callback', async (req, res, next) => {
  try {
    if (!discordConfigured()) return res.redirect('/');
    const { code, state } = req.query;
    if (!code || !state || state !== req.session.oauthState) {
      return res.status(400).render('error', { title: '\u062E\u0637\u0623', message: '\u0641\u0634\u0644 \u0627\u0644\u062A\u062D\u0642\u0642 \u0645\u0646 \u062A\u0633\u062C\u064A\u0644 \u0627\u0644\u062F\u062E\u0648\u0644 (state mismatch).' });
    }
    delete req.session.oauthState;
    const token = await exchangeCode(code);
    const user = await getDiscordUser(token.access_token);
    const cfg = getConfig();
    let isAdmin = true;
    let guildMember = null;
    if (cfg.discord.guildId) {
      try {
        guildMember = await getGuildMember(token.access_token, user.id);
      } catch (err) {
        return res.status(403).render('error', {
          title: '\u062A\u0639\u0630\u0631 \u0627\u0644\u062A\u062D\u0642\u0642',
          message: '\u062A\u0645 \u062A\u0633\u062C\u064A\u0644 \u0627\u0644\u062F\u062E\u0648\u0644 \u0644\u0643\u0646 \u062A\u0639\u0630\u0631 \u0627\u0644\u062A\u062D\u0642\u0642 \u0645\u0646 \u0631\u062A\u0628\u062A\u0643 \u0641\u064A \u0627\u0644\u0633\u064A\u0631\u0641\u0631. \u0627\u0644\u062A\u0641\u0627\u0635\u064A\u0644: ' + err.message
        });
      }
      const canAccess = hasRole(guildMember, cfg.discord.requiredRoleId) || hasRole(guildMember, cfg.discord.adminRoleId);
      if (!canAccess) {
        return res.status(403).render('error', { title: '\u0645\u0645\u0646\u0648\u0639', message: '\u062D\u0633\u0627\u0628\u0643 \u0644\u0627 \u064A\u0645\u0644\u0643 \u0627\u0644\u0631\u062A\u0628\u0629 \u0627\u0644\u0645\u0637\u0644\u0648\u0628\u0629 \u0644\u0644\u062F\u062E\u0648\u0644.' });
      }
      isAdmin = hasRole(guildMember, cfg.discord.adminRoleId) || !cfg.discord.adminRoleId;
    }
    const members = await all('SELECT * FROM members');
    const profile = findMemberByDiscordUser(user, members);
    if (profile && !profile.discord_id) {
      await run('UPDATE members SET discord_id=? WHERE id=?', [user.id, profile.id]);
      profile.discord_id = user.id;
    }
    req.session.user = {
      id: user.id,
      username: user.global_name || user.username,
      discriminator: user.discriminator,
      avatar: avatarUrl(user),
      isAdmin,
      memberId: profile ? profile.id : null
    };
    if (isAdmin) return res.redirect('/admin');
    if (profile) return res.redirect('/me');
    return res.status(403).render('error', {
      title: '\u062D\u0633\u0627\u0628\u0643 \u063A\u064A\u0631 \u0645\u0631\u062A\u0628\u0637',
      message: '\u062A\u0645 \u062A\u0633\u062C\u064A\u0644 \u0627\u0644\u062F\u062E\u0648\u0644 \u0628\u062F\u0633\u0643\u0648\u0631\u062F\u060C \u0644\u0643\u0646 \u062D\u0633\u0627\u0628\u0643 \u063A\u064A\u0631 \u0645\u0631\u062A\u0628\u0637 \u0628\u0639\u0636\u0648 \u0641\u064A \u0627\u0644\u0645\u0648\u0642\u0639. \u0623\u0631\u0633\u0644 \u0622\u064A\u062F\u064A \u0627\u0644\u062F\u0633\u0643\u0648\u0631\u062F \u062D\u0642\u0643 \u0644\u0644\u0623\u062F\u0645\u0646 \u0639\u0634\u0627\u0646 \u064A\u0631\u0628\u0637\u0647: ' + user.id
    });
  } catch (e) { next(e); }
});

app.post('/logout', (req, res) => {
  req.session.destroy(() => res.redirect('/'));
});

app.get('/me', requireMember, async (req, res, next) => {
  try {
    if (!req.session.user.memberId) {
      return res.status(404).render('error', { title: '\u063A\u064A\u0631 \u0645\u0631\u062A\u0628\u0637', message: '\u062D\u0633\u0627\u0628 \u0627\u0644\u0623\u062F\u0645\u0646 \u063A\u064A\u0631 \u0645\u0631\u062A\u0628\u0637 \u0628\u0639\u0636\u0648. \u0623\u0636\u0641 \u0622\u064A\u062F\u064A \u0627\u0644\u062F\u0633\u0643\u0648\u0631\u062F \u062D\u0642\u0643 \u0641\u064A \u0628\u0637\u0627\u0642\u0629 \u0627\u0644\u0639\u0636\u0648 \u0645\u0646 \u0644\u0648\u062D\u0629 \u0627\u0644\u0623\u062F\u0645\u0646.' });
    }
    const member = await get('SELECT * FROM members WHERE id=?', [req.session.user.memberId]);
    if (!member) {
      req.session.user.memberId = null;
      return res.status(404).render('error', { title: '\u063A\u064A\u0631 \u0645\u0648\u062C\u0648\u062F', message: '\u062D\u0633\u0627\u0628 \u0627\u0644\u0639\u0636\u0648 \u063A\u064A\u0631 \u0645\u0631\u062A\u0628\u0637. \u0642\u0644 \u0644\u0644\u0623\u062F\u0645\u0646 \u064A\u0636\u064A\u0641 \u0622\u064A\u062F\u064A \u0627\u0644\u062F\u0633\u0643\u0648\u0631\u062F \u062D\u0642\u0643.' });
    }
    res.render('member-profile', { title: '\u0645\u0644\u0641\u064A', member });
  } catch (e) { next(e); }
});

app.get('/admin', requireAdmin, async (req, res, next) => {
  try {
    const membersRaw = await all('SELECT * FROM members ORDER BY sort_order ASC, id DESC');
    const members = sortMembers(membersRaw);
    const gallery = await all('SELECT * FROM gallery ORDER BY sort_order ASC, id DESC');
    const streams = await all('SELECT * FROM streams ORDER BY sort_order ASC, id DESC');
    res.render('admin', { title: '\u0644\u0648\u062D\u0629 \u0627\u0644\u0623\u062F\u0645\u0646', members, gallery, streams, q: req.query });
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
    const { name, character_name, kick, discord, discord_id, bio, wave, outfit, sort_order, rank } = req.body;
    if (!name || !character_name) return res.status(400).render('error', { title: '\u062E\u0637\u0623', message: '\u0627\u0644\u0627\u0633\u0645 \u0648\u0627\u0633\u0645 \u0627\u0644\u0634\u062E\u0635\u064A\u0629 \u0645\u0637\u0644\u0648\u0628\u0627\u0646.' });
    const image = (await saveImage(req)) || (req.body.existing_image || '');
    const safeRank = ['leader','co-leader','manager','member'].includes(rank) ? rank : 'member';
    await run(
      `INSERT INTO members (name, character_name, kick, discord, discord_id, image, bio, wave, outfit, rank, sort_order) VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
      [name.trim(), character_name.trim(), (kick||'').trim(), (discord||'').trim(), (discord_id||'').trim(), image, (bio||'').trim(), (wave||'').trim(), (outfit||'').trim(), safeRank, Number(sort_order||0)]
    );
    res.redirect('/admin?member_added=1');
  } catch (e) { next(e); }
});

app.post('/admin/members/:id/edit', requireAdmin, upload.single('image'), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const existing = await get('SELECT * FROM members WHERE id=?', [id]);
    if (!existing) return res.status(404).render('error', { title: '\u063A\u064A\u0631 \u0645\u0648\u062C\u0648\u062F', message: '\u0627\u0644\u0639\u0636\u0648 \u063A\u064A\u0631 \u0645\u0648\u062C\u0648\u062F.' });
    let image = existing.image;
    if (req.file) {
      image = await saveImage(req);
      await removeImage(existing.image);
    }
    const { name, character_name, kick, discord, discord_id, bio, wave, outfit, sort_order, rank } = req.body;
    const safeRank = ['leader','co-leader','manager','member'].includes(rank) ? rank : (existing.rank || 'member');
    await run(`UPDATE members SET name=?, character_name=?, kick=?, discord=?, discord_id=?, image=?, bio=?, wave=?, outfit=?, rank=?, sort_order=? WHERE id=?`,
      [name.trim(), character_name.trim(), (kick||'').trim(), (discord||'').trim(), (discord_id||'').trim(), image, (bio||'').trim(), (wave||'').trim(), (outfit||'').trim(), safeRank, Number(sort_order||0), id]);
    res.redirect('/admin?member_saved=1');
  } catch (e) { next(e); }
});

app.post('/admin/members/:id/delete', requireAdmin, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const existing = await get('SELECT * FROM members WHERE id=?', [id]);
    if (existing) await removeImage(existing.image);
    await run('DELETE FROM members WHERE id=?', [id]);
    res.redirect('/admin?member_deleted=1');
  } catch (e) { next(e); }
});

app.post('/admin/streams', requireAdmin, upload.single('image'), async (req, res, next) => {
  try {
    const { name, kick_username, sort_order } = req.body;
    if (!name || !kick_username) return res.status(400).render('error', { title: '\u062E\u0637\u0623', message: '\u0627\u0644\u0627\u0633\u0645 \u0648\u064A\u0648\u0632\u0631 \u0627\u0644\u0643\u064A\u0643 \u0645\u0637\u0644\u0648\u0628\u0627\u0646.' });
    const image = await saveImage(req);
    await run(`INSERT INTO streams (name, kick_username, image, sort_order) VALUES (?,?,?,?)`,
      [name.trim(), kick_username.trim().replace(/^@/,''), image, Number(sort_order||0)]);
    res.redirect('/admin?stream_added=1');
  } catch (e) { next(e); }
});

app.post('/admin/streams/:id/edit', requireAdmin, upload.single('image'), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const existing = await get('SELECT * FROM streams WHERE id=?', [id]);
    if (!existing) return res.status(404).render('error', { title: '\u063A\u064A\u0631 \u0645\u0648\u062C\u0648\u062F', message: '\u0627\u0644\u0628\u062B \u063A\u064A\u0631 \u0645\u0648\u062C\u0648\u062F.' });
    let image = existing.image;
    if (req.file) {
      image = await saveImage(req);
      await removeImage(existing.image);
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
    if (existing) await removeImage(existing.image);
    await run('DELETE FROM streams WHERE id=?', [id]);
    res.redirect('/admin?stream_deleted=1');
  } catch (e) { next(e); }
});

app.post('/admin/gallery', requireAdmin, upload.single('image'), async (req, res, next) => {
  try {
    if (!req.file) return res.status(400).render('error', { title: '\u062E\u0637\u0623', message: '\u0627\u062E\u062A\u0631 \u0635\u0648\u0631\u0629 \u0623\u0648\u0644\u0627\u064B.' });
    const { title, sort_order } = req.body;
    await run(`INSERT INTO gallery (title, image, sort_order) VALUES (?,?,?)`,
      [(title||'').trim(), await saveImage(req), Number(sort_order||0)]);
    res.redirect('/admin?photo_added=1');
  } catch (e) { next(e); }
});

app.post('/admin/gallery/:id/delete', requireAdmin, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const existing = await get('SELECT * FROM gallery WHERE id=?', [id]);
    if (existing) await removeImage(existing.image);
    await run('DELETE FROM gallery WHERE id=?', [id]);
    res.redirect('/admin?photo_deleted=1');
  } catch (e) { next(e); }
});

app.use((err, req, res, next) => {
  console.error(err);
  if (res.headersSent) return next(err);
  res.status(500).render('error', { title: '\u062E\u0637\u0623', message: err.message || '\u062D\u062F\u062B \u062E\u0637\u0623 \u063A\u064A\u0631 \u0645\u062A\u0648\u0642\u0639.' });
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
