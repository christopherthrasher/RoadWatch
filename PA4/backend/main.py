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


@app.get("/detections")
def get_detections():
    with get_connection() as conn:
        detections = conn.execute(
            """
            SELECT id, latitude, longitude, confidence, timestamp
            FROM detections
            ORDER BY id DESC
            """
        ).fetchall()

    return detections

@app.post("/detections", status_code=201)
def create_detection(detection: DetectionCreate):
    with get_connection() as conn:
        saved_detection = conn.execute(
            """
            INSERT INTO detections
                (latitude, longitude, confidence, timestamp)
            VALUES (%s, %s, %s, %s)
            RETURNING id, latitude, longitude, confidence, timestamp
            """,
            (
                detection.latitude,
                detection.longitude,
                detection.confidence,
                detection.timestamp,
            ),
        ).fetchone()

    return saved_detection

@app.post("/recordings", status_code=202)
def upload_recording(video: UploadFile = File(), gps_csv: UploadFile = File()):
    for upload, extension in ((video, ".mp4"), (gps_csv, ".csv")):
        if Path(upload.filename or "").suffix.lower() != extension or not upload.size:
            raise HTTPException(422, f"Upload a nonempty {extension} file.")

    recording_id = uuid4().hex
    storage_root = Path(os.environ.get("RECORDINGS_DIR", "./recordings")).resolve()
    recording_dir = storage_root / recording_id
    video_path = recording_dir / "video.mp4"
    gps_path = recording_dir / "gps.csv"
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
