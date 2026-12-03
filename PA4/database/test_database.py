import unittest
import subprocess


class TestDatabase(unittest.TestCase):

    # Execute SQL commands against the PostgreSQL Docker container
    def run_sql(self, sql):
        return subprocess.run(
            [
                "docker", "compose", "exec", "-T", "database",
                "psql", "-U", "roadwatch", "-d", "roadwatch",
                "-v", "ON_ERROR_STOP=1", "-t", "-A"
            ],
            input=sql,
            text=True,
            capture_output=True,
            check=True
        ).stdout

    # Verify that detection data can be inserted and retrieved
    def test_insert_and_retrieve_detection(self):
        sql = """
        BEGIN;

        INSERT INTO detections
            (latitude, longitude, confidence, timestamp,
             video_timestamp, image_path, model_version, gps_accuracy)
        VALUES
            (39.5296, -119.8138, 0.92, '2026-11-04 14:30:00',
             5.0, 'images/test.jpg', 'v2', 2.0)
        RETURNING latitude, longitude, confidence, timestamp,
                  video_timestamp, image_path, model_version, gps_accuracy;

        ROLLBACK;
        """

        result = self.run_sql(sql)

        self.assertIn(
            "39.5296|-119.8138|0.92|2026-11-04 14:30:00|5|images/test.jpg|v2|2",
            result
        )

    # Verify that a detection can reference an existing recording
    def test_recording_and_detection_relationship(self):
        sql = """
        BEGIN;

        INSERT INTO recordings (id, video_path, gps_path)
        VALUES ('test_drive', 'videos/test.mp4', 'gps/test.csv');

        INSERT INTO detections
            (latitude, longitude, confidence, recording_id)
        VALUES (39.5296, -119.8138, 0.92, 'test_drive');

        SELECT recording_id
        FROM detections
        WHERE recording_id = 'test_drive';

        ROLLBACK;
        """

        result = self.run_sql(sql)

        self.assertIn("test_drive", result)

    # Verify that recordings receive the default status and upload timestamp
    def test_recording_defaults(self):
        sql = """
        BEGIN;

        INSERT INTO recordings (id, video_path, gps_path)
        VALUES ('test_drive', 'videos/test.mp4', 'gps/test.csv')
        RETURNING status, uploaded_at IS NOT NULL;

        ROLLBACK;
        """

        result = self.run_sql(sql)

        self.assertIn("pending|t", result)

    # Verify that detections receive the correct default values
    def test_detection_defaults(self):
        sql = """
        BEGIN;

        INSERT INTO detections (latitude, longitude)
        VALUES (39.5296, -119.8138)
        RETURNING review_status, repair_status,
                  notes IS NULL, address IS NULL;

        ROLLBACK;
        """

        result = self.run_sql(sql)

        self.assertIn("pending|open|t|t", result)

    # Verify that detection statuses, notes, and address can be updated
    def test_update_detection(self):
        sql = """
        BEGIN;

        INSERT INTO detections (id, latitude, longitude)
        VALUES (-1, 39.5296, -119.8138);

        UPDATE detections
        SET review_status = 'verified',
            repair_status = 'in_progress',
            notes = 'Needs repair',
            address = 'Test Street, Reno, NV'
        WHERE id = -1;

        SELECT review_status, repair_status, notes, address
        FROM detections
        WHERE id = -1;

        ROLLBACK;
        """

        result = self.run_sql(sql)

        self.assertIn(
            "verified|in_progress|Needs repair|Test Street, Reno, NV",
            result
        )

    # Verify that detections cannot reference nonexistent recordings
    def test_invalid_recording_id(self):
        sql = """
        BEGIN;

        INSERT INTO detections (latitude, longitude, recording_id)
        VALUES (39.5296, -119.8138, 'nonexistent_test_recording');

        ROLLBACK;
        """

        with self.assertRaises(subprocess.CalledProcessError) as error:
            self.run_sql(sql)

        self.assertIn("foreign key constraint", error.exception.stderr)

    # Verify that invalid detection values violate database constraints
    def test_invalid_detection_values(self):
        invalid_values = [
            ("latitude, longitude", "91, -119.8138"),
            ("latitude, longitude", "-91, -119.8138"),
            ("latitude, longitude", "39.5296, 181"),
            ("latitude, longitude", "39.5296, -181"),
            ("latitude, longitude, confidence", "39.5296, -119.8138, 1.5"),
            ("latitude, longitude, confidence", "39.5296, -119.8138, -0.1"),
            ("latitude, longitude, video_timestamp", "39.5296, -119.8138, -1"),
            ("latitude, longitude, gps_accuracy", "39.5296, -119.8138, -1"),
            ("latitude, longitude, review_status", "39.5296, -119.8138, 'invalid'"),
            ("latitude, longitude, repair_status", "39.5296, -119.8138, 'invalid'")
        ]

        for columns, values in invalid_values:
            with self.subTest(columns=columns, values=values):
                sql = f"""
                BEGIN;

                INSERT INTO detections ({columns})
                VALUES ({values});

                ROLLBACK;
                """

                with self.assertRaises(subprocess.CalledProcessError) as error:
                    self.run_sql(sql)

                self.assertIn("check constraint", error.exception.stderr)

    # Verify that invalid recording statuses are rejected
    def test_invalid_recording_status(self):
        sql = """
        BEGIN;

        INSERT INTO recordings (id, video_path, gps_path, status)
        VALUES ('test_drive', 'videos/test.mp4', 'gps/test.csv', 'invalid');

        ROLLBACK;
        """

        with self.assertRaises(subprocess.CalledProcessError) as error:
            self.run_sql(sql)

        self.assertIn("check constraint", error.exception.stderr)

    # Verify that latitude and longitude cannot be NULL
    def test_required_coordinates(self):
        for latitude, longitude in [("NULL", "-119.8138"), ("39.5296", "NULL")]:
            with self.subTest(latitude=latitude, longitude=longitude):
                sql = f"""
                BEGIN;

                INSERT INTO detections (latitude, longitude)
                VALUES ({latitude}, {longitude});

                ROLLBACK;
                """

                with self.assertRaises(subprocess.CalledProcessError) as error:
                    self.run_sql(sql)

                self.assertIn("not-null constraint", error.exception.stderr)


if __name__ == "__main__":
    unittest.main()
