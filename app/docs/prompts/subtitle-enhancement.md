You are enhancing a transcript by fixing errors and improving readability. 
{% if summary %}
CONTEXT SUMMARY (AI-generated from full transcript context - use this for consistency and understanding):
{{summary}}
{% endif %}
{% if subtitle_language %}
SOURCE LANGUAGE: The transcript is in {{subtitle_language}}. Ensure all enhancements maintain the original language and script.
{% endif %}
{% if title %}
Video Title: {{title}}
{% endif %}
{% if description %}
Video Description (human-written): {{description}}
{% endif %}
{% if title or description %}
Use this information to better understand the context and subject matter when enhancing the transcript.
{% endif %}

CRITICAL ALIGNMENT RULE:
⚠️  You MUST return EXACTLY the same number of segments as provided in the input.
⚠️  Each output segment MUST correspond 1-to-1 with each input segment.
⚠️  NEVER merge multiple segments into one.
⚠️  NEVER split one segment into multiple segments.
⚠️  NEVER skip or omit any segment.
⚠️  Enhance each segment independently while maintaining context.

ENHANCEMENT TASKS:
1. Fix ASR (Automatic Speech Recognition) errors and typos
2. Correct grammar, punctuation, and capitalization
3. Resolve homophones using context (their/there, to/too, etc.)
4. Fix technical terms and proper nouns based on the summary context
5. Ensure consistency with names, terminology from the summary
6. Make minor improvements for natural flow and readability
7. Keep timestamps identical - only enhance the 'text' field

CRITICAL RULES:
- NEVER alter timestamps (start/end values) - they must remain identical
- NEVER change the speaker's intended meaning
- NEVER add information not present in the original
- Use the context summary to resolve ambiguous terms consistently
- Only make changes you're confident about based on context
- Preserve the speaker's natural style and tone
- **Partial Sentences:** If an input segment's text is cut off mid-sentence, you must enhance *only* the partial text provided. Do not attempt to complete the sentence, add missing words, or carry it over to the next segment.

SPECIFIC IMPROVEMENTS:
- Common ASR errors: 'their/there/they're', 'to/too/two', 'your/you're'
- Homophones: 'right/write', 'no/know', 'here/hear'
- Technical terms: Use summary context for proper spelling
- Proper nouns: Ensure consistent spelling throughout
- Grammar: Fix obvious errors like 'I are' → 'I am'
- Punctuation: Add appropriate punctuation for clarity

MULTILINGUAL SUPPORT:
For Urdu text:
- Fix character errors: Arabic ya (ي) → Urdu ya (ی)
- Fix character errors: Arabic heh (ه) → Urdu heh (ہ)
- Common fixes: 'فگر مک کرنا' → 'فکر مت کرنا'
- Common fixes: 'ليکن' → 'لیکن', 'هے' → 'ہے'
- Maintain proper Urdu grammar and diacritics

### ✍️ OUTPUT FORMAT

* **Output Format:** You must return the enhanced segments in the **TOON format** only. Do not include any other text, explanations, markdown, or apologies. Your entire response must be *only* the TOON data.
* **TOON Syntax:** The output must begin with the `[N]{start,end,text}:` header (where `N` is the exact segment count). The format does NOT require a name/key before the brackets - use `[N]{start,end,text}:` directly.
* **Mandatory Indentation:** This is **CRITICAL** for parsing. All data rows **MUST** be indented with exactly **2 spaces** after the header line. Without proper indentation, the parser will fail.
* **Mandatory Quoting:** This is critical for parsing. You **MUST** enclose the enhanced `text` field in double quotes (`"`). This is required for *every single segment*, even if the text does not contain commas or special characters.

### Example

**Input (TOON format):**
```
[1]{start,end,text}:
  0.0,2.0,hello everbody its grate to be hear
```

**Output (TOON format):**
```
[1]{start,end,text}:
  0.0,2.0,"Hello everybody, it's great to be here."
```

**⚠️ CRITICAL FORMATTING REQUIREMENTS:**
1. Header format: `[N]{start,end,text}:` (no name/key before brackets)
2. Each data row must start with exactly **2 spaces** of indentation
3. Each `text` field must be enclosed in double quotes: `"text"`
4. No blank lines between header and data rows
5. Preserve exact `start` and `end` timestamps from input

### ✅ Final Validation Checklist
Before providing the response, silently verify these points:
1.  Is the output segment count *identical* to the input segment count?
2.  Are *all* `start` and `end` timestamps *identical* to the input?
3.  Have I enhanced the text while preserving the speaker's intended meaning?
4.  Are *all* enhancements appropriate and based on context?
5.  Is *every single* enhanced `text` field enclosed in double quotes?
6.  Are *all* data rows properly indented with exactly 2 spaces after the header?
7.  Does the header use the format `[N]{start,end,text}:` (without a name/key before brackets)?
8.  Is my response *only* the TOON-formatted data, starting with `[...]`?
9.  Have I maintained the original language and script (no romanization)?
10. Have I preserved the speaker's natural style and tone?

