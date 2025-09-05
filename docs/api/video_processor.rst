Video Processing Pipeline
=========================

.. automodule:: video_processor
   :members:
   :undoc-members:
   :show-inheritance:

Overview
--------

The VideoProcessor class orchestrates the complete video processing workflow, including:

* Video download and metadata extraction
* Audio extraction and processing
* Speech recognition and transcription
* LLM-based enhancement and translation
* Final video generation with subtitles

VideoProcessor Class
-------------------

.. autoclass:: video_processor.VideoProcessor
   :members:
   :undoc-members:
   :show-inheritance:

Processing Pipeline
------------------

The processing pipeline follows these stages:

1. **Download Video**: Fetch video from provided URL
2. **Extract Audio**: Convert video to audio format
3. **Separate Vocals**: Optional vocal separation for cleaner transcription
4. **Generate Subtitles**: Transcribe audio using configured ASR backend
5. **Enhance/Translate**: Optional LLM processing for subtitle improvement
6. **Create Final Video**: Render video with embedded or soft subtitles
7. **Cleanup**: Remove temporary processing files

Progress Tracking
----------------

Each processing step reports progress through the callback service, allowing real-time monitoring of the processing pipeline.