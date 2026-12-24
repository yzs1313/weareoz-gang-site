const { getConfig } = require('./config');

function getRedirectUri(c = getConfig()) {
  return (c.discord.redirectUri || `${c.baseUrl.replace(/\/$/, '')}/auth/discord/callback`).trim();
}

function makeAuthorizeUrl(state) {
  const c = getConfig();
  const params = new URLSearchParams({
    client_id: c.discord.clientId,
    redirect_uri: getRedirectUri(c),
    response_type: 'code',
    scope: c.discord.guildId ? 'identify guilds.members.read' : 'identify',
    state,
    prompt: 'consent'
  });
  return `https://discord.com/api/oauth2/authorize?${params.toString()}`;
}

async function exchangeCode(code) {
  const c = getConfig();
  const body = new URLSearchParams({
    client_id: c.discord.clientId,
    client_secret: c.discord.clientSecret,
    grant_type: 'authorization_code',
    code,
    redirect_uri: getRedirectUri(c)
  });
  const res = await fetch('https://discord.com/api/oauth2/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error('Token exchange failed: ' + text);
  }
  return res.json();
}

async function getDiscordUser(accessToken) {
  const res = await fetch('https://discord.com/api/users/@me', {
    headers: { Authorization: `Bearer ${accessToken}` }
  });
  if (!res.ok) throw new Error('Failed to fetch user');
  return res.json();
}

async function getGuildMember(accessToken, userId) {
  const c = getConfig();
  let oauthErr = '';
  // Prefer the bot token: it always returns the full, authoritative role list.
  if (c.discord.botToken && userId) {
    const botRes = await fetch(`https://discord.com/api/guilds/${c.discord.guildId}/members/${userId}`, {
      headers: { Authorization: `Bot ${c.discord.botToken}` }
    });
    if (botRes.ok) return botRes.json();
    oauthErr = 'Bot member fetch failed: ' + (await botRes.text());
  }
  const res = await fetch(`https://discord.com/api/users/@me/guilds/${c.discord.guildId}/member`, {
    headers: { Authorization: `Bearer ${accessToken}` }
  });
  if (res.ok) return res.json();
  throw new Error(oauthErr || 'Member fetch failed: ' + (await res.text()));
}

function hasRole(member, roleId) {
  return !!roleId && Array.isArray(member.roles) && member.roles.includes(roleId);
}

function avatarUrl(user) {
  if (user.avatar) {
    const ext = user.avatar.startsWith('a_') ? 'gif' : 'png';
    return `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.${ext}?size=128`;
  }
  const idx = user.discriminator && user.discriminator !== '0'
    ? Number(user.discriminator) % 5
    : Number((BigInt(user.id) >> 22n) % 6n);
  return `https://cdn.discordapp.com/embed/avatars/${idx}.png`;
}

module.exports = { getRedirectUri, makeAuthorizeUrl, exchangeCode, getDiscordUser, getGuildMember, hasRole, avatarUrl };
