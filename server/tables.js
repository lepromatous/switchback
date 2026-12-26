// The database's tables. The server makes them itself the first time someone opens the site, so there's nothing to set up.
export const TABLES = [
  // open: "yes" or "no" for the whole People part. salt, bossmail and the rest are kept by the server.
  'CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL)',
  // Volunteers. `key` is a hash; only the volunteer's own device holds the real one.
  `CREATE TABLE IF NOT EXISTS helpers (
    id TEXT PRIMARY KEY, key TEXT NOT NULL, status TEXT NOT NULL, name TEXT NOT NULL, emp TEXT NOT NULL,
    role TEXT NOT NULL, langs TEXT NOT NULL, offers TEXT NOT NULL, about TEXT NOT NULL, contact TEXT NOT NULL,
    weekly INTEGER NOT NULL, made INTEGER NOT NULL,
    alert TEXT NOT NULL DEFAULT '', alert_ok INTEGER NOT NULL DEFAULT 0, lang TEXT NOT NULL DEFAULT 'en')`,
  // Notes to volunteers, and problem reports. Deleted after 30 days.
  `CREATE TABLE IF NOT EXISTS notes (
    id TEXT PRIMARY KEY, key TEXT NOT NULL, helper TEXT NOT NULL, status TEXT NOT NULL, name TEXT NOT NULL,
    job TEXT NOT NULL, kind TEXT NOT NULL, body TEXT NOT NULL, contact TEXT NOT NULL,
    reply TEXT NOT NULL DEFAULT '', report TEXT NOT NULL DEFAULT '', made INTEGER NOT NULL, answered INTEGER,
    alert TEXT NOT NULL DEFAULT '', alert_ok INTEGER NOT NULL DEFAULT 0, lang TEXT NOT NULL DEFAULT 'en')`,
  'CREATE INDEX IF NOT EXISTS notes_helper ON notes (helper, made)',
  // Counts that keep anyone from flooding the site. No addresses are stored, only hashes.
  'CREATE TABLE IF NOT EXISTS limits (k TEXT PRIMARY KEY, n INTEGER NOT NULL, until INTEGER NOT NULL)',
  // Links sent in emails.
  'CREATE TABLE IF NOT EXISTS links (hash TEXT PRIMARY KEY, ref TEXT NOT NULL, until INTEGER NOT NULL)',
  'CREATE INDEX IF NOT EXISTS links_ref ON links (ref)',
];

const read = async db =>
  Object.fromEntries((await db.prepare('SELECT key, value FROM settings').all()).results.map(r => [r.key, r.value]));

/** The settings table as an object. In a brand-new database, makes the tables first. */
export async function readSettings(db) {
  const found = await read(db).catch(error => {
    if (/no such table/i.test(error?.message ?? '')) return {};
    throw error;
  });
  if (found.salt) return found;
  await db.batch(TABLES.map(sql => db.prepare(sql)));
  const salt = [...crypto.getRandomValues(new Uint8Array(16))].map(x => x.toString(16).padStart(2, '0')).join('');
  await db.prepare("INSERT OR IGNORE INTO settings VALUES ('salt', ?1)").bind(salt).run(); // two first visitors can't clash
  return read(db);
}
