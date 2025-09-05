# End-to-End Test Suite

This directory contains comprehensive end-to-end tests for the Video Subtitles application. The tests cover the complete user workflow from authentication to video processing and artifact retrieval.

## Test Coverage

The test suite covers the following end-to-end scenarios:

### 1. User Authentication (`test_01_user_login`)
- Tests user login with email and password
- Verifies response structure and user data
- Retrieves and validates access token
- Corresponds to the curl example:
  ```bash
  curl --location 'http://localhost:4000/api/auth/login' \
  --header 'Content-Type: application/json' \
  --data-raw '{"email": "...", "password": "..."}'
  ```

### 2. Video Upload (`test_02_video_upload`)
- Tests video file upload with processing configuration
- Validates upload response and initial status
- Stores video ID for subsequent tests
- Corresponds to the curl example:
  ```bash
  curl --location 'http://localhost:4000/api/video/upload' \
  --header 'Authorization: Bearer ...' \
  --form 'video=@"video.mp4"' \
  --form 'title="test"' \
  --form 'config="{...}"'
  ```

### 3. Processing Status Monitoring (`test_03_video_status_monitoring`)
- Monitors video processing status until completion
- Validates status transitions and progress updates
- Verifies artifact generation upon completion
- Corresponds to the curl example:
  ```bash
  curl --location 'http://localhost:4000/api/video/status/{videoId}' \
  --header 'Authorization: Bearer ...'
  ```

### 4. Artifact URL Retrieval (`test_04_artifact_url_retrieval`)
- Retrieves signed URLs for all generated artifacts
- Validates URL structure and expiration times
- Tests access to different artifact types (video, subtitles, audio)
- Corresponds to the curl example:
  ```bash
  curl --location 'http://localhost:4000/api/video/artifact/{artifactId}/url' \
  --header 'Authorization: Bearer ...'
  ```

## Setup and Installation

### 1. Install Dependencies

```bash
cd tests
pip install -r requirements.txt
```

### 2. Configure Environment

Copy the example environment file and configure it:

```bash
cp .env.example .env
# Edit .env with your test configuration
```

Required environment variables:
- `NODE_API_BASE_URL`: Node.js backend URL (default: http://localhost:4000)
- `PYTHON_API_BASE_URL`: Python FastAPI URL (default: http://localhost:8000)
- `TEST_USER_EMAIL`: Valid test user email
- `TEST_USER_PASSWORD`: Valid test user password
- `TEST_USER_NAME`: Test user display name

### 3. Prerequisites

Before running the tests, ensure:

1. **Both services are running:**
   - Node.js backend on port 4000
   - Python FastAPI service on port 8000

2. **Test user exists:**
   - The test user specified in the environment variables must be registered in the system
   - The user should have proper authentication credentials

3. **Services are properly configured:**
   - Database connections are working
   - S3/storage services are accessible
   - All required environment variables are set

## Running the Tests

### Run All Tests
```bash
# Run all end-to-end tests
pytest test_e2e_workflow.py -v

# Run with detailed output
pytest test_e2e_workflow.py -v -s
```

### Run Individual Tests
```bash
# Run only login test
pytest test_e2e_workflow.py::TestE2EWorkflow::test_01_user_login -v

# Run only upload test
pytest test_e2e_workflow.py::TestE2EWorkflow::test_02_video_upload -v

# Run complete workflow integration test
pytest test_e2e_workflow.py::TestE2EWorkflowIntegration::test_complete_workflow -v
```

### Run Tests Directly
```bash
# Run the test file directly
python test_e2e_workflow.py
```

## Test Configuration

### Video Processing Configuration

The tests use the following video processing configuration by default:

```json
{
  "audio": {
    "separation": {
      "enabled": false
    }
  },
  "asr": {
    "backend": "local_whisper"
  },
  "subtitles": {
    "mode": "burn"
  },
  "llm": {
    "enhancer": {
      "enabled": true
    },
    "translator": {
      "enabled": false,
      "target_language": "urdu"
    }
  }
}
```

### Timeouts

- **Upload Timeout**: 60 seconds
- **Processing Timeout**: 300 seconds (5 minutes)
- **Status Check Interval**: 5 seconds

These can be modified in `config.py` if needed.

## Test Structure

### `TestE2EWorkflow` Class
Contains individual test methods that can be run independently. Each test method is designed to be atomic but they share state through instance variables.

### `TestE2EWorkflowIntegration` Class
Contains an integration test that runs the complete workflow in sequence, ensuring all steps work together properly.

### Configuration Files
- `config.py`: Central configuration for test parameters
- `.env.example`: Template for environment variables
- `requirements.txt`: Python dependencies

## Expected Artifacts

Upon successful completion, the tests verify the generation of the following artifacts:

- **FINAL_VIDEO**: Processed video with embedded/burned subtitles
- **SUBTITLES_JSON_ENHANCED**: Enhanced subtitle data in JSON format
- **SUBTITLES_JSON**: Original subtitle data in JSON format
- **SUBTITLES_SRT**: Subtitle file in SRT format
- **AUDIO**: Extracted audio file

## Troubleshooting

### Common Issues

1. **Connection Errors**: Ensure both Node.js and Python services are running
2. **Authentication Failures**: Verify test user credentials are correct
3. **Upload Failures**: Check file permissions and storage configuration
4. **Timeout Errors**: Increase timeout values in `config.py` for slower systems

### Debug Mode

Run tests with verbose output to see detailed logs:

```bash
pytest test_e2e_workflow.py -v -s --tb=long
```

### Manual Testing

You can also use the provided curl commands from the original issue to manually test the API endpoints:

1. Login to get access token
2. Upload video with token
3. Monitor status with video ID
4. Retrieve artifact URLs with artifact IDs

## Integration with CI/CD

These tests can be integrated into CI/CD pipelines for automated testing:

```bash
# Install dependencies
pip install -r tests/requirements.txt

# Run tests with JUnit XML output
pytest tests/test_e2e_workflow.py --junitxml=test-results.xml

# Run tests with coverage
pytest tests/test_e2e_workflow.py --cov=. --cov-report=xml
```

## Contributing

When adding new test cases:

1. Follow the existing naming convention (`test_XX_description`)
2. Update the README with new test descriptions
3. Add appropriate assertions and error handling
4. Include logging for debugging purposes
5. Update configuration files if new parameters are needed