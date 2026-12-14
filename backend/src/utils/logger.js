const fs = require('fs');
const path = require('path');

const LOG_DIR = path.resolve(__dirname, '../../logs');
const REDACT_KEYS = new Set(['password', 'passwordHash', 'token', 'refreshToken', 'accessToken', 'authorization', 'cookie', 'secret']);

function sanitizeMeta(meta) {
  if (!meta || typeof meta !== 'object') return meta;
  const out = {};
  for (const [k, v] of Object.entries(meta)) {
    if (REDACT_KEYS.has(k.toLowerCase())) {
      out[k] = '[REDACTED]';
    } else if (v instanceof Error) {
      out[k] = { name: v.name, message: v.message };
    } else {
      out[k] = v;
    }
  }
  return out;
}

function writeLog(level, message, meta = null) {
  if (process.env.NODE_ENV === 'test') return;
  const entry = {
    timestamp: new Date().toISOString(),
    level,
    message,
    ...(meta ? { meta: sanitizeMeta(meta) } : {}),
  };
  const line = JSON.stringify(entry);

  if (level === 'error') {
    console.error(line);
    if (process.env.NODE_ENV === 'production') {
      try {
        fs.mkdirSync(LOG_DIR, { recursive: true });
        fs.appendFileSync(path.join(LOG_DIR, 'error.log'), `${line}\n`);
      } catch (fsErr) {
        process.stderr.write(`[LOGGER FALLBACK] Could not persist error.log: ${fsErr.message}\n`);
      }
    }
  } else if (level === 'warn') {
    console.warn(line);
  } else {
    console.log(line);
  }
}

module.exports = {
  info: (message, meta) => writeLog('info', message, meta),
  warn: (message, meta) => writeLog('warn', message, meta),
  error: (message, meta) => writeLog('error', message, meta),
};
