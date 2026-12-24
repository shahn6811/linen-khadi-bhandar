export async function initialize(db) {
  await db.exec(
    "CREATE TABLE IF NOT EXISTS stock(sku TEXT,variant TEXT,qty REAL CHECK(qty>=0),PRIMARY KEY(sku,variant)); CREATE TABLE IF NOT EXISTS orders(id TEXT PRIMARY KEY,details TEXT,status TEXT)",
  );

  if (!process.env.TURSO_DATABASE_URL) {
    await db.exec("PRAGMA foreign_keys=ON;PRAGMA busy_timeout=5000;");
  }

  await db.exec(`CREATE TABLE IF NOT EXISTS audit(id INTEGER PRIMARY KEY,at TEXT NOT NULL,event TEXT NOT NULL,reference TEXT);
CREATE TABLE IF NOT EXISTS runtime(key TEXT PRIMARY KEY,value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS emails(id TEXT,status TEXT,attempts INTEGER DEFAULT 0,sent INTEGER DEFAULT 0,PRIMARY KEY(id,status));
CREATE TRIGGER IF NOT EXISTS queue_mail AFTER UPDATE OF status ON orders WHEN NEW.status IN ('paid','shipped','delivered','refunded') AND json_extract(NEW.details,'$.mode') IN ('test','live') BEGIN INSERT OR IGNORE INTO emails(id,status) VALUES(NEW.id,NEW.status); END;
CREATE UNIQUE INDEX IF NOT EXISTS checkout_key ON orders(json_extract(details,'$.requestId'));
CREATE TABLE IF NOT EXISTS inventory(id TEXT PRIMARY KEY,data TEXT);
CREATE TABLE IF NOT EXISTS photos(id TEXT PRIMARY KEY,image BLOB);
CREATE TABLE IF NOT EXISTS owner(id INTEGER PRIMARY KEY,salt TEXT,hash BLOB);
CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,kind TEXT NOT NULL,uid TEXT,expires INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS otp_challenges(key TEXT PRIMARY KEY,id TEXT NOT NULL,email TEXT NOT NULL,purpose TEXT NOT NULL,digest BLOB NOT NULL,failures INTEGER NOT NULL DEFAULT 0,until INTEGER NOT NULL,ready INTEGER NOT NULL DEFAULT 0,salt TEXT,file TEXT);
CREATE TABLE IF NOT EXISTS rate_limits(key TEXT PRIMARY KEY,count INTEGER NOT NULL,last INTEGER NOT NULL,until INTEGER NOT NULL);`);

  await db.exec(`CREATE TABLE IF NOT EXISTS settings(id INTEGER PRIMARY KEY CHECK(id=1),data TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS changes(id INTEGER PRIMARY KEY CHECK(id=1),revision INTEGER NOT NULL);
INSERT OR IGNORE INTO changes VALUES(1,0);`);

  await db.exec(`
CREATE TABLE IF NOT EXISTS members(id TEXT PRIMARY KEY, username TEXT UNIQUE NOT NULL, salt TEXT NOT NULL, digest BLOB NOT NULL, role TEXT NOT NULL, secret BLOB,step INTEGER DEFAULT -1);
CREATE TABLE IF NOT EXISTS verified_emails(member TEXT PRIMARY KEY,email TEXT UNIQUE NOT NULL,at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS verified_phones(member TEXT PRIMARY KEY,phone TEXT UNIQUE NOT NULL,at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS profiles(member TEXT PRIMARY KEY,name TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS subscriptions(id TEXT PRIMARY KEY,endpoint TEXT NOT NULL,audience TEXT NOT NULL,device TEXT NOT NULL,lang TEXT NOT NULL,payload TEXT NOT NULL,created INTEGER NOT NULL, UNIQUE(endpoint,audience));
CREATE TABLE IF NOT EXISTS push_jobs(id INTEGER PRIMARY KEY,sub TEXT REFERENCES subscriptions(id) ON DELETE CASCADE, event TEXT,sku TEXT,variant TEXT,created INTEGER,attempts INTEGER DEFAULT 0,retry INTEGER DEFAULT 0);
CREATE INDEX IF NOT EXISTS push_due ON push_jobs(retry,id);
CREATE TABLE IF NOT EXISTS addresses(id TEXT PRIMARY KEY,member TEXT NOT NULL,data TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS reviews(member TEXT,sku TEXT,stars INTEGER,body TEXT,status TEXT,at TEXT,PRIMARY KEY(member,sku));
CREATE TABLE IF NOT EXISTS watches(member TEXT,sku TEXT,variant TEXT,PRIMARY KEY(member,sku,variant));
CREATE TABLE IF NOT EXISTS cases(id TEXT PRIMARY KEY,oid TEXT,kind TEXT,reason TEXT,line INTEGER,size TEXT,state TEXT,at TEXT,note TEXT);
CREATE INDEX IF NOT EXISTS case_order ON cases(oid);
CREATE TABLE IF NOT EXISTS referrals(member TEXT PRIMARY KEY,referrer TEXT);
CREATE TABLE IF NOT EXISTS review_media(member TEXT,sku TEXT,photo TEXT UNIQUE,PRIMARY KEY(member,sku));
CREATE TABLE IF NOT EXISTS wishlist(member TEXT,sku TEXT,PRIMARY KEY(member,sku));CREATE TABLE IF NOT EXISTS notes(member TEXT PRIMARY KEY,note TEXT);
CREATE TABLE IF NOT EXISTS purchases(at TEXT,supplier TEXT,sku TEXT,variant TEXT,qty REAL,cost INTEGER);
CREATE TABLE IF NOT EXISTS schedules(code TEXT PRIMARY KEY,starts TEXT);
CREATE TABLE IF NOT EXISTS movements(at TEXT,sku TEXT,variant TEXT,before REAL,after REAL);
CREATE TRIGGER IF NOT EXISTS member_status AFTER UPDATE OF status ON orders WHEN NEW.status<>OLD.status AND NEW.status IN ('paid','packed','shipped','delivered','cancelled','refunded','test-refunded') BEGIN INSERT INTO push_jobs(sub,event,created) SELECT id,'status',unixepoch() FROM subscriptions WHERE audience=json_extract(NEW.details,'$.member');END;
CREATE TRIGGER IF NOT EXISTS member_case AFTER UPDATE OF state ON cases WHEN NEW.state<>OLD.state BEGIN INSERT INTO push_jobs(sub,event,created) SELECT id,'status',unixepoch() FROM subscriptions WHERE audience=(SELECT json_extract(details,'$.member') FROM orders WHERE id=NEW.oid);END;
CREATE TRIGGER IF NOT EXISTS notify_low AFTER INSERT ON movements WHEN NEW.after<=COALESCE((SELECT json_extract(value,'$.threshold') FROM runtime WHERE key='policy'),3) AND NEW.before>COALESCE((SELECT json_extract(value,'$.threshold') FROM runtime WHERE key='policy'),3) BEGIN INSERT INTO push_jobs(sub,event,sku,variant,created) SELECT id,'low',NEW.sku,NEW.variant,unixepoch() FROM subscriptions WHERE audience='owner';END;
CREATE TRIGGER IF NOT EXISTS notify_cod AFTER INSERT ON orders WHEN NEW.status='cod-due' BEGIN INSERT INTO push_jobs(sub,event,created) SELECT id,'cod',unixepoch() FROM subscriptions WHERE audience='owner';END;
CREATE TRIGGER IF NOT EXISTS move_update AFTER UPDATE OF qty ON stock WHEN OLD.qty<>NEW.qty BEGIN INSERT INTO movements VALUES(datetime('now'),NEW.sku,NEW.variant,OLD.qty,NEW.qty); END;
CREATE TRIGGER IF NOT EXISTS move_insert BEFORE INSERT ON stock BEGIN INSERT INTO movements SELECT datetime('now'),NEW.sku,NEW.variant,qty,NEW.qty FROM stock WHERE sku=NEW.sku AND variant=NEW.variant AND qty<>NEW.qty; END;
CREATE TABLE IF NOT EXISTS promotions(code TEXT PRIMARY KEY,percent INTEGER,minimum INTEGER,expires TEXT);
CREATE TABLE IF NOT EXISTS costs(sku TEXT PRIMARY KEY,amount INTEGER);
CREATE TABLE IF NOT EXISTS expenses(id TEXT PRIMARY KEY,day TEXT,label TEXT,amount INTEGER);
CREATE TABLE IF NOT EXISTS counter_sales(id TEXT PRIMARY KEY,day TEXT NOT NULL,sku TEXT NOT NULL,variant TEXT NOT NULL,qty REAL NOT NULL,amount REAL NOT NULL,actor TEXT NOT NULL,at TEXT NOT NULL);
CREATE TRIGGER IF NOT EXISTS alert_order_INSERT AFTER INSERT ON orders WHEN NEW.status IN ('test-paid','paid')  BEGIN INSERT INTO push_jobs(sub,event,created) SELECT id,'order',unixepoch() FROM subscriptions WHERE audience='owner'; END;
CREATE TRIGGER IF NOT EXISTS alert_stock_INSERT BEFORE INSERT ON stock BEGIN INSERT INTO push_jobs(sub,event,sku,variant,created) SELECT s.id,'stock',w.sku,w.variant,unixepoch() FROM watches w JOIN subscriptions s ON s.audience=w.member WHERE w.sku=NEW.sku AND (NEW.variant=w.variant OR NEW.variant='roll') AND COALESCE((SELECT qty FROM stock WHERE sku=NEW.sku AND variant=NEW.variant),0)<CASE WHEN NEW.variant='roll' THEN CAST(w.variant AS REAL) ELSE 1 END AND NEW.qty>=CASE WHEN NEW.variant='roll' THEN CAST(w.variant AS REAL) ELSE 1 END; END;
CREATE TRIGGER IF NOT EXISTS alert_order_UPDATE AFTER UPDATE ON orders WHEN NEW.status IN ('test-paid','paid') AND NEW.status<>OLD.status BEGIN INSERT INTO push_jobs(sub,event,created) SELECT id,'order',unixepoch() FROM subscriptions WHERE audience='owner'; END;
CREATE TRIGGER IF NOT EXISTS alert_stock_UPDATE BEFORE UPDATE ON stock BEGIN INSERT INTO push_jobs(sub,event,sku,variant,created) SELECT s.id,'stock',w.sku,w.variant,unixepoch() FROM watches w JOIN subscriptions s ON s.audience=w.member WHERE w.sku=NEW.sku AND (NEW.variant=w.variant OR NEW.variant='roll') AND COALESCE((SELECT qty FROM stock WHERE sku=NEW.sku AND variant=NEW.variant),0)<CASE WHEN NEW.variant='roll' THEN CAST(w.variant AS REAL) ELSE 1 END AND NEW.qty>=CASE WHEN NEW.variant='roll' THEN CAST(w.variant AS REAL) ELSE 1 END; END;
CREATE INDEX IF NOT EXISTS member_orders ON orders(json_extract(details,'$.member'));`);

  await db.exec(`CREATE TABLE IF NOT EXISTS service_jobs(cid TEXT,kind TEXT,state TEXT,ref TEXT DEFAULT '',updated INTEGER DEFAULT 0,PRIMARY KEY(cid,kind));
CREATE TABLE IF NOT EXISTS google_identity(subject TEXT PRIMARY KEY,member TEXT UNIQUE NOT NULL);CREATE TABLE IF NOT EXISTS cart_consent(member TEXT PRIMARY KEY,email TEXT,lang TEXT,since INTEGER,last INTEGER DEFAULT 0,state TEXT DEFAULT '');
CREATE TRIGGER IF NOT EXISTS revoke_cart_mail AFTER UPDATE OF email ON verified_emails WHEN NEW.email<>OLD.email BEGIN DELETE FROM cart_consent WHERE member=OLD.member;END;
CREATE TABLE IF NOT EXISTS carts(member TEXT PRIMARY KEY, items TEXT, touched INTEGER);
CREATE TRIGGER IF NOT EXISTS cart_paid AFTER UPDATE OF status ON orders WHEN NEW.status IN ('paid','cod-review') BEGIN DELETE FROM carts WHERE member=json_extract(NEW.details,'$.member') AND touched<=unixepoch(json_extract(NEW.details,'$.date')) AND json_extract(NEW.details,'$.fromCart')=1; END;
CREATE TABLE IF NOT EXISTS messages(oid TEXT, state TEXT, delivery TEXT DEFAULT 'queued', PRIMARY KEY(oid,state));
CREATE TRIGGER IF NOT EXISTS order_message AFTER UPDATE OF status ON orders WHEN NEW.status<>OLD.status AND NEW.status IN ('cod-review','cod-due','paid','shipped','delivered','cancelled','refunded') AND json_extract(NEW.details,'$.mode')='live' AND json_extract(NEW.details,'$.whatsappOptIn')=1 BEGIN INSERT OR IGNORE INTO messages(oid,state) VALUES(NEW.id,NEW.status);END;
CREATE TRIGGER IF NOT EXISTS verify_cod AFTER UPDATE OF status ON orders WHEN NEW.status='cod-review' AND OLD.status='pending' BEGIN INSERT INTO push_jobs(sub,event,created) SELECT id,'order',unixepoch() FROM subscriptions WHERE audience='owner'; END;`);

  // A small revision counter keeps storefront refreshes cheap even when stock is edited from another process.
  for (const table of ["stock", "inventory", "settings", "reviews"])
    for (const event of ["INSERT", "DELETE", "UPDATE"])
      await db.exec(`CREATE TRIGGER IF NOT EXISTS refresh_${table}_${event} AFTER ${event} ON ${table}
      BEGIN UPDATE changes SET revision=revision+1 WHERE id=1; END;`);

  // Performance indexes for common filters, lookups, and background jobs (additive only).
  await db.exec(`CREATE INDEX IF NOT EXISTS orders_status ON orders(status);
CREATE INDEX IF NOT EXISTS orders_phone ON orders(json_extract(details,'$.phone'));
CREATE INDEX IF NOT EXISTS emails_pending ON emails(sent,attempts);
CREATE INDEX IF NOT EXISTS reviews_status_at ON reviews(status,at);
CREATE INDEX IF NOT EXISTS sessions_expires ON sessions(expires);
CREATE INDEX IF NOT EXISTS sessions_kind_uid ON sessions(kind,uid);
CREATE INDEX IF NOT EXISTS counter_sales_day ON counter_sales(day);`);

  // Additive audit columns for actor, client IP, and scrubbed metadata.
  const auditCols = new Set(
    (await db.prepare("PRAGMA table_info(audit)").all()).map((c) => c.name),
  );
  for (const col of ["actor", "ip", "meta"]) {
    if (!auditCols.has(col))
      await db.exec(`ALTER TABLE audit ADD COLUMN ${col} TEXT`);
  }
}