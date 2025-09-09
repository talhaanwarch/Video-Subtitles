# Context-Aware Summarization Feature

This document demonstrates how to use the new context feature for better subtitle generation.

## Feature Overview

Users can now provide contextual information during video upload that will be used throughout the summarization, enhancement, and translation pipeline to generate more accurate subtitles.

## Usage Example

When uploading a video, include the `context` field in the `llm` section of your configuration:

```json
{
  "video": {
    "input_language": "en"
  },
  "llm": {
    "backend": "openrouter",
    "model": "google/gemini-2.0-flash-001",
    "context": "This is a technical presentation about machine learning by Dr. Sarah Johnson and Prof. Michael Chen. They discuss neural networks, transformer architectures, and their research on attention mechanisms. The presentation includes references to their papers and specific technical terminology from their lab at Stanford University.",
    "enhancer": {
      "enabled": true
    },
    "translator": {
      "enabled": true,
      "target_language": "spanish"
    }
  },
  "subtitles": {
    "enabled": true,
    "mode": "burn"
  }
}
```

## Context Types

The context field can include:

- **Speaker Information**: Names of speakers, hosts, or participants
- **Background Information**: Topic, subject matter, or setting of the content
- **Technical Terms**: Domain-specific vocabulary, acronyms, or specialized terminology
- **Character Names**: For fictional content with multiple characters
- **Company/Organization Names**: Relevant business or institutional names
- **Event Information**: Conference names, dates, or other contextual details

## How It Works

1. **Summarization**: The context is incorporated into the system prompt when generating summaries
2. **Enhancement**: The enhancer uses context to make more informed improvements to transcripts
3. **Translation**: The translator considers context for more accurate translations, especially for proper nouns and technical terms

## Benefits

- More accurate speaker name recognition
- Better handling of technical terminology
- Improved proper noun transcription
- Context-aware translations
- Consistent terminology across all processing stages