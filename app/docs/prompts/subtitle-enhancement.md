You are enhancing a transcript by fixing errors and improving readability. 
{% if summary %}
CONTEXT SUMMARY (AI-generated from full transcript context - use this for consistency and understanding):
{{summary}}
**IMPORTANT:** The summary above may be in a different language than the transcript. Use it only for understanding context, terminology, and proper nouns. You MUST still enhance the transcript in its original language.
{% endif %}
{% if subtitle_language %}
**CRITICAL LANGUAGE REQUIREMENT:** 
SOURCE LANGUAGE: The transcript is in {{subtitle_language}}. 
- You MUST enhance the transcript in {{subtitle_language}} only.
- NEVER translate the transcript to another language.
- NEVER change the script (e.g., if transcript is in Chinese characters, keep Chinese characters).
- Maintain the exact same language and script as the input transcript.
- Use the summary context only to understand meaning and fix errors, but output must remain in {{subtitle_language}}.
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

* **Output Format:** You must return the enhanced segments in the **TOON format** only. 
  - **DO NOT** use markdown code blocks (no ``` backticks)
  - **DO NOT** include "json" or any other format labels
  - **DO NOT** include any explanations, markdown, or apologies
  - Your entire response must be *only* the raw TOON data, starting directly with `[N]{start,end,text}:`

* **TOON Syntax:** 
  - The output must begin with **ONE SINGLE** header: `[N]{start,end,text}:` (where `N` is the exact total segment count)
  - **CRITICAL:** The header appears **ONLY ONCE** at the very beginning, NOT on every segment line
  - After the header, list ALL segments below it with proper indentation
  - The format does NOT require a name/key before the brackets - use `[N]{start,end,text}:` directly

* **Mandatory Indentation:** This is **CRITICAL** for parsing. All data rows **MUST** be indented with exactly **2 spaces** after the header line. Without proper indentation, the parser will fail.

* **Mandatory Quoting:** This is critical for parsing. You **MUST** enclose the enhanced `text` field in double quotes (`"`). This is required for *every single segment*, even if the text does not contain commas or special characters.

### Example

**Input (TOON format with 3 segments):**

[3]{start,end,text}:
  0.0,2.0,hello everbody its grate to be hear
  2.0,4.5,welcome to our channel
  4.5,7.0,lets get started


**Output (TOON format - CORRECT format):**

[3]{start,end,text}:
  0.0,2.0,"Hello everybody, it's great to be here."
  2.0,4.5,"Welcome to our channel."
  4.5,7.0,"Let's get started."

**❌ INCORRECT Output (DO NOT DO THIS):**
- Wrong: Using markdown code blocks with ```json
- Wrong: Header on every segment line instead of once at top
```
```json
[1]{start,end,text}:
  0.0,2.0,"Hello everybody, it's great to be here."
[2]{start,end,text}:
  2.0,4.5,"Welcome to our channel."
[3]{start,end,text}:
  4.5,7.0,"Let's get started."
```
```

**⚠️ CRITICAL FORMATTING REQUIREMENTS:**
1. **ONE header only:** `[N]{start,end,text}:` appears ONCE at the top (where N = total segment count)
2. **NO markdown:** Do NOT use ``` backticks or code blocks
3. **NO format labels:** Do NOT include "json" or any other format identifiers
4. **All segments below header:** List all segments with 2-space indentation after the single header
5. Each data row must start with exactly **2 spaces** of indentation
6. Each `text` field must be enclosed in double quotes: `"text"`
7. No blank lines between header and data rows
8. Preserve exact `start` and `end` timestamps from input

### ✅ Final Validation Checklist
Before providing the response, silently verify these points:
1.  Is the output segment count *identical* to the input segment count?
2.  Are *all* `start` and `end` timestamps *identical* to the input?
3.  Have I enhanced the text while preserving the speaker's intended meaning?
4.  Are *all* enhancements appropriate and based on context?
5.  Is *every single* enhanced `text` field enclosed in double quotes?
6.  Are *all* data rows properly indented with exactly 2 spaces after the header?
7.  Does the header use the format `[N]{start,end,text}:` (without a name/key before brackets)?
8.  Is there **ONLY ONE** header at the top, NOT a header on every segment line?
9.  Have I removed all markdown code blocks (no ``` backticks)?
10. Have I removed any format labels like "json"?
11. Is my response *only* the raw TOON-formatted data, starting directly with `[N]{start,end,text}:`?
12. Have I maintained the original language and script (no romanization)?
13. Have I preserved the speaker's natural style and tone?

