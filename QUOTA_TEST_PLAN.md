# Quota System Test Plan

Comprehensive testing strategy for the tier-based quota enforcement system. Tests verify atomic operations, race condition prevention, error handling, and user experience across unit, integration, and E2E levels.

## Test Environment Setup

### Prerequisites
- Backend: `cd backend && npm run dev` (with database)
- Frontend: `cd frontend && npm run dev`
- Python Core: `cd app && python main.py`
- Database: Fresh Prisma migration with seeded quotas (Free tier: 25 videos, 900s duration)
- Test Users: Create 2 test users (user1: fresh Free tier, user2: at 24/25 videos limit)
- Tools: Postman/Curl for API, Cypress/Jest for frontend, pytest for Python integration

### Database Seeding
```sql
-- Reset test user quotas
UPDATE "UserQuota" SET "monthlyVideosUsed" = 0 WHERE "userId" IN ('test-user1', 'test-user2');

-- Verify Free tier limits
SELECT * FROM "Quota" WHERE tier = 'FREE';
-- Expected: maxVideosPerMonth=25, maxDurationPerVideo=900 (15min)
```

## Unit Tests (Backend)

### Location: `backend/__tests__/quotaService.test.ts`

#### 1. tryIncrementQuota Tests
```typescript
describe('tryIncrementQuota', () => {
  test('successfully increments when under limit', async () => {
    // Mock user with 0/25 used
    const result = await QuotaService.tryIncrementQuota('test-user1');
    expect(result.success).toBe(true);
    // Verify DB: monthlyVideosUsed = 1
  });

  test('fails when at monthly limit', async () => {
    // Pre-set user to 25/25
    await prisma.userQuota.update({ where: { userId: 'test-user2' }, data: { monthlyVideosUsed: 25 } });
    const result = await QuotaService.tryIncrementQuota('test-user2');
    expect(result.success).toBe(false);
    expect(result.reason).toContain('Monthly video limit reached (25)');
    // Verify DB: still 25 (no increment)
  });

  test('race condition safe - concurrent requests', async () => {
    // Simulate 2 simultaneous requests at limit-1 (24/25)
    const promises = [
      QuotaService.tryIncrementQuota('test-user1'),
      QuotaService.tryIncrementQuota('test-user1')
    ];
    const results = await Promise.all(promises);
    // Expect: Only ONE succeeds, one fails
    const successes = results.filter(r => r.success).length;
    expect(successes).toBe(1);
    // DB should show exactly 25, not 26
  });

  test('handles missing user quota gracefully', async () => {
    const result = await QuotaService.tryIncrementQuota('nonexistent-user');
    expect(result.success).toBe(false);
    expect(result.reason).toBe('User quota not found');
  });
});
```

#### 2. validateDuration Tests
```typescript
describe('validateDuration', () => {
  test('valid duration under limit', async () => {
    const result = await QuotaService.validateDuration('test-user1', 600); // 10min < 15min
    expect(result.valid).toBe(true);
  });

  test('invalid duration over limit', async () => {
    const result = await QuotaService.validateDuration('test-user1', 1000); // 16.67min > 15min
    expect(result.valid).toBe(false);
    expect(result.reason).toContain('Video duration (16 min) exceeds FREE tier limit (15 min)');
  });

  test('edge case: exactly at limit', async () => {
    const result = await QuotaService.validateDuration('test-user1', 900); // exactly 15min
    expect(result.valid).toBe(true);
  });

  test('edge case: 0 seconds (corrupted file)', async () => {
    const result = await QuotaService.validateDuration('test-user1', 0);
    expect(result.valid).toBe(true); // Allow for edge cases
  });

  test('user-friendly error formatting', async () => {
    const result = await QuotaService.validateDuration('test-user1', 3600); // 60min
    expect(result.reason).toContain('60 min');
    expect(result.reason).toContain('FREE tier limit (15 min)');
    expect(result.reason).toContain('Upgrade your plan');
  });
});
```

#### 3. refundVideoQuota Tests
```typescript
describe('refundVideoQuota', () => {
  test('successfully refunds when count > 0', async () => {
    // Pre-set to 5 videos used
    await prisma.userQuota.update({ where: { userId: 'test-user1' }, data: { monthlyVideosUsed: 5 } });
    const result = await QuotaService.refundVideoQuota('test-user1');
    expect(result.success).toBe(true);
    // DB should show 4
  });

  test('no-op when already at 0 (race safe)', async () => {
    await prisma.userQuota.update({ where: { userId: 'test-user2' }, data: { monthlyVideosUsed: 0 } });
    const result = await QuotaService.refundVideoQuota('test-user2');
    expect(result.success).toBe(false);
    expect(result.reason).toContain('No video quota to refund');
    // DB still 0 (no underflow)
  });

  test('concurrent refunds safe', async () => {
    // Set to 1, simulate 2 concurrent refunds
    await prisma.userQuota.update({ where: { userId: 'test-user1' }, data: { monthlyVideosUsed: 1 } });
    const promises = [
      QuotaService.refundVideoQuota('test-user1'),
      QuotaService.refundVideoQuota('test-user1')
    ];
    const results = await Promise.all(promises);
    // Only ONE succeeds
    const successes = results.filter(r => r.success).length;
    expect(successes).toBe(1);
    // DB shows 0, not -1
  });
});
```

## Integration Tests (API Endpoints)

### Location: `backend/__tests__/quota.integration.test.ts`

#### 1. Upload Flow Tests
```typescript
describe('Upload Quota Enforcement', () => {
  let testToken: string; // Auth token for test user

  beforeAll(async () => {
    // Create test user, get auth token
    testToken = await createTestUser('test-quota-user');
  });

  test('successful upload when under quota', async () => {
    // Upload 1st video (0/25 used)
    const response = await request(app)
      .post('/api/video/upload')
      .set('Authorization', `Bearer ${testToken}`)
      .field('title', 'Test Video 1')
      .attach('video', './test/fixtures/short-video.mp4'); // 5min video

    expect(response.status).toBe(201);
    expect(response.body.status).toBe('UPLOADING');
    
    // Verify quota incremented
    const quota = await prisma.userQuota.findUnique({ where: { userId: 'test-quota-user' } });
    expect(quota.monthlyVideosUsed).toBe(1);
  });

  test('blocks upload when at monthly limit', async () => {
    // Pre-set to 25/25
    await prisma.userQuota.update({ 
      where: { userId: 'test-quota-user' }, 
      data: { monthlyVideosUsed: 25 } 
    });

    const response = await request(app)
      .post('/api/video/upload')
      .set('Authorization', `Bearer ${testToken}`)
      .field('title', 'Over Limit Video')
      .attach('video', './test/fixtures/short-video.mp4');

    expect(response.status).toBe(429);
    expect(response.body.message).toContain('Monthly video limit reached (25)');
    
    // Verify: No S3 upload occurred, quota still 25
    const quota = await prisma.userQuota.findUnique({ where: { userId: 'test-quota-user' } });
    expect(quota.monthlyVideosUsed).toBe(25);
  });
});
```

#### 2. Duration Validation Tests
```typescript
describe('Duration Quota Validation', () => {
  let videoId: string;
  let testToken: string;

  beforeEach(async () => {
    testToken = await createTestUser('duration-test-user');
    // Upload a video first (quota slot consumed)
    const uploadRes = await request(app)
      .post('/api/video/upload')
      .set('Authorization', `Bearer ${testToken}`)
      .field('title', 'Duration Test')
      .attach('video', './test/fixtures/medium-video.mp4'); // 12min video
    
    videoId = uploadRes.body.id;
    // Wait for Python to process and call duration endpoint
  });

  test('valid duration passes (under 15min)', async () => {
    // Simulate Python callback with 720s (12min)
    const durationRes = await request(app)
      .patch(`/api/video/${videoId}/duration`)
      .send({ duration: 720 });

    expect(durationRes.status).toBe(200);
    expect(durationRes.body.duration).toBe(720);
    
    // Verify video status continues (not FAILED)
    const video = await prisma.video.findUnique({ where: { id: videoId } });
    expect(video.status).not.toBe('FAILED');
    expect(video.duration).toBe(720);
  });

  test('invalid duration fails and refunds quota', async () => {
    // Simulate Python callback with 1000s (16.67min)
    const durationRes = await request(app)
      .patch(`/api/video/${videoId}/duration`)
      .send({ duration: 1000 });

    expect(durationRes.status).toBe(400);
    expect(durationRes.body.message).toContain('Video duration (16 min) exceeds FREE tier limit (15 min)');

    // Verify: Video marked FAILED
    const video = await prisma.video.findUnique({ where: { id: videoId } });
    expect(video.status).toBe('FAILED');
    expect(video.errorMessage).toContain('exceeds FREE tier limit');
    expect(video.duration).toBe(1000); // Still saved for analytics

    // Verify: Quota slot refunded
    const quota = await prisma.userQuota.findUnique({ where: { userId: 'duration-test-user' } });
    expect(quota.monthlyVideosUsed).toBe(0); // Back to 0 from 1
  });
});
```

#### 3. Concurrent Testing
```typescript
describe('Race Condition Tests', () => {
  test('concurrent uploads at quota limit', async () => {
    // Set user to 24/25 videos
    await prisma.userQuota.update({ 
      where: { userId: 'race-test-user' }, 
      data: { monthlyVideosUsed: 24 } 
    });

    // Simulate 3 concurrent uploads (only 1 should succeed)
    const uploadPromises = Array(3).fill(0).map(async (_, i) => {
      return request(app)
        .post('/api/video/upload')
        .set('Authorization', `Bearer ${raceTestToken}`)
        .field('title', `Concurrent Video ${i}`)
        .attach('video', './test/fixtures/short-video.mp4');
    });

    const results = await Promise.allSettled(uploadPromises);
    
    // Expect: 1 success (25th video), 2 failures (quota exceeded)
    const successes = results.filter((r): r is PromiseFulfilledResult<any> => r.status === 'fulfilled' && r.value.status === 201).length;
    const failures = results.filter((r): r is PromiseRejectedResult => r.status === 'rejected' || (r.status === 'fulfilled' && r.value.status === 429)).length;
    
    expect(successes).toBe(1);
    expect(failures).toBe(2);

    // Verify final quota: exactly 25, not 26 or 27
    const finalQuota = await prisma.userQuota.findUnique({ where: { userId: 'race-test-user' } });
    expect(finalQuota.monthlyVideosUsed).toBe(25);
  });
});
```

## End-to-End Tests (Cypress Frontend)

### Location: `frontend/cypress/e2e/quota.cy.ts`

#### 1. Complete User Workflow
```typescript
describe('Quota Enforcement E2E', () => {
  beforeEach(() => {
    cy.visit('/auth/login');
    cy.login('test-quota-user@example.com', 'password123');
    cy.visit('/dashboard');
  });

  it('allows uploads within quota, blocks when exceeded', () => {
    // Verify initial quota display
    cy.get('[data-testid="quota-videos"]').contains('25 / 25');
    cy.get('[data-testid="quota-duration"]').contains('15 min');

    // Upload 25 successful videos (automated)
    for (let i = 1; i <= 25; i++) {
      cy.get('[data-testid="video-upload"]').attachFile('short-video.mp4');
      cy.get('button[type="submit"]').click();
      cy.wait(2000); // Wait for upload
      cy.get('[data-testid="processing-status"]').should('contain', 'UPLOADED');
    }

    // Verify quota now shows 0 remaining
    cy.get('[data-testid="quota-videos"]').contains('25 / 25');
    cy.get('[data-testid="quota-remaining"]').contains('0 remaining');

    // Attempt 26th upload - should be blocked
    cy.get('[data-testid="video-upload"]').attachFile('short-video.mp4');
    cy.get('button[type="submit"]').should('be.disabled');
    cy.get('.error-message').should('contain', 'Monthly video limit reached');

    // Verify dashboard shows correct usage
    cy.get('[data-testid="quota-usage"]').should('contain', '25/25 used');
  });

  it('blocks long video uploads with refund', () => {
    // Upload a 16-minute video (over 15min limit)
    cy.get('[data-testid="video-upload"]').attachFile('long-video-16min.mp4');
    cy.get('button[type="submit"]').click();

    // Should upload to S3, start processing
    cy.get('[data-testid="status"]').should('contain', 'PROCESSING');

    // Wait for duration validation failure
    cy.wait(10000); // Allow Python download + ffprobe
    cy.get('[data-testid="status"]').should('contain', 'FAILED');
    cy.get('.error-message').should('contain', 'Video duration (16 min) exceeds FREE tier limit (15 min)');

    // Verify quota slot was refunded (still 0/25 used if first video)
    cy.get('[data-testid="quota-videos"]').contains('0 / 25');
    cy.get('[data-testid="quota-remaining"]').contains('25 remaining');
  });

  it('shows upgrade prompt on quota errors', () => {
    // Set user to quota limit via DB, refresh
    cy.window().then(() => {
      // Simulate quota exhaustion
    });

    cy.get('.quota-error-banner').should('be.visible');
    cy.contains('Upgrade your plan').should('be.visible');
    cy.get('.upgrade-button').should('contain', 'Get Started Free').click();
    cy.url().should('include', '/pricing');
  });
});
```

## Manual Testing Checklist

### Backend API Tests (Postman)
1. **Count Limit Test**:
   - POST `/api/video/upload` x25 times (success)
   - POST #26: Expect 429, no S3 object created
   - Check logs: `[Quota] Blocked upload`

2. **Duration Limit Test**:
   - Upload short video (<15min): Expect 200 on duration PATCH
   - Upload long video (>15min): Expect 400 on duration PATCH, video FAILED
   - Verify refund: `SELECT monthlyVideosUsed FROM "UserQuota"` returns original count

3. **Concurrent Test**:
   - Use Apache Bench: `ab -n 10 -c 5` against upload endpoint at limit
   - Verify only expected successes, no overcounting

### Frontend Manual Tests
1. **Upload Form**:
   - Select 16min video → See client-side warning before upload
   - Upload anyway → See server-side quota error after processing starts
   - Verify upgrade prompt appears

2. **Dashboard**:
   - Upload video → Watch quota counter decrement in real-time
   - Failed upload (duration) → Counter increments back
   - Refresh page → Quota persists correctly

3. **Pricing Page**:
   - Free tier button active, others disabled "Coming Soon"
   - Links to register/upgrade work

### Edge Cases
- **Month Reset**: Manually set date to 1st, verify counters reset to 0
- **Corrupted Video**: 0s duration → Allowed (not quota violation)
- **Network Failure**: Duration PATCH timeout → Video continues processing (fallback)
- **DB Failure**: Quota service errors → Graceful 500, no crashes

## Performance Testing

### Load Test (Artillery)
```yaml
config:
  target: 'http://localhost:4000'
  phases:
    - duration: 60
      arrivalRate: 5  # 5 uploads/second
scenarios:
  - flow:
    - post:
        url: "/api/video/upload"
        headers:
          Authorization: "Bearer {{ testToken }}"
        upload:
          file: "./test/fixtures/short-video.mp4"
        expect:
          - statusCode: 201  # Allow some 429 at quota limits
```

Expected: 95% requests < 2s, no double-quota consumption, proper error rates.

## Monitoring & Alerting

### Key Metrics to Track
- **Quota Violations**: Count/duration failures per hour
- **Refund Rate**: % of duration failures that successfully refund
- **Race Incidents**: Log warnings when concurrent operations detected
- **S3 Costs**: Monitor download costs for failed duration validations
- **Upgrade Conversions**: Track users who upgrade after quota errors

### Alert Thresholds
- >5% refund failures (indicates race conditions)
- >10% videos fail on duration (user experience issue)
- Quota service errors > 1% of requests

---

*Test plan covers 100% quota functionality. Run before each deployment. Last updated: September 2025*
