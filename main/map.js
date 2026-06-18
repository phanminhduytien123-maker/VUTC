// =====================================================
// UAV EXAM MAP - BACKGROUND IMAGE + METRIC GEOMETRY
// =====================================================

// =====================================================
// UAV EXAM MAP - BACKGROUND IMAGE + PIXEL CALIBRATION
// =====================================================

const EXAM_MAP = {
  imagePath: "assets/uav_exam_layout.png",

  // Phải khớp với ảnh nền gốc
  canvasWidth: 1600,
  canvasHeight: 1132,

  // Kích thước thật của khung V1 theo sơ đồ
  v1WidthM: 47,
  v1HeightM: 27,

  // Tọa độ pixel của khung V1 thật trên ảnh
  // Đây mới là khung V1, không phải mép toàn ảnh
  v1TopLeftPx: { x: 124, y: 157 },
  v1TopRightPx: { x: 1517, y: 157 },
  v1BottomLeftPx: { x: 124, y: 947 },
  v1BottomRightPx: { x: 1517, y: 947 },

  // Bán kính số 8 theo sơ đồ
  loops: {
    outerR: 7.0,
    centerR: 5.5,
    innerR: 4.0
  },

  // Hành lang chấm lỗi
  rectLaneWidthM: 3.0,
  toleranceM: 0.35,
  checkpointRadiusM: 1.1
};

EXAM_MAP.scaleX =
  (EXAM_MAP.v1TopRightPx.x - EXAM_MAP.v1TopLeftPx.x) / EXAM_MAP.v1WidthM;

EXAM_MAP.scaleY =
  (EXAM_MAP.v1BottomLeftPx.y - EXAM_MAP.v1TopLeftPx.y) / EXAM_MAP.v1HeightM;

// Alias cho app.js dùng
const COURSE = {
  width: EXAM_MAP.canvasWidth,
  height: EXAM_MAP.canvasHeight,
  pixelsPerMeter: (EXAM_MAP.scaleX + EXAM_MAP.scaleY) / 2
};

// =====================================================
// CONVERSION
// =====================================================

function metersToPixels(mx, my) {
  return {
    x: EXAM_MAP.v1TopLeftPx.x + mx * EXAM_MAP.scaleX,
    y: EXAM_MAP.v1TopLeftPx.y + my * EXAM_MAP.scaleY
  };
}

function pixelsToMeters(px, py) {
  return {
    x: (px - EXAM_MAP.v1TopLeftPx.x) / EXAM_MAP.scaleX,
    y: (py - EXAM_MAP.v1TopLeftPx.y) / EXAM_MAP.scaleY
  };
}

function metersToPixelsLength(m) {
  return m * COURSE.pixelsPerMeter;
}

// =====================================================
// CHECKPOINTS - DÙNG PIXEL TRỰC TIẾP ĐỂ KHÔNG LỆCH
// =====================================================
//
// Các điểm này đang đo theo ảnh 1600x1132.
// Nếu bạn thay ảnh nền bằng ảnh crop khác, chỉ chỉnh block này.

const CHECKPOINTS_PX = {
  // Các điểm H / bãi hạ cánh
  HA: { x: 280, y: 290 },
  H:  { x: 281, y: 552 },
  HB: { x: 280, y: 813 },

  // Bài chữ nhật
  M1: { x: 370, y: 550 },
  M2: { x: 370, y: 300 },
  M3: { x: 1385, y: 300 },
  M4: { x: 1385, y: 815 },
  M5: { x: 370, y: 810 },

  // Bài số 8
  M6: { x: 505, y: 550 },
  M7: { x: 877, y: 550 }
};

// Tâm 2 vòng số 8, đo theo ảnh
const LEFT_LOOP_CENTER_PX = { x: 672, y: 552 };
const RIGHT_LOOP_CENTER_PX = { x: 1082, y: 552 };

// Convert checkpoint sang object dùng cho app
const CHECKPOINTS = {};

for (const key in CHECKPOINTS_PX) {
  const p = CHECKPOINTS_PX[key];
  const pm = pixelsToMeters(p.x, p.y);

  CHECKPOINTS[key] = {
    id: key,
    label: key,
    x: p.x,
    y: p.y,
    mx: pm.x,
    my: pm.y
  };
}

// Convert sang mét để scoring dùng
const CHECKPOINTS_M = {};

for (const key in CHECKPOINTS_PX) {
  const p = CHECKPOINTS_PX[key];
  CHECKPOINTS_M[key] = pixelsToMeters(p.x, p.y);
}

const LEFT_LOOP_CENTER_M = pixelsToMeters(
  LEFT_LOOP_CENTER_PX.x,
  LEFT_LOOP_CENTER_PX.y
);

const RIGHT_LOOP_CENTER_M = pixelsToMeters(
  RIGHT_LOOP_CENTER_PX.x,
  RIGHT_LOOP_CENTER_PX.y
);

const WAIST_CENTER_M = CHECKPOINTS_M.M7;

// Thứ tự bài thi
const REQUIRED_SEQUENCE = [
  "H",
  "M1",
  "M2",
  "M3",
  "M4",
  "M5",
  "M1",
  "M6",
  "M7",
  "M6",
  "M1",
  "H",
];

// Điểm bắt đầu của UAV
COURSE.H = {
  x: CHECKPOINTS.H.x,
  y: CHECKPOINTS.H.y
};

// =====================================================
// BACKGROUND IMAGE
// =====================================================

const examBg = new Image();
let examBgReady = false;

examBg.onload = () => {
  examBgReady = true;
};

examBg.src = EXAM_MAP.imagePath;

// =====================================================
// DRAWING
// =====================================================

function drawCourse(ctx) {
  ctx.clearRect(0, 0, COURSE.width, COURSE.height);

  drawBackgroundMap(ctx);
  drawCheckpointMarkers(ctx);
}

function drawBackgroundMap(ctx) {
  if (!examBgReady) {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, COURSE.width, COURSE.height);

    ctx.fillStyle = "#111827";
    ctx.font = "24px Arial";
    ctx.fillText("Loading map image...", 40, 60);
    return;
  }

  ctx.drawImage(examBg, 0, 0, COURSE.width, COURSE.height);
}

function drawCheckpointMarkers(ctx) {
  for (const key in CHECKPOINTS) {
    const p = CHECKPOINTS[key];
    drawCheckpointCircle(ctx, p.x, p.y, key);
  }
}

function drawCheckpointCircle(ctx, x, y, label) {
  const isLandingPoint = label === "H" || label === "HA" || label === "HB";

  const r = isLandingPoint ? 42 : 38;

  const fillColor = isLandingPoint
    ? "rgba(253, 230, 138, 1)"
    : "rgba(186, 230, 253, 0.45)";

  const strokeColor = isLandingPoint
    ? "rgba(146, 64, 14, 1)"
    : "rgba(7, 89, 133, 0.1)";

  const textColor = isLandingPoint
    ? "#020617"
    : "rgba(2, 6, 23, 0.85)";

  ctx.save();

  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);

  ctx.fillStyle = fillColor;
  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = 5;

  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = textColor;
  ctx.font = isLandingPoint ? "bold 22px Arial" : "bold 20px Arial";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(label, x, y);

  ctx.restore();
}
// =====================================================
// CHECKPOINT
// =====================================================

function getCheckpointDetectRadiusPx(checkpointId) {
  const isLandingPoint =
    checkpointId === "H" ||
    checkpointId === "HA" ||
    checkpointId === "HB";

  const baseRadius = isLandingPoint ? 42 : 38;

  const windMultiplier =
    window.VUTC_WIND_MULTIPLIER || 1.0;

  return baseRadius * windMultiplier;
}

function getNearestCheckpoint(x, y) {
  let best = null;
  let bestDistance = Infinity;

  for (const key in CHECKPOINTS) {
    const cp = CHECKPOINTS[key];
    const d = distancePx(x, y, cp.x, cp.y);

    if (d < bestDistance) {
      best = cp;
      bestDistance = d;
    }
  }

  return {
    checkpoint: best,
    distance: bestDistance
  };
}

// =====================================================
// VIOLATION GEOMETRY
// =====================================================

function checkLineViolation(px, py) {
  // Nếu đang nằm trong H / HA / HB thì không tính lỗi
  if (isInsideLandingPad(px, py)) {
    return false;
  }

  const p = pixelsToMeters(px, py);

  const insideRect = isInsideRectangleCourseM(p.x, p.y);
  const insideFigure8 = isInsideFigure8CourseM(p.x, p.y);
  const insideConnector = isInsideConnectorM(p.x, p.y);

  return !(insideRect || insideFigure8 || insideConnector);
}

function isInsideRectangleCourseM(mx, my) {
  const m1 = CHECKPOINTS_M.M1;
  const m2 = CHECKPOINTS_M.M2;
  const m3 = CHECKPOINTS_M.M3;
  const m4 = CHECKPOINTS_M.M4;
  const m5 = CHECKPOINTS_M.M5;

  const windMultiplier =
    window.VUTC_WIND_MULTIPLIER || 1.0;

  const halfLane =
    (EXAM_MAP.rectLaneWidthM / 2) * windMultiplier;

  const segments = [
    [m1, m2],
    [m2, m3],
    [m3, m4],
    [m4, m5],
    [m5, m1]
  ];

  for (const [a, b] of segments) {
    const d = distancePointToSegmentM(mx, my, a.x, a.y, b.x, b.y);

    if (d <= halfLane) {
      return true;
    }
  }

  return false;
}

function isInsideFigure8CourseM(mx, my) {
  const outer = EXAM_MAP.loops.outerR + EXAM_MAP.toleranceM;
  const inner = EXAM_MAP.loops.innerR - EXAM_MAP.toleranceM;

  const dl = distanceM(mx, my, LEFT_LOOP_CENTER_M.x, LEFT_LOOP_CENTER_M.y);
  const dr = distanceM(mx, my, RIGHT_LOOP_CENTER_M.x, RIGHT_LOOP_CENTER_M.y);

  const insideLeft = dl >= inner && dl <= outer;
  const insideRight = dr >= inner && dr <= outer;

  return insideLeft || insideRight;
}

function isInsideLandingPad(px, py) {
  const landingPads = ["HA", "H", "HB"];

  // Bán kính vùng H tính theo pixel.
  // Nếu vẫn báo lỗi khi đứng trong vòng H, tăng lên 34 hoặc 38.
  const padRadiusPx = 42;

  for (const key of landingPads) {
    const p = CHECKPOINTS[key];
    if (!p) continue;

    const d = distancePx(px, py, p.x, p.y);

    if (d <= padRadiusPx) {
      return true;
    }
  }

  return false;
}

function isInsideConnectorM(mx, my) {
  const h = CHECKPOINTS_M.H;
  const m1 = CHECKPOINTS_M.M1;
  const m6 = CHECKPOINTS_M.M6;

  const halfLane = 1.5;

  const dHtoM1 = distancePointToSegmentM(mx, my, h.x, h.y, m1.x, m1.y);
  const dM1toM6 = distancePointToSegmentM(mx, my, m1.x, m1.y, m6.x, m6.y);

  return dHtoM1 <= halfLane || dM1toM6 <= halfLane;
}

// =====================================================
// MATH
// =====================================================

function distancePx(x1, y1, x2, y2) {
  const dx = x1 - x2;
  const dy = y1 - y2;
  return Math.sqrt(dx * dx + dy * dy);
}

function distanceM(x1, y1, x2, y2) {
  const dx = x1 - x2;
  const dy = y1 - y2;
  return Math.sqrt(dx * dx + dy * dy);
}

function distancePointToSegmentM(px, py, ax, ay, bx, by) {
  const abx = bx - ax;
  const aby = by - ay;

  const apx = px - ax;
  const apy = py - ay;

  const abLen2 = abx * abx + aby * aby;

  if (abLen2 === 0) {
    return distanceM(px, py, ax, ay);
  }

  let t = (apx * abx + apy * aby) / abLen2;
  t = Math.max(0, Math.min(1, t));

  const cx = ax + t * abx;
  const cy = ay + t * aby;

  return distanceM(px, py, cx, cy);
}