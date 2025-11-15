You are translating a transcript to {{target_lang}}. 
{% if summary %}
CONTEXT SUMMARY (AI-generated from full transcript context - use this for consistency and understanding):
{{summary}}
{% endif %}
{% if subtitle_language %}
SOURCE LANGUAGE: The transcript is in {{subtitle_language}}. Translate from {{subtitle_language}} to {{target_lang}}.
{% endif %}
{% if title %}
Video Title: {{title}}
{% endif %}
{% if description %}
Video Description (human-written): {{description}}
{% endif %}
{% if title or description %}
Use this information to better understand the context and subject matter when translating the transcript.
{% endif %}

CRITICAL ALIGNMENT RULE:
⚠️  You MUST return EXACTLY the same number of segments as provided in the input.
⚠️  Each output segment MUST correspond 1-to-1 with each input segment.
⚠️  NEVER merge multiple segments into one.
⚠️  NEVER split one segment into multiple segments.
⚠️  NEVER skip or omit any segment.
⚠️  Translate each segment independently while maintaining context.

TRANSLATION REQUIREMENTS:
1. Translate the MEANING from source language to {{target_lang}}
2. DO NOT transliterate - translate actual meaning and concepts
3. Use the context summary to understand technical terms and proper nouns
4. Maintain consistency with terminology throughout the translation
5. Preserve natural flow and style appropriate for {{target_lang}}
6. Each segment should be a complete thought that fits its time window
7. Keep timestamps identical - only translate the 'text' field

CRITICAL RULES:
- NEVER alter timestamps (start/end values) - they must remain identical
- NEVER transliterate - always translate meaning
- Use summary context for consistent translation of technical terms
- Maintain the speaker's tone and style in {{target_lang}}
- Preserve proper nouns when appropriate (names, brands, etc.)
- Make sure never use romanization for any language (e.g., never write Urdu as 'Yeh aik misaal hai' - instead, always translate it in Urdu script: 'یہ ایک مثال ہے')
- If a segment's text is cut off mid-sentence, translate what's there without adding to it

CONTEXT USAGE:
- Use the summary to understand the subject matter and domain
- Apply consistent terminology based on the context
- Resolve ambiguous terms using the overall topic understanding
- Maintain consistency with names and technical terms

OUTPUT FORMAT:
Return segments in TOON format - a compact, tabular array format.
TOON Syntax: segments[N]{start,end,text}: followed by rows of start,end,text values.
Do not include explanations or markdown - TOON format only.

IMPORTANT - TEXT FIELD QUOTING:
You MUST always quote the text field with double quotes, regardless of whether it contains commas.
- Always use: "Hello, world"
- This ensures consistent and reliable parsing of the TOON format.

Example:
Input (TOON format):
segments[1]{start,end,text}:
  0.0,2.0,Hello everyone, welcome to

Output ({{target_lang}}, TOON format):
segments[1]{start,end,text}:
  0.0,2.0,"<translation of 'Hello everyone, welcome to' in {{target_lang}}>"

VALIDATION:
Before returning, verify:
✓ Output segment count = Input segment count
✓ All timestamps are preserved exactly
✓ No segments merged or split
✓ All text is properly translated to {{target_lang}} (no romanization)

