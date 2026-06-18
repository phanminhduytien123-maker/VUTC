
// =====================================================
// DOM
// =====================================================
const dbStatus = document.getElementById("dbStatus");

const canvas = document.getElementById("courseCanvas");
const ctx = canvas.getContext("2d");

const btnStart = document.getElementById("btnStart");
const btnFinish = document.getElementById("btnFinish");
const btnReset = document.getElementById("btnReset");

const btnUploadLog = document.getElementById("btnUploadLog");
const btnReplayStart = document.getElementById("btnReplayStart");
const btnReplayPause = document.getElementById("btnReplayPause");
const btnReplayReset = document.getElementById("btnReplayReset");

const btnImportParticipants = document.getElementById("btnImportParticipants");
const btnExportSession = document.getElementById("btnExportSession");

const btnExportLog = document.getElementById("btnExportLog");
const btnExportInput = document.getElementById("btnExportInput");
const btnExportImage = document.getElementById("btnExportImage");

const uploadLogFile = document.getElementById("uploadLogFile");
const uploadParticipantsFile = document.getElementById("uploadParticipantsFile");

const participantSelect = document.getElementById("participantSelect");
const participantsTableBody = document.getElementById("participantsTableBody");

const inputUserId = document.getElementById("inputUserId");
const inputUserName = document.getElementById("inputUserName");
const loadedUserLabel = document.getElementById("loadedUserLabel");

const telemetryX = document.getElementById("telemetryX");
const telemetryY = document.getElementById("telemetryY");
const telemetryAlt = document.getElementById("telemetryAlt");
const telemetryHeading = document.getElementById("telemetryHeading");
const telemetrySpeed = document.getElementById("telemetrySpeed");
const telemetryNearest = document.getElementById("telemetryNearest");
const telemetryTarget = document.getElementById("telemetryTarget");
const telemetryLine = document.getElementById("telemetryLine");
const telemetryLogCount = document.getElementById("telemetryLogCount");

const scoreValue = document.getElementById("scoreValue");
const lineCrossCount = document.getElementById("lineCrossCount");
const wrongDirectionCount = document.getElementById("wrongDirectionCount");
const checkpointProgress = document.getElementById("checkpointProgress");
const flightStatus = document.getElementById("flightStatus");

const violationList = document.getElementById("violationList");

const altitudeMarker = document.getElementById("altitudeMarker");
const altitudeTargetMarker = document.getElementById("altitudeTargetMarker");
const altitudeCurrent = document.getElementById("altitudeCurrent");
const altitudeAllowed = document.getElementById("altitudeAllowed");
const altitudeTargetText = document.getElementById("altitudeTargetText");
const altitudeViolationTimer = document.getElementById("altitudeViolationTimer");
const altitudeRuleStatus = document.getElementById("altitudeRuleStatus");
const windSpeedInput = document.getElementById("windSpeedInput");
const windAllowanceText = document.getElementById("windAllowanceText");

const btnTabExam = document.getElementById("btnTabExam");
const btnTabReplay = document.getElementById("btnTabReplay");

const examTabContent = document.getElementById("examTabContent");
const replayTabContent = document.getElementById("replayTabContent");

const inputSessionType = document.getElementById("inputSessionType");
const mqttStatus = document.getElementById("mqttStatus");
const mqttDeviceId = document.getElementById("mqttDeviceId");
const mqttTimestamp = document.getElementById("mqttTimestamp");
const mqttLatitude = document.getElementById("mqttLatitude");
const mqttLongitude = document.getElementById("mqttLongitude");
const mqttAltitude = document.getElementById("mqttAltitude");
const mqttYaw = document.getElementById("mqttYaw");
const mqttRtk = document.getElementById("mqttRtk");
const mqttSatellites = document.getElementById("mqttSatellites");
const mqttHdop = document.getElementById("mqttHdop");
const mqttRawLog = document.getElementById("mqttRawLog");

// =====================================================
// CONFIG
// =====================================================

const RTK_CONFIG = {
  originLat: 10.762622,
  originLon: 106.660177,
  originPixelX: COURSE.H.x,
  originPixelY: COURSE.H.y,
  pixelsPerMeter: COURSE.pixelsPerMeter,
  baselineLengthM: 0.50,
  mountingOffsetDeg: -90,
  rtkStatus: "FIX",
  satellites: 21
};

const LOG_INTERVAL_MS = 250;
const REPLAY_INTERVAL_MS = 250;
const VLOS_RULES = {
  // Vì chưa có loại drone cụ thể, dùng giới hạn chung 3–10m
  minAltitudeM: 3.0,
  maxAltitudeM: 10.0,

  // Sau khi cất cánh 5 giây mới bắt đầu chấm độ cao
  altitudeCheckDelayAfterTakeoffS: 5.0,

  // Nếu ngoài điều kiện liên tục 5 giây => điểm liệt
  continuousViolationLimitS: 5.0,

  // M4: trong 5 giây phải đạt độ cao hiện tại +3m, không vượt 10m
  m4ClimbRequiredM: 3.0,
  m4ClimbTimeLimitS: 5.0,
  m4TargetToleranceM: 0.6,

  // M5: trong 5 giây phải hạ về H chuẩn ±0.6m
  m5DescentTimeLimitS: 5.0,
  m5TargetToleranceM: 0.6,
  penaltyM5AltitudeFail: 2,

  // Trừ điểm
  penaltyAltitudeViolation: 2,
  penaltyM4AltitudeFail: 2,
  penaltyCourseOverTimePerMinute: 1,

  // Tổng thời gian sa hình 10 phút
  maxCourseTimeS: 600
};

// =====================================================
// STATE
// =====================================================

const API_BASE_URL = "http://localhost:3000/api";

let dbSessionId = null;
let dbPendingRecords = [];
let dbLastFlushMs = 0;
let dbSentViolationCount = 0;
let dbOnline = false;

const DB_FLUSH_INTERVAL_MS = 2500;
const DB_RECORD_BATCH_SIZE = 20;

const drone = {
  x: COURSE.H.x,
  y: COURSE.H.y,
  heading: 0,
  altitude: 0,
  groundSpeed: 0,

  maxForwardSpeed: 130,
  maxLateralSpeed: 95,
  yawRate: 120,
  climbRate: 2.0,
  maxAltitude: 45
};

const keys = {
  w: false,
  a: false,
  s: false,
  d: false,
  q: false,
  e: false,
  z: false,
  c: false,
  space: false
};

let isRecording = false;
let isFinished = false;
let flightStartMs = null;
let takeoffDetectedMs = null;
let standardAltitudeH = null;

let altitudeRuleStarted = false;
let altitudeRuleEnded = false;

let altitudeViolationActive = false;
let altitudeViolationStartMs = null;
let altitudeViolationDisqualified = false;

let lineViolationContinuousStartMs = null;
let lineViolationDisqualified = false;

let disqualified = false;
let disqualifyReason = "";

let m4AltitudeStage = {
  active: false,
  checked: false,
  startMs: null,
  baseAltitudeM: null,
  targetAltitudeM: null,
  reached: false
};

let m5DescentStage = {
  active: false,
  checked: false,
  startMs: null,
  targetAltitudeM: null,
  reached: false
};

let courseOvertimePenaltyMinutes = 0;

let lastFrameTime = performance.now();
let lastLogTime = 0;

let logRecords = [];
let pathPoints = [];
let violations = [];

let score = 100.0;
let lineCrossEvents = 0;
let wrongDirectionEvents = 0;

let currentTargetIndex = 1;
let lastLineViolationState = false;
let lastWrongCheckpoint = null;

let participants = [];
let activeSessionMeta = null;

let replayPayload = null;
let replayRecords = [];
let replayIndex = 0;
let replayTimer = null;
let isReplayMode = false;

let activeUiTab = "exam";

// =====================================================
// MAIN LOOP
// =====================================================

function animationLoop(now) {
  const dt = Math.min((now - lastFrameTime) / 1000, 0.05);
  lastFrameTime = now;

  updateDrone(dt);
  updateRecording(now);
  drawScene();
  updatePanel();

  requestAnimationFrame(animationLoop);
}

function updateDrone(dt) {
  if (!isRecording || isFinished) return;

  if (keys.z) drone.altitude += drone.climbRate * dt;
  if (keys.c) drone.altitude -= drone.climbRate * dt;

  drone.altitude = clamp(drone.altitude, 0, drone.maxAltitude);

  const isAirborne = drone.altitude > 0.2;

  if (!isAirborne) {
    drone.groundSpeed = 0;
    return;
  }

  if (keys.q) drone.heading -= drone.yawRate * dt;
  if (keys.e) drone.heading += drone.yawRate * dt;

  drone.heading = normalizeAngle(drone.heading);

  let forward = 0;
  if (keys.w) forward += 1;
  if (keys.s) forward -= 1;

  let lateral = 0;
  if (keys.d) lateral += 1;
  if (keys.a) lateral -= 1;

  if (keys.space) {
    forward = 0;
    lateral = 0;
  }

  const rad = degreesToRadians(drone.heading);

  const forwardX = Math.sin(rad);
  const forwardY = -Math.cos(rad);

  const rightX = Math.cos(rad);
  const rightY = Math.sin(rad);

  const vx =
    forwardX * forward * drone.maxForwardSpeed +
    rightX * lateral * drone.maxLateralSpeed;

  const vy =
    forwardY * forward * drone.maxForwardSpeed +
    rightY * lateral * drone.maxLateralSpeed;

  drone.x += vx * dt;
  drone.y += vy * dt;

  drone.groundSpeed = Math.sqrt(vx * vx + vy * vy);

  drone.x = clamp(drone.x, 0, COURSE.width);
  drone.y = clamp(drone.y, 0, COURSE.height);
}

// =====================================================
// RECORDING
// =====================================================

function updateRecording(now) {
  if (!isRecording || isFinished) return;

  if (now - lastLogTime < LOG_INTERVAL_MS) return;

  lastLogTime = now;

  captureLogSnapshot(new Date().toISOString());
}

function captureLogSnapshot(timestamp) {
  const nearest = getNearestCheckpoint(drone.x, drone.y);
  const lineViolation = checkLineViolation(drone.x, drone.y);
  const wrongDirection = detectCheckpointProgress(nearest);
  evaluateVlosRules(timestamp, lineViolation);

  if (lineViolation && !lastLineViolationState) {
    lineCrossEvents++;
    score -= 2.0;

    addViolation({
      type: "CAN_VACH",
      timestamp,
      detail: `Cán vạch hoặc ra khỏi hành lang tại x=${drone.x.toFixed(1)}, y=${drone.y.toFixed(1)}`
    });
  }

  lastLineViolationState = lineViolation;

  if (wrongDirection) {
    wrongDirectionEvents++;
    score -= 8.0;

    addViolation({
      type: "SAI_HUONG",
      timestamp,
      detail: `Sai checkpoint. Nearest=${nearest.checkpoint.id}, Target=${getTargetCheckpointId()}`
    });
  }

  score = Math.max(0, score);

  const user = getCurrentUserMeta();

  const windRule = getCurrentWindRule();

  const record = {
    seq: logRecords.length,
    timestamp,
    user_id: activeSessionMeta?.user?.id ?? user.id,
    user_name: activeSessionMeta?.user?.name ?? user.name,
    session_id: activeSessionMeta?.session?.id ?? "unknown_session",

    map_x: round2(drone.x),
    map_y: round2(drone.y),
    altitude_m: round2(drone.altitude),
    heading: round2(drone.heading),
    speed_px_s: round2(drone.groundSpeed),
    speed_mps: round2(drone.groundSpeed / RTK_CONFIG.pixelsPerMeter),
    is_stationary: drone.groundSpeed < 0.01,

    nearest_checkpoint: nearest.checkpoint.id,
    nearest_checkpoint_distance: round2(nearest.distance),
    target_checkpoint: getTargetCheckpointId(),
    line_cross: lineViolation,
    wrong_direction: wrongDirection,
    score: round2(score),

    altitude_rule_started: altitudeRuleStarted,
    altitude_rule_ended: altitudeRuleEnded,
    altitude_status: getAltitudeRuleStatusText(),

    wind_speed_mps: windSpeedInput?.value === "" ? null : Number(windSpeedInput.value),
    wind_rule: windRule,
    wind_multiplier: windRule.multiplier,

    m4_altitude_target_m: m4AltitudeStage.targetAltitudeM,
    m5_descent_target_m: m5DescentStage.targetAltitudeM,
    standard_altitude_h_m: standardAltitudeH,
    disqualified,
    disqualify_reason: disqualifyReason,
  };

  logRecords.push(record);

  pathPoints.push({
    x: drone.x,
    y: drone.y,
    lineViolation,
    stationary: record.is_stationary
  });
}

function detectCheckpointProgress(nearest) {
  const cpId = nearest.checkpoint.id;
  const cpRadiusPx = getCheckpointDetectRadiusPx(nearest.checkpoint.id);

  if (nearest.distance > cpRadiusPx) {
    lastWrongCheckpoint = null;
    return false;
  } 
  const targetId = getTargetCheckpointId();

  if (cpId === targetId) {
    handleCheckpointReached(cpId);

    currentTargetIndex = Math.min(
      currentTargetIndex + 1,
      REQUIRED_SEQUENCE.length - 1
    );

    lastWrongCheckpoint = null;
    return false;
  }

  const previousId = REQUIRED_SEQUENCE[Math.max(0, currentTargetIndex - 1)];

  if (cpId === previousId) {
    return false;
  }

  if (lastWrongCheckpoint === cpId) {
    return false;
  }

  lastWrongCheckpoint = cpId;
  return true;
}

function getTargetCheckpointId() {
  return REQUIRED_SEQUENCE[currentTargetIndex] ?? "DONE";
}

function addViolation(v) {
  violations.push(v);
  renderViolationItem(v, true);
}

function renderViolationItem(v, prepend = false) {
  const div = document.createElement("div");
  div.className = "violation-item";

  div.innerHTML = `
    <div class="violation-time">${escapeHtml(v.timestamp)}</div>
    <div class="violation-type">${escapeHtml(v.type)}</div>
    <div>${escapeHtml(v.detail)}</div>
  `;

  if (prepend) {
    violationList.prepend(div);
  } else {
    violationList.appendChild(div);
  }
}

function renderViolationList() {
  violationList.innerHTML = "";

  if (!violations || violations.length === 0) {
    violationList.innerHTML = `
      <div class="violation-item">
        <div class="violation-type">NO VIOLATION</div>
        <div>Không có lỗi được ghi nhận trong log.</div>
      </div>
    `;
    return;
  }

  for (const v of violations) {
    renderViolationItem(v, false);
  }
}

// =====================================================
// DRAWING
// =====================================================

function drawScene() {
  drawCourse(ctx);
  drawPath(ctx);
  drawDrone(ctx);
}

function drawPath(ctx) {
  ctx.save();

  for (const p of pathPoints) {
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.stationary ? 4.2 : 3.5, 0, Math.PI * 2);

    if (p.lineViolation) {
      ctx.fillStyle = "#ef4444";
    } else if (p.stationary) {
      ctx.fillStyle = "#facc15";
    } else {
      ctx.fillStyle = "#22c55e";
    }

    ctx.fill();
  }

  ctx.restore();
}

function drawDrone(ctx) {
  ctx.save();

  const lineViolation = checkLineViolation(drone.x, drone.y);
  const isAirborne = drone.altitude > 0.2;

  ctx.translate(drone.x, drone.y);
  ctx.rotate(degreesToRadians(drone.heading));

  ctx.beginPath();
  ctx.ellipse(0, 8, 18, 8, 0, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(0, 0, 0, 0.28)";
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(0, -34);
  ctx.lineTo(24, 30);
  ctx.lineTo(0, 14);
  ctx.lineTo(-26, 30);
  ctx.closePath();

  if (!isAirborne) {
    ctx.fillStyle = "#cbd5e1";
  } else if (lineViolation) {
    ctx.fillStyle = "#ff3b30";
  } else {
    ctx.fillStyle = "#00CC33";
  }

  ctx.fill();

  ctx.lineWidth = 2;
  ctx.strokeStyle = "#111827";
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(-16, 20);
  ctx.lineTo(-2, 12);
  ctx.lineTo(-6, -10);
  ctx.closePath();
  ctx.fillStyle = "#ffffff";
  ctx.fill();

  ctx.beginPath();
  ctx.arc(0, 12, 3.5, 0, Math.PI * 2);
  ctx.fillStyle = "#020617";
  ctx.fill();

  ctx.restore();
}

// =====================================================
// VLOS RULE ENGINE
// =====================================================

function resetVlosRuleState() {
  flightStartMs = null;
  takeoffDetectedMs = null;

  altitudeRuleStarted = false;
  altitudeRuleEnded = false;

  altitudeViolationActive = false;
  altitudeViolationStartMs = null;
  altitudeViolationDisqualified = false;

  lineViolationContinuousStartMs = null;
  lineViolationDisqualified = false;

  disqualified = false;
  disqualifyReason = "";

  m4AltitudeStage = {
    active: false,
    checked: false,
    startMs: null,
    baseAltitudeM: null,
    targetAltitudeM: null,
    reached: false
  };

  m5DescentStage = {
    active: false,
    checked: false,
    startMs: null,
    targetAltitudeM: null,
    reached: false
  };

  courseOvertimePenaltyMinutes = 0;
}

function evaluateVlosRules(timestamp, lineViolation) {
  if (!isRecording || isFinished || disqualified) return;

  const now = performance.now();

  detectTakeoffStart(now);
  evaluateAltitudeRuleStart(now);
  evaluateCourseOvertime(now, timestamp);

  if (!altitudeRuleStarted || altitudeRuleEnded) {
    return;
  }

  evaluateAltitudeRange(now, timestamp);
  evaluateM4AltitudeStage(now, timestamp);
  evaluateM5DescentStage(now, timestamp);
  evaluateContinuousLineViolation(now, timestamp, lineViolation);
}

function detectTakeoffStart(now) {
  if (takeoffDetectedMs !== null) return;

  // Xem như đã cất cánh khi vượt 0.5m
  if (drone.altitude > 0.5) {
    takeoffDetectedMs = now;
  }
}

function evaluateAltitudeRuleStart(now) {
  if (altitudeRuleStarted) return;
  if (takeoffDetectedMs === null) return;

  const elapsedAfterTakeoffS = (now - takeoffDetectedMs) / 1000;

  if (elapsedAfterTakeoffS >= VLOS_RULES.altitudeCheckDelayAfterTakeoffS) {
    altitudeRuleStarted = true;

  standardAltitudeH = clamp(
    drone.altitude,
    VLOS_RULES.minAltitudeM,
    VLOS_RULES.maxAltitudeM
  );  

    addViolation({
      type: "ALTITUDE_RULE_START",
      timestamp: new Date().toISOString(),
      detail: "Bắt đầu áp dụng điều kiện độ cao VLOS sau 5 giây kể từ khi cất cánh."
    });
  }
}

function evaluateAltitudeRange(now, timestamp) {
  const altitude = drone.altitude;

  const outOfRange =
    altitude < VLOS_RULES.minAltitudeM ||
    altitude > VLOS_RULES.maxAltitudeM;

  if (outOfRange && !altitudeViolationActive) {
    altitudeViolationActive = true;
    altitudeViolationStartMs = now;
  }

  if (!outOfRange && altitudeViolationActive) {
    const durationS = (now - altitudeViolationStartMs) / 1000;

    if (durationS > 0 && durationS < VLOS_RULES.continuousViolationLimitS) {
      score -= VLOS_RULES.penaltyAltitudeViolation;
      score = Math.max(0, score);

      addViolation({
        type: "SAI_DO_CAO",
        timestamp,
        detail:
          `Độ cao ngoài khoảng ${VLOS_RULES.minAltitudeM}-${VLOS_RULES.maxAltitudeM}m ` +
          `trong ${durationS.toFixed(2)}s. Trừ ${VLOS_RULES.penaltyAltitudeViolation} điểm. ` +
          `Altitude=${altitude.toFixed(2)}m`
      });
    }

    altitudeViolationActive = false;
    altitudeViolationStartMs = null;
  }

  if (outOfRange && altitudeViolationActive && !altitudeViolationDisqualified) {
    const durationS = (now - altitudeViolationStartMs) / 1000;

    if (durationS >= VLOS_RULES.continuousViolationLimitS) {
      altitudeViolationDisqualified = true;

      disqualifyRule(
        "DIEM_LIET_DO_CAO",
        timestamp,
        `Độ cao ngoài khoảng ${VLOS_RULES.minAltitudeM}-${VLOS_RULES.maxAltitudeM}m liên tục ${durationS.toFixed(2)}s.`
      );
    }
  }
}

function evaluateM4AltitudeStage(now, timestamp) {
  if (!m4AltitudeStage.active || m4AltitudeStage.checked) return;

  const target = m4AltitudeStage.targetAltitudeM;
  const altitude = drone.altitude;

  if (altitude > VLOS_RULES.maxAltitudeM) {
    m4AltitudeStage.checked = true;

    disqualifyRule(
      "DIEM_LIET_M4_VUOT_10M",
      timestamp,
      `Tại M4, UAV vượt quá giới hạn ${VLOS_RULES.maxAltitudeM}m. Altitude=${altitude.toFixed(2)}m`
    );

    return;
  }

  const adjustedToleranceM =
    applyWindAllowance(VLOS_RULES.m4TargetToleranceM);

  const reached =
    Math.abs(altitude - target) <= adjustedToleranceM;

  if (reached) {
    m4AltitudeStage.reached = true;
    m4AltitudeStage.checked = true;
    m4AltitudeStage.active = false;

    addViolation({
      type: "M4_ALTITUDE_OK",
      timestamp,
      detail:
        `Đã đạt độ cao yêu cầu tại M4. Target=${target.toFixed(2)}m, ` +
        `Current=${altitude.toFixed(2)}m`
    });

    return;
  }

  const elapsedS = (now - m4AltitudeStage.startMs) / 1000;

  if (elapsedS >= VLOS_RULES.m4ClimbTimeLimitS) {
    m4AltitudeStage.checked = true;
    m4AltitudeStage.active = false;

    score -= VLOS_RULES.penaltyM4AltitudeFail;
    score = Math.max(0, score);

    addViolation({
      type: "M4_DO_CAO_CHUA_DAT",
      timestamp,
      detail:
        `Sau ${elapsedS.toFixed(2)}s tại M4 chưa đạt độ cao yêu cầu. ` +
        `Target=${target.toFixed(2)}m, Current=${altitude.toFixed(2)}m. ` +
        `Trừ ${VLOS_RULES.penaltyM4AltitudeFail} điểm.`
    });
  }
}

function evaluateM5DescentStage(now, timestamp) {
  if (!m5DescentStage.active || m5DescentStage.checked) return;

  const target = m5DescentStage.targetAltitudeM;
  const altitude = drone.altitude;

  const adjustedToleranceM =
    applyWindAllowance(VLOS_RULES.m5TargetToleranceM);

  const reached =
    Math.abs(altitude - target) <= adjustedToleranceM;

  if (reached) {
    m5DescentStage.reached = true;
    m5DescentStage.checked = true;
    m5DescentStage.active = false;

    addViolation({
      type: "M5_DESCENT_OK",
      timestamp,
      detail:
        `Đã hạ về H chuẩn tại M5. Target=${target.toFixed(2)}m, ` +
        `Current=${altitude.toFixed(2)}m.`
    });

    return;
  }

  const elapsedS = (now - m5DescentStage.startMs) / 1000;

  if (elapsedS >= VLOS_RULES.m5DescentTimeLimitS) {
    m5DescentStage.checked = true;
    m5DescentStage.active = false;

    score -= VLOS_RULES.penaltyM5AltitudeFail;
    score = Math.max(0, score);

    addViolation({
      type: "M5_DO_CAO_CHUA_HA",
      timestamp,
      detail:
        `Sau ${elapsedS.toFixed(2)}s tại M5 chưa hạ về H±0.6m. ` +
        `Target=${target.toFixed(2)}m, Current=${altitude.toFixed(2)}m. ` +
        `Trừ ${VLOS_RULES.penaltyM5AltitudeFail} điểm.`
    });
  }
}

function evaluateContinuousLineViolation(now, timestamp, lineViolation) {
  if (altitudeRuleEnded) return;

  if (lineViolation && lineViolationContinuousStartMs === null) {
    lineViolationContinuousStartMs = now;
  }

  if (!lineViolation) {
    lineViolationContinuousStartMs = null;
    return;
  }

  if (lineViolationContinuousStartMs !== null && !lineViolationDisqualified) {
    const durationS = (now - lineViolationContinuousStartMs) / 1000;

    if (durationS >= VLOS_RULES.continuousViolationLimitS) {
      lineViolationDisqualified = true;

      disqualifyRule(
        "DIEM_LIET_PHAM_VACH_5S",
        timestamp,
        `UAV phạm vạch hoặc ra khỏi hành lang liên tục ${durationS.toFixed(2)}s.`
      );
    }
  }
}

function evaluateCourseOvertime(now, timestamp) {
  if (flightStartMs === null || altitudeRuleEnded) return;

  const elapsedS = (now - flightStartMs) / 1000;

  if (elapsedS <= VLOS_RULES.maxCourseTimeS) return;

  const overMinutes = Math.floor((elapsedS - VLOS_RULES.maxCourseTimeS) / 60) + 1;

  if (overMinutes > courseOvertimePenaltyMinutes) {
    const delta = overMinutes - courseOvertimePenaltyMinutes;
    courseOvertimePenaltyMinutes = overMinutes;

    const penalty = delta * VLOS_RULES.penaltyCourseOverTimePerMinute;

    score -= penalty;
    score = Math.max(0, score);

    addViolation({
      type: "QUA_THOI_GIAN",
      timestamp,
      detail:
        `Quá thời gian sa hình 10 phút. Quá ${overMinutes} phút. ` +
        `Trừ thêm ${penalty} điểm.`
    });
  }
}

function handleCheckpointReached(cpId) {
  const now = performance.now();

  if (cpId === "M4" && !m4AltitudeStage.checked) {
    const baseAltitude = drone.altitude;

    const rawTarget =
      baseAltitude + VLOS_RULES.m4ClimbRequiredM;

    const targetAltitude =
      Math.min(rawTarget, VLOS_RULES.maxAltitudeM);

    m4AltitudeStage.active = true;
    m4AltitudeStage.checked = false;
    m4AltitudeStage.startMs = now;
    m4AltitudeStage.baseAltitudeM = baseAltitude;
    m4AltitudeStage.targetAltitudeM = targetAltitude;
    m4AltitudeStage.reached = false;

    addViolation({
      type: "M4_ALTITUDE_TARGET",
      timestamp: new Date().toISOString(),
      detail:
        `Tới M4. Yêu cầu trong 5s nâng từ ${baseAltitude.toFixed(2)}m ` +
        `lên ${targetAltitude.toFixed(2)}m, không vượt ${VLOS_RULES.maxAltitudeM}m.`
    });
  }

  if (cpId === "M5" && !m5DescentStage.checked) {
    const targetAltitude =
      standardAltitudeH !== null
        ? standardAltitudeH
        : clamp(drone.altitude, VLOS_RULES.minAltitudeM, VLOS_RULES.maxAltitudeM);

    m5DescentStage.active = true;
    m5DescentStage.checked = false;
    m5DescentStage.startMs = now;
    m5DescentStage.targetAltitudeM = targetAltitude;
    m5DescentStage.reached = false;

    addViolation({
      type: "M5_DESCENT_TARGET",
      timestamp: new Date().toISOString(),
      detail:
        `Tới M5. Yêu cầu trong 5s hạ về H chuẩn ${targetAltitude.toFixed(2)}m ` +
        `với dung sai ±${VLOS_RULES.m5TargetToleranceM.toFixed(1)}m.`
    });
  }

  // Nếu tới H ở checkpoint cuối cùng thì kết thúc áp dụng điều kiện độ cao
  const isFinalH =
    cpId === "H" &&
    currentTargetIndex === REQUIRED_SEQUENCE.length - 1;

  if (isFinalH) {
    altitudeRuleEnded = true;

    addViolation({
      type: "ALTITUDE_RULE_END",
      timestamp: new Date().toISOString(),
      detail: "Kết thúc áp dụng điều kiện độ cao vì UAV đã về H cuối sa hình."
    });
  }
}

function disqualifyRule(type, timestamp, detail) {
  if (disqualified) return;

  disqualified = true;
  disqualifyReason = detail;

  addViolation({
    type,
    timestamp,
    detail: `ĐIỂM LIỆT: ${detail}`
  });

  flightStatus.textContent = "ĐIỂM LIỆT";

  // Dừng bài thi khi điểm liệt
  isRecording = false;
  isFinished = true;
}

function getAltitudeViolationDurationS() {
  if (!altitudeViolationActive || altitudeViolationStartMs === null) {
    return 0;
  }

  return (performance.now() - altitudeViolationStartMs) / 1000;
}

function getAltitudeRuleStatusText() {
  if (disqualified) return "DIEM LIET";
  if (altitudeRuleEnded) return "ENDED";
  if (!altitudeRuleStarted) return "WAIT";

  if (m4AltitudeStage.active) {
    return "M4_CLIMB";
  }

  if (m5DescentStage.active) {
    return "M5_DESCENT";
  }

  const altitude = drone.altitude;

  if (
    altitude < VLOS_RULES.minAltitudeM ||
    altitude > VLOS_RULES.maxAltitudeM
  ) {
    return "OUT_OF_RANGE";
  }

  return "OK";
}

function getAltitudeRuleStatusLabel(status) {
  const labels = {
    WAIT: "CHỜ",
    OK: "KHÔNG",
    OUT_OF_RANGE: "NGOÀI ĐỘ CAO CHO PHÉP",
    M4_CLIMB: "TĂNG ĐỘ CAO - M4",
    M5_DESCENT: "HẠ ĐỘ CAO - M5",
    ENDED: "KẾT THÚC",
    DIEM_LIET: "ĐIỂM LIỆT"
  };

  return labels[status] || status;
}

function updateAltitudeMonitor() {
  if (!altitudeMarker) return;

  const minM = 0;
  const maxM = VLOS_RULES.maxAltitudeM;

  const altitude = clamp(drone.altitude, minM, maxM);

  const altitudePercent =
    100 - ((altitude - minM) / (maxM - minM)) * 100;

  altitudeMarker.style.top = `${altitudePercent}%`;

  let targetM = null;
  let targetLabel = "3–10 m";

  if (m4AltitudeStage.active || m4AltitudeStage.checked) {
    targetM = m4AltitudeStage.targetAltitudeM;
    targetLabel = `M4: ${targetM?.toFixed(2) ?? "--"} m`;
  }

  if (m5DescentStage.active || m5DescentStage.checked) {
    targetM = m5DescentStage.targetAltitudeM;
    targetLabel = `M5: ${targetM?.toFixed(2) ?? "--"} m`;
  }

  if (targetM !== null && altitudeTargetMarker) {
    const clampedTarget = clamp(targetM, minM, maxM);

    const targetPercent =
      100 - ((clampedTarget - minM) / (maxM - minM)) * 100;

    altitudeTargetMarker.style.display = "block";
    altitudeTargetMarker.style.top = `${targetPercent}%`;
  } else if (altitudeTargetMarker) {
    altitudeTargetMarker.style.display = "none";
  }

  const status = getAltitudeRuleStatusText();
  const violationS = getAltitudeViolationDurationS();

  altitudeCurrent.textContent = `${drone.altitude.toFixed(2)} m`;
  altitudeAllowed.textContent = `${VLOS_RULES.minAltitudeM}-${VLOS_RULES.maxAltitudeM} m`;

  altitudeTargetText.textContent = targetLabel;

  altitudeViolationTimer.textContent =
    `${violationS.toFixed(2)} / ${VLOS_RULES.continuousViolationLimitS.toFixed(2)}s`;

  altitudeRuleStatus.textContent = getAltitudeRuleStatusLabel(status);
  altitudeRuleStatus.className = "";

  if (status === "OK") {
    altitudeRuleStatus.classList.add("rule-ok");
  } else if (status === "WAIT" || status === "M4_CLIMB") {
    altitudeRuleStatus.classList.add("rule-warn");
  } else if (status === "OUT_OF_RANGE") {
    altitudeRuleStatus.classList.add("rule-bad");
  } else if (status === "DIEM_LIET") {
    altitudeRuleStatus.classList.add("rule-liet");
  }
}

function calculateWindAllowancePercent(windSpeedMps) {
  if (!Number.isFinite(windSpeedMps)) return null;

  // Tạm thời dùng công thức giao diện:
  // 0–2 m/s   => 0%
  // 2–4 m/s   => 5%
  // 4–6 m/s   => 10%
  // >6 m/s    => 15%
  if (windSpeedMps <= 2) return 0;
  if (windSpeedMps <= 4) return 5;
  if (windSpeedMps <= 6) return 10;
  return 15;
}

function getCurrentWindRule() {
  if (!windSpeedInput || windSpeedInput.value === "") {
    return {
      level: 1,
      multiplier: 1.0,
      extraPercent: 0
    };
  }

  const windSpeed = Number(windSpeedInput.value);
  const result = calculateWindAllowancePercent(windSpeed);

  return result || {
    level: 1,
    multiplier: 1.0,
    extraPercent: 0
  };
}

function applyWindAllowance(baseValue) {
  const windRule = getCurrentWindRule();
  return baseValue * windRule.multiplier;
}


function updateWindAllowanceUi() {
  if (!windSpeedInput || !windAllowanceText) return;

  const rawValue = windSpeedInput.value;

  if (rawValue === "") {
    window.VUTC_WIND_MULTIPLIER = 1.0;
    windAllowanceText.textContent = "Cấp 1 | ×1.0000";
    return;
  }

  const windSpeed = Number(rawValue);
  const result = calculateWindAllowancePercent(windSpeed);

  if (!result) {
    window.VUTC_WIND_MULTIPLIER = 1.0;
    windAllowanceText.textContent = "Cấp 1 | ×1.0000";
    return;
  }

  window.VUTC_WIND_MULTIPLIER = result.multiplier;

  const altitudeBase = VLOS_RULES.m4TargetToleranceM;
  const altitudeAdjusted = altitudeBase * result.multiplier;

  windAllowanceText.textContent =
    `Cấp ${result.level} | ×${result.multiplier.toFixed(4)} | ±${altitudeAdjusted.toFixed(3)}m`;
}

// =====================================================
// PANEL
// =====================================================

function updatePanel() {
  const nearest = getNearestCheckpoint(drone.x, drone.y);
  const lineViolation = checkLineViolation(drone.x, drone.y);

  telemetryX.textContent = drone.x.toFixed(2);
  telemetryY.textContent = drone.y.toFixed(2);
  telemetryAlt.textContent = `${drone.altitude.toFixed(2)} m`;
  telemetryHeading.textContent = `${drone.heading.toFixed(2)}°`;
  telemetrySpeed.textContent = `${drone.groundSpeed.toFixed(2)} px/s`;

  telemetryNearest.textContent =
    `${nearest.checkpoint.id} (${nearest.distance.toFixed(1)} px)`;

  telemetryTarget.textContent = getTargetCheckpointId();

  telemetryLine.textContent = lineViolation ? "VI PHAM" : "OK";
  telemetryLine.style.color = lineViolation ? "#f87171" : "#22c55e";

  telemetryLogCount.textContent = String(logRecords.length);

  scoreValue.textContent = score.toFixed(0);
  lineCrossCount.textContent = String(lineCrossEvents);
  wrongDirectionCount.textContent = String(wrongDirectionEvents);
  checkpointProgress.textContent = `${currentTargetIndex} / ${REQUIRED_SEQUENCE.length - 1}`;
  updateAltitudeMonitor();
  updateWindAllowanceUi();
}

// =====================================================
// SESSION
// =====================================================

function makeSessionId() {
  return "session_" + new Date().toISOString()
    .replaceAll("-", "")
    .replaceAll(":", "")
    .replaceAll(".", "")
    .replace("T", "_")
    .replace("Z", "");
}

function getCurrentUserMeta() {
  const id = inputUserId.value.trim() || "unknown_user";
  const name = inputUserName.value.trim() || id;

  return { id, name };
}

function createSessionMeta() {
  const user = getCurrentUserMeta();

  return {
    type: "VUTC_RTK_MANUAL_FLIGHT_LOG",
    version: "2.0",

    session_type: inputSessionType?.value || "PRACTICE",

    user,
    session: {
      id: makeSessionId(),
      started_at: new Date().toISOString(),
      finished_at: null,
      score: 100.0
    },
    course: {
      type: "rectangle_plus_figure8",
      map_image: EXAM_MAP.imagePath,
      v1_width_m: EXAM_MAP.v1WidthM,
      v1_height_m: EXAM_MAP.v1HeightM,
      required_sequence: REQUIRED_SEQUENCE
    }
  };
}

function switchUiTab(tabName) {
  const isExam = tabName === "exam";
  const isReplay = tabName === "replay";

  if (tabName === "replay" && isRecording && !isFinished) {
    alert("Đang trong phiên coi thi. Hãy Finish hoặc Reset trước khi chuyển sang Replay.");
    return;
  }

  if (btnTabExam) {
    btnTabExam.classList.toggle("active", isExam);
  }

  if (btnTabReplay) {
    btnTabReplay.classList.toggle("active", isReplay);
  }

  if (examTabContent) {
    examTabContent.classList.toggle("is-visible", isExam);
  }

  if (replayTabContent) {
    replayTabContent.classList.toggle("is-visible", isReplay);
  }

  if (isExam && isReplayMode) {
    pauseReplay();
  }

  console.log("Switched tab:", tabName, {
    examVisible: examTabContent?.classList.contains("is-visible"),
    replayVisible: replayTabContent?.classList.contains("is-visible")
  });
}

// =====================================================
// DATABASE SYNC
// =====================================================

function setDbStatus(text, mode = "normal") {
  if (!dbStatus) return;

  dbStatus.textContent = text;

  dbStatus.className = "";

  if (mode === "ok") {
    dbStatus.classList.add("rule-ok");
  } else if (mode === "warn") {
    dbStatus.classList.add("rule-warn");
  } else if (mode === "bad") {
    dbStatus.classList.add("rule-bad");
  }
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

async function checkDbHealth() {
  try {
    await apiRequest("/health");
    dbOnline = true;
    setDbStatus("ONLINE", "ok");
    return true;
  } catch (err) {
    dbOnline = false;
    setDbStatus("OFFLINE", "bad");
    console.warn("DB health check failed:", err.message);
    return false;
  }
}

async function startDbSession() {
  if (!activeSessionMeta) return null;

  const ok = await checkDbHealth();

  if (!ok) {
    if (inputSessionType?.value === "EXAM") {
      alert("Không thể bắt đầu THI THẬT vì database đang OFFLINE.");
      return null;
    }

    setDbStatus("OFFLINE - LOCAL ONLY", "warn");
    return null;
  }

  const payload = {
    session_id: activeSessionMeta.session.id,
    participant_id: activeSessionMeta.user.id,
    participant_name: activeSessionMeta.user.name,
    session_type: activeSessionMeta.session_type || "PRACTICE",
    course_name: "VUTC_RTK_MANUAL_FLIGHT",
    course_version: "1.0",
    started_at: activeSessionMeta.session.started_at,
    operator_name: "VUTC Operator",
    device_name: "Web Simulator",
    raw_summary: activeSessionMeta
  };

  const result = await apiRequest("/sessions/start", {
    method: "POST",
    body: JSON.stringify(payload)
  });

  dbSessionId = result.session_id;
  dbPendingRecords = [];
  dbSentViolationCount = 0;
  dbLastFlushMs = performance.now();

  setDbStatus(`SYNCING ${payload.session_type}`, "ok");

  return dbSessionId;
}

function queueRecordForDb(record) {
  if (!dbSessionId) return;

  dbPendingRecords.push(record);

  const now = performance.now();
  const shouldFlush =
    dbPendingRecords.length >= DB_RECORD_BATCH_SIZE ||
    now - dbLastFlushMs >= DB_FLUSH_INTERVAL_MS;

  if (shouldFlush) {
    flushRecordsToDb(false);
  }
}

async function flushRecordsToDb(force = false) {
  if (!dbSessionId) return;
  if (dbPendingRecords.length === 0) return;

  if (!force && !dbOnline) return;

  const recordsToSend = [...dbPendingRecords];
  dbPendingRecords = [];

  try {
    await apiRequest(`/sessions/${dbSessionId}/records`, {
      method: "POST",
      body: JSON.stringify({
        records: recordsToSend
      })
    });

    dbLastFlushMs = performance.now();
    setDbStatus(`SYNCED ${logRecords.length}`, "ok");
  } catch (err) {
    console.warn("Failed to sync records:", err.message);

    dbPendingRecords = [...recordsToSend, ...dbPendingRecords];

    setDbStatus("SYNC ERROR", "bad");
  }
}

async function syncNewViolationsToDb() {
  if (!dbSessionId) return;
  if (!Array.isArray(violations)) return;
  if (violations.length <= dbSentViolationCount) return;

  const newViolations = violations.slice(dbSentViolationCount);

  try {
    await apiRequest(`/sessions/${dbSessionId}/violations`, {
      method: "POST",
      body: JSON.stringify({
        violations: newViolations
      })
    });

    dbSentViolationCount = violations.length;
  } catch (err) {
    console.warn("Failed to sync violations:", err.message);
    setDbStatus("VIOLATION SYNC ERROR", "bad");
  }
}

async function finishDbSession() {
  if (!dbSessionId || !activeSessionMeta) return;

  try {
    await flushRecordsToDb(true);
    await syncNewViolationsToDb();

    const finishedAt = new Date().toISOString();

    const startedMs = new Date(activeSessionMeta.session.started_at).getTime();
    const finishedMs = new Date(finishedAt).getTime();

    const durationSeconds =
      Number.isFinite(startedMs) && Number.isFinite(finishedMs)
        ? (finishedMs - startedMs) / 1000
        : null;

    await apiRequest(`/sessions/${dbSessionId}/finish`, {
      method: "POST",
      body: JSON.stringify({
        finished_at: finishedAt,
        duration_seconds: durationSeconds,
        score: round2(score),
        passed: score >= 80 && !disqualified,
        disqualified,
        disqualify_reason: disqualifyReason,
        status: disqualified ? "DISQUALIFIED" : "FINISHED",
        raw_summary: {
          ...activeSessionMeta,
          result: {
            score: round2(score),
            passed: score >= 80 && !disqualified,
            disqualified,
            disqualify_reason: disqualifyReason
          },
          violations
        }
      })
    });

    setDbStatus("FINISHED SAVED", "ok");
  } catch (err) {
    console.error("Failed to finish DB session:", err.message);
    setDbStatus("FINISH ERROR", "bad");
    alert("Lỗi lưu kết quả vào database: " + err.message);
  }
}


// =====================================================
// BUTTON ACTIONS
// =====================================================

async function startRecording() {
  switchUiTab("exam");

  if (isReplayMode) {
    stopReplay();
    isReplayMode = false;
  }

  activeSessionMeta = createSessionMeta();
  const createdSessionId = await startDbSession();

  if (!createdSessionId && inputSessionType?.value === "EXAM") {
    isRecording = false;
    isFinished = false;
    flightStatus.textContent = "DB ERROR";
    return;
  }
  resetVlosRuleState();
  flightStartMs = performance.now();

  loadedUserLabel.textContent =
    `${activeSessionMeta.user.name} (${activeSessionMeta.user.id})`;

  isRecording = true;
  isFinished = false;

  lastLogTime = performance.now() - LOG_INTERVAL_MS;

  flightStatus.textContent = "RECORDING";
}

async function finishFlight() {
  if (!isRecording && isFinished) {
    return;
  }

  isRecording = false;
  isFinished = true;

  if (activeSessionMeta) {
    activeSessionMeta.session.finished_at = new Date().toISOString();
    activeSessionMeta.session.score = round2(score);
  }

  await finishDbSession();

  flightStatus.textContent = disqualified ? "ĐIỂM LIỆT" : "FINISHED";

  updatePanel();
}

function resetFlight() {
  stopReplay();
  isReplayMode = false;

  isRecording = false;
  isFinished = false;

  resetVlosRuleState();

  drone.x = COURSE.H.x;
  drone.y = COURSE.H.y;
  drone.heading = 0;
  drone.altitude = 0;
  drone.groundSpeed = 0;

  logRecords = [];
  pathPoints = [];
  violations = [];

  score = 100.0;
  lineCrossEvents = 0;
  wrongDirectionEvents = 0;

  currentTargetIndex = 1;
  lastLineViolationState = false;
  lastWrongCheckpoint = null;

  violationList.innerHTML = "";

  flightStatus.textContent = "DỪNG";

  drawScene();
  updatePanel();
}

// =====================================================
// PARTICIPANTS EXCEL
// =====================================================

function openParticipantsUpload() {
  uploadParticipantsFile.value = "";
  uploadParticipantsFile.click();
}

async function handleParticipantsFileUpload(event) {
  const file = event.target.files[0];
  if (!file) return;

  try {
    const arrayBuffer = await file.arrayBuffer();

    const workbook = XLSX.read(arrayBuffer, {
      type: "array"
    });

    const firstSheetName = workbook.SheetNames[0];
    const worksheet = workbook.Sheets[firstSheetName];

    const rows = XLSX.utils.sheet_to_json(worksheet, {
      defval: ""
    });

    participants = rows
      .map(row => normalizeParticipantRow(row))
      .filter(p => p.user_id && p.participant_name);

    if (participants.length === 0) {
      alert("File cần có cột user_id và participant_name.");
      return;
    }

    renderParticipants();
    populateParticipantSelect();

    alert(`Đã import ${participants.length} thí sinh.`);
  } catch (error) {
    console.error(error);
    alert(`Không đọc được file Excel: ${error.message}`);
  }
}

function normalizeParticipantRow(row) {
  const userId =
    row.user_id ??
    row.User_ID ??
    row.UserId ??
    row["User ID"] ??
    row["user id"] ??
    "";

  const participantName =
    row.participant_name ??
    row.Participant_Name ??
    row["Participant Name"] ??
    row.name ??
    row.Name ??
    row["Họ tên"] ??
    row["Tên"] ??
    "";

  return {
    user_id: String(userId).trim(),
    participant_name: String(participantName).trim(),
    completed: normalizeCompleted(row.completed ?? row.Completed ?? row.status ?? row.Status ?? ""),
    completed_at: "",
    session_id: "",
    score: null
  };
}

function normalizeCompleted(value) {
  const text = String(value).trim().toLowerCase();

  return (
    text === "yes" ||
    text === "true" ||
    text === "1" ||
    text === "done" ||
    text === "completed" ||
    text === "✓" ||
    text === "xong" ||
    text === "hoàn thành"
  );
}

function renderParticipants() {
  participantsTableBody.innerHTML = "";

  if (participants.length === 0) {
    participantsTableBody.innerHTML = `
      <tr>
        <td colspan="3">No participants imported.</td>
      </tr>
    `;
    return;
  }

  for (const p of participants) {
    const tr = document.createElement("tr");

    if (p.completed) {
      tr.classList.add("completed-row");
    }

    const statusHtml = p.completed
      ? `<span class="status-completed">✓ Hoàn thành</span>`
      : `<span class="status-pending">Đang chờ</span>`;

    tr.innerHTML = `
      <td>${escapeHtml(p.user_id)}</td>
      <td>${escapeHtml(p.participant_name)}</td>
      <td>${statusHtml}</td>
    `;

    tr.addEventListener("click", () => {
      selectParticipant(p.user_id);
    });

    participantsTableBody.appendChild(tr);
  }
}

function populateParticipantSelect() {
  participantSelect.innerHTML = `<option value="">-- Select participant --</option>`;

  for (const p of participants) {
    const option = document.createElement("option");
    option.value = p.user_id;
    option.textContent = `${p.completed ? "✓ " : ""}${p.participant_name} (${p.user_id})`;

    participantSelect.appendChild(option);
  }
}

function selectParticipant(userId) {
  const selectedId = String(userId).trim();

  const p = participants.find(item => String(item.user_id).trim() === selectedId);

  if (!p) {
    console.warn("Không tìm thấy participant:", selectedId, participants);
    return;
  }

  inputUserId.value = p.user_id;
  inputUserName.value = p.participant_name;

  participantSelect.value = p.user_id;

  loadedUserLabel.textContent = `${p.participant_name} (${p.user_id})`;
}

function markParticipantCompleted(userId, sessionId, scoreValue) {
  const p = participants.find(item => item.user_id === userId);

  if (!p) return;

  p.completed = true;
  p.completed_at = new Date().toISOString();
  p.session_id = sessionId ?? "";
  p.score = scoreValue ?? null;

  renderParticipants();
  populateParticipantSelect();
  participantSelect.value = userId;
}

// =====================================================
// EXPORT
// =====================================================

function exportSessionJson() {
  if (logRecords.length === 0) {
    alert("Chưa có log để xuất session.");
    return;
  }

  if (!activeSessionMeta) {
    activeSessionMeta = createSessionMeta();
  }

  activeSessionMeta.session.finished_at =
    activeSessionMeta.session.finished_at ?? new Date().toISOString();

  activeSessionMeta.session.score = round2(score);

  const payload = {
    ...activeSessionMeta,
    result: {
      score: round2(score),
      disqualified,
      disqualify_reason: disqualifyReason,
      passed: score >= 80 && !disqualified
    },
  records: logRecords,
  violations
};

  const safeUser = payload.user.id.replaceAll(" ", "_");
  const filename = `${payload.session.id}_${safeUser}.json`;

  downloadTextFile(
    JSON.stringify(payload, null, 2),
    filename,
    "application/json"
  );
}

function exportLogJsonl() {
  if (logRecords.length === 0) return;

  const jsonl = logRecords.map(item => JSON.stringify(item)).join("\n");

  downloadTextFile(jsonl, "manual_flight_log.jsonl", "application/json");
}

function exportRtkInputTxt() {
  if (logRecords.length === 0) return;

  const lines = logRecords.map(record => {
    const midpoint = pixelToLocalM(record.map_x, record.map_y);

    const pair = makeMasterSlaveFromMidpoint(
      midpoint.x_m,
      midpoint.y_m,
      record.heading
    );

    const master = localMToLatLon(pair.master_x_m, pair.master_y_m);
    const slave = localMToLatLon(pair.slave_x_m, pair.slave_y_m);

    return [
      record.timestamp,
      master.lat.toFixed(9),
      master.lon.toFixed(9),
      record.altitude_m.toFixed(2),
      slave.lat.toFixed(9),
      slave.lon.toFixed(9),
      record.altitude_m.toFixed(2),
      RTK_CONFIG.rtkStatus,
      RTK_CONFIG.satellites
    ].join(",");
  });

  downloadTextFile(lines.join("\n"), "rtk_input_manual.txt", "text/plain");
}

function exportReportPng() {
  drawScene();

  const dataUrl = canvas.toDataURL("image/png");

  const a = document.createElement("a");
  a.href = dataUrl;
  a.download = "manual_flight_report.png";
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

function downloadTextFile(content, filename, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);

  const a = document.createElement("a");
  a.href = url;
  a.download = filename;

  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);

  URL.revokeObjectURL(url);
}

// =====================================================
// REPLAY
// =====================================================

function openUploadDialog() {
  switchUiTab("replay");

  uploadLogFile.value = "";
  uploadLogFile.click();
}

async function handleUploadLogFile(event) {
  const file = event.target.files[0];
  if (!file) return;

  const text = await file.text();

  try {
    const payload = parseUploadedLog(text, file.name);
    loadReplayPayload(payload);
  } catch (error) {
    console.error(error);
    alert(`Không đọc được log: ${error.message}`);
  }
}

function buildViolationsFromRecords(records) {
  const result = [];

  if (!Array.isArray(records) || records.length === 0) {
    return result;
  }

  let lastLineCross = false;
  let lastWrongDirection = false;

  let previousScore = Number(records[0].score ?? 100);

  for (let i = 0; i < records.length; i++) {
    const record = records[i];

    const timestamp = record.timestamp ?? "";
    const x = Number(record.map_x ?? 0);
    const y = Number(record.map_y ?? 0);

    const lineCross = Boolean(
      record.line_cross ??
      record.lineCross ??
      record.lineViolation ??
      false
    );

    const wrongDirection = Boolean(
      record.wrong_direction ??
      record.wrongDirection ??
      false
    );

    const currentScore = Number(record.score ?? previousScore);
    const scoreDrop = previousScore - currentScore;

    // Cách 1: có flag cán vạch rõ ràng
    if (lineCross && !lastLineCross) {
      result.push({
        type: "CAN_VACH",
        timestamp,
        detail: `Cán vạch hoặc ra khỏi hành lang tại x=${x.toFixed(1)}, y=${y.toFixed(1)}`
      });
    }

    // Cách 2: có flag sai hướng rõ ràng
    if (wrongDirection && !lastWrongDirection) {
      result.push({
        type: "SAI_HUONG",
        timestamp,
        detail: `Sai checkpoint. Nearest=${record.nearest_checkpoint ?? "--"}, Target=${record.target_checkpoint ?? "--"}`
      });
    }

    // Cách 3: nếu không có flag nhưng score vẫn giảm
    // Trường hợp replay cũ chỉ lưu score, không lưu violations đầy đủ
    if (scoreDrop > 0.01 && !lineCross && !wrongDirection) {
      let type = "TRU_DIEM";
      let detail = `Bị trừ ${scoreDrop.toFixed(2)} điểm tại x=${x.toFixed(1)}, y=${y.toFixed(1)}`;

      if (Math.abs(scoreDrop - 2) < 0.2) {
        type = "CAN_VACH";
        detail = `Cán vạch hoặc ra khỏi hành lang. Trừ ${scoreDrop.toFixed(2)} điểm tại x=${x.toFixed(1)}, y=${y.toFixed(1)}`;
      }

      if (Math.abs(scoreDrop - 8) < 0.2) {
        type = "SAI_HUONG";
        detail = `Sai hướng / sai checkpoint. Trừ ${scoreDrop.toFixed(2)} điểm tại x=${x.toFixed(1)}, y=${y.toFixed(1)}`;
      }

      result.push({
        type,
        timestamp,
        detail
      });
    }

    lastLineCross = lineCross;
    lastWrongDirection = wrongDirection;
    previousScore = currentScore;
  }

  return result;
}

function rebuildViolationCountersFromViolations() {
  lineCrossEvents = 0;
  wrongDirectionEvents = 0;

  for (const v of violations) {
    if (v.type === "CAN_VACH") {
      lineCrossEvents++;
    }

    if (v.type === "SAI_HUONG") {
      wrongDirectionEvents++;
    }
  }
}

function parseUploadedLog(text, filename) {
  const trimmed = text.trim();

  if (trimmed.startsWith("{")) {
    const payload = JSON.parse(trimmed);

    if (!Array.isArray(payload.records)) {
      throw new Error("File JSON không có records.");
    }

    return payload;
  }

  const records = trimmed
    .split("\n")
    .map(line => line.trim())
    .filter(Boolean)
    .map(line => JSON.parse(line));

  if (records.length === 0) {
    throw new Error("File JSONL rỗng.");
  }

  const first = records[0];

  return {
    type: "VUTC_RTK_MANUAL_FLIGHT_LOG",
    version: "jsonl-import",
    user: {
      id: first.user_id ?? "unknown_user",
      name: first.user_name ?? "Unknown User"
    },
    session: {
      id: first.session_id ?? filename.replace(/\W+/g, "_"),
      started_at: records[0].timestamp ?? null,
      finished_at: records[records.length - 1].timestamp ?? null,
      score: records[records.length - 1].score ?? null
    },
    records,
    violations: []
  };
}

function loadReplayPayload(payload) {
  switchUiTab("replay");

  stopReplay();
  resetFlight();

  isReplayMode = true;
  isRecording = false;
  isFinished = true;

  replayPayload = payload;
  replayRecords = payload.records;
  replayIndex = 0;

  activeSessionMeta = {
    type: payload.type,
    version: payload.version,
    user: payload.user,
    session: payload.session,
    course: payload.course
  };

  loadedUserLabel.textContent =
    `${payload.user?.name ?? "Unknown"} (${payload.user?.id ?? "unknown"})`;

  if (payload.user?.id) {
    markParticipantCompleted(
      payload.user.id,
      payload.session?.id ?? "",
      payload.session?.score ?? null
    );
  }

  flightStatus.textContent = "REPLAY LOADED";

  score = payload.session?.score ??
    replayRecords[replayRecords.length - 1]?.score ??
    100;

  pathPoints = [];

  // Ưu tiên dùng violations có sẵn trong session JSON.
  // Nếu không có, tự dựng lỗi từ records.
  // Nếu records không có flag lỗi, vẫn dựng được từ score bị giảm.
  if (Array.isArray(payload.violations) && payload.violations.length > 0) {
    violations = payload.violations;
  } else {
    violations = buildViolationsFromRecords(replayRecords);
  }

  // Cập nhật lại số lỗi Cán vạch / Sai hướng trên panel
  rebuildViolationCountersFromViolations();

  // Hiển thị lại Violation Log
  renderViolationList();

  if (replayRecords.length > 0) {
    applyReplayRecord(replayRecords[0], false);
  }

  updatePanel();

  alert(
    `Đã load log:\n` +
    `User: ${payload.user?.name ?? "Unknown"}\n` +
    `User ID: ${payload.user?.id ?? "unknown"}\n` +
    `Session: ${payload.session?.id ?? "--"}\n` +
    `Records: ${replayRecords.length}`
  );
}

function startReplay() {
  if (!replayRecords || replayRecords.length === 0) {
    alert("Chưa upload log để replay.");
    return;
  }

  isReplayMode = true;
  isRecording = false;
  isFinished = true;

  stopReplay();

  replayTimer = setInterval(() => {
    if (replayIndex >= replayRecords.length) {
      stopReplay();
      flightStatus.textContent = "REPLAY FINISHED";
      return;
    }

    const record = replayRecords[replayIndex];
    applyReplayRecord(record, true);
    replayIndex++;
  }, REPLAY_INTERVAL_MS);

  flightStatus.textContent = "REPLAYING";
}

function pauseReplay() {
  stopReplay();

  if (isReplayMode) {
    flightStatus.textContent = "REPLAY PAUSED";
  }
}

function resetReplay() {
  if (!replayRecords || replayRecords.length === 0) {
    alert("Chưa upload log để replay.");
    return;
  }

  stopReplay();

  replayIndex = 0;
  pathPoints = [];

  applyReplayRecord(replayRecords[0], false);

  flightStatus.textContent = "REPLAY RESET";
}

function stopReplay() {
  if (replayTimer !== null) {
    clearInterval(replayTimer);
    replayTimer = null;
  }
}

function applyReplayRecord(record, appendPath) {
  drone.x = Number(record.map_x);
  drone.y = Number(record.map_y);
  drone.heading = Number(record.heading ?? 0);
  drone.altitude = Number(record.altitude_m ?? 0);
  drone.groundSpeed = Number(record.speed_px_s ?? 0);

  score = Number(record.score ?? score);
  rebuildViolationCountersFromViolations();

  if (appendPath) {
    pathPoints.push({
      x: drone.x,
      y: drone.y,
      lineViolation: Boolean(record.line_cross),
      stationary: Boolean(record.is_stationary)
    });
  }

  updatePanel();
}

// =====================================================
// RTK CONVERSION
// =====================================================

function pixelToLocalM(px, py) {
  return {
    x_m: (px - RTK_CONFIG.originPixelX) / RTK_CONFIG.pixelsPerMeter,
    y_m: (RTK_CONFIG.originPixelY - py) / RTK_CONFIG.pixelsPerMeter
  };
}

function localMToLatLon(x_m, y_m) {
  const lat = RTK_CONFIG.originLat + y_m / 111320.0;

  const lon =
    RTK_CONFIG.originLon +
    x_m / (111320.0 * Math.cos(degreesToRadians(RTK_CONFIG.originLat)));

  return { lat, lon };
}

function makeMasterSlaveFromMidpoint(mid_x_m, mid_y_m, droneHeadingDeg) {
  const baselineHeadingDeg = normalizeAngle(
    droneHeadingDeg - RTK_CONFIG.mountingOffsetDeg
  );

  const rad = degreesToRadians(baselineHeadingDeg);

  const eastUnit = Math.sin(rad);
  const northUnit = Math.cos(rad);

  const half = RTK_CONFIG.baselineLengthM / 2.0;

  return {
    master_x_m: mid_x_m - eastUnit * half,
    master_y_m: mid_y_m - northUnit * half,
    slave_x_m: mid_x_m + eastUnit * half,
    slave_y_m: mid_y_m + northUnit * half
  };
}

// =====================================================
// KEYBOARD
// =====================================================

window.addEventListener("keydown", event => {
  const key = event.key.toLowerCase();

  if (key === "w") keys.w = true;
  if (key === "a") keys.a = true;
  if (key === "s") keys.s = true;
  if (key === "d") keys.d = true;
  if (key === "q") keys.q = true;
  if (key === "e") keys.e = true;
  if (key === "z") keys.z = true;
  if (key === "c") keys.c = true;

  if (event.code === "Space") {
    keys.space = true;
    event.preventDefault();
  }
});

window.addEventListener("keyup", event => {
  const key = event.key.toLowerCase();

  if (key === "w") keys.w = false;
  if (key === "a") keys.a = false;
  if (key === "s") keys.s = false;
  if (key === "d") keys.d = false;
  if (key === "q") keys.q = false;
  if (key === "e") keys.e = false;
  if (key === "z") keys.z = false;
  if (key === "c") keys.c = false;

  if (event.code === "Space") {
    keys.space = false;
    event.preventDefault();
  }
});

// =====================================================
// EVENT LISTENERS
// =====================================================

bindClick(btnTabExam, () => {
  switchUiTab("exam");
});

bindClick(btnTabReplay, () => {
  switchUiTab("replay");
});

bindClick(btnStart, startRecording);
bindClick(btnFinish, finishFlight);
bindClick(btnReset, resetFlight);

bindClick(btnUploadLog, openUploadDialog);
bindClick(btnReplayStart, startReplay);
bindClick(btnReplayPause, pauseReplay);
bindClick(btnReplayReset, resetReplay);

bindClick(btnImportParticipants, openParticipantsUpload);
bindClick(btnExportSession, exportSessionJson);

bindClick(btnExportLog, exportLogJsonl);
bindClick(btnExportInput, exportRtkInputTxt);
bindClick(btnExportImage, exportReportPng);

if (uploadLogFile) {
  uploadLogFile.addEventListener("change", handleUploadLogFile);
}

if (uploadParticipantsFile) {
  uploadParticipantsFile.addEventListener("change", handleParticipantsFileUpload);
}

if (participantSelect) {
  participantSelect.addEventListener("change", event => {
    selectParticipant(event.target.value);
  });
}

if (windSpeedInput) {
  windSpeedInput.addEventListener("input", updateWindAllowanceUi);
}

// =====================================================
// UTILS
// =====================================================

function bindClick(element, handler) {
  if (element) {
    element.addEventListener("click", handler);
  }
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function degreesToRadians(deg) {
  return deg * Math.PI / 180;
}

function normalizeAngle(angle) {
  return ((angle % 360) + 360) % 360;
}

function round2(value) {
  return Math.round(value * 100) / 100;
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

// =====================================================
// MQTT TELEMETRY
// =====================================================

const MQTT_TOPIC = "uav/telemetry";
const MQTT_WS_URL = "ws://localhost:9001";

let lastMqttPayload = null;
let mqttSimulatorTimer = null;

function setMqttStatus(text, online = false) {
  if (!mqttStatus) return;

  mqttStatus.textContent = text;
  mqttStatus.classList.toggle("online", online);
}

function setMqttText(element, value, key) {
  if (!element) return;

  const oldValue = lastMqttPayload ? lastMqttPayload[key] : undefined;
  const changed = oldValue !== undefined && oldValue !== value;

  element.textContent = value ?? "--";
  element.classList.toggle("changed", changed);

  if (changed) {
    setTimeout(() => {
      element.classList.remove("changed");
    }, 700);
  }
}

function renderMqttTelemetry(payload) {
  setMqttText(mqttDeviceId, payload.device_id, "device_id");
  setMqttText(mqttTimestamp, payload.timestamp, "timestamp");
  setMqttText(mqttLatitude, payload.latitude, "latitude");
  setMqttText(mqttLongitude, payload.longitude, "longitude");
  setMqttText(mqttAltitude, `${payload.altitude} m`, "altitude");
  setMqttText(mqttYaw, `${payload.yaw}°`, "yaw");
  setMqttText(mqttRtk, payload.rtk_quality, "rtk_quality");
  setMqttText(mqttSatellites, payload.satellites, "satellites");
  setMqttText(mqttHdop, payload.hdop, "hdop");

  if (mqttRawLog) {
    const line = `[${new Date().toLocaleTimeString()}] ${JSON.stringify(payload)}`;
    mqttRawLog.textContent = `${line}\n${mqttRawLog.textContent}`.slice(0, 2500);
  }

  lastMqttPayload = { ...payload };
}

function startMqttClient() {
  if (!mqttStatus) return;

  if (!window.mqtt) {
    console.warn("MQTT library not loaded. Running MQTT simulator.");
    startMqttSimulator();
    return;
  }

  const client = mqtt.connect(MQTT_WS_URL, {
    reconnectPeriod: 2000,
    connectTimeout: 5000
  });

  client.on("connect", () => {
    setMqttStatus("ONLINE", true);
    client.subscribe(MQTT_TOPIC);
  });

  client.on("message", (topic, message) => {
    try {
      const payload = JSON.parse(message.toString());
      renderMqttTelemetry(payload);
    } catch (error) {
      console.error("Invalid MQTT payload:", error);
    }
  });

  client.on("offline", () => {
    setMqttStatus("OFFLINE", false);
  });

  client.on("error", error => {
    console.error("MQTT error:", error);
    setMqttStatus("OFFLINE", false);
  });
}

function startMqttSimulator() {
  if (mqttSimulatorTimer !== null) return;

  setMqttStatus("SIM", true);

  mqttSimulatorTimer = setInterval(() => {
    renderMqttTelemetry({
      device_id: "uav_blackbox_01",
      timestamp: Number((Date.now() / 1000).toFixed(3)),
      latitude: Number((10.8042866 + Math.random() * 0.00002).toFixed(7)),
      longitude: Number((106.7952919 + Math.random() * 0.00002).toFixed(7)),
      altitude: Number((10.7 + Math.random() * 0.2).toFixed(3)),
      yaw: Number((19 + Math.random() * 2).toFixed(1)),
      rtk_quality: 5,
      satellites: 16,
      hdop: 1.3
    });
  }, 1000);
}

// =====================================================
// INIT
// =====================================================
switchUiTab("exam");
resetFlight();
requestAnimationFrame(animationLoop);
switchUiTab("exam");
resetFlight();
startMqttClient();
requestAnimationFrame(animationLoop);