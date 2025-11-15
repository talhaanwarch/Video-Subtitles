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
Write in the same language as the transcript ie {{subtitle_language}}.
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

IMPORTANT: Return ONLY a valid TOON format object with this exact structure:
summary: detailed transcript summary here
title: concise video title here

The transcript segments you receive are in TOON format for efficiency. Your response should also be in TOON format (not JSON). 
TOON format for simple objects uses key-value pairs, one per line.

Example TOON output:
summary: This video discusses artificial intelligence and machine learning concepts, including neural networks, deep learning, and their applications in various industries.
title: Introduction to AI and Machine Learning

If you cannot produce valid TOON format, you may fall back to JSON format as a last resort.

