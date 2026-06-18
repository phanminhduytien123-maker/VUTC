import csv
import json
import math
from datetime import datetime
from pathlib import Path


INPUT_FILE = "rtk_input.txt"
OUTPUT_CSV = "processed_log.csv"
OUTPUT_JSONL = "processed_log.jsonl"
OUTPUT_GEOJSON = "flight_path.geojson"


MAP_CONFIG = {
    "origin_lat": 10.762622,
    "origin_lon": 106.660172,
    "origin_pixel_x": 516.94,
    "origin_pixel_y": 507.56,
    "pixels_per_meter": 20,
    "mounting_offset_deg": -90
}


def normalize_angle_deg(angle: float) -> float:
    return angle % 360


def latlon_to_local_m(lat, lon, origin_lat, origin_lon):
    """
    Convert lat/lon sang tọa độ cục bộ mét.
    x_m: hướng Đông
    y_m: hướng Bắc
    """
    lat_rad = math.radians(origin_lat)

    y_m = (lat - origin_lat) * 111320.0
    x_m = (lon - origin_lon) * 111320.0 * math.cos(lat_rad)

    return x_m, y_m


def calculate_heading_from_master_slave(master_lat, master_lon, slave_lat, slave_lon, mounting_offset_deg):
    """
    Tính heading từ vector Master -> Slave.
    Nếu baseline vuông góc với mũi drone thì cộng/trừ mounting_offset_deg.
    """
    ref_lat = master_lat

    d_north = (slave_lat - master_lat) * 111320.0
    d_east = (slave_lon - master_lon) * 111320.0 * math.cos(math.radians(ref_lat))

    heading_rad = math.atan2(d_east, d_north)
    heading_deg = math.degrees(heading_rad)

    drone_heading = heading_deg + mounting_offset_deg
    return normalize_angle_deg(drone_heading)


def parse_line(row):
    """
    Format:
    timestamp,master_lat,master_lon,master_alt,slave_lat,slave_lon,slave_alt,rtk_status,satellites
    """
    if len(row) < 9:
        raise ValueError("Dòng TXT không đủ 9 trường dữ liệu")

    return {
        "timestamp": row[0].strip(),
        "master_lat": float(row[1]),
        "master_lon": float(row[2]),
        "master_alt": float(row[3]),
        "slave_lat": float(row[4]),
        "slave_lon": float(row[5]),
        "slave_alt": float(row[6]),
        "rtk_status": row[7].strip(),
        "satellites": int(row[8])
    }


def process_records(records):
    processed = []
    prev = None

    for r in records:
        # Lấy trung điểm giữa Master và Slave làm vị trí drone
        lat = (r["master_lat"] + r["slave_lat"]) / 2
        lon = (r["master_lon"] + r["slave_lon"]) / 2
        alt = (r["master_alt"] + r["slave_alt"]) / 2

        # Đổi trung điểm lat/lon sang tọa độ cục bộ mét
        x_m, y_m = latlon_to_local_m(
            lat,
            lon,
            MAP_CONFIG["origin_lat"],
            MAP_CONFIG["origin_lon"]
        )

        # Đổi tọa độ mét sang tọa độ pixel trên bản đồ ảnh
        map_x = MAP_CONFIG["origin_pixel_x"] + x_m * MAP_CONFIG["pixels_per_meter"]
        map_y = MAP_CONFIG["origin_pixel_y"] - y_m * MAP_CONFIG["pixels_per_meter"]

        # Heading vẫn tính từ vector Master -> Slave
        heading = calculate_heading_from_master_slave(
            r["master_lat"],
            r["master_lon"],
            r["slave_lat"],
            r["slave_lon"],
            MAP_CONFIG["mounting_offset_deg"]
        )

        speed_mps = 0.0

        if prev is not None:
            dx = x_m - prev["x_m"]
            dy = y_m - prev["y_m"]
            distance_m = math.sqrt(dx * dx + dy * dy)

            t1 = datetime.fromisoformat(prev["timestamp"])
            t2 = datetime.fromisoformat(r["timestamp"])
            dt = (t2 - t1).total_seconds()

            if dt > 0:
                speed_mps = distance_m / dt

        out = {
            "timestamp": r["timestamp"],

            # Vị trí trung điểm
            "lat": lat,
            "lon": lon,
            "alt": alt,

            # Có thể lưu thêm tọa độ gốc để debug
            "master_lat": r["master_lat"],
            "master_lon": r["master_lon"],
            "master_alt": r["master_alt"],
            "slave_lat": r["slave_lat"],
            "slave_lon": r["slave_lon"],
            "slave_alt": r["slave_alt"],

            "heading": round(heading, 2),
            "speed_mps": round(speed_mps, 3),
            "x_m": round(x_m, 3),
            "y_m": round(y_m, 3),
            "map_x": round(map_x, 2),
            "map_y": round(map_y, 2),
            "rtk_status": r["rtk_status"],
            "satellites": r["satellites"]
        }

        processed.append(out)
        prev = out

    return processed


def save_csv(processed):
    if not processed:
        return

    with open(OUTPUT_CSV, "w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=processed[0].keys())
        writer.writeheader()
        writer.writerows(processed)


def save_jsonl(processed):
    with open(OUTPUT_JSONL, "w", encoding="utf-8") as f:
        for item in processed:
            f.write(json.dumps(item, ensure_ascii=False) + "\n")


def save_geojson(processed):
    coordinates = [[p["lon"], p["lat"], p["alt"]] for p in processed]

    geojson = {
        "type": "FeatureCollection",
        "features": [
            {
                "type": "Feature",
                "properties": {
                    "name": "flight_path"
                },
                "geometry": {
                    "type": "LineString",
                    "coordinates": coordinates
                }
            }
        ]
    }

    with open(OUTPUT_GEOJSON, "w", encoding="utf-8") as f:
        json.dump(geojson, f, ensure_ascii=False, indent=2)


def main():
    records = []

    with open(INPUT_FILE, "r", encoding="utf-8") as f:
        reader = csv.reader(f)

        for row in reader:
            if not row:
                continue

            if row[0].startswith("#"):
                continue

            record = parse_line(row)
            records.append(record)

    processed = process_records(records)

    save_csv(processed)
    save_jsonl(processed)
    save_geojson(processed)

    print(f"Processed {len(processed)} records")
    print(f"Saved: {OUTPUT_CSV}")
    print(f"Saved: {OUTPUT_JSONL}")
    print(f"Saved: {OUTPUT_GEOJSON}")


if __name__ == "__main__":
    main()