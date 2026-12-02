import unittest
from unittest.mock import patch, mock_open
from datetime import datetime, timedelta, timezone
from pathlib import Path

from gps_sync import GPSSync

class TestGPSSync(unittest.TestCase):

    # Create fresh test data before each test
    def setUp(self):
        self.gps = GPSSync.__new__(GPSSync)
        self.gps.gps_path = Path("gps_2026-11-24_14-37-16_198.csv")
        self.gps.video_path = Path("video_2026-11-24_14-37-16_198.mov")

        self.gps.start_time = datetime(
            2026, 11, 24, 22, 37, 16, 198000,
            tzinfo=timezone.utc
        )

        self.gps.gps_points = [
            {
                "timestamp": datetime(
                    2026, 11, 24, 22, 37, 17, 198000,
                    tzinfo=timezone.utc
                ),
                "latitude": 36.1,
                "longitude": -115.1,
                "gps_accuracy": 2.0
            },
            {
                "timestamp": datetime(
                    2026, 11, 24, 22, 37, 18, 198000,
                    tzinfo=timezone.utc
                ),
                "latitude": 36.2,
                "longitude": -115.2,
                "gps_accuracy": 3.0
            }
        ]

        self.csv_header = "timestamp,latitude,longitude,horizontalAccuracy\n"

    # GPS loading tests

    # Verify that valid GPS data is loaded and formatted correctly
    def test_load_valid_gps(self):
        data = self.csv_header + (
            "2026-11-24T22:37:17.198Z,36.1,-115.1,2.0\n"
        )

        with patch.object(Path, "open", mock_open(read_data=data)):
            points = self.gps.load_gps()

        self.assertEqual(points, [self.gps.gps_points[0]])

    # Verify that GPS readings are sorted chronologically
    def test_load_gps_sorted(self):
        data = self.csv_header + (
            "2026-11-24T22:37:18.198Z,36.2,-115.2,3.0\n"
            "2026-11-24T22:37:17.198Z,36.1,-115.1,2.0\n"
        )

        with patch.object(Path, "open", mock_open(read_data=data)):
            points = self.gps.load_gps()

        self.assertEqual(points, self.gps.gps_points)

    # Verify that invalid readings are skipped and valid readings are kept
    def test_skip_invalid_gps_readings(self):
        data = self.csv_header + (
            "2026-11-24T22:37:17.198Z,91,-115.1,2.0\n"
            "2026-11-24T22:37:17.198Z,36.1,-181,2.0\n"
            "2026-11-24T22:37:17.198Z,36.1,-115.1,-1.0\n"
            "2026-11-24T22:37:17.198Z,36.1,-115.1,inf\n"
            "2026-11-24T22:37:17.198Z,36.1,-115.1,nan\n"
            "2026-11-24T22:37:18.198Z,36.2,-115.2,3.0\n"
        )

        with patch.object(Path, "open", mock_open(read_data=data)):
            points = self.gps.load_gps()

        self.assertEqual(points, [self.gps.gps_points[1]])

    # Verify that an error is raised when all GPS readings are invalid
    def test_load_invalid_gps(self):
        data = self.csv_header + (
            "2026-11-24T22:37:17.198Z,91,-115.1,2.0\n"
        )

        with patch.object(Path, "open", mock_open(read_data=data)):
            with self.assertRaises(ValueError):
                self.gps.load_gps()

    # Verify that an error is raised when the CSV contains no GPS readings
    def test_load_empty_gps(self):
        with patch.object(Path, "open", mock_open(read_data=self.csv_header)):
            with self.assertRaises(ValueError):
                self.gps.load_gps()

    # Recording start time tests

    # Verify that the recording start time is correctly converted to UTC
    def test_get_start_time(self):
        self.assertEqual(
            self.gps.get_start_time(),
            self.gps.start_time
        )

    # Verify that mismatched video and GPS filenames raise an error
    def test_mismatched_files(self):
        self.gps.video_path = Path("video_different_recording.mov")

        with self.assertRaises(ValueError):
            self.gps.get_start_time()

    # Verify that a GPS start delay of exactly 30 seconds is accepted
    def test_start_time_boundary(self):
        self.gps.gps_points[0]["timestamp"] = (
            self.gps.start_time + timedelta(seconds=30)
        )
        self.gps.gps_points[1]["timestamp"] = (
            self.gps.start_time + timedelta(seconds=31)
        )

        self.assertEqual(
            self.gps.get_start_time(),
            self.gps.start_time
        )

    # Verify that a GPS start delay exceeding 30 seconds raises an error
    def test_invalid_start_time_delay(self):
        self.gps.gps_points[0]["timestamp"] = (
            self.gps.start_time + timedelta(seconds=31)
        )
        self.gps.gps_points[1]["timestamp"] = (
            self.gps.start_time + timedelta(seconds=32)
        )

        with self.assertRaises(ValueError):
            self.gps.get_start_time()

    # GPS matching tests

    # Verify that the closest GPS reading is selected and returned correctly
    def test_match_closest_timestamp(self):
        result = self.gps.match_timestamp(1.8)

        self.assertEqual(result["latitude"], 36.2)
        self.assertEqual(result["longitude"], -115.2)
        self.assertEqual(result["gps_accuracy"], 3.0)
        self.assertEqual(result["video_timestamp"], 1.8)
        self.assertEqual(
            result["timestamp"],
            "2026-11-24T22:37:17.998000+00:00"
        )

    # Verify that a detection with an exact GPS timestamp match is handled correctly
    def test_match_exact_timestamp(self):
        result = self.gps.match_timestamp(1.0)

        self.assertEqual(result["latitude"], 36.1)
        self.assertEqual(result["longitude"], -115.1)
        self.assertEqual(result["gps_accuracy"], 2.0)

    # Verify that negative and nonfinite video timestamps raise an error
    def test_match_invalid_timestamp(self):
        invalid_timestamps = [
            -1.0,
            float("inf"),
            float("-inf"),
            float("nan")
        ]

        for timestamp in invalid_timestamps:
            with self.subTest(timestamp=timestamp):
                with self.assertRaises(ValueError):
                    self.gps.match_timestamp(timestamp)

    # Verify that a GPS reading exactly 2 seconds away is accepted
    def test_match_time_boundary(self):
        result = self.gps.match_timestamp(4.0)

        self.assertIsNotNone(result)
        self.assertEqual(result["latitude"], 36.2)

    # Verify that a GPS reading more than 2 seconds away is rejected
    def test_match_outside_time_boundary(self):
        result = self.gps.match_timestamp(4.001)

        self.assertIsNone(result)


if __name__ == "__main__":
    unittest.main()
