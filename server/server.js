const express = require("express");
const cors = require("cors");

const {
  initDatabase,
  run,
  get,
  all
} = require("./database");

const app = express();
const PORT = 3000;

app.use(cors());
app.use(express.json({ limit: "50mb" }));

initDatabase();

function nowIso() {
  return new Date().toISOString();
}

function toIntBool(value) {
  return value ? 1 : 0;
}

// =========================
// HEALTH CHECK
// =========================

app.get("/", (req, res) => {
  res.json({
    ok: true,
    name: "VUTC Database Server",
    time: nowIso()
  });
});

app.get("/api/health", (req, res) => {
  res.json({
    ok: true,
    message: "VUTC API is running",
    time: nowIso()
  });
});

// =========================
// PARTICIPANTS
// =========================

app.get("/api/participants", async (req, res) => {
  try {
    const rows = await all(`
      SELECT *
      FROM participants
      ORDER BY created_at DESC
    `);

    res.json({
      ok: true,
      participants: rows
    });
  } catch (err) {
    res.status(500).json({
      ok: false,
      error: err.message
    });
  }
});

app.post("/api/participants", async (req, res) => {
  try {
    const {
        id,
        full_name,
        date_of_birth,
        phone,
        email,
        organization,
        participant_type
        } = req.body;

    if (!id || !full_name) {
      return res.status(400).json({
        ok: false,
        error: "Missing participant id or full_name"
      });
    }

    const t = nowIso();

    await run(
      `
      INSERT INTO participants (
        id,
        full_name,
        date_of_birth,
        phone,
        email,
        organization,
        participant_type,
        created_at,
        updated_at
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        full_name = excluded.full_name,
        date_of_birth = excluded.date_of_birth,
        phone = excluded.phone,
        email = excluded.email,
        organization = excluded.organization,
        participant_type = excluded.participant_type,
        updated_at = excluded.updated_at
      `,
      [
        id,
        full_name,
        date_of_birth || null,
        phone || null,
        email || null,
        organization || null,
        participant_type || null,
        t,
        t
      ]
    );

    res.json({
      ok: true,
      participant: {
        id,
        full_name
      }
    });
  } catch (err) {
    res.status(500).json({
      ok: false,
      error: err.message
    });
  }
});

// =========================
// SESSIONS
// =========================

app.post("/api/sessions/start", async (req, res) => {
  try {
    const {
      session_id,
      participant_id,
      participant_name,
      session_type,
      course_name,
      course_version,
      started_at,
      operator_name,
      device_name,
      raw_summary
    } = req.body;

    if (!session_id || !participant_id || !participant_name) {
      return res.status(400).json({
        ok: false,
        error: "Missing session_id, participant_id, or participant_name"
      });
    }

    const finalSessionType = session_type || "PRACTICE";
    const t = nowIso();

    await run(
      `
      INSERT INTO participants (
        id,
        full_name,
        created_at,
        updated_at
      )
      VALUES (?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        full_name = excluded.full_name,
        updated_at = excluded.updated_at
      `,
      [
        participant_id,
        participant_name,
        t,
        t
      ]
    );

    await run(
      `
      INSERT INTO sessions (
        id,
        participant_id,
        participant_name,
        session_type,
        course_name,
        course_version,
        started_at,
        status,
        operator_name,
        device_name,
        raw_summary_json,
        created_at,
        updated_at
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `,
      [
        session_id,
        participant_id,
        participant_name,
        finalSessionType,
        course_name || "VUTC_RTK_MANUAL_FLIGHT",
        course_version || "1.0",
        started_at || t,
        "RECORDING",
        operator_name || null,
        device_name || null,
        raw_summary ? JSON.stringify(raw_summary) : null,
        t,
        t
      ]
    );

    res.json({
      ok: true,
      session_id,
      session_type: finalSessionType
    });
  } catch (err) {
    res.status(500).json({
      ok: false,
      error: err.message
    });
  }
});

app.post("/api/sessions/:sessionId/records", async (req, res) => {
  try {
    const { sessionId } = req.params;
    const { records } = req.body;

    if (!Array.isArray(records)) {
      return res.status(400).json({
        ok: false,
        error: "records must be an array"
      });
    }

    for (let i = 0; i < records.length; i++) {
      const r = records[i];

      await run(
        `
        INSERT INTO flight_records (
          session_id,
          seq,
          timestamp,
          map_x,
          map_y,
          latitude,
          longitude,
          altitude_m,
          heading_deg,
          speed_mps,
          nearest_checkpoint,
          target_checkpoint,
          line_cross,
          wrong_direction,
          altitude_status,
          score,
          raw_json
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `,
        [
          sessionId,
          Number(r.seq ?? r.record_seq ?? i),
          r.timestamp || nowIso(),
          r.map_x ?? null,
          r.map_y ?? null,
          r.latitude ?? null,
          r.longitude ?? null,
          r.altitude_m ?? null,
          r.heading ?? r.heading_deg ?? null,
          r.speed_mps ?? null,
          r.nearest_checkpoint ?? null,
          r.target_checkpoint ?? null,
          toIntBool(r.line_cross),
          toIntBool(r.wrong_direction),
          r.altitude_status ?? null,
          r.score ?? null,
          JSON.stringify(r)
        ]
      );
    }

    res.json({
      ok: true,
      inserted: records.length
    });
  } catch (err) {
    res.status(500).json({
      ok: false,
      error: err.message
    });
  }
});

app.post("/api/sessions/:sessionId/violations", async (req, res) => {
  try {
    const { sessionId } = req.params;
    const { violations } = req.body;

    if (!Array.isArray(violations)) {
      return res.status(400).json({
        ok: false,
        error: "violations must be an array"
      });
    }

    for (const v of violations) {
      await run(
        `
        INSERT INTO violations (
          session_id,
          timestamp,
          type,
          detail,
          penalty,
          is_disqualifying,
          map_x,
          map_y,
          altitude_m,
          created_at
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `,
        [
          sessionId,
          v.timestamp || nowIso(),
          v.type || "UNKNOWN",
          v.detail || "",
          v.penalty ?? 0,
          toIntBool(v.is_disqualifying || String(v.type || "").includes("LIET")),
          v.map_x ?? null,
          v.map_y ?? null,
          v.altitude_m ?? null,
          nowIso()
        ]
      );
    }

    res.json({
      ok: true,
      inserted: violations.length
    });
  } catch (err) {
    res.status(500).json({
      ok: false,
      error: err.message
    });
  }
});

app.post("/api/sessions/:sessionId/finish", async (req, res) => {
  try {
    const { sessionId } = req.params;

    const {
      finished_at,
      duration_seconds,
      score,
      passed,
      disqualified,
      disqualify_reason,
      status,
      raw_summary
    } = req.body;

    const t = nowIso();

    await run(
      `
      UPDATE sessions
      SET
        finished_at = ?,
        duration_seconds = ?,
        score = ?,
        passed = ?,
        disqualified = ?,
        disqualify_reason = ?,
        status = ?,
        raw_summary_json = ?,
        updated_at = ?
      WHERE id = ?
      `,
      [
        finished_at || t,
        duration_seconds ?? null,
        score ?? null,
        toIntBool(passed),
        toIntBool(disqualified),
        disqualify_reason || null,
        status || "FINISHED",
        raw_summary ? JSON.stringify(raw_summary) : null,
        t,
        sessionId
      ]
    );

    res.json({
      ok: true,
      session_id: sessionId
    });
  } catch (err) {
    res.status(500).json({
      ok: false,
      error: err.message
    });
  }
});

app.get("/api/sessions", async (req, res) => {
  try {
    const { type, participant_id } = req.query;

    const where = [];
    const params = [];

    if (type) {
      where.push("session_type = ?");
      params.push(type);
    }

    if (participant_id) {
      where.push("participant_id = ?");
      params.push(participant_id);
    }

    const whereSql = where.length > 0 ? `WHERE ${where.join(" AND ")}` : "";

    const rows = await all(
      `
      SELECT *
      FROM sessions
      ${whereSql}
      ORDER BY started_at DESC
      `,
      params
    );

    res.json({
      ok: true,
      sessions: rows
    });
  } catch (err) {
    res.status(500).json({
      ok: false,
      error: err.message
    });
  }
});

app.get("/api/sessions/:sessionId", async (req, res) => {
  try {
    const { sessionId } = req.params;

    const session = await get(
      `
      SELECT *
      FROM sessions
      WHERE id = ?
      `,
      [sessionId]
    );

    if (!session) {
      return res.status(404).json({
        ok: false,
        error: "Session not found"
      });
    }

    const records = await all(
      `
      SELECT *
      FROM flight_records
      WHERE session_id = ?
      ORDER BY seq ASC
      `,
      [sessionId]
    );

    const violations = await all(
      `
      SELECT *
      FROM violations
      WHERE session_id = ?
      ORDER BY timestamp ASC
      `,
      [sessionId]
    );

    res.json({
      ok: true,
      session,
      records,
      violations
    });
  } catch (err) {
    res.status(500).json({
      ok: false,
      error: err.message
    });
  }
});

// =========================
// START SERVER
// =========================

app.listen(PORT, () => {
  console.log(`VUTC server running at http://localhost:${PORT}`);
});