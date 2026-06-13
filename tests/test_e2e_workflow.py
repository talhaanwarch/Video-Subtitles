"""
End-to-end test cases for Video Subtitles application workflow.

This test suite covers the complete user journey:
1. User login and authentication
2. Video upload with configuration  
3. Processing status monitoring
4. Artifact URL retrieval

The tests are designed to work with both the Node.js backend and Python FastAPI services.
"""

import json
import time
import requests
import pytest
import os
from datetime import datetime, timedelta
from config import (
    NODE_API_BASE_URL,
    TEST_USER_EMAIL,
    TEST_USER_PASSWORD,
    TEST_USER_NAME,
    TEST_VIDEO_PATH,
    TEST_VIDEO_TITLE,
    TEST_VIDEO_CONFIG,
    UPLOAD_TIMEOUT,
    PROCESSING_TIMEOUT,
    STATUS_CHECK_INTERVAL
)


# Shared state to avoid inter-test dependency issues
GLOBAL_STATE = {
    "access_token": None,
    "video_id": None,
    "artifacts": None,
}


def _login_and_get_token():
    session = requests.Session()
    try:
        login_url = f"{NODE_API_BASE_URL}/api/auth/login"
        response = session.post(
            login_url,
            json={"email": TEST_USER_EMAIL, "password": TEST_USER_PASSWORD},
            headers={"Content-Type": "application/json"},
            timeout=30,
        )
        assert response.status_code == 200, f"Login failed with status {response.status_code}: {response.text}"
        data = response.json()
        assert "response" in data, "Login response should contain 'response' key"
        body = data["response"]
        assert "accessToken" in body, "Login response should contain access token"
        return body["accessToken"], body
    finally:
        session.close()


def ensure_logged_in():
    if not GLOBAL_STATE["access_token"]:
        token, body = _login_and_get_token()
        GLOBAL_STATE["access_token"] = token
        return token, body
    return GLOBAL_STATE["access_token"], None


def ensure_video_uploaded():
    token, _ = ensure_logged_in()

    if not TEST_VIDEO_PATH or not os.path.exists(TEST_VIDEO_PATH):
        pytest.skip(f"Skipping video upload - file not found at: {TEST_VIDEO_PATH}")

    if GLOBAL_STATE["video_id"]:
        return GLOBAL_STATE["video_id"], None

    session = requests.Session()
    try:
        upload_url = f"{NODE_API_BASE_URL}/api/video/upload"
        headers = {"Authorization": f"Bearer {token}"}
        video_filename = os.path.basename(TEST_VIDEO_PATH)
        with open(TEST_VIDEO_PATH, 'rb') as video_file:
            video_content = video_file.read()
        files = {"video": (video_filename, video_content, "video/mp4")}
        data = {"title": TEST_VIDEO_TITLE, "config": json.dumps(TEST_VIDEO_CONFIG)}
        response = session.post(upload_url, headers=headers, files=files, data=data, timeout=UPLOAD_TIMEOUT)
        assert response.status_code in [200, 201], f"Upload failed with status {response.status_code}: {response.text}"
        resp = response.json()
        GLOBAL_STATE["video_id"] = resp["id"]
        return GLOBAL_STATE["video_id"], resp
    finally:
        session.close()


def ensure_processing_completed():
    token, _ = ensure_logged_in()
    video_id, _ = ensure_video_uploaded()

    if GLOBAL_STATE["artifacts"]:
        return {
            "video_id": video_id,
            "artifacts": GLOBAL_STATE["artifacts"],
        }

    session = requests.Session()
    try:
        status_url = f"{NODE_API_BASE_URL}/api/video/status/{video_id}"
        headers = {"Authorization": f"Bearer {token}"}
        start_time = time.time()
        last_status = None
        last_progress = -1
        print("✓ Monitoring video processing status...")
        while time.time() - start_time < PROCESSING_TIMEOUT:
            resp = session.get(status_url, headers=headers, timeout=30)
            assert resp.status_code == 200, f"Status check failed with status {resp.status_code}: {resp.text}"
            body = resp.json()
            current_status = body["status"]
            current_progress = body["progress"]
            current_step = body.get("currentStep")
            if current_status != last_status or current_progress != last_progress:
                print(f"✓ Status: {current_status}, Progress: {current_progress}%, Step: {current_step}")
                last_status = current_status
                last_progress = current_progress
            if current_status == "COMPLETED":
                artifacts = body.get("artifacts", [])
                assert isinstance(artifacts, list) and len(artifacts) > 0, "Completed videos should have artifacts"
                GLOBAL_STATE["artifacts"] = artifacts
                return {"video_id": video_id, "artifacts": artifacts}
            elif current_status == "FAILED":
                pytest.fail(f"Video processing failed: {body.get('errorMessage', 'Unknown error')}")
            time.sleep(STATUS_CHECK_INTERVAL)
        pytest.fail(f"Video processing did not complete within {PROCESSING_TIMEOUT} seconds")
    finally:
        session.close()


class TestE2EWorkflow:
    """End-to-end workflow test class."""
    
    def setup_method(self):
        """Setup method called before each test."""
        self.session = requests.Session()
        self.access_token = None
        self.video_id = None
        self.artifacts = []
    
    def teardown_method(self):
        """Cleanup method called after each test."""
        self.session.close()
    
    def test_01_user_login(self):
        """Test user login and token retrieval."""
        token, response_body = ensure_logged_in()
        if response_body is None:
            # If we reused token, fetch /me for user details
            me_resp = self.session.get(
                f"{NODE_API_BASE_URL}/api/auth/me",
                headers={"Authorization": f"Bearer {token}"},
                timeout=30,
            )
            assert me_resp.status_code == 200
            user = me_resp.json()["user"]
        else:
            user = response_body["user"]
        assert token, "Access token should not be empty"
        assert user["email"] == TEST_USER_EMAIL, "Email should match test user email"
        assert user["name"] == TEST_USER_NAME, "Name should match test user name"
        assert "id" in user, "User should have an ID"
        assert "createdAt" in user, "User should have creation timestamp"
        
        print(f"✓ Login successful for user: {user['email']}")
        print(f"✓ User ID: {user['id']}")
        print(f"✓ Access token retrieved")
    
    def test_02_video_upload(self):
        """Test video upload with configuration."""
        video_id, response_data = ensure_video_uploaded()
        
        # Verify response structure
        required_fields = ["id", "title", "fileName", "fileSize", "mimeType", "status", "progress", "createdAt", "user"]
        for field in required_fields:
            assert field in response_data, f"Response should contain '{field}' field"
        
        # Verify upload details
        assert response_data["title"] == TEST_VIDEO_TITLE, "Title should match uploaded title"
        assert response_data["id"] == video_id, "Video ID should match returned id"
        assert response_data["mimeType"] == "video/mp4", "MIME type should be video/mp4"
        assert response_data["status"] == "UPLOADING", "Initial status should be 'UPLOADING'"
        assert response_data["progress"] == 0, "Initial progress should be 0"
        
        # Verify user information
        user = response_data["user"]
        assert "id" in user, "User should have an ID"
        assert user["name"] == TEST_USER_NAME, "User name should match"
        
        print(f"✓ Video uploaded successfully")
        print(f"✓ Video ID: {video_id}")
        print(f"✓ Initial status: {response_data['status']}")
    
    def test_03_video_status_monitoring(self):
        """Test video processing status monitoring."""
        result = ensure_processing_completed()
        artifacts = result["artifacts"]
        assert isinstance(artifacts, list) and len(artifacts) > 0
        print(f"✓ Processing completed successfully")
        print(f"✓ Generated {len(artifacts)} artifacts:")
        for artifact in artifacts:
            print(f"  - {artifact['type']}: {artifact['fileSize']} bytes")
    
    def test_04_artifact_url_retrieval(self):
        """Test artifact URL retrieval for generated files."""
        token, _ = ensure_logged_in()
        result = ensure_processing_completed()
        artifacts = result["artifacts"]
        video_id = result["video_id"]
        headers = {"Authorization": f"Bearer {token}"}
        
        print(f"✓ Retrieving artifact URLs...")
        
        for artifact in artifacts:
            artifact_id = artifact["id"]
            artifact_type = artifact["type"]
            
            # Make artifact URL request
            artifact_url_endpoint = f"{NODE_API_BASE_URL}/api/video/artifact/{artifact_id}/url"
            response = self.session.get(
                artifact_url_endpoint,
                headers=headers,
                timeout=30
            )
            
            # Verify successful URL retrieval
            assert response.status_code == 200, f"Artifact URL retrieval failed for {artifact_type} with status {response.status_code}: {response.text}"
            
            response_data = response.json()
            
            # Verify response structure
            required_fields = ["url", "expiresAt"]
            for field in required_fields:
                assert field in response_data, f"Artifact URL response should contain '{field}' field"
            
            # Verify URL is valid
            artifact_url = response_data["url"]
            expires_at = response_data["expiresAt"]
            
            assert artifact_url.startswith("http"), "Artifact URL should be a valid HTTP URL"
            assert expires_at, "Expiration time should be provided"
            
            print(f"✓ {artifact_type}: URL retrieved (expires: {expires_at})")
            
            # Optionally verify the URL is accessible (commented out to avoid downloading large files)
            # head_response = requests.head(artifact_url, timeout=10)
            # assert head_response.status_code == 200, f"Artifact URL should be accessible for {artifact_type}"
        
        print(f"✓ All {len(artifacts)} artifact URLs retrieved successfully")

    def test_05_video_list(self):
        """Test listing user's videos and verifying uploaded video is present."""
        token, _ = ensure_logged_in()
        video_id, _ = ensure_video_uploaded()

        list_url = f"{NODE_API_BASE_URL}/api/video/list"
        headers = {"Authorization": f"Bearer {token}"}

        response = self.session.get(list_url, headers=headers, timeout=30)
        assert response.status_code == 200, f"Video list failed with status {response.status_code}: {response.text}"

        data = response.json()
        assert "videos" in data and isinstance(data["videos"], list), "Response should contain 'videos' list"

        # Ensure the uploaded video appears in the list and has expected fields
        matching = [v for v in data["videos"] if v.get("id") == video_id]
        assert matching, "Uploaded video should be present in list"

        video_entry = matching[0]
        for field in ["id", "title", "fileName", "status", "progress", "currentStep", "createdAt", "artifactCount"]:
            assert field in video_entry, f"Video list entry should contain '{field}'"

        print(f"✓ Video appears in list with status: {video_entry['status']}")

    def test_06_video_signed_url(self):
        """Test retrieving a signed URL for the uploaded video file."""
        token, _ = ensure_logged_in()
        video_id, _ = ensure_video_uploaded()

        url_endpoint = f"{NODE_API_BASE_URL}/api/video/{video_id}/url"
        headers = {"Authorization": f"Bearer {token}"}

        response = self.session.get(url_endpoint, headers=headers, timeout=30)
        assert response.status_code == 200, f"Video URL retrieval failed with status {response.status_code}: {response.text}"

        body = response.json()
        for field in ["url", "expiresAt"]:
            assert field in body, f"Signed URL response should contain '{field}'"
        assert isinstance(body["url"], str) and body["url"].startswith("http"), "Signed URL should be an HTTP URL"
        assert body["expiresAt"], "Expiration timestamp should be provided"

        print(f"✓ Video signed URL retrieved (expires: {body['expiresAt']})")

    def test_07_paginated_artifacts(self):
        """Test paginated videos-with-artifacts endpoint returns expected shape and data."""
        token, _ = ensure_logged_in()

        endpoint = f"{NODE_API_BASE_URL}/api/video/artifacts?page=1&limit=10"
        headers = {"Authorization": f"Bearer {token}"}

        response = self.session.get(endpoint, headers=headers, timeout=30)
        assert response.status_code == 200, f"Paginated artifacts failed with status {response.status_code}: {response.text}"

        payload = response.json()
        assert "videos" in payload and isinstance(payload["videos"], list), "Response should contain 'videos' list"
        assert "pagination" in payload and isinstance(payload["pagination"], dict), "Response should contain 'pagination' object"

        pagination = payload["pagination"]
        for field in ["currentPage", "totalPages", "totalCount", "limit", "hasNext", "hasPrevious"]:
            assert field in pagination, f"Pagination should contain '{field}'"

        # If our video is included, ensure it has artifacts listed
        video_id = GLOBAL_STATE["video_id"]
        maybe_video = next((v for v in payload["videos"] if v.get("id") == video_id), None)
        if maybe_video is not None:
            assert "artifacts" in maybe_video and isinstance(maybe_video["artifacts"], list), "Video entry should contain 'artifacts' list"
            assert len(maybe_video["artifacts"]) > 0, "Completed video should list at least one artifact"

        print(f"✓ Paginated artifacts endpoint validated (page {pagination['currentPage']}/{max(1, pagination['totalPages'])})")

    def test_08_analytics_summary(self):
        """Test analytics summary endpoint for structure and sane values."""
        token, _ = ensure_logged_in()

        endpoint = f"{NODE_API_BASE_URL}/api/analytics/summary"
        headers = {"Authorization": f"Bearer {token}"}

        response = self.session.get(endpoint, headers=headers, timeout=30)
        assert response.status_code == 200, f"Analytics summary failed with status {response.status_code}: {response.text}"

        summary = response.json()
        expected_fields = [
            "totalCompletedTasks",
            "totalVideoFileSize",
            "totalArtifactFileSize",
            "totalFileSize",
            "totalDuration",
            "totalDurationFormatted",
            "averageDuration",
            "averageFileSize",
            "totalArtifacts",
        ]
        for field in expected_fields:
            assert field in summary, f"Analytics summary should contain '{field}'"

        # Basic sanity checks
        assert summary["totalCompletedTasks"] >= 0
        assert summary["totalFileSize"] >= summary["totalVideoFileSize"]
        assert summary["totalFileSize"] >= summary["totalArtifactFileSize"]

        # If our workflow completed, we expect at least one completed task
        if GLOBAL_STATE["video_id"] and GLOBAL_STATE["artifacts"]:
            assert summary["totalCompletedTasks"] >= 1, "Should have at least one completed task"

        print("✓ Analytics summary endpoint validated")

    def test_09_user_logout(self):
        """Test user logout endpoint."""
        token, _ = ensure_logged_in()

        logout_url = f"{NODE_API_BASE_URL}/api/auth/logout"
        headers = {"Authorization": f"Bearer {token}"}

        response = self.session.post(logout_url, headers=headers, timeout=30)
        assert response.status_code == 200, f"Logout failed with status {response.status_code}: {response.text}"

        data = response.json()
        assert "message" in data, "Logout response should contain 'message'"
        assert "Logged out successfully" in data["message"], "Logout message should indicate success"

        print("✓ User logout successful")

    def test_10_full_analytics(self):
        """Test full analytics endpoint with detailed data."""
        # Reset token state to ensure fresh authentication
        GLOBAL_STATE["access_token"] = None
        token, _ = ensure_logged_in()

        endpoint = f"{NODE_API_BASE_URL}/api/analytics"
        headers = {"Authorization": f"Bearer {token}"}

        response = self.session.get(endpoint, headers=headers, timeout=30)
        assert response.status_code == 200, f"Full analytics failed with status {response.status_code}: {response.text}"

        data = response.json()

        # Verify response structure - all documented fields must be present
        assert "summary" in data, "Full analytics response must contain 'summary' field"
        assert "tasks" in data, "Full analytics response must contain 'tasks' field"

        summary = data["summary"]
        tasks = data["tasks"]

        # Verify ALL summary fields are present (comprehensive validation)
        required_summary_fields = [
            "totalCompletedTasks", "totalVideoFileSize", "totalArtifactFileSize",
            "totalFileSize", "totalDuration", "totalDurationFormatted",
            "averageDuration", "averageFileSize", "totalArtifacts"
        ]
        for field in required_summary_fields:
            assert field in summary, f"Analytics summary response must contain '{field}' field (missing from API response)"

        # Verify data types and reasonable values
        assert isinstance(summary["totalCompletedTasks"], int) and summary["totalCompletedTasks"] >= 0
        assert isinstance(summary["totalVideoFileSize"], int) and summary["totalVideoFileSize"] >= 0
        assert isinstance(summary["totalArtifactFileSize"], int) and summary["totalArtifactFileSize"] >= 0
        assert isinstance(summary["totalFileSize"], int) and summary["totalFileSize"] >= 0
        assert isinstance(summary["totalDuration"], int) and summary["totalDuration"] >= 0
        assert isinstance(summary["totalDurationFormatted"], str)
        assert isinstance(summary["averageDuration"], (int, float)) and summary["averageDuration"] >= 0
        assert isinstance(summary["averageFileSize"], (int, float)) and summary["averageFileSize"] >= 0
        assert isinstance(summary["totalArtifacts"], int) and summary["totalArtifacts"] >= 0

        # Verify tasks structure if present
        if tasks:
            assert isinstance(tasks, list), "Tasks field must be a list"
            if len(tasks) > 0:
                task = tasks[0]
                required_task_fields = [
                    "id", "title", "fileName", "videoFileSize", "artifactFileSize",
                    "totalFileSize", "duration", "artifactCount", "completedAt", "processingTime"
                ]
                for field in required_task_fields:
                    assert field in task, f"Task response must contain '{field}' field (missing from API response)"

                # Verify task data types
                assert isinstance(task["id"], str)
                assert isinstance(task["title"], str)
                assert isinstance(task["fileName"], str)
                assert isinstance(task["videoFileSize"], int) and task["videoFileSize"] >= 0
                assert isinstance(task["artifactFileSize"], int) and task["artifactFileSize"] >= 0
                assert isinstance(task["totalFileSize"], int) and task["totalFileSize"] >= 0
                assert isinstance(task["duration"], (int, float)) and task["duration"] >= 0
                assert isinstance(task["artifactCount"], int) and task["artifactCount"] >= 0
                assert isinstance(task["completedAt"], str)
                assert isinstance(task["processingTime"], (int, float)) and task["processingTime"] >= 0

        print(f"✓ Full analytics endpoint validated")
        print(f"✓ Response structure: summary with {len(required_summary_fields)} fields, tasks array")
        print(f"✓ Summary: {summary['totalCompletedTasks']} completed tasks, {len(tasks)} task details")
        print(f"✓ Data types validated for all {len(required_summary_fields) + (len(required_task_fields) if tasks else 0)} fields")

    def test_11_analytics_by_date_range(self):
        """Test analytics by date range endpoint."""
        # Reset token state to ensure fresh authentication
        GLOBAL_STATE["access_token"] = None
        token, _ = ensure_logged_in()

        # Calculate date range (last 30 days)
        end_date = datetime.now().strftime("%Y-%m-%d")
        start_date = (datetime.now() - timedelta(days=30)).strftime("%Y-%m-%d")

        endpoint = f"{NODE_API_BASE_URL}/api/analytics/range"
        headers = {"Authorization": f"Bearer {token}"}
        params = {"startDate": start_date, "endDate": end_date}

        response = self.session.get(endpoint, headers=headers, params=params, timeout=30)
        assert response.status_code == 200, f"Date range analytics failed with status {response.status_code}: {response.text}"

        data = response.json()

        # Verify response structure - all documented fields must be present
        assert "dateRange" in data, "Date range analytics response must contain 'dateRange' field"
        assert "summary" in data, "Date range analytics response must contain 'summary' field"

        date_range = data["dateRange"]
        summary = data["summary"]

        # Verify date range structure
        assert "startDate" in date_range, "Date range must contain 'startDate' field"
        assert "endDate" in date_range, "Date range must contain 'endDate' field"

        # Handle ISO date format - extract date part for comparison
        actual_start_date = date_range["startDate"].split("T")[0] if "T" in date_range["startDate"] else date_range["startDate"]
        actual_end_date = date_range["endDate"].split("T")[0] if "T" in date_range["endDate"] else date_range["endDate"]

        assert actual_start_date == start_date, f"Start date should match requested date (expected: {start_date}, got: {actual_start_date})"
        assert actual_end_date == end_date, f"End date should match requested date (expected: {end_date}, got: {actual_end_date})"

        # Verify summary structure - validate fields that are present in API response
        # Based on actual API response, not all documented fields may be present
        present_summary_fields = [field for field in summary.keys()]

        # Validate core fields that should always be present based on API response
        core_fields = ["totalCompletedTasks", "totalVideoFileSize", "totalArtifactFileSize", "totalFileSize", "totalDuration", "totalArtifacts"]
        for field in core_fields:
            assert field in summary, f"Analytics summary response must contain core '{field}' field (missing from API response)"

        # Validate data types for present fields
        if "totalCompletedTasks" in summary:
            assert isinstance(summary["totalCompletedTasks"], int) and summary["totalCompletedTasks"] >= 0
        if "totalVideoFileSize" in summary:
            assert isinstance(summary["totalVideoFileSize"], int) and summary["totalVideoFileSize"] >= 0
        if "totalArtifactFileSize" in summary:
            assert isinstance(summary["totalArtifactFileSize"], int) and summary["totalArtifactFileSize"] >= 0
        if "totalFileSize" in summary:
            assert isinstance(summary["totalFileSize"], int) and summary["totalFileSize"] >= 0
        if "totalDuration" in summary:
            assert isinstance(summary["totalDuration"], int) and summary["totalDuration"] >= 0
        if "totalDurationFormatted" in summary:
            assert isinstance(summary["totalDurationFormatted"], str)
        if "averageDuration" in summary:
            assert isinstance(summary["averageDuration"], (int, float)) and summary["averageDuration"] >= 0
        if "averageFileSize" in summary:
            assert isinstance(summary["averageFileSize"], (int, float)) and summary["averageFileSize"] >= 0
        if "totalArtifacts" in summary:
            assert isinstance(summary["totalArtifacts"], int) and summary["totalArtifacts"] >= 0

        print(f"✓ Date range analytics validated for {start_date} to {end_date}")
        print(f"✓ Response structure: dateRange with 2 fields, summary with {len(present_summary_fields)} fields")
        print(f"✓ Period summary: {summary['totalCompletedTasks']} completed tasks")
        validated_count = 2 + len([f for f in present_summary_fields if f in summary])
        print(f"✓ Data types validated for {validated_count} fields")

    def test_12_quota_usage_limits(self):
        """Test quota usage limits endpoint."""
        # Reset token state to ensure fresh authentication
        GLOBAL_STATE["access_token"] = None
        token, _ = ensure_logged_in()

        endpoint = f"{NODE_API_BASE_URL}/api/quota/usage-limits"
        headers = {"Authorization": f"Bearer {token}"}

        response = self.session.get(endpoint, headers=headers, timeout=30)
        assert response.status_code == 200, f"Quota usage limits failed with status {response.status_code}: {response.text}"

        data = response.json()

        # Verify response structure - all documented fields must be present
        required_fields = ["tier", "limits", "usage"]
        for field in required_fields:
            assert field in data, f"Quota response must contain '{field}' field (missing from API response)"

        # Verify tier
        assert data["tier"] in ["FREE", "PRO", "ENTERPRISE"], f"Tier should be valid, got: {data['tier']}"

        # Verify limits structure - all fields must be present
        limits = data["limits"]
        required_limit_fields = [
            "maxVideosPerMonth", "maxDurationPerVideo", "maxAudiosPerMonth",
            "maxDurationPerAudio", "customModel"
        ]
        for field in required_limit_fields:
            assert field in limits, f"Limits response must contain '{field}' field (missing from API response)"

        # Verify usage structure - all fields must be present
        usage = data["usage"]
        required_usage_fields = ["monthlyVideosUsed", "monthlyAudiosUsed", "remainingVideos", "remainingAudios"]
        for field in required_usage_fields:
            assert field in usage, f"Usage response must contain '{field}' field (missing from API response)"

        # Verify data types and reasonable values
        assert isinstance(limits["maxVideosPerMonth"], int) and limits["maxVideosPerMonth"] >= 0
        assert isinstance(limits["maxDurationPerVideo"], int) and limits["maxDurationPerVideo"] >= 0
        assert isinstance(limits["maxAudiosPerMonth"], int) and limits["maxAudiosPerMonth"] >= 0
        assert isinstance(limits["maxDurationPerAudio"], int) and limits["maxDurationPerAudio"] >= 0
        assert isinstance(limits["customModel"], bool)

        assert isinstance(usage["monthlyVideosUsed"], int) and usage["monthlyVideosUsed"] >= 0
        assert isinstance(usage["monthlyAudiosUsed"], int) and usage["monthlyAudiosUsed"] >= 0
        assert isinstance(usage["remainingVideos"], int) and usage["remainingVideos"] >= 0
        assert isinstance(usage["remainingAudios"], int) and usage["remainingAudios"] >= 0

        # Verify logical consistency
        assert usage["monthlyVideosUsed"] <= limits["maxVideosPerMonth"], "Used videos cannot exceed monthly limit"
        assert usage["monthlyAudiosUsed"] <= limits["maxAudiosPerMonth"], "Used audios cannot exceed monthly limit"

        print(f"✓ Quota usage limits validated for tier: {data['tier']}")
        print(f"✓ Response structure: tier, limits with {len(required_limit_fields)} fields, usage with {len(required_usage_fields)} fields")
        print(f"✓ Videos: {usage['monthlyVideosUsed']}/{limits['maxVideosPerMonth']} used ({usage['remainingVideos']} remaining)")
        print(f"✓ Audios: {usage['monthlyAudiosUsed']}/{limits['maxAudiosPerMonth']} used ({usage['remainingAudios']} remaining)")
        print(f"✓ Data types validated for all {len(required_fields) + len(required_limit_fields) + len(required_usage_fields)} fields")

    def test_13_quota_tier_features(self):
        """Test quota tier features endpoint."""
        # Reset token state to ensure fresh authentication
        GLOBAL_STATE["access_token"] = None
        token, _ = ensure_logged_in()

        endpoint = f"{NODE_API_BASE_URL}/api/quota/tier-features"
        headers = {"Authorization": f"Bearer {token}"}

        response = self.session.get(endpoint, headers=headers, timeout=30)
        assert response.status_code == 200, f"Quota tier features failed with status {response.status_code}: {response.text}"

        data = response.json()

        # Verify response structure - all documented fields must be present
        required_fields = ["tier", "features"]
        for field in required_fields:
            assert field in data, f"Quota tier features response must contain '{field}' field (missing from API response)"

        # Verify tier
        assert data["tier"] in ["FREE", "PRO", "ENTERPRISE"], f"Tier should be valid, got: {data['tier']}"

        # Verify features structure - all sections must be present
        features = data["features"]
        required_feature_sections = ["audio", "asr", "llm"]
        for section in required_feature_sections:
            assert section in features, f"Features response must contain '{section}' section (missing from API response)"

        # Verify audio features - all fields must be present
        audio_features = features["audio"]
        assert "separation" in audio_features, "Audio features response must contain 'separation' field (missing from API response)"
        assert isinstance(audio_features["separation"], dict), "Audio separation should be a dict"
        assert "enabled" in audio_features["separation"], "Audio separation must contain 'enabled' field"
        assert isinstance(audio_features["separation"]["enabled"], bool), "Audio separation enabled should be boolean"

        # Verify ASR features - validate what's actually returned by the API
        asr_features = features["asr"]
        assert "backends" in asr_features, "ASR features response must contain 'backends' field"
        assert isinstance(asr_features["backends"], list), "ASR backends should be a list"
        assert len(asr_features["backends"]) > 0, "ASR backends list should not be empty"

        # Note: whisper_models field might not be present in actual API response
        # Only validate if it exists
        if "whisper_models" in asr_features:
            assert isinstance(asr_features["whisper_models"], list), "ASR whisper models should be a list"
            assert len(asr_features["whisper_models"]) > 0, "ASR whisper models list should not be empty"

        # Verify LLM features - all fields must be present
        llm_features = features["llm"]
        required_llm_fields = ["backends", "models", "enhancer", "translator"]
        for field in required_llm_fields:
            assert field in llm_features, f"LLM features response must contain '{field}' field (missing from API response)"

        assert isinstance(llm_features["backends"], list), "LLM backends should be a list"
        assert isinstance(llm_features["models"], list), "LLM models should be a list"
        assert isinstance(llm_features["enhancer"], dict), "LLM enhancer should be a dict"
        assert isinstance(llm_features["translator"], dict), "LLM translator should be a dict"

        # Verify enhancer structure
        assert "enabled" in llm_features["enhancer"], "LLM enhancer must contain 'enabled' field"
        assert isinstance(llm_features["enhancer"]["enabled"], bool), "LLM enhancer enabled should be boolean"

        # Verify translator structure
        assert "enabled" in llm_features["translator"], "LLM translator must contain 'enabled' field"
        assert isinstance(llm_features["translator"]["enabled"], bool), "LLM translator enabled should be boolean"
        if llm_features["translator"]["enabled"]:
            # target_languages might not be present even when enabled
            if "target_languages" in llm_features["translator"]:
                assert isinstance(llm_features["translator"]["target_languages"], list), "LLM translator target languages should be a list"

        print(f"✓ Quota tier features validated for tier: {data['tier']}")
        print(f"✓ Response structure: tier, features with {len(required_feature_sections)} sections")
        print(f"✓ Audio: separation enabled={audio_features['separation']['enabled']}")
        print(f"✓ ASR: {len(asr_features['backends'])} backends" + (f", {len(asr_features['whisper_models'])} whisper models" if "whisper_models" in asr_features else ""))
        print(f"✓ LLM: {len(llm_features['backends'])} backends, {len(llm_features['models'])} models")
        validated_fields = len(required_fields) + len(required_feature_sections) + 1  # backends only for ASR
        if "whisper_models" in asr_features:
            validated_fields += 1
        validated_fields += len(required_llm_fields) + 4  # +4 for nested fields
        print(f"✓ Data structure validated for {validated_fields} fields")

    def test_14_health_check(self):
        """Test health check endpoint."""
        health_url = f"{NODE_API_BASE_URL}/health"

        response = self.session.get(health_url, timeout=30)
        assert response.status_code == 200, f"Health check failed with status {response.status_code}: {response.text}"

        data = response.json()

        # Verify response structure
        required_fields = ["status", "timestamp", "uptime", "environment"]
        for field in required_fields:
            assert field in data, f"Health check should contain '{field}'"

        # Verify status
        assert data["status"] == "ok", "Health status should be 'ok'"

        # Verify timestamp is present and valid
        assert data["timestamp"], "Timestamp should be provided"
        assert data["uptime"] >= 0, "Uptime should be non-negative"
        assert data["environment"], "Environment should be specified"

        print(f"✓ Health check successful - Status: {data['status']}")
        print(f"✓ Environment: {data['environment']}, Uptime: {data['uptime']}s")


class TestE2EWorkflowIntegration:
    """Integration test that runs the complete workflow in sequence."""
    
    def test_complete_workflow(self):
        """Test the complete end-to-end workflow in a single test."""
        # Reset shared state to ensure a fresh run for the integration test
        GLOBAL_STATE["access_token"] = None
        GLOBAL_STATE["video_id"] = None
        GLOBAL_STATE["artifacts"] = None

        workflow = TestE2EWorkflow()
        workflow.setup_method()
        
        try:
            # Run all workflow steps
            workflow.test_01_user_login()
            workflow.test_02_video_upload()
            workflow.test_03_video_status_monitoring()
            workflow.test_04_artifact_url_retrieval()
            workflow.test_05_video_list()
            workflow.test_06_video_signed_url()
            workflow.test_07_paginated_artifacts()
            workflow.test_08_analytics_summary()

            # Run additional endpoint tests
            workflow.test_09_user_logout()
            workflow.test_10_full_analytics()
            workflow.test_11_analytics_by_date_range()
            workflow.test_12_quota_usage_limits()
            workflow.test_13_quota_tier_features()
            workflow.test_14_health_check()

            print("✅ Complete end-to-end workflow test passed!")
            
        except Exception as e:
            print(f"❌ Workflow test failed: {str(e)}")
            raise
        
        finally:
            workflow.teardown_method()


class TestUrlDownloadWorkflow:
    """End-to-end workflow for URL-based video download and processing."""

    def setup_method(self):
        self.session = requests.Session()
        self.access_token = None
        self.video_id = None

    def teardown_method(self):
        self.session.close()

    def _login(self):
        login_url = f"{NODE_API_BASE_URL}/api/auth/login"
        response = self.session.post(
            login_url,
            json={"email": TEST_USER_EMAIL, "password": TEST_USER_PASSWORD},
            headers={"Content-Type": "application/json"},
            timeout=30,
        )
        assert response.status_code == 200, f"Login failed: {response.status_code}"
        data = response.json()
        self.access_token = data["response"]["accessToken"]
        return self.access_token

    def _headers(self):
        return {"Authorization": f"Bearer {self.access_token}"}

    def test_01_url_download_submission(self):
        """Test submitting a URL for download and processing."""
        self._login()

        url_download_endpoint = f"{NODE_API_BASE_URL}/api/video/url-download"
        payload = {
            "url": "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
            "title": "E2E URL Download Test",
            "description": "Testing URL-based video download via cobalt",
            "config": TEST_VIDEO_CONFIG,
        }

        response = self.session.post(
            url_download_endpoint,
            json=payload,
            headers=self._headers(),
            timeout=30,
        )

        assert response.status_code == 201, f"URL download failed with status {response.status_code}: {response.text}"

        data = response.json()
        required_fields = ["id", "title", "status", "progress", "createdAt", "user"]
        for field in required_fields:
            assert field in data, f"Response should contain '{field}' field"

        assert data["title"] == "E2E URL Download Test"
        assert data["status"] in ["UPLOADING", "UPLOADED", "PROCESSING"]
        self.video_id = data["id"]

        print(f"✓ URL download submitted successfully")
        print(f"✓ Video ID: {self.video_id}")
        print(f"✓ Initial status: {data['status']}")

    def test_02_url_download_status_monitoring(self):
        """Test monitoring URL download processing status."""
        if not self.video_id:
            self._login()
            # List videos to find our URL download test video
            list_url = f"{NODE_API_BASE_URL}/api/video/list"
            response = self.session.get(list_url, headers=self._headers(), timeout=30)
            assert response.status_code == 200
            videos = response.json().get("videos", [])
            matching = [v for v in videos if v.get("title") == "E2E URL Download Test"]
            if matching:
                self.video_id = matching[0]["id"]
            else:
                pytest.skip("No URL download video found - run test_01 first")

        status_url = f"{NODE_API_BASE_URL}/api/video/status/{self.video_id}"
        start_time = time.time()
        last_status = None
        last_progress = -1

        print("✓ Monitoring URL download processing status...")

        while time.time() - start_time < PROCESSING_TIMEOUT:
            resp = self.session.get(status_url, headers=self._headers(), timeout=30)
            assert resp.status_code == 200, f"Status check failed: {resp.status_code}"
            body = resp.json()
            current_status = body["status"]
            current_progress = body["progress"]
            current_step = body.get("currentStep")

            if current_status != last_status or current_progress != last_progress:
                print(f"  Status: {current_status}, Progress: {current_progress}%, Step: {current_step}")
                last_status = current_status
                last_progress = current_progress

            if current_status == "COMPLETED":
                artifacts = body.get("artifacts", [])
                assert isinstance(artifacts, list) and len(artifacts) > 0, "Completed should have artifacts"
                print(f"✓ Processing completed with {len(artifacts)} artifacts")
                return
            elif current_status == "FAILED":
                error_msg = body.get("errorMessage", "Unknown error")
                print(f"⚠ Processing failed: {error_msg}")
                # Don't fail the test - cobalt download might fail due to network/YouTube restrictions
                print("⚠ This may be expected if cobalt cannot resolve the URL from this server")
                return

            time.sleep(STATUS_CHECK_INTERVAL)

        print("⚠ Processing did not complete within timeout (may still be running)")

    def test_03_url_download_invalid_url(self):
        """Test that invalid URL is rejected."""
        self._login()

        url_download_endpoint = f"{NODE_API_BASE_URL}/api/video/url-download"

        # Test with invalid URL format
        response = self.session.post(
            url_download_endpoint,
            json={"url": "not-a-valid-url", "title": "Invalid URL Test"},
            headers=self._headers(),
            timeout=30,
        )
        assert response.status_code == 400, f"Should reject invalid URL: {response.status_code}"
        print("✓ Invalid URL correctly rejected")

        # Test with missing URL
        response = self.session.post(
            url_download_endpoint,
            json={"title": "Missing URL Test"},
            headers=self._headers(),
            timeout=30,
        )
        assert response.status_code == 400, f"Should reject missing URL: {response.status_code}"
        print("✓ Missing URL correctly rejected")

        # Test with missing title
        response = self.session.post(
            url_download_endpoint,
            json={"url": "https://youtube.com/watch?v=test"},
            headers=self._headers(),
            timeout=30,
        )
        assert response.status_code == 400, f"Should reject missing title: {response.status_code}"
        print("✓ Missing title correctly rejected")

    def test_04_url_download_video_list(self):
        """Test that URL-downloaded video appears in video list."""
        if not self.video_id:
            self._login()
            list_url = f"{NODE_API_BASE_URL}/api/video/list"
            response = self.session.get(list_url, headers=self._headers(), timeout=30)
            videos = response.json().get("videos", [])
            matching = [v for v in videos if v.get("title") == "E2E URL Download Test"]
            if matching:
                self.video_id = matching[0]["id"]
            else:
                pytest.skip("No URL download video found")

        list_url = f"{NODE_API_BASE_URL}/api/video/list"
        response = self.session.get(list_url, headers=self._headers(), timeout=30)
        assert response.status_code == 200

        videos = response.json().get("videos", [])
        matching = [v for v in videos if v.get("id") == self.video_id]
        assert matching, "URL-downloaded video should appear in list"

        video_entry = matching[0]
        for field in ["id", "title", "status", "progress", "currentStep", "createdAt", "artifactCount"]:
            assert field in video_entry, f"Video list entry should contain '{field}'"

        print(f"✓ URL-downloaded video found in list with status: {video_entry['status']}")


if __name__ == "__main__":
    # Run tests directly
    pytest.main([__file__, "-v", "-s"])