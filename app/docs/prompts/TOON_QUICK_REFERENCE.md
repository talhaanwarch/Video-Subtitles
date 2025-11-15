# TOON Format Quick Reference Guide

## What is TOON?

TOON (Token-Oriented Object Notation) is a compact format designed to reduce token usage in LLM interactions by 30-60% compared to JSON.

## Basic Syntax

### Tabular Arrays
```toon
segments[N]{start,end,text}:
  value1,value2,value3
  value1,value2,value3
```

Where:
- `segments` = array name
- `[N]` = exact number of items (enables validation)
- `{start,end,text}` = field names
- Each line = one array item with comma-separated values

## Examples

### Example 1: Simple Segments
**TOON:**
```toon
segments[2]{start,end,text}:
  0.0,2.0,Hello everyone
  2.0,4.0,Welcome to this video
```

**Equivalent JSON:**
```json
[
  {"start": 0.0, "end": 2.0, "text": "Hello everyone"},
  {"start": 2.0, "end": 4.0, "text": "Welcome to this video"}
]
```

**Token Count:** TOON ~35 tokens vs JSON ~60 tokens (40% reduction)

### Example 2: Multilingual Text (Urdu)
**TOON:**
```toon
segments[1]{start,end,text}:
  0.0,2.0,یہ ایک مثال ہے
```

**Equivalent JSON:**
```json
[
  {"start": 0.0, "end": 2.0, "text": "یہ ایک مثال ہے"}
]
```

### Example 3: Text with Special Characters
**TOON:**
```toon
segments[3]{start,end,text}:
  0.0,2.0,Hello, everyone!
  2.0,4.0,How are you?
  4.0,6.0,Let's begin.
```

Note: Commas within text fields are handled correctly by the TOON parser.

## Usage in Code

### Encoding (Python → TOON)
```python
from core.llm.toon_utils import encode_segments_to_toon

segments = [
    {"start": 0.0, "end": 2.0, "text": "Hello everyone"},
    {"start": 2.0, "end": 4.0, "text": "Welcome"}
]

# Uses toon.encode() internally
toon_string = encode_segments_to_toon(segments)
print(toon_string)
# Output: TOON format string (format handled by toon library)
```

### Decoding (TOON → Python)
```python
from core.llm.toon_utils import decode_toon_to_segments

toon_string = """[2,]{start,end,text}:
  0.0,2.0,Hello everyone
  2.0,4.0,Welcome"""

# Uses toon.decode() internally
segments = decode_toon_to_segments(toon_string)
print(segments)
# Output:
# [
#   {"start": 0.0, "end": 2.0, "text": "Hello everyone"},
#   {"start": 2.0, "end": 4.0, "text": "Welcome"}
# ]
```

### Direct Library Usage
You can also use the toon library directly:
```python
import toon

# Encode
segments = [{"start": 0.0, "end": 2.0, "text": "Hello"}]
toon_string = toon.encode(segments)

# Decode
data = toon.decode(toon_string)
```

### Parsing LLM Response (with fallback)
```python
from core.llm.toon_utils import parse_llm_response

# Tries TOON first, falls back to JSON
response = """segments[1]{start,end,text}:
  0.0,2.0,Enhanced text"""

data = parse_llm_response(response)
# Returns: {"segments": [{"start": 0.0, "end": 2.0, "text": "Enhanced text"}]}
```

## Prompt Examples

### Enhancement Prompt Input/Output
```
Input (TOON format):
segments[1]{start,end,text}:
  0.0,2.0,hello everbody its grate to be hear

Output (TOON format):
segments[1]{start,end,text}:
  0.0,2.0,Hello everybody, it's great to be here.
```

### Translation Prompt Input/Output
```
Input (TOON format):
segments[1]{start,end,text}:
  0.0,2.0,Hello everyone, welcome to this video

Output (Urdu, TOON format):
segments[1]{start,end,text}:
  0.0,2.0,ہیلو سب کو، اس ویڈیو میں خوش آمدید
```

## Key Advantages

1. **Token Efficiency:** 30-60% fewer tokens than JSON
2. **Built-in Validation:** `[N]` declares exact item count
3. **Type Safety:** `{field1,field2}` declares expected fields
4. **Human Readable:** CSV-like format is easy to read
5. **LLM Optimized:** Designed specifically for LLM token efficiency

## Common Patterns

### Empty Array
```toon
segments[0]{start,end,text}:
```

### Single Item
```toon
segments[1]{start,end,text}:
  0.0,2.0,Single segment text
```

### Multiple Items
```toon
segments[5]{start,end,text}:
  0.0,2.0,First segment
  2.0,4.0,Second segment
  4.0,6.0,Third segment
  6.0,8.0,Fourth segment
  8.0,10.0,Fifth segment
```

## Validation Rules

1. **Array Length:** Declared `[N]` must match actual row count
2. **Field Count:** Each row must have correct number of comma-separated values
3. **Field Order:** Values must match declared field order
4. **Types:** Numbers (float), strings (text)

## Error Handling

The system includes automatic fallback:
1. Try parsing as TOON format
2. If TOON fails, try parsing as JSON
3. If both fail, return original segments (no data loss)
4. All attempts are logged for debugging

## Best Practices

1. **Always declare correct length:** `segments[5]` for 5 items
2. **Match field order:** `{start,end,text}` = values in that order
3. **Handle special chars:** Newlines converted to spaces automatically
4. **Test edge cases:** Empty text, long text, special characters
5. **Monitor logs:** Check if TOON parsing succeeds or falls back to JSON

## Troubleshooting

### Problem: LLM returns JSON instead of TOON
**Solution:** Check that prompts are updated with TOON examples. LLM may need few-shot examples.

### Problem: TOON parsing fails
**Solution:** System automatically falls back to JSON. Check logs for parsing errors.

### Problem: Text with commas causes issues
**Solution:** TOON parser handles commas in text fields correctly. Ensure using latest toon library.

### Problem: Multilingual text not working
**Solution:** TOON supports full UTF-8. Ensure text encoding is UTF-8 throughout pipeline.

## Installation

```bash
cd /media/talha/work/projects/Video-Subtitles
pip install -r app/requirements.txt
```

This installs the toon library from GitHub (beta version).

## Testing

Test TOON encoding/decoding:
```python
from core.llm.toon_utils import encode_segments_to_toon, decode_toon_to_segments

# Test data
segments = [
    {"start": 0.0, "end": 2.0, "text": "Test segment"}
]

# Encode
toon = encode_segments_to_toon(segments)
print("TOON:", toon)

# Decode
decoded = decode_toon_to_segments(toon)
print("Decoded:", decoded)

# Verify
assert decoded == segments
print("✅ Test passed!")
```

## References

- TOON Specification: https://github.com/toon-format/spec
- TOON Python Library: https://github.com/toon-format/toon-python
- Implementation Report: `toon-format-research-report.md`
- Implementation Summary: `TOON_IMPLEMENTATION_SUMMARY.md`

