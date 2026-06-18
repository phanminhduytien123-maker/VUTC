import math
from datetime import datetime, timedelta, timezone
from pathlib import Path


# =========================================================
# 1. CẤU HÌNH PHẢI KHỚP VỚI main.py
# =========================================================

ORIGIN_LAT = 10.762622
ORIGIN_LON = 106.660177

ORIGIN_PIXEL_X = 516.94
ORIGIN_PIXEL_Y = 507.56

PIXELS_PER_METER = 20.0

MOUNTING_OFFSET_DEG = -90.0

OUTPUT_FILE = Path(__file__).parent / "rtk_input.txt"


# =========================================================
# 2. CẤU HÌNH ĐƯỜNG BAY
# =========================================================

# Điểm H
H = (516.94, 507.56)

# Tâm vẫn lấy theo vòng ngoài
LEFT_CENTER = (286.2, 278.2)
RIGHT_CENTER = (727.0, 278.2)

# Bán kính đường bay, nhỏ hơn viền ngoài
LEFT_RX = 185.0
LEFT_RY = 175.0
RIGHT_RX = 185.0
RIGHT_RY = 175.0

# Eo giữa giữ nguyên để đường từ H đi lên đúng giữa
WAIST = (508.2, 278.2)

# Mật độ điểm
POINTS_H_TO_WAIST = 45
POINTS_LEFT_LOOP = 180
POINTS_RIGHT_LOOP = 180
POINTS_WAIST_TO_H = 45

TIME_STEP_SECONDS = 0.25

BASELINE_LENGTH_M = 0.50

ALTITUDE_M = 35.0
RTK_STATUS = "###"
SATELLITES = 21


# =========================================================
# 3. HÀM HỖ TRỢ
# =========================================================

def pixel_to_local_m(px, py):
    x_m = (px - ORIGIN_PIXEL_X) / PIXELS_PER_METER
    y_m = (ORIGIN_PIXEL_Y - py) / PIXELS_PER_METER
    return x_m, y_m


def local_m_to_latlon(x_m, y_m):
    lat = ORIGIN_LAT + y_m / 111320.0
    lon = ORIGIN_LON + x_m / (111320.0 * math.cos(math.radians(ORIGIN_LAT)))
    return lat, lon


def local_m_to_latlon_with_alt(x_m, y_m, alt_m):
    lat, lon = local_m_to_latlon(x_m, y_m)
    return lat, lon, alt_m


def normalize_angle_deg(angle):
    return angle % 360.0


def bearing_from_points_px(p1, p2):
    x1, y1 = p1
    x2, y2 = p2

    dx_px = x2 - x1
    dy_px = y2 - y1

    east = dx_px
    north = -dy_px

    heading_rad = math.atan2(east, north)
    heading_deg = math.degrees(heading_rad)

    return normalize_angle_deg(heading_deg)


def make_master_slave_from_midpoint(mid_x_m, mid_y_m, drone_heading_deg):
    baseline_heading_deg = drone_heading_deg - MOUNTING_OFFSET_DEG
    baseline_heading_deg = normalize_angle_deg(baseline_heading_deg)

    bearing_rad = math.radians(baseline_heading_deg)

    east_unit = math.sin(bearing_rad)
    north_unit = math.cos(bearing_rad)

    half = BASELINE_LENGTH_M / 2.0

    master_x = mid_x_m - east_unit * half
    master_y = mid_y_m - north_unit * half

    slave_x = mid_x_m + east_unit * half
    slave_y = mid_y_m + north_unit * half

    return master_x, master_y, slave_x, slave_y


def lerp_points(p1, p2, count):
    points = []
    for i in range(count):
        t = i / (count - 1)
        x = p1[0] + (p2[0] - p1[0]) * t
        y = p1[1] + (p2[1] - p1[1]) * t
        points.append((x, y))
    return points


def ellipse_arc(center, rx, ry, start_deg, end_deg, count):
    cx, cy = center
    points = []

    for i in range(count):
        t = i / (count - 1)
        deg = start_deg + (end_deg - start_deg) * t
        rad = math.radians(deg)

        x = cx + rx * math.cos(rad)
        y = cy + ry * math.sin(rad)

        points.append((x, y))

    return points


def remove_duplicate_consecutive(points):
    if not points:
        return []

    cleaned = [points[0]]

    for p in points[1:]:
        last = cleaned[-1]
        if abs(p[0] - last[0]) > 0.001 or abs(p[1] - last[1]) > 0.001:
            cleaned.append(p)

    return cleaned


# =========================================================
# 4. TẠO ĐƯỜNG BAY SỐ 8
# =========================================================

def build_figure8_path():
    path = []

    # 1. Từ điểm H đi lên eo giữa số 8
    path += lerp_points(
        H,
        WAIST,
        POINTS_H_TO_WAIST
    )

    # 2. Chạy vòng trái
    # Bắt đầu từ điểm phải nhất của vòng trái, gần WAIST
    # start_deg = 0 tương ứng điểm phải nhất của ellipse
    path += ellipse_arc(
        LEFT_CENTER,
        LEFT_RX,
        LEFT_RY,
        start_deg=0,
        end_deg=-360,
        count=POINTS_LEFT_LOOP
    )

    # 3. Đảm bảo điểm cuối vòng trái quay về đúng WAIST
    left_touch = (
        LEFT_CENTER[0] + LEFT_RX,
        LEFT_CENTER[1]
    )

    path += lerp_points(
        left_touch,
        WAIST,
        6
    )

    # 4. Chạy vòng phải
    # Bắt đầu từ điểm trái nhất của vòng phải
    # start_deg = 180 tương ứng điểm trái nhất của ellipse
    path += ellipse_arc(
        RIGHT_CENTER,
        RIGHT_RX,
        RIGHT_RY,
        start_deg=180,
        end_deg=540,
        count=POINTS_RIGHT_LOOP
    )

    # 5. Đảm bảo điểm cuối vòng phải quay về đúng WAIST
    right_touch = (
        RIGHT_CENTER[0] - RIGHT_RX,
        RIGHT_CENTER[1]
    )

    path += lerp_points(
        right_touch,
        WAIST,
        6
    )

    # 6. Từ eo giữa quay về H
    path += lerp_points(
        WAIST,
        H,
        POINTS_WAIST_TO_H
    )

    return remove_duplicate_consecutive(path)


# =========================================================
# 5. XUẤT rtk_input.txt
# =========================================================

def generate_rtk_input():
    path_px = build_figure8_path()

    start_time = datetime(2026, 6, 15, 14, 0, 0, tzinfo=timezone(timedelta(hours=7)))

    lines = []

    for i, point_px in enumerate(path_px):
        if i < len(path_px) - 1:
            heading_deg = bearing_from_points_px(path_px[i], path_px[i + 1])
        else:
            heading_deg = bearing_from_points_px(path_px[i - 1], path_px[i])

        mid_x_m, mid_y_m = pixel_to_local_m(point_px[0], point_px[1])

        master_x_m, master_y_m, slave_x_m, slave_y_m = make_master_slave_from_midpoint(
            mid_x_m,
            mid_y_m,
            heading_deg
        )

        master_lat, master_lon, master_alt = local_m_to_latlon_with_alt(
            master_x_m,
            master_y_m,
            ALTITUDE_M
        )

        slave_lat, slave_lon, slave_alt = local_m_to_latlon_with_alt(
            slave_x_m,
            slave_y_m,
            ALTITUDE_M
        )

        timestamp = start_time + timedelta(seconds=i * TIME_STEP_SECONDS)
        timestamp_text = timestamp.isoformat(timespec="milliseconds")

        line = (
            f"{timestamp_text},"
            f"{master_lat:.9f},{master_lon:.9f},{master_alt:.2f},"
            f"{slave_lat:.9f},{slave_lon:.9f},{slave_alt:.2f},"
            f"{RTK_STATUS},{SATELLITES}"
        )

        lines.append(line)

    OUTPUT_FILE.write_text("\n".join(lines), encoding="utf-8")

    print(f"Generated: {OUTPUT_FILE}")
    print(f"Total points: {len(lines)}")
    print(f"Duration: {len(lines) * TIME_STEP_SECONDS:.2f} seconds")


if __name__ == "__main__":
    generate_rtk_input()