# RoadWatch Database

This folder contains the PostgreSQL database schema and integration tests for the RoadWatch project.

## Files

- `schema.sql` - Creates the database tables for new installations.
- `test_database.py` - Contains nine integration tests for database functionality.

## Database Tables

### recordings

Stores information about uploaded roadway recordings.

- `id` - Unique recording ID.
- `video_path` - Path to the uploaded video file.
- `gps_path` - Path to the GPS file.
- `uploaded_at` - Time the recording was added.
- `status` - Processing status: pending, processing, completed, or failed. Defaults to pending.

### detections

Stores potholes identified from recordings.

- `id` - Unique detection ID.
- `latitude`, `longitude` - GPS coordinates.
- `confidence` - Detection confidence from 0 to 1.
- `timestamp` - Time of the detection.
- `recording_id` - References the associated recording.
- `video_timestamp` - Detection time in seconds from the start of the video.
- `image_path` - Path to a representative pothole image.
- `model_version` - Version of the detection model.
- `gps_accuracy` - GPS accuracy in meters, when available.
- `review_status` - Verification status: pending, verified, or rejected. Defaults to pending.
- `repair_status` - Repair status: open, in_progress, or closed. Defaults to open.
- `notes` - Optional notes about the detection.
- `address` - Optional street address associated with the detection.

Each recording can have multiple detections. Video files, GPS files, and images are stored outside PostgreSQL, with their paths saved in the database.

## Database Setup

Run these commands from the `PA4` folder.

Start PostgreSQL:

```powershell
docker compose up -d database
```

For a new database, Docker automatically runs `schema.sql` during initialization.

For an existing PA5 database, add the new review status, repair status, notes, and address columns:

```powershell
docker compose exec -T database psql -U roadwatch -d roadwatch -v ON_ERROR_STOP=1 -c "ALTER TABLE detections ADD COLUMN IF NOT EXISTS review_status TEXT NOT NULL DEFAULT 'pending' CHECK (review_status IN ('pending', 'verified', 'rejected')), ADD COLUMN IF NOT EXISTS repair_status TEXT NOT NULL DEFAULT 'open' CHECK (repair_status IN ('open', 'in_progress', 'closed')), ADD COLUMN IF NOT EXISTS notes TEXT, ADD COLUMN IF NOT EXISTS address TEXT;"
```

This command preserves existing records and is not needed for new databases.

If existing data is not needed, the database can also be initialized from scratch:

```powershell
docker compose down -v
docker compose up -d database
```

Warning: This removes the Docker Compose volumes and their stored data.

## Running Tests

With PostgreSQL running, execute:

```powershell
python -m unittest discover -s database -p "test_database.py" -v
```

The nine integration tests verify:

1. Inserting a detection and returning its stored values.
2. Connecting a detection to an existing recording.
3. Default recording status and upload timestamp.
4. Default detection statuses, notes, and address.
5. Updating detection statuses, notes, and address.
6. Rejecting a detection with an invalid recording ID.
7. Rejecting invalid detection values.
8. Rejecting invalid recording statuses.
9. Rejecting missing latitude or longitude values.

The tests interact directly with PostgreSQL and use transactions to prevent test records from remaining in the database.

All nine integration tests passed during PA5 database testing.

## Notes

- The database runs through Docker Compose.
- PostgreSQL uses port 5433 on the host and port 5432 inside Docker.
- Database records persist through a Docker volume.
- Latitude and longitude are required for every detection.
- The review status tracks pothole verification, while the repair status tracks repair progress.
- The recording status tracks video processing progress.
- The backend and frontend components handle retrieving and updating detection information.
