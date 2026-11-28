const fs = require('fs');
const path = require('path');
const https = require('https');
const db = require('./db');

let _uploadsDir = null;
function uploadsDir() {
  if (!_uploadsDir) {
    // Use app userData path; set by main.js after app is ready
    const base = global.__ravenUserData || require('os').homedir();
    _uploadsDir = path.join(base, 'raven-uploads');
  }
  fs.mkdirSync(_uploadsDir, { recursive: true });
  return _uploadsDir;
}

function getSetting(key) {
  return db.get('SELECT value FROM settings WHERE key=?', key)?.value || '';
}

// ── Local server mode ────────────────────────────────────────────────────────
function uploadLocal(filename, buffer) {
  const safe = filename.replace(/[^a-zA-Z0-9._-]/g, '_');
  // Prefix with timestamp to avoid collisions
  const name = `${Date.now()}_${safe}`;
  fs.writeFileSync(path.join(uploadsDir(), name), buffer);
  const base = getSetting('img_public_url').replace(/\/$/, '');
  if (!base) throw new Error('Set a Public server URL in Settings → Image Hosting before uploading');
  return `${base}/img/${name}`;
}

// ── FTP mode ─────────────────────────────────────────────────────────────────
async function uploadFtp(filename, buffer) {
  const { Client } = require('basic-ftp');
  const client = new Client();
  client.ftp.verbose = false;
  try {
    await client.access({
      host: getSetting('ftp_host'),
      port: Number(getSetting('ftp_port')) || 21,
      user: getSetting('ftp_user'),
      password: getSetting('ftp_password'),
      secure: getSetting('ftp_secure') === 'true',
      secureOptions: { rejectUnauthorized: false },
    });
    const remotePath = getSetting('ftp_remote_path').replace(/\/$/, '') || '/';
    const webRoot   = getSetting('ftp_web_root').replace(/\/$/, '')   || '';
    const safe = `${Date.now()}_${filename.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
    const { Readable } = require('stream');
    await client.uploadFrom(Readable.from([buffer]), `${remotePath}/${safe}`);
    const domain = getSetting('ftp_public_url').replace(/\/$/, '');
    if (!domain) throw new Error('Set a Public domain URL in Settings → Image Hosting');
    // Derive public URL path by stripping the web root from the remote path
    // e.g. remotePath=/public_html/images  webRoot=/public_html  → urlPath=/images
    const urlPath = webRoot && remotePath.startsWith(webRoot)
      ? remotePath.slice(webRoot.length)
      : remotePath;
    const safeUrlPath = urlPath.startsWith('/') ? urlPath : '/' + urlPath;
    return `${domain}${safeUrlPath}/${safe}`;
  } finally {
    client.close();
  }
}

// ── imgBB mode ───────────────────────────────────────────────────────────────
function uploadImgBB(filename, buffer) {
  const apiKey = getSetting('imgbb_key');
  if (!apiKey) throw new Error('imgBB API key not configured in Settings → Image Hosting');
  const name = filename.replace(/\.[^.]+$/, '').replace(/[^a-zA-Z0-9_-]/g, '_');
  const body = `key=${encodeURIComponent(apiKey)}&name=${encodeURIComponent(name)}&image=${encodeURIComponent(buffer.toString('base64'))}`;
  return new Promise((resolve, reject) => {
    const req = https.request({
      hostname: 'api.imgbb.com', path: '/1/upload', method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'Content-Length': Buffer.byteLength(body) },
    }, res => {
      let raw = '';
      res.on('data', c => raw += c);
      res.on('end', () => {
        try {
          const j = JSON.parse(raw);
          if (j.success) resolve(j.data.url);
          else reject(new Error(j.error?.message || 'imgBB upload failed'));
        } catch { reject(new Error('imgBB response parse error')); }
      });
    });
    req.on('error', reject);
    req.write(body);
    req.end();
  });
}

// ── Public API ───────────────────────────────────────────────────────────────
async function upload(filename, buffer) {
  const method = getSetting('img_host_method') || 'local';
  if (method === 'ftp') return uploadFtp(filename, buffer);
  if (method === 'imgbb') return uploadImgBB(filename, buffer);
  return uploadLocal(filename, buffer);
}

module.exports = { upload, uploadsDir };
