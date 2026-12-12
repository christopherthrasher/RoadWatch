from datetime import datetime

from pydantic import BaseModel, Field


class DetectionCreate(BaseModel):
    latitude: float = Field(ge=-90, le=90)
    longitude: float = Field(ge=-180, le=180)
    confidence: float = Field(ge=0, le=1)
    timestamp: datetime
    recording_id: str | None = None
    video_timestamp: float | None = Field(default=None, ge=0)
    gps_accuracy: float | None = Field(default=None, ge=0)
    model_version: str | None = None
    image_path: str | None = None
