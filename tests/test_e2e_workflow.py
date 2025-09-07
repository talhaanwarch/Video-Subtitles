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
            "averageTaskDuration",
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
            
            print("✅ Complete end-to-end workflow test passed!")
            
        except Exception as e:
            print(f"❌ Workflow test failed: {str(e)}")
            raise
        
        finally:
            workflow.teardown_method()


if __name__ == "__main__":
    # Run tests directly
    pytest.main([__file__, "-v", "-s"])