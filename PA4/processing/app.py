import os # For reading environment variables, checking file paths, and extracting video_di
import requests # To send HTTP requests to the backend
import time # To pause the script if the backend isn't ready
import json # To format our dictionary nicely
from pathlib import Path # For extracting the clean recording_id from the video filename
import cv2 # For reading video frames and timestamps
from ultralytics import YOLO

from gps_sync import GPSSync # Syncs video timestamps to GPS coordinates from the CSV
from post_processing import PostProcessor # Deduplicates detections, saves images, and formats DB records

# Backend endpoint where processed pothole detections are sent
API_URL = os.getenv("API_URL", "http://backend:8000/detections")

MODEL_PATH = os.getenv("MODEL_PATH", "weights/best.pt") # Path to the downloaded YOLO26s weights file
MODEL_VERSION = os.getenv("MODEL_VERSION", "yolo26s_800px") # which model version produced each detection for PostgreSQL

# Input video and GPS CSV paths (filenames must share the same timestamp stem after 'video_' / 'gps_')
VIDEO_PATH = os.getenv("VIDEO_PATH", "data/video_2026-11-24_22-37-17_000000.mp4")
GPS_CSV_PATH = os.getenv("GPS_CSV_PATH", "data/gps_2026-11-24_22-37-17_000000.csv")

IMAGE_DIR = os.getenv("IMAGE_DIR", "output/detections") # Folder where PostProcessor will save .jpg snapshots of unique pothhole detections

CONF_THRES = float(os.getenv("CONF_THRES", "0.50")) # Minimum confidence score (0.0 - 1.0) required for YOLO to a detection as pothole

IMG_SIZE = int(os.getenv("IMG_SIZE", "800")) # Image resolution passed to YOLO during inference (matches the 800px training size and could change based on the training size, if changed)

def run_cv_detection(video_path, model_path, conf_thres=0.50, imgsz=800):
    '''Runs YOLO26s inference frame-by-frame on a video and returns raw pothole detections.'''
    # Load the training YOLO26s model weights into memory once before reading frames
    model = YOLO(model_path)

    # Open the video file using OpenCV
    cap = cv2.VideoCapture(video_path)
    if not cap.isOpened():
        raise IOError(f"Could not open video file: {video_path}")

    # Read the video's fps (fallback to 30.0 if metadata is missing)
    fps = cap.get(cv2.CAP_PROP_FPS) or 30.0
    frame_ind = 0 # Tracks which frame we are currently on
    raw_detections = [] # Stores every frame where at least one frame is detected

    # Loop through the video one frame at a time until the end
    while True:
        ret, frame = cap.read() # 'ret' is False when no frames are left; 'frame' is the BGR image array
        if not ret:
            break # Reached the end of the video

        # Convert the current frame number into elapsed seconds from the start of the video
        timestamp_sec = frame_ind / fps

        # Run the YOLO inference on this single frame (verbose=False prevents spamming logs every frame)
        results = model.predict(source=frame, conf=conf_thres, imgsz=imgsz, verbose=False)
        result = results[0] # Extract the prediction object for this single frame

        # Check if YOLO found one or more pothole bounding boxes above conf_thres
        if result.boxes is not None and len(result.boxes) > 0:
            best_conf = float(result.boxes.conf.max().item())

            # Draw the bounding box and confidence label onto a copy of the frame
            annotated_frame = result.plot() # or 'frame' need annotated image

            raw_detections.append({
                "timestamp_sec": timestamp_sec,
                "confidence": best_conf,
                "frame": annotated_frame,
            })

        frame_ind += 1

    # Release the video file handle so memory and file locks are freed
    cap.release()
    return raw_detections
# End of this function: turns an .mp4 video into raw frame detections ("timestamp_sec", "confidence", "frame")

def wait_for_backend(api_url, retry_delay=10):
    '''Pauses execution until the FastAPI backend container is online and accepting connections'''
    # Strip '/detections' from the end to ping the base server URL
    base_url = api_url.rsplit('/', 1)[0]

    while True:
        try:
            # Sends a lightweight GET request with a 5-second timeout to verify the server is awake
            requests.get(base_url, timeout=5)
            print("Backend is Online.")
            return # Exit the loop once the server responds
        except requests.exceptions.ConnectionError:
            # Triggers when the backend container is still booting up in Docker Compose
            print(f"Backend not reachable yet. Retrying in {retry_delay} seconds...")
            time.sleep(retry_delay)
# End of wait_for_backend: prevents startup race condition crashes between Docker containers

def run_processing_pipeline(video_path, gps_csv_path, model_path, image_dir, model_version):
    '''Orchestrates CV inference, GPS timestamp synchronization, deduplication, and image saving'''
    # Extract recording_id by removing the folder path, '.mp4' extension and 'video_' prefix
    # Example: 'data/video_2026-11-24_22-37-17_000000.mp4' -> '2026-11-24_22-37-17_000000'

    recording_id = Path(video_path).stem.removeprefix("video_")

    # Stage 1: Run YOLO26s on the video to get raw frame-by-frame detection
    print(f"Running CV detection on {video_path} using {model_path}...")
    raw_detections = run_cv_detection(
        video_path=video_path,
        model_path=model_path,
        conf_thres=CONF_THRES,
        imgsz=IMG_SIZE
    )
    print(f"CV detection complete. Found {len(raw_detections)} raw frame detection(s).")

    # Stage 2: Load the GPS CSV and align its UTC timestamps with the video's start time
    # GPSSync verifies that the video and CSV filenames have matching timestamps stems
    print(f"Initializing GPSSync with {gps_csv_path}...")
    gps_sync = GPSSync(gps_path=gps_csv_path, video_path=video_path)

    #Stage 3: Match each detection to its GPS nearest GPS coordinate, remove duplicate within 5m & 2s,
    # save each unique pothole frame to IMAGE_DIR=, and format the final 9-field DB dictionaries
    processor = PostProcessor(gps_sync=gps_sync, image_dir=image_dir, model_version=model_version)
    final_detections = processor.process_detections(raw_detections, recording_id=recording_id)

    print(f"Post-processing complete. Found {len(final_detections)} unique pothole(s).")
    return final_detections
# End of run_processing_pipeline: chains CV -> GPSSync -> PostProcessor into database ready records

def send_detection(detection, api_url, retry_delay=10):
    '''Sends a single formatted pothole detection to FastAPI via POST, retrying until accepted.'''
    while True:
        try:
            # Sends the detection dictionary as a JSON body to /detections endpoint
            response = requests.post(api_url, json=detection, timeout=15)

            # HTTP 200 (OK) or 201 (Created) means FastAPI validated and saved the record to PostgreSQL
            if response.status_code in[200, 201]:
                print(f"Sent detection successfully: {json.dumps(detection)}")
                return response.json()

            # Backend is reachable, but returned an error
            else:
                print(
                    f"Backend returned error {response.status_code}: {response.text}. "
                    f"Retrying in {retry_delay} seconds..."
                )
                time.sleep(retry_delay)

        # Triggers if the container restarts or drops the connection mid-upload
        except requests.exceptions.ConnectionError:
            print(f"Lost connection to backend. Retrying in {retry_delay} seconds...")
            time.sleep(retry_delay)
# End of send_detection: reliably delivers one pothole record at a time to the backend API

def main():
    '''Main entry point that validates inputs, runs the pipeline, and upload results.'''
    print("Processing container started.")

    # Step 1: Fail fast if the model weights, video, or GPS CSV are missing from disk
    for label, path in[('Model', MODEL_PATH), ('Video', VIDEO_PATH), ('GPS CSV', GPS_CSV_PATH)]:
        if not os.path.exists(path):
            print(f"Error: {label} file not found at '{path}'. Exiting.")
            return

    # Step 2: Execute the ful CV + GPS + deduplication pipeline
    detections = run_processing_pipeline(
        video_path=VIDEO_PATH,
        gps_csv_path=GPS_CSV_PATH,
        model_path=MODEL_PATH,
        image_dir=IMAGE_DIR,
        model_version=MODEL_VERSION
    )

    # Skip contacting the backend if the video had no valid pothole detections
    if not detections:
        print("No pothole detections in this video. Nothing to send to backend")
        return

    # Step 3: Wait for the FastAPI to come online, then POST each unique detection one by one
    wait_for_backend(API_URL)
    for det in detections:
        send_detection(det, API_URL)

    print("All detections sent. Processing complete.")
# End of main: coordinates the full container lifecycle from file validation to backend upload

if __name__ == "__main__":
    main()