# TOON Format Research - Executive Summary

## Quick Reference

**Status:** ✅ CONDITIONAL GO - Proceed with Pilot Implementation

**Key Findings:**
- **Token Efficiency:** 30-60% reduction vs JSON
- **Library Status:** Beta (v0.9.x), functional but API may change
- **Migration Effort:** 3-5 days (including testing)
- **Risk Level:** Medium (manageable with fallback)

## Current vs TOON Format

**Current JSON:**
```json
[
  {"start": 0.0, "end": 2.0, "text": "Hello everyone"},
  {"start": 2.0, "end": 4.0, "text": "Welcome to this video"}
]
```
**Tokens:** ~60-70

**TOON Format:**
```toon
segments[2]{start,end,text}:
  0.0,2.0,Hello everyone
  2.0,4.0,Welcome to this video
```
**Tokens:** ~35-40 (40% reduction)

## Recommendation

**Phase 1: Pilot (1-2 days)**
- Use TOON for LLM input/output only
- Keep JSON for file storage
- Add JSON fallback
- Measure token savings

**Phase 2: Full Migration (Post-v1.0.0)**
- Wait for stable library release
- Complete migration after pilot validation

## Expected Benefits

- 30-60% token reduction → Lower LLM costs
- Better validation (explicit length checks)
- Perfect structural match for subtitle segments

## Risks & Mitigations

| Risk | Mitigation |
|------|------------|
| Beta library API changes | Pin version, monitor updates |
| LLM format compliance | Test thoroughly, JSON fallback |
| Parsing errors | Try-catch, fallback logic |

## Implementation Areas

1. **Prompts** (`app/docs/prompts/`) - Update to request TOON output
2. **LLM Base** (`app/core/llm/base.py`) - Encode/decode TOON
3. **Dependencies** (`requirements.txt`) - Add `toon` package
4. **Testing** - Comprehensive test coverage

**See full report:** `toon-format-research-report.md`

