"""Process one shared-volume recording at a time, with atomic result publication."""
import logging
import os
import time
from pathlib import Path

from gps_sync import GPSSync
from post_processing import PostProcessor


def process(job, detector):
    video = Path(job["video_path"])
    gps = GPSSync(job["gps_path"], video)
    processor = PostProcessor(gps, video.parent / "images", "RoadWatch-best-dd3fde3")
    raw = detector.detect_video(video, sample_fps=5, rotate_video=os.getenv("ROTATE_VIDEO") == "1")
    results = processor.process_detections(raw, recording_id=job["id"])
    logging.info("%s: %d raw boxes, %d GPS-matched unique results",
                 job["id"], len(raw), len(results))
    return results


def run_one(conn, detector):
    # The session lock in main permits recovery of interrupted jobs on restart.
    job = conn.execute("""
        UPDATE recordings SET status = 'processing'
        WHERE id = (
            SELECT id FROM recordings WHERE status IN ('pending', 'processing')
              AND video_path LIKE '%/video!_%' ESCAPE '!'
            ORDER BY uploaded_at, id LIMIT 1 FOR UPDATE SKIP LOCKED
        ) RETURNING id, video_path, gps_path
    """).fetchone()
    if job is None:
        return False
    logging.info("Processing %s", job["id"])
    try:
        results = process(job, detector)
        with conn.transaction():
            for row in results:
                conn.execute("""
                    INSERT INTO detections (recording_id, latitude, longitude, confidence,
                        timestamp, video_timestamp, image_path, model_version, gps_accuracy)
                    VALUES (%(recording_id)s, %(latitude)s, %(longitude)s, %(confidence)s,
                        %(timestamp)s, %(video_timestamp)s, %(image_path)s,
                        %(model_version)s, %(gps_accuracy)s)
                """, row)
            conn.execute("UPDATE recordings SET status='completed' WHERE id=%s", (job["id"],))
    except Exception:
        logging.exception("Processing failed for %s", job["id"])
        conn.execute("UPDATE recordings SET status='failed' WHERE id=%s AND status='processing'",
                     (job["id"],))
    return True


def main():
    import psycopg
    from psycopg.rows import dict_row
    from detector import PotholeDetector

    logging.basicConfig(level=logging.INFO)
    detector = PotholeDetector(conf_thres=0.50)
    while True:
        try:
            with psycopg.connect(autocommit=True, row_factory=dict_row) as conn:
                conn.execute("SELECT pg_advisory_lock(425901)")
                while True:
                    if not run_one(conn, detector):
                        time.sleep(3)
        except psycopg.OperationalError:
            logging.exception("Database unavailable, retrying")
            time.sleep(5)


if __name__ == "__main__":
    main()
