from pathlib import Path
import cv2
from ultralytics import YOLO

DEFAULT_WEIGHTS = Path(__file__).parent / "weights" / "best.pt"

class PotholeDetector:
    def __init__(self, weights_path: str | Path = DEFAULT_WEIGHTS, conf_thres: float=0.4):
        self.model = YOLO(str(weights_path))
        self.conf_thres = conf_thres

    def detect_video(self, video_path: str | Path, sample_fps: float | None = None, rotate_video: bool=False) -> list[dict]:
        # Run YOLO on a RouteKeep Cam MP4 or MOV video and return detections with video timestamps
        cap = cv2.VideoCapture(str(video_path))
        if not cap.isOpened():
            raise FileNotFoundError(f"Error, could not open video: {video_path}")

        video_fps = cap.get(cv2.CAP_PROP_FPS) or 30.0
        frame_interval = 1 if sample_fps is None else max(1, round(video_fps / sample_fps))

        detections = []
        frame_index = 0

        try:
            while True:
                ret, frame = cap.read()
                if not ret:
                    break

                if frame_index % frame_interval == 0:
                    # Correct sideways RouteKeep Cam recordings
                    if rotate_video:
                        frame = cv2.rotate(frame, cv2.ROTATE_90_COUNTERCLOCKWISE)

                    result = self.model.predict(
                        source=frame, conf=self.conf_thres, imgsz=800, classes=0, verbose=False,
                    )[0]
                    if result.boxes is not None and len(result.boxes):
                        best_box = result.boxes[int(result.boxes.conf.argmax().item())]
                        detections.append({
                            "timestamp_sec": frame_index / video_fps,
                            "frame_index": frame_index,
                            "confidence": float(best_box.conf.item()),
                            "bbox": best_box.xyxy[0].tolist(),
                            "frame": result.plot(),
                        })

                frame_index += 1

        finally:
            cap.release()

        if frame_index == 0:
            raise ValueError("No decodable video frames")
        return detections
