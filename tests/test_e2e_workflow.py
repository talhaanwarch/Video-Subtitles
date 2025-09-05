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
from .config import (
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
        login_url = f"{NODE_API_BASE_URL}/api/auth/login"
        login_data = {
            "email": TEST_USER_EMAIL,
            "password": TEST_USER_PASSWORD
        }
        
        # Make login request
        response = self.session.post(
            login_url,
            json=login_data,
            headers={"Content-Type": "application/json"},
            timeout=30
        )
        
        # Verify successful login
        assert response.status_code == 200, f"Login failed with status {response.status_code}: {response.text}"
        
        response_data = response.json()
        assert "response" in response_data, "Response should contain 'response' key"
        
        response_body = response_data["response"]
        assert "user" in response_body, "Response should contain user information"
        assert "accessToken" in response_body, "Response should contain access token"
        assert "refreshToken" in response_body, "Response should contain refresh token"
        
        # Verify user information
        user = response_body["user"]
        assert user["email"] == TEST_USER_EMAIL, "Email should match test user email"
        assert user["name"] == TEST_USER_NAME, "Name should match test user name"
        assert "id" in user, "User should have an ID"
        assert "createdAt" in user, "User should have creation timestamp"
        assert "updatedAt" in user, "User should have update timestamp"
        
        # Store access token for subsequent tests
        self.access_token = response_body["accessToken"]
        assert self.access_token, "Access token should not be empty"
        
        print(f"✓ Login successful for user: {user['email']}")
        print(f"✓ User ID: {user['id']}")
        print(f"✓ Access token retrieved")
    
    def test_02_video_upload(self):
        """Test video upload with configuration."""
        # Skip if login failed
        if not self.access_token:
            pytest.skip("Skipping video upload test - no access token available")
        
        upload_url = f"{NODE_API_BASE_URL}/api/video/upload"
        headers = {
            "Authorization": f"Bearer {self.access_token}"
        }
        
        # Use actual video file for testing
        if not TEST_VIDEO_PATH or not os.path.exists(TEST_VIDEO_PATH):
            pytest.skip(f"Skipping video upload test - video file not found at: {TEST_VIDEO_PATH}")
        
        # Get the filename from the path
        video_filename = os.path.basename(TEST_VIDEO_PATH)
        
        # Read the actual video file
        with open(TEST_VIDEO_PATH, 'rb') as video_file:
            video_content = video_file.read()
        
        files = {
            "video": (video_filename, video_content, "video/mp4")
        }
        
        data = {
            "title": TEST_VIDEO_TITLE,
            "config": json.dumps(TEST_VIDEO_CONFIG)
        }
        
        # Make upload request
        response = self.session.post(
            upload_url,
            headers=headers,
            files=files,
            data=data,
            timeout=UPLOAD_TIMEOUT
        )
        
        # Verify successful upload
        assert response.status_code in [200, 201], f"Upload failed with status {response.status_code}: {response.text}"
        
        response_data = response.json()
        
        # Verify response structure
        required_fields = ["id", "title", "fileName", "fileSize", "mimeType", "status", "progress", "createdAt", "user"]
        for field in required_fields:
            assert field in response_data, f"Response should contain '{field}' field"
        
        # Verify upload details
        assert response_data["title"] == TEST_VIDEO_TITLE, "Title should match uploaded title"
        assert response_data["fileName"] == video_filename, "Filename should match uploaded file"
        assert response_data["mimeType"] == "video/mp4", "MIME type should be video/mp4"
        assert response_data["status"] == "UPLOADED", "Initial status should be 'UPLOADED'"
        assert response_data["progress"] == 0, "Initial progress should be 0"
        
        # Verify user information
        user = response_data["user"]
        assert "id" in user, "User should have an ID"
        assert user["name"] == TEST_USER_NAME, "User name should match"
        
        # Store video ID for subsequent tests
        self.video_id = response_data["id"]
        assert self.video_id, "Video ID should not be empty"
        
        print(f"✓ Video uploaded successfully")
        print(f"✓ Video ID: {self.video_id}")
        print(f"✓ Initial status: {response_data['status']}")
    
    def test_03_video_status_monitoring(self):
        """Test video processing status monitoring."""
        # Skip if upload failed
        if not self.access_token or not self.video_id:
            pytest.skip("Skipping status monitoring test - no video ID available")
        
        status_url = f"{NODE_API_BASE_URL}/api/video/status/{self.video_id}"
        headers = {
            "Authorization": f"Bearer {self.access_token}"
        }
        
        start_time = time.time()
        last_status = None
        last_progress = -1
        
        print(f"✓ Monitoring video processing status...")
        
        while time.time() - start_time < PROCESSING_TIMEOUT:
            # Make status request
            response = self.session.get(
                status_url,
                headers=headers,
                timeout=30
            )
            
            # Verify successful status check
            assert response.status_code == 200, f"Status check failed with status {response.status_code}: {response.text}"
            
            response_data = response.json()
            
            # Verify response structure
            required_fields = ["id", "status", "progress"]
            for field in required_fields:
                assert field in response_data, f"Status response should contain '{field}' field"
            
            # Verify video ID matches
            assert response_data["id"] == self.video_id, "Video ID should match"
            
            current_status = response_data["status"]
            current_progress = response_data["progress"]
            current_step = response_data.get("currentStep")
            
            # Log progress if it changed
            if current_status != last_status or current_progress != last_progress:
                print(f"✓ Status: {current_status}, Progress: {current_progress}%, Step: {current_step}")
                last_status = current_status
                last_progress = current_progress
            
            # Check if processing is complete
            if current_status == "COMPLETED":
                assert current_progress == 100, "Completed videos should have 100% progress"
                assert "artifacts" in response_data, "Completed videos should have artifacts"
                
                artifacts = response_data["artifacts"]
                assert isinstance(artifacts, list), "Artifacts should be a list"
                assert len(artifacts) > 0, "Completed videos should have at least one artifact"
                
                # Verify artifact structure
                for artifact in artifacts:
                    required_artifact_fields = ["id", "type", "fileSize", "createdAt"]
                    for field in required_artifact_fields:
                        assert field in artifact, f"Artifact should contain '{field}' field"
                    
                    # executionTimeMinutes is optional and should be present for most artifacts
                    if "executionTimeMinutes" in artifact:
                        assert isinstance(artifact["executionTimeMinutes"], (int, float)) or artifact["executionTimeMinutes"] is None, "Execution time should be a number or null"
                
                # Store artifacts for next test
                self.artifacts = artifacts
                
                print(f"✓ Processing completed successfully")
                print(f"✓ Generated {len(artifacts)} artifacts:")
                for artifact in artifacts:
                    exec_time = artifact.get('executionTimeMinutes')
                    exec_time_str = f" ({exec_time:.2f} min)" if exec_time else ""
                    print(f"  - {artifact['type']}: {artifact['fileSize']} bytes{exec_time_str}")
                
                break
            
            # Check for error status
            elif current_status == "FAILED":
                error_msg = response_data.get("errorMessage", "Unknown error")
                pytest.fail(f"Video processing failed: {error_msg}")
            
            # Wait before next status check
            time.sleep(STATUS_CHECK_INTERVAL)
        
        else:
            pytest.fail(f"Video processing did not complete within {PROCESSING_TIMEOUT} seconds")
    
    def test_04_artifact_url_retrieval(self):
        """Test artifact URL retrieval for generated files."""
        # Skip if previous tests failed
        if not self.access_token or not self.video_id or not self.artifacts:
            pytest.skip("Skipping artifact URL test - no artifacts available")
        
        headers = {
            "Authorization": f"Bearer {self.access_token}"
        }
        
        print(f"✓ Retrieving artifact URLs...")
        
        for artifact in self.artifacts:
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
        
        print(f"✓ All {len(self.artifacts)} artifact URLs retrieved successfully")


class TestE2EWorkflowIntegration:
    """Integration test that runs the complete workflow in sequence."""
    
    def test_complete_workflow(self):
        """Test the complete end-to-end workflow in a single test."""
        workflow = TestE2EWorkflow()
        workflow.setup_method()
        
        try:
            # Run all workflow steps
            workflow.test_01_user_login()
            workflow.test_02_video_upload()
            workflow.test_03_video_status_monitoring()
            workflow.test_04_artifact_url_retrieval()
            
            print("✅ Complete end-to-end workflow test passed!")
            
        except Exception as e:
            print(f"❌ Workflow test failed: {str(e)}")
            raise
        
        finally:
            workflow.teardown_method()


if __name__ == "__main__":
    # Run tests directly
    pytest.main([__file__, "-v", "-s"])