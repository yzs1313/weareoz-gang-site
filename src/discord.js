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
  const res = await fetch(`https://discord.com/api/users/@me/guilds/${c.discord.guildId}/member`, {
    headers: { Authorization: `Bearer ${accessToken}` }
  });
  if (res.ok) return res.json();

  if (c.discord.botToken) {
    const res2 = await fetch(`https://discord.com/api/guilds/${c.discord.guildId}/members/${userId}`, {
      headers: { Authorization: `Bot ${c.discord.botToken}` }
    });
    if (res2.ok) return res2.json();
    const t2 = await res2.text();
    throw new Error('Bot member fetch failed: ' + t2);
  }
  const t = await res.text();
  throw new Error('Member fetch failed: ' + t);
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
