// A private mailbox for job alerts that employers email out. Mail to it is kept in the database and never forwarded,
// so it doesn't reach anyone's inbox. Nothing here puts a job on the site.
// It does nothing until Cloudflare is told to send an address's mail to this Worker.
const LARGEST = 1_500_000; // bytes; the database takes up to 2 million in one row
const MOST = 200; // emails kept; the oldest go first
const DAYS = 30;

const TABLE = `CREATE TABLE IF NOT EXISTS alerts (
  id TEXT PRIMARY KEY, sender TEXT NOT NULL, subject TEXT NOT NULL, raw TEXT NOT NULL, made INTEGER NOT NULL)`;

/** Keeps one email. An error here makes the sender try again later, so a busy moment loses nothing. */
export async function keep(message, db, now = Date.now()) {
  if (message.rawSize > LARGEST) return message.setReject('Message too large');
  const raw = await new Response(message.raw).text();
  await db.batch([
    db.prepare(TABLE),
    db
      .prepare('INSERT INTO alerts VALUES (?1, ?2, ?3, ?4, ?5)')
      .bind(crypto.randomUUID(), message.from, message.headers.get('subject') ?? '', raw, now),
    db.prepare('DELETE FROM alerts WHERE made < ?1').bind(now - DAYS * 864e5),
    db.prepare('DELETE FROM alerts WHERE id NOT IN (SELECT id FROM alerts ORDER BY made DESC LIMIT ?1)').bind(MOST),
  ]);
}
