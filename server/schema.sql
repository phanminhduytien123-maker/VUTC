CREATE TABLE IF NOT EXISTS participants (
  id TEXT PRIMARY KEY,
  full_name TEXT NOT NULL,
  date_of_birth TEXT,
  phone TEXT,
  email TEXT,
  organization TEXT,
  participant_type TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,

  participant_id TEXT NOT NULL,
  participant_name TEXT NOT NULL,

  session_type TEXT NOT NULL,
  course_name TEXT,
  course_version TEXT,

  started_at TEXT NOT NULL,
  finished_at TEXT,

  duration_seconds REAL,

  score REAL DEFAULT 100,
  passed INTEGER DEFAULT 0,
  disqualified INTEGER DEFAULT 0,
  disqualify_reason TEXT,

  status TEXT NOT NULL,

  operator_name TEXT,
  device_name TEXT,

  raw_summary_json TEXT,

  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,

  FOREIGN KEY (participant_id) REFERENCES participants(id)
);

CREATE TABLE IF NOT EXISTS flight_records (
  id INTEGER PRIMARY KEY AUTOINCREMENT,

  session_id TEXT NOT NULL,
  seq INTEGER NOT NULL,

  timestamp TEXT NOT NULL,

  map_x REAL,
  map_y REAL,

  latitude REAL,
  longitude REAL,

  altitude_m REAL,
  heading_deg REAL,
  speed_mps REAL,

  nearest_checkpoint TEXT,
  target_checkpoint TEXT,

  line_cross INTEGER DEFAULT 0,
  wrong_direction INTEGER DEFAULT 0,

  altitude_status TEXT,
  score REAL,

  raw_json TEXT,

  FOREIGN KEY (session_id) REFERENCES sessions(id)
);

CREATE TABLE IF NOT EXISTS violations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,

  session_id TEXT NOT NULL,

  timestamp TEXT NOT NULL,
  type TEXT NOT NULL,
  detail TEXT,

  penalty REAL DEFAULT 0,
  is_disqualifying INTEGER DEFAULT 0,

  map_x REAL,
  map_y REAL,
  altitude_m REAL,

  created_at TEXT NOT NULL,

  FOREIGN KEY (session_id) REFERENCES sessions(id)
);

CREATE TABLE IF NOT EXISTS review_decisions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,

  session_id TEXT NOT NULL,
  participant_id TEXT NOT NULL,

  decision TEXT NOT NULL,
  reviewer_name TEXT,
  note TEXT,

  reviewed_at TEXT NOT NULL,

  FOREIGN KEY (session_id) REFERENCES sessions(id),
  FOREIGN KEY (participant_id) REFERENCES participants(id)
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,

  actor TEXT,
  action TEXT NOT NULL,
  target_type TEXT,
  target_id TEXT,

  detail_json TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_sessions_participant_id
ON sessions(participant_id);

CREATE INDEX IF NOT EXISTS idx_sessions_type
ON sessions(session_type);

CREATE INDEX IF NOT EXISTS idx_flight_records_session_id
ON flight_records(session_id);

CREATE INDEX IF NOT EXISTS idx_violations_session_id
ON violations(session_id);