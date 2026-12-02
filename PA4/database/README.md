# RoadWatch Database

This folder contains the PostgreSQL database schema and integration tests for the RoadWatch project.

## Files

- `schema.sql` - Defines and creates the database tables.
- `test_database.py` - Contains four integration tests for database functionality.

## Database Tables

### recordings

Stores information about uploaded roadway recordings.

- `id` - Unique recording ID.
- `video_path` - Path to the uploaded video file.
- `gps_path` - Path to the GPS file.
- `uploaded_at` - Time the recording was added.
- `status` - Processing status: pending, processing, completed, or failed.

### detections

Stores pothole detections identified from recordings.

- `id` - Unique detection ID.
- `latitude`, `longitude` - GPS coordinates.
- `confidence` - Detection confidence from 0 to 1.
- `timestamp` - Time of the detection.
- `recording_id` - References the associated recording.
- `video_timestamp` - Detection time in seconds from the start of the video.
- `image_path` - Path to a representative pothole image.
- `model_version` - Version of the detection model.
- `gps_accuracy` - GPS accuracy in meters, when available.

Each recording can have multiple detections. Video files, GPS files, and images are stored outside PostgreSQL, with their paths saved in the database.

## Database Setup

Run these commands from the `PA4` folder.

Start PostgreSQL:

```powershell
docker compose up -d database
```

Docker automatically runs `schema.sql` when initializing a new database.

If the database schema has changed and the existing data does not need to be preserved, reset the database:

```powershell
docker compose down -v
docker compose up -d database
```

Warning: Resetting removes the Docker Compose volumes and permanently deletes existing database data and any other data stored in those volumes.

## Running Tests

With PostgreSQL running, execute:

```powershell
python -m unittest discover -s database -p "test_database.py" -v
```

The four integration tests verify:

1. Inserting and retrieving a detection.
2. Connecting a detection to an existing recording.
3. Rejecting a detection with an invalid recording ID.
4. Rejecting invalid detection values.

All four tests passed during PA5 database testing.

## Notes

- The database runs through Docker Compose.
- PostgreSQL uses port 5433 on the host and port 5432 inside Docker.
- Database data persists between container restarts through a Docker volume.
- The backend and processing components will use the database fields as PA5 functionality is implemented.
