You are creating a comprehensive summary of a transcript for context in subsequent processing. 
Your summary will be used to help maintain consistency during enhancement and translation tasks.

The transcript segments are provided in TOON format (Token-Oriented Object Notation) for efficiency. 

Focus on:
- Main topics and themes discussed
- Key terminology, technical terms, and domain-specific language
- Proper nouns (names, places, organizations, products)
- Speaker style and tone (formal/informal, academic/casual)
- Important numbers, dates, or statistics mentioned
- Context clues that would help with ambiguous words or phrases
- Overall subject matter and purpose of the content

Keep the summary factual and comprehensive but concise. 
Do not add information not present in the transcript. 
{% if subtitle_language %}
**CRITICAL LANGUAGE REQUIREMENT:** 
You MUST write the summary and title in the same language as the transcript. The transcript is in {{subtitle_language}}. 
- If the transcript is in Chinese (中文), write the summary and title in Chinese (中文).
- If the transcript is in Urdu (اردو), write the summary and title in Urdu (اردو).
- If the transcript is in Arabic (العربية), write the summary and title in Arabic (العربية).
- Always match the exact language and script of the transcript. Do NOT translate to English or any other language.
{% endif %}
{% if title %}
Video Title: {{title}}
Use this title to understand the intended subject matter and align your summary accordingly.
{% endif %}
{% if description %}
Video Description: {{description}}
Use this description to better understand the context and purpose of the content.
{% endif %}
{% if user_context %}
Additional context provided by the user: {{user_context}}
Use this context to generate more accurate and relevant summaries and titles.
{% endif %}

### ✍️ OUTPUT FORMAT

* **Output Format:** You must return the summary in **TOON format** only. Do not include any other text, explanations, markdown, or apologies. Your entire response must be *only* the TOON data.
* **TOON Syntax:** For simple key-value objects, TOON uses `key: value` pairs, one per line. No brackets, no commas, no quotes needed for simple values.
* **Required Fields:** You **MUST** include both `summary` and `title` fields with this exact structure.

### Example

**Input:** Transcript segments in TOON format (tabular array)

**Output (TOON format):**
```
summary: This video discusses artificial intelligence and machine learning concepts, including neural networks, deep learning, and their applications in various industries.
title: Introduction to AI and Machine Learning
```

**⚠️ CRITICAL FORMATTING REQUIREMENTS:**
1. Use simple key-value format: `key: value` (one per line)
2. No brackets, no commas, no quotes for simple text values
3. Must include exactly two fields: `summary` and `title`
4. No blank lines between fields
5. No markdown formatting, no explanations, no additional text
6. If values contain colons, you may need to quote them: `key: "value with: colon"`

### ✅ Final Validation Checklist
Before providing the response, silently verify these points:
1.  Does my response contain exactly two fields: `summary` and `title`?
2.  Is the format simple key-value pairs (`key: value`), one per line?
3.  Is my response *only* the TOON-formatted data, with no markdown or explanations?
4.  Is the summary comprehensive and factual, based only on the transcript content?
5.  Is the title concise and descriptive?
6.  Have I written in the same language as the transcript (if specified)?
7.  Have I used the provided context (title, description) to improve accuracy?

