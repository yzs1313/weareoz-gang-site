require('dotenv').config();

function getConfig() {
  return {
    port: Number(process.env.PORT || 4000),
    baseUrl: process.env.BASE_URL || 'http://localhost:4000',
    sessionSecret: process.env.SESSION_SECRET || 'change-me',
    discord: {
      clientId: process.env.DISCORD_CLIENT_ID || '',
      clientSecret: process.env.DISCORD_CLIENT_SECRET || '',
      redirectUri: process.env.DISCORD_REDIRECT_URI || '',
      guildId: process.env.DISCORD_GUILD_ID || '',
      requiredRoleId: process.env.DISCORD_REQUIRED_ROLE_ID || '',
      adminRoleId: process.env.DISCORD_ADMIN_ROLE_ID || '',
      botToken: process.env.DISCORD_BOT_TOKEN || ''
    },
    gangName: process.env.GANG_NAME || '#WeAreOz'
  };
}

function discordConfigured() {
  return !!(process.env.DISCORD_CLIENT_ID || '').trim() && !!(process.env.DISCORD_CLIENT_SECRET || '').trim();
}

function missingDiscordKeys() {
  return ['DISCORD_CLIENT_ID', 'DISCORD_CLIENT_SECRET'].filter(k => !(process.env[k] || '').trim());
}

module.exports = { getConfig, discordConfigured, missingDiscordKeys };
