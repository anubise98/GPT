CREATE TABLE IF NOT EXISTS auth_records (
 key TEXT PRIMARY KEY NOT NULL,
 value TEXT NOT NULL CHECK(json_valid(value))
);
