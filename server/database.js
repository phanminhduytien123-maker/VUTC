const path = require("path");
const fs = require("fs");
const sqlite3 = require("sqlite3").verbose();

const DB_PATH = path.join(__dirname, "vutc.db");
const SCHEMA_PATH = path.join(__dirname, "schema.sql");

const db = new sqlite3.Database(DB_PATH, (err) => {
  if (err) {
    console.error("Cannot open database:", err.message);
    process.exit(1);
  }

  console.log("Database connected:", DB_PATH);
});

function initDatabase() {
  const schema = fs.readFileSync(SCHEMA_PATH, "utf8");

  db.exec(schema, (err) => {
    if (err) {
      console.error("Cannot initialize schema:", err.message);
      process.exit(1);
    }

    runMigrations();

    console.log("Database schema ready.");
  });
}

function runMigrations() {
  addColumnIfNotExists(
    "participants",
    "participant_type",
    "TEXT"
  );
}

function addColumnIfNotExists(tableName, columnName, columnType) {
  db.all(`PRAGMA table_info(${tableName})`, [], (err, rows) => {
    if (err) {
      console.error("Cannot check table columns:", err.message);
      return;
    }

    const exists = rows.some((row) => row.name === columnName);

    if (exists) return;

    db.run(
      `ALTER TABLE ${tableName} ADD COLUMN ${columnName} ${columnType}`,
      [],
      (alterErr) => {
        if (alterErr) {
          console.error(`Cannot add column ${columnName}:`, alterErr.message);
          return;
        }

        console.log(`Migration added column: ${tableName}.${columnName}`);
      }
    );
  });
}

function run(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function (err) {
      if (err) {
        reject(err);
        return;
      }

      resolve({
        lastID: this.lastID,
        changes: this.changes
      });
    });
  });
}

function get(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) => {
      if (err) {
        reject(err);
        return;
      }

      resolve(row);
    });
  });
}

function all(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => {
      if (err) {
        reject(err);
        return;
      }

      resolve(rows);
    });
  });
}

module.exports = {
  db,
  initDatabase,
  run,
  get,
  all
};