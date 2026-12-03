import unittest
from unittest.mock import Mock, patch
from pathlib import Path

from post_processing import PostProcessor


class TestPostProcessor(unittest.TestCase):

    def setUp(self):
        self.gps = Mock()
        self.processor = PostProcessor(self.gps, "images", "v2")

        self.first = {
            "latitude": 36.1,
            "longitude": -115.1,
            "confidence": 0.9,
            "video_timestamp": 1.0
        }

        self.second = {
            "latitude": 36.1,
            "longitude": -115.1,
            "confidence": 0.7,
            "video_timestamp": 2.0
        }

    # Distance calculation tests

    # Verify that identical coordinates have zero distance
    def test_same_location(self):
        distance = self.processor.calculate_distance(self.first, self.second)

        self.assertAlmostEqual(distance, 0.0)

    # Verify the distance between different latitudes
    def test_different_latitudes(self):
        self.second["latitude"] = 36.101

        distance = self.processor.calculate_distance(self.first, self.second)

        self.assertAlmostEqual(distance, 111.2, delta=0.1)

    # Verify the distance between different longitudes
    def test_different_longitudes(self):
        self.second["longitude"] = -115.101

        distance = self.processor.calculate_distance(self.first, self.second)

        self.assertAlmostEqual(distance, 89.8, delta=0.1)

    # Duplicate removal tests

    # Verify that the higher-confidence duplicate is kept
    def test_remove_duplicate(self):
        result = self.processor.remove_duplicates([self.second, self.first])

        self.assertEqual(result, [self.first])

    # Verify that geographically distant detections are kept
    def test_keep_distant_detections(self):
        self.second["latitude"] = 36.101

        result = self.processor.remove_duplicates([self.first, self.second])

        self.assertEqual(result, [self.first, self.second])

    # Verify that detections occurring at different times are kept
    def test_keep_different_times(self):
        self.second["video_timestamp"] = 5.0

        result = self.processor.remove_duplicates([self.first, self.second])

        self.assertEqual(result, [self.first, self.second])

    # Verify that detections exactly at both thresholds are duplicates
    def test_duplicate_at_thresholds(self):
        self.second["video_timestamp"] = 3.0

        with patch.object(self.processor, "calculate_distance", return_value=5.0):
            result = self.processor.remove_duplicates([self.first, self.second])

        self.assertEqual(result, [self.first])

    # Verify that detections just outside the distance threshold are kept
    def test_outside_distance_threshold(self):
        with patch.object(self.processor, "calculate_distance", return_value=5.001):
            result = self.processor.remove_duplicates([self.first, self.second])

        self.assertEqual(result, [self.first, self.second])

    # Verify that detections just outside the time threshold are kept
    def test_outside_time_threshold(self):
        self.second["video_timestamp"] = 3.001

        result = self.processor.remove_duplicates([self.first, self.second])

        self.assertEqual(result, [self.first, self.second])

    # Verify that an empty detection list returns an empty list
    def test_remove_duplicates_empty(self):
        result = self.processor.remove_duplicates([])

        self.assertEqual(result, [])

    # Verify that remaining detections are returned in chronological order
    def test_chronological_order(self):
        self.second["confidence"] = 0.95
        self.second["video_timestamp"] = 5.0

        result = self.processor.remove_duplicates([self.second, self.first])

        self.assertEqual(result, [self.first, self.second])

    # Image saving tests

    # Verify that an image is saved to the correct directory
    def test_save_image(self):
        mock_cv2 = Mock()
        mock_cv2.imwrite.return_value = True
        frame = Mock()

        with patch.dict("sys.modules", {"cv2": mock_cv2}):
            with patch.object(Path, "mkdir") as mkdir:
                image_path = self.processor.save_image(frame)

        self.assertEqual(Path(image_path).suffix, ".jpg")
        self.assertEqual(Path(image_path).parent, Path("images"))
        mkdir.assert_called_once_with(parents=True, exist_ok=True)
        mock_cv2.imwrite.assert_called_once_with(image_path, frame)

    # Verify that different images receive different filenames
    def test_unique_image_paths(self):
        mock_cv2 = Mock()
        mock_cv2.imwrite.return_value = True

        with patch.dict("sys.modules", {"cv2": mock_cv2}):
            with patch.object(Path, "mkdir"):
                first_path = self.processor.save_image(Mock())
                second_path = self.processor.save_image(Mock())

        self.assertNotEqual(first_path, second_path)

    # Verify that an error is raised when an image cannot be saved
    def test_save_image_failure(self):
        mock_cv2 = Mock()
        mock_cv2.imwrite.return_value = False

        with patch.dict("sys.modules", {"cv2": mock_cv2}):
            with patch.object(Path, "mkdir"):
                with self.assertRaises(IOError):
                    self.processor.save_image(Mock())

    # Detection processing tests

    # Verify that an empty detection list produces no processed records
    def test_process_empty_detections(self):
        with patch.object(self.processor, "save_image") as save_image:
            result = self.processor.process_detections([], "recording_1")

        self.assertEqual(result, [])
        self.gps.match_timestamp.assert_not_called()
        save_image.assert_not_called()

    # Verify that detections without a GPS match are skipped
    def test_skip_unmatched_detection(self):
        self.gps.match_timestamp.return_value = None

        detections = [{
            "timestamp_sec": 1.0,
            "confidence": 0.9,
            "frame": Mock()
        }]

        with patch.object(self.processor, "save_image") as save_image:
            result = self.processor.process_detections(detections, "recording_1")

        self.assertEqual(result, [])
        self.gps.match_timestamp.assert_called_once_with(1.0)
        save_image.assert_not_called()

    # Verify that a valid detection contains all required database fields
    def test_process_valid_detection(self):
        self.gps.match_timestamp.return_value = {
            "latitude": 36.1,
            "longitude": -115.1,
            "gps_accuracy": 2.0,
            "timestamp": "2026-11-24T22:37:17.198000+00:00",
            "video_timestamp": 1.0
        }

        frame = Mock()

        detections = [{
            "timestamp_sec": 1.0,
            "confidence": 0.9,
            "frame": frame
        }]

        with patch.object(self.processor, "save_image", return_value="images/pothole.jpg") as save_image:
            result = self.processor.process_detections(detections, "recording_1")

        expected = [{
            "latitude": 36.1,
            "longitude": -115.1,
            "confidence": 0.9,
            "timestamp": "2026-11-24T22:37:17.198000+00:00",
            "recording_id": "recording_1",
            "video_timestamp": 1.0,
            "image_path": "images/pothole.jpg",
            "model_version": "v2",
            "gps_accuracy": 2.0
        }]

        self.assertEqual(result, expected)
        self.gps.match_timestamp.assert_called_once_with(1.0)
        save_image.assert_called_once_with(frame)

    # Verify that duplicate detections produce only one record and image
    def test_process_duplicate_detections(self):
        self.gps.match_timestamp.side_effect = [
            {
                "latitude": 36.1,
                "longitude": -115.1,
                "gps_accuracy": 2.0,
                "timestamp": "2026-11-24T22:37:17.198000+00:00",
                "video_timestamp": 1.0
            },
            {
                "latitude": 36.1,
                "longitude": -115.1,
                "gps_accuracy": 2.0,
                "timestamp": "2026-11-24T22:37:18.198000+00:00",
                "video_timestamp": 2.0
            }
        ]

        first_frame = Mock()
        second_frame = Mock()

        detections = [
            {
                "timestamp_sec": 1.0,
                "confidence": 0.7,
                "frame": first_frame
            },
            {
                "timestamp_sec": 2.0,
                "confidence": 0.9,
                "frame": second_frame
            }
        ]

        with patch.object(self.processor, "save_image", return_value="images/pothole.jpg") as save_image:
            result = self.processor.process_detections(detections, "recording_1")

        self.assertEqual(len(result), 1)
        self.assertEqual(result[0]["confidence"], 0.9)
        self.assertEqual(result[0]["video_timestamp"], 2.0)
        self.assertEqual(self.gps.match_timestamp.call_count, 2)
        save_image.assert_called_once_with(second_frame)


if __name__ == "__main__":
    unittest.main()
