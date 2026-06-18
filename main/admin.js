const API_BASE_URL = "http://localhost:3000/api";

const btnImportExcelDb = document.getElementById("btnImportExcelDb");
const btnRefreshDb = document.getElementById("btnRefreshDb");
const inputExcelDb = document.getElementById("inputExcelDb");

const statParticipants = document.getElementById("statParticipants");
const statSessions = document.getElementById("statSessions");
const statExam = document.getElementById("statExam");
const statPractice = document.getElementById("statPractice");

const searchParticipant = document.getElementById("searchParticipant");

const adminParticipantsBody = document.getElementById("adminParticipantsBody");
const adminSessionsBody = document.getElementById("adminSessionsBody");
const selectedParticipantTitle = document.getElementById("selectedParticipantTitle");
const sessionDetailBox = document.getElementById("sessionDetailBox");

let participantsCache = [];
let sessionsCache = [];
let selectedParticipantId = null;

function bindClick(element, handler) {
  if (!element) return;
  element.addEventListener("click", handler);
}

async function apiRequest(path, options = {}) {
  const res = await fetch(`${API_BASE_URL}${path}`, {
    headers: {
      "Content-Type": "application/json"
    },
    ...options
  });

  const data = await res.json();

  if (!res.ok || data.ok === false) {
    throw new Error(data.error || `API error: ${res.status}`);
  }

  return data;
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function normalizeText(value) {
  return String(value ?? "").trim();
}

function getRowValue(row, keys) {
  for (const key of keys) {
    if (row[key] !== undefined && row[key] !== null && String(row[key]).trim() !== "") {
      return String(row[key]).trim();
    }
  }

  return "";
}

async function loadDbData() {
  try {
    adminParticipantsBody.innerHTML = `
      <tr>
        <td colspan="7">Loading participants...</td>
      </tr>
    `;

    const participantsResult = await apiRequest("/participants");
    const sessionsResult = await apiRequest("/sessions");

    participantsCache = participantsResult.participants || [];
    sessionsCache = sessionsResult.sessions || [];

    renderStats();
    renderParticipants();

    if (selectedParticipantId) {
      renderParticipantSessions(selectedParticipantId);
    }
  } catch (err) {
    adminParticipantsBody.innerHTML = `
      <tr>
        <td colspan="7">DB error: ${escapeHtml(err.message)}</td>
      </tr>
    `;
  }
}

function renderStats() {
  const examCount = sessionsCache.filter((s) => s.session_type === "EXAM").length;
  const practiceCount = sessionsCache.filter((s) => s.session_type === "PRACTICE").length;

  statParticipants.textContent = participantsCache.length;
  statSessions.textContent = sessionsCache.length;
  statExam.textContent = examCount;
  statPractice.textContent = practiceCount;
}

function renderParticipants() {
  const keyword = normalizeText(searchParticipant?.value).toLowerCase();

  const filtered = participantsCache.filter((p) => {
    const text = [
      p.id,
      p.full_name,
      p.phone,
      p.participant_type
    ].join(" ").toLowerCase();

    return text.includes(keyword);
  });

  if (filtered.length === 0) {
    adminParticipantsBody.innerHTML = `
      <tr>
        <td colspan="7">Không có thí sinh.</td>
      </tr>
    `;
    return;
  }

  adminParticipantsBody.innerHTML = filtered.map((p) => {
    const sessions = sessionsCache.filter((s) => s.participant_id === p.id);
    const examCount = sessions.filter((s) => s.session_type === "EXAM").length;
    const practiceCount = sessions.filter((s) => s.session_type === "PRACTICE").length;

    return `
      <tr>
        <td>${escapeHtml(p.id)}</td>
        <td>${escapeHtml(p.full_name)}</td>
        <td>${escapeHtml(p.phone || "")}</td>
        <td>${escapeHtml(p.participant_type || "")}</td>
        <td>${examCount}</td>
        <td>${practiceCount}</td>
        <td>
          <button class="data-link-btn" data-user-id="${escapeHtml(p.id)}">
            Dữ liệu bay
          </button>
        </td>
      </tr>
    `;
  }).join("");

  document.querySelectorAll(".data-link-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const userId = btn.dataset.userId;
      selectParticipant(userId);
    });
  });
}

function selectParticipant(userId) {
  selectedParticipantId = userId;

  const participant = participantsCache.find((p) => p.id === userId);

  selectedParticipantTitle.textContent =
    participant
      ? `Dữ liệu bay của ${participant.full_name} (${participant.id})`
      : `Dữ liệu bay của ${userId}`;

  renderParticipantSessions(userId);

  const newUrl = new URL(window.location.href);
  newUrl.searchParams.set("user_id", userId);
  window.history.replaceState({}, "", newUrl.toString());
}

function renderParticipantSessions(userId) {
  const sessions = sessionsCache
    .filter((s) => s.participant_id === userId)
    .sort((a, b) => String(b.started_at).localeCompare(String(a.started_at)));

  if (sessions.length === 0) {
    adminSessionsBody.innerHTML = `
      <tr>
        <td colspan="7">Thí sinh này chưa có dữ liệu bay.</td>
      </tr>
    `;

    sessionDetailBox.textContent = "Chưa có session.";
    return;
  }

  adminSessionsBody.innerHTML = sessions.map((s) => {
    const typeBadge =
      s.session_type === "EXAM"
        ? `<span class="badge badge-exam">EXAM</span>`
        : `<span class="badge badge-practice">PRACTICE</span>`;

    const statusClass =
      s.status === "DISQUALIFIED"
        ? "badge-disqualified"
        : s.status === "FINISHED"
          ? "badge-finished"
          : "badge-recording";

    return `
      <tr>
        <td>${escapeHtml(s.id)}</td>
        <td>${typeBadge}</td>
        <td>${escapeHtml(s.started_at || "")}</td>
        <td>${escapeHtml(s.finished_at || "")}</td>
        <td>${Number(s.score ?? 0).toFixed(2)}</td>
        <td><span class="badge ${statusClass}">${escapeHtml(s.status)}</span></td>
        <td>
          <button class="data-link-btn" data-session-id="${escapeHtml(s.id)}">
            Xem log
          </button>
        </td>
      </tr>
    `;
  }).join("");

  document.querySelectorAll("[data-session-id]").forEach((btn) => {
    btn.addEventListener("click", () => {
      loadSessionDetail(btn.dataset.sessionId);
    });
  });
}

async function loadSessionDetail(sessionId) {
  try {
    sessionDetailBox.textContent = "Loading session detail...";

    const result = await apiRequest(`/sessions/${encodeURIComponent(sessionId)}`);

    const session = result.session;
    const records = result.records || [];
    const violations = result.violations || [];

    const summary = {
      session_id: session.id,
      participant_id: session.participant_id,
      participant_name: session.participant_name,
      session_type: session.session_type,
      status: session.status,
      started_at: session.started_at,
      finished_at: session.finished_at,
      duration_seconds: session.duration_seconds,
      score: session.score,
      passed: Boolean(session.passed),
      disqualified: Boolean(session.disqualified),
      disqualify_reason: session.disqualify_reason,
      records_count: records.length,
      violations_count: violations.length
    };

    const lastRecord = records.length > 0 ? records[records.length - 1] : null;

    sessionDetailBox.innerHTML = `
      <div><strong>Session Summary</strong></div>
      <pre>${escapeHtml(JSON.stringify(summary, null, 2))}</pre>

      <div><strong>Last Record</strong></div>
      <pre>${escapeHtml(JSON.stringify(lastRecord, null, 2))}</pre>

      <div><strong>Violations</strong></div>
      <pre>${escapeHtml(JSON.stringify(violations, null, 2))}</pre>

      <div style="margin-top: 12px;">
        <a href="${API_BASE_URL}/sessions/${encodeURIComponent(sessionId)}" target="_blank">
          Mở dữ liệu JSON đầy đủ
        </a>
      </div>
    `;
  } catch (err) {
    sessionDetailBox.textContent = `Cannot load session: ${err.message}`;
  }
}

function openImportExcel() {
  inputExcelDb.value = "";
  inputExcelDb.click();
}

async function handleExcelImport(event) {
  const file = event.target.files?.[0];
  if (!file) return;

  try {
    const arrayBuffer = await file.arrayBuffer();
    const workbook = XLSX.read(arrayBuffer, { type: "array" });
    const firstSheetName = workbook.SheetNames[0];
    const sheet = workbook.Sheets[firstSheetName];

    const rows = XLSX.utils.sheet_to_json(sheet, {
      defval: ""
    });

    if (rows.length === 0) {
      alert("File Excel không có dữ liệu.");
      return;
    }

    let successCount = 0;
    let failCount = 0;

    for (const row of rows) {
      const userId = getRowValue(row, [
        "user_id",
        "User ID",
        "USER_ID",
        "Mã thí sinh",
        "Ma thi sinh"
      ]);

      const fullName = getRowValue(row, [
        "participant_name",
        "full_name",
        "name",
        "Tên",
        "Ho ten",
        "Họ tên",
        "Họ tên"
      ]);

      const phone = getRowValue(row, [
        "phone",
        "Phone",
        "Số điện thoại",
        "So dien thoai",
        "sdt",
        "SDT"
      ]);

      const participantType = getRowValue(row, [
        "participant_type",
        "Loại thí sinh",
        "Loai thi sinh",
        "type",
        "Type"
      ]);

      if (!userId || !fullName) {
        failCount++;
        continue;
      }

      await apiRequest("/participants", {
        method: "POST",
        body: JSON.stringify({
          id: userId,
          full_name: fullName,
          phone,
          participant_type: participantType
        })
      });

      successCount++;
    }

    alert(`Import xong. Thành công: ${successCount}, lỗi: ${failCount}`);

    await loadDbData();
  } catch (err) {
    alert("Lỗi import Excel: " + err.message);
  }
}

function initFromUrl() {
  const url = new URL(window.location.href);
  const userId = url.searchParams.get("user_id");

  if (userId) {
    selectedParticipantId = userId;
  }
}

bindClick(btnImportExcelDb, openImportExcel);
bindClick(btnRefreshDb, loadDbData);

if (inputExcelDb) {
  inputExcelDb.addEventListener("change", handleExcelImport);
}

if (searchParticipant) {
  searchParticipant.addEventListener("input", renderParticipants);
}

initFromUrl();
loadDbData().then(() => {
  if (selectedParticipantId) {
    selectParticipant(selectedParticipantId);
  }
});