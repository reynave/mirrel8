const crypto = require('crypto');

/**
 * Penyimpanan sesi installer di memori proses.
 * Dipakai agar wizard multi-langkah tidak butuh dependency tambahan (express-session).
 * Sesi kedaluwarsa otomatis setelah 30 menit tidak aktif.
 */
const TTL_MS = 30 * 60 * 1000;
const sessions = new Map();

function createSession() {
  const now = Date.now();
  const session = {
    id: crypto.randomBytes(24).toString('hex'),
    csrf: crypto.randomBytes(24).toString('hex'),
    data: {},
    createdAt: now,
    updatedAt: now,
  };

  sessions.set(session.id, session);
  return session;
}

/**
 * Mengambil sesi yang masih valid (sekaligus memperpanjang TTL).
 *
 * @param {string|undefined} id
 * @returns {object|null}
 */
function getSession(id) {
  if (!id) {
    return null;
  }

  const session = sessions.get(id);
  if (!session) {
    return null;
  }

  if (Date.now() - session.updatedAt > TTL_MS) {
    sessions.delete(id);
    return null;
  }

  session.updatedAt = Date.now();
  return session;
}

function saveSession(session) {
  session.updatedAt = Date.now();
  sessions.set(session.id, session);
}

function destroySession(id) {
  sessions.delete(id);
}

function cleanup() {
  const now = Date.now();

  for (const [id, session] of sessions) {
    if (now - session.updatedAt > TTL_MS) {
      sessions.delete(id);
    }
  }
}

const timer = setInterval(cleanup, 5 * 60 * 1000);
timer.unref();

module.exports = { createSession, getSession, saveSession, destroySession };
