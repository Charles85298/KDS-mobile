PRAGMA foreign_keys = ON;
CREATE TABLE service_requests (
  id TEXT PRIMARY KEY,
  reference TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  email TEXT,
  zip TEXT NOT NULL,
  city TEXT,
  vehicle_year INTEGER NOT NULL,
  vehicle TEXT NOT NULL,
  service TEXT NOT NULL,
  category TEXT NOT NULL,
  preferred_date TEXT,
  location TEXT NOT NULL CHECK(location IN ('Home','Workplace','Roadside','Other')),
  contact_method TEXT NOT NULL CHECK(contact_method IN ('phone','email')),
  notes TEXT,
  consent INTEGER NOT NULL CHECK(consent = 1),
  status TEXT NOT NULL DEFAULT 'new' CHECK(status IN ('new','contacted','scheduled','completed','closed')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX service_requests_status_created ON service_requests(status, created_at DESC);
CREATE INDEX service_requests_created ON service_requests(created_at DESC);
CREATE TABLE videos (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  youtube_id TEXT NOT NULL UNIQUE CHECK(length(youtube_id)=11),
  type TEXT NOT NULL CHECK(type IN ('video','short')),
  category TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','published','archived')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  published_at TEXT
);
CREATE INDEX videos_public ON videos(status, published_at DESC);
CREATE TABLE activity_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  actor TEXT NOT NULL,
  action TEXT NOT NULL,
  entity TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX activity_created ON activity_log(created_at DESC);
