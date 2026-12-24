const { put, head, del } = require('@vercel/blob');

function enabled() {
  return !!(process.env.VERCEL && process.env.BLOB_READ_WRITE_TOKEN);
}
function token() {
  return process.env.BLOB_READ_WRITE_TOKEN;
}

async function putUpload(name, body, contentType) {
  const res = await put(`uploads/${name}`, body, {
    token: token(),
    access: 'public',
    addRandomSuffix: false,
    allowOverwrite: true,
    contentType: contentType || 'application/octet-stream'
  });
  return `/uploads/${encodeURIComponent(name)}`;
}

async function getUpload(name) {
  try {
    const info = await head(`uploads/${name}`, { token: token() });
    if (!info) return null;
    const r = await fetch(info.url);
    if (!r.ok) return null;
    return {
      buffer: Buffer.from(await r.arrayBuffer()),
      contentType: info.contentType || 'application/octet-stream'
    };
  } catch (e) {
    if (e && (e.status === 404 || /404|not found/i.test(e.message))) return null;
    throw e;
  }
}

async function deleteUpload(name) {
  try {
    await del(`uploads/${name}`, { token: token() });
  } catch (e) { /* ignore missing blobs */ }
}

module.exports = { enabled, putUpload, getUpload, deleteUpload };
