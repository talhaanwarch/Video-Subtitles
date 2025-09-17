# Tier-Based Feature Enhancement Implementation Plan

## Overview
This document outlines the comprehensive plan to enhance the Video-Subtitles application with tier-based feature allowances. The goal is to implement flexible, JSON-based feature configuration that allows different subscription tiers to have access to different processing features and options.

## Current System Analysis

### Database Schema
- **Quota Model**: Currently contains only numeric limits (videos/month, duration, etc.)
- **Video Model**: Stores `processingConfig` as JSON field
- **User Tiers**: FREE, STANDARD, PREMIUM, ENTERPRISE

### Backend Architecture
- **QuotaService**: Handles numeric quota validation only
- **ProcessingConfig Interface**: Exists but missing tier-based constraints
- **Config Validation**: Basic validation without tier restrictions
- **API Endpoints**: `/api/quota/usage-limits` returns numeric limits only

### Frontend Implementation
- **VideoUploadForm**: Displays all processing options without tier restrictions
- **Quota Checking**: Only validates numeric limits (duration, monthly usage)
- **No Conditional Rendering**: All features shown regardless of tier

## Implementation Plan

### Phase 1: Database Schema Enhancement

#### 1.1 Add JSON Field to Quota Model
```sql
-- Migration: Add tier_features JSON field to quotas table
ALTER TABLE "quotas" ADD COLUMN "tier_features" JSONB;
```

#### 1.2 Update Prisma Schema
```prisma
model Quota {
  // ... existing fields
  tierFeatures Json? @map("tier_features") // New JSON field for feature allowances
}
```

#### 1.3 Seed Data Updates
Update `backend/prisma/seed.ts` with tier-specific feature configurations:

```typescript
const tierFeatures = {
  FREE: {
    features: {
      audio: {
        separation: { enabled: false }
      },
      asr: {
        backends: ["local_whisper", "assemblyai"],
        whisper_models: ["base", "small"]
      },
      llm: {
        backends: ["groq"],
        models: ["gpt-3.5-turbo"],
        enhancer: { enabled: true },
        translator: { enabled: true }
      }
    }
  },
  STANDARD: {
    features: {
      audio: {
        separation: { enabled: true }
      },
      asr: {
        backends: ["local_whisper", "assemblyai", "groq_whisper"],
        whisper_models: ["base", "small", "medium"]
      },
      llm: {
        backends: ["groq", "openai"],
        models: ["gpt-3.5-turbo", "gpt-4"],
        enhancer: { enabled: true },
        translator: { enabled: true, target_languages: ["en", "es", "fr"] }
      }
    }
  },
  // ... PREMIUM and ENTERPRISE configurations
}
```

### Phase 2: Backend Interface Updates

#### 2.1 ProcessingConfig Interface
The `ProcessingConfig` interface remains unchanged. Tier features are not included in user input but are validated server-side against the user's subscription tier stored in the database.

#### 2.2 Extend QuotaService
Add methods to `backend/services/quotaService.ts`:

```typescript
export interface UserTierFeatures {
  tier: UserTier;
  features: {
    audio?: { separation?: { enabled: boolean } };
    asr?: { backends: string[]; whisper_models: string[] };
    llm?: {
      backends: string[];
      models: string[];
      enhancer: { enabled: boolean };
      translator: { enabled: boolean; target_languages?: string[] };
    };
  };
}

export class QuotaService {
  // ... existing methods

  static async getUserTierFeatures(userId: string): Promise<UserTierFeatures | null> {
    // Implementation to fetch and return tier features
  }

  static async validateFeatureAccess(
    userId: string,
    feature: string,
    value: any
  ): Promise<{ valid: boolean; reason?: string }> {
    // Implementation to validate feature access based on tier
  }
}
```

#### 2.3 Update Config Validation
Enhance `backend/utils/configValidation.ts` with tier-based validation:

```typescript
export async function validateConfigAgainstTier(
  config: ProcessingConfig,
  userId: string
): Promise<void> {
  const tierFeatures = await QuotaService.getUserTierFeatures(userId);

  if (!tierFeatures) {
    throw new ConfigValidationError('Unable to retrieve user tier features');
  }

  // Validate audio separation
  if (config.audio?.separation?.enabled && !tierFeatures.features.audio?.separation?.enabled) {
    throw new ConfigValidationError('Audio separation not available for your tier');
  }

  // Validate ASR backend
  if (config.asr?.backend && !tierFeatures.features.asr?.backends?.includes(config.asr.backend)) {
    throw new ConfigValidationError(`ASR backend '${config.asr.backend}' not available for your tier`);
  }

  // Validate LLM backend and model
  if (config.llm?.backend && !tierFeatures.features.llm?.backends?.includes(config.llm.backend)) {
    throw new ConfigValidationError(`LLM backend '${config.llm.backend}' not available for your tier`);
  }

  // Additional validations for models, translator languages, etc.
}
```

#### 2.4 New API Endpoints
Add endpoint in `backend/routes/auth.ts`:

```typescript
router.get('/tier-features', authMiddleware, async (req: Request, res: Response) => {
  try {
    const { user } = req as AuthRequest;
    const tierFeatures = await QuotaService.getUserTierFeatures(user.id);

    if (!tierFeatures) {
      return res.status(404).json({ error: 'User tier features not found' });
    }

    res.json(tierFeatures);
  } catch (error) {
    console.error('Error fetching user tier features:', error);
    res.status(500).json({ error: 'Failed to fetch tier features' });
  }
});
```

### Phase 3: Frontend Implementation

#### 3.1 Update VideoUploadForm Component
Modify `frontend/src/components/dashboard/VideoUploadForm.tsx`:

```typescript
interface TierFeatures {
  tier: string;
  features: {
    audio?: { separation?: { enabled: boolean } };
    asr?: { backends: string[]; whisper_models: string[] };
    llm?: {
      backends: string[];
      models: string[];
      enhancer: { enabled: boolean };
      translator: { enabled: boolean; target_languages?: string[] };
    };
  };
}

// Add tier features fetching
const { data: tierFeatures } = useQuery({
  queryKey: ['user-tier-features'],
  queryFn: async () => {
    const response = await api.get('/api/quota/tier-features');
    return response.data as TierFeatures;
  },
});

// Conditional rendering helpers
const isFeatureEnabled = (featurePath: string): boolean => {
  // Implementation to check if feature is enabled for user's tier
};

const getAllowedOptions = (optionType: string): string[] => {
  // Implementation to get allowed options for user's tier
};
```

#### 3.2 Implement Conditional Rendering
Update form fields with conditional rendering:

```typescript
{/* Vocal Separation - conditionally enabled */}
<div className="flex items-center space-x-3">
  <input
    id="vocalSeparation"
    type="checkbox"
    {...register('vocalSeparation')}
    disabled={!isFeatureEnabled('audio.separation.enabled')}
    className="rounded border-input disabled:opacity-50"
  />
  <label htmlFor="vocalSeparation" className={`text-sm font-medium ${!isFeatureEnabled('audio.separation.enabled') ? 'text-muted-foreground' : ''}`}>
    Enable Vocal Separation
    {!isFeatureEnabled('audio.separation.enabled') && (
      <span className="text-xs text-muted-foreground ml-2">(Premium feature)</span>
    )}
  </label>
</div>

{/* ASR Backend - filtered options */}
<div>
  <label htmlFor="asrBackend" className="block text-sm font-medium mb-2">
    ASR Backend
  </label>
  <select
    id="asrBackend"
    {...register('asrBackend')}
    className="w-full px-3 py-2 border border-input rounded-md focus:outline-none focus:ring-2 focus:ring-ring focus:border-transparent"
  >
    {getAllowedOptions('asr.backends').map(backend => (
      <option key={backend} value={backend}>
        {backendLabels[backend]}
      </option>
    ))}
  </select>
</div>
```

### Phase 4: Migration and Data Management

#### 4.1 Database Migration Script
Create migration script for existing data:

```sql
-- migration.sql
-- Add tier_features column
ALTER TABLE "quotas" ADD COLUMN "tier_features" JSONB;

-- Update existing records with default tier features
UPDATE "quotas" SET "tier_features" = '{"features":{}}'::jsonb WHERE "tier" = 'FREE';
-- ... updates for other tiers
```

#### 4.2 Backward Compatibility
Existing processing configs continue to work without modification. Tier validation is performed server-side using database-stored tier features.

### Phase 5: Testing and Validation

#### 5.1 Unit Tests
- Test tier feature validation logic
- Test config sanitization with tier constraints
- Test API endpoints for tier features

#### 5.2 Integration Tests
- Test end-to-end feature restriction enforcement
- Test frontend conditional rendering
- Test database migration

#### 5.3 Edge Cases
- User tier upgrades/downgrades
- Invalid JSON in tier_features
- Missing tier configurations
- Backward compatibility with old configs

### Phase 6: Security and Performance

#### 6.1 Security Considerations
- Validate JSON structure on backend
- Sanitize tier feature data
- Rate limiting for tier features API
- Audit logging for feature access

#### 6.2 Performance Optimizations
- Cache tier features in Redis/memory
- Optimize database queries for tier lookups
- Lazy load tier features on frontend

### Phase 7: Documentation and Deployment

#### 7.1 Documentation Updates
- Update API documentation
- Add tier feature configuration guide
- Update user-facing documentation

#### 7.2 Deployment Checklist
- Database migration execution
- Environment variable updates
- Cache invalidation
- Rollback procedures

## Implementation Timeline

1. **Week 1**: Database schema updates and migration scripts
2. **Week 2**: Backend interface updates and validation logic
3. **Week 3**: Frontend conditional rendering and API integration
4. **Week 4**: Testing, security review, and deployment

## Risk Assessment

### High Risk
- Database migration could affect existing quota data
- Frontend changes might break existing user workflows

### Mitigation Strategies
- Comprehensive testing of migration scripts
- Feature flags for gradual rollout
- Backward compatibility for existing configs
- Rollback procedures documented

## Success Metrics

- All tier-based feature restrictions working correctly
- No regression in existing functionality
- Improved user experience with clear feature availability
- Reduced support tickets related to feature access
- Successful tier upgrade conversions

## Future Enhancements

- Dynamic tier feature updates without code changes
- A/B testing for feature availability
- Advanced tier comparison UI
- Automated tier recommendation engine