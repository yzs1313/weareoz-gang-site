require('dotenv').config();

const required = [
  'DISCORD_CLIENT_ID',
  'DISCORD_CLIENT_SECRET',
  'DISCORD_REDIRECT_URI',
  'DISCORD_GUILD_ID',
  'DISCORD_REQUIRED_ROLE_ID',
  'DISCORD_ADMIN_ROLE_ID'
];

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
  return required.every((k) => (process.env[k] || '').trim().length > 0);
}

function missingDiscordKeys() {
  return required.filter((k) => !(process.env[k] || '').trim());
}

module.exports = { getConfig, discordConfigured, missingDiscordKeys };
