import re
from datetime import datetime
from fastapi.responses import FileResponse
from psycopg.errors import ForeignKeyViolation
import os
from pathlib import Path
from shutil import rmtree
from uuid import uuid4

from fastapi import FastAPI, File, HTTPException, UploadFile

from database import get_connection

from models import DetectionCreate

app = FastAPI(title="RoadWatch API")


@app.get("/health")
def health():
    return {"status": "ok"}


def public_detection(row):
    image = row.pop("image_path", None)
    row["image_url"] = f"/detections/{row['id']}/image" if image else None
    return row


@app.get("/detections")
def get_detections(recording_id: str | None = None):
    query = "SELECT * FROM detections"
    params = ()
    if recording_id is not None:
        query += " WHERE recording_id = %s"
        params = (recording_id,)
    with get_connection() as conn:
        rows = conn.execute(query + " ORDER BY id DESC", params).fetchall()
    return [public_detection(row) for row in rows]


def find_detection(detection_id: int):
    with get_connection() as conn:
        row = conn.execute("SELECT * FROM detections WHERE id=%s", (detection_id,)).fetchone()
    if row is None:
        raise HTTPException(404, "Detection not found.")
    return row


@app.get("/detections/{detection_id}")
def get_detection(detection_id: int):
    return public_detection(find_detection(detection_id))


@app.get("/detections/{detection_id}/image")
def get_image(detection_id: int):
    row = find_detection(detection_id)
    root = Path(os.getenv("RECORDINGS_DIR", "./recordings")).resolve()
    path = Path(row.get("image_path") or "").resolve()
    if (not path.is_relative_to(root) or path.parent != root / str(row.get("recording_id")) / "images"
            or path.suffix.lower() != ".jpg" or not path.is_file()):
        raise HTTPException(404, "Image not found.")
    return FileResponse(path, media_type="image/jpeg")


@app.post("/detections", status_code=201)
def create_detection(detection: DetectionCreate):
    try:
        with get_connection() as conn:
            row = conn.execute("""
                INSERT INTO detections (latitude, longitude, confidence, timestamp,
                    recording_id, video_timestamp, gps_accuracy, model_version, image_path)
                VALUES (%(latitude)s, %(longitude)s, %(confidence)s, %(timestamp)s,
                    %(recording_id)s, %(video_timestamp)s, %(gps_accuracy)s,
                    %(model_version)s, %(image_path)s) RETURNING *
            """, detection.model_dump()).fetchone()
    except ForeignKeyViolation as exc:
        raise HTTPException(422, "Unknown recording ID.") from exc
    return public_detection(row)


@app.post("/recordings", status_code=202)
def upload_recording(video: UploadFile = File(), gps_csv: UploadFile = File()):
    video_extension = Path(video.filename or "").suffix.lower()

    if video_extension not in (".mp4", ".mov") or not video.size:
        raise HTTPException(422, "Upload a nonempty .mp4 or .mov file.")

    if Path(gps_csv.filename or "").suffix.lower() != ".csv" or not gps_csv.size:
        raise HTTPException(422, "Upload a nonempty .csv file.")

    stamp = Path(video.filename).stem.removeprefix("video_")
    if (not re.fullmatch(r"\d{4}-\d{2}-\d{2}_\d{2}-\d{2}-\d{2}_\d{1,6}", stamp)
            or Path(gps_csv.filename).stem.removeprefix("gps_") != stamp):
        raise HTTPException(422, "Use matching RouteKeep video and GPS timestamps.")
    try:
        datetime.strptime(stamp, "%Y-%m-%d_%H-%M-%S_%f")
    except ValueError as exc:
        raise HTTPException(422, "Invalid recording date.") from exc

    recording_id = uuid4().hex
    storage_root = Path(os.environ.get("RECORDINGS_DIR", "./recordings")).resolve()
    recording_dir = storage_root / recording_id
    video_path = recording_dir / f"video_{stamp}{video_extension}"
    gps_path = recording_dir / f"gps_{stamp}.csv"
    recording_dir.mkdir(parents=True)
    try:
        for upload, destination in ((video, video_path), (gps_csv, gps_path)):
            with destination.open("wb") as output:
                while chunk := upload.file.read(1024 * 1024):
                    output.write(chunk)

        with get_connection() as conn:
            recording = conn.execute(
                """
                INSERT INTO recordings (id, video_path, gps_path)
                VALUES (%s, %s, %s)
                RETURNING id, status, uploaded_at
                """,
                (recording_id, str(video_path), str(gps_path)),
            ).fetchone()
    except Exception:
        rmtree(recording_dir, ignore_errors=True)
        raise

    return recording


@app.get("/recordings/{recording_id}")
def get_recording(recording_id: str):
    with get_connection() as conn:
        recording = conn.execute(
            "SELECT id, status, uploaded_at FROM recordings WHERE id = %s",
            (recording_id,),
        ).fetchone()

    if recording is None:
        raise HTTPException(404, "Recording not found.")
    return recording
