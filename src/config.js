require('dotenv').config();

function getConfig() {
  return {
    port: Number(process.env.PORT || 4000),
    baseUrl: process.env.BASE_URL || 'http://localhost:4000',
    sessionSecret: process.env.SESSION_SECRET || 'change-me',
    gangName: process.env.GANG_NAME || '#WeAreOz'
  };
}

module.exports = { getConfig };
