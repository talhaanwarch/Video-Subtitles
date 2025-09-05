Video Subtitles AI Documentation
===================================

Welcome to Video Subtitles AI, a comprehensive Python application for automated subtitle generation from video content.

Overview
--------

Video Subtitles AI is a powerful FastAPI-based service that processes videos to generate high-quality subtitles using advanced AI technologies. The system supports multiple transcription backends, LLM-based enhancement and translation, and flexible subtitle rendering options.

Key Features
------------

* **Multiple ASR Backends**: Support for Local Whisper, Groq Whisper, and AssemblyAI
* **AI Enhancement**: LLM-powered subtitle enhancement for improved accuracy
* **Multi-language Translation**: Automatic translation to various target languages
* **Flexible Rendering**: Both burned-in and soft subtitle options
* **Audio Processing**: Advanced audio extraction and vocal separation
* **Progress Tracking**: Real-time processing updates and callbacks
* **Artifact Management**: Automatic storage and management of generated files

Architecture
------------

The application follows a modular architecture with these main components:

* **API Layer**: FastAPI endpoints for video processing requests
* **Processing Pipeline**: Orchestrated video processing workflow
* **Core Modules**: Specialized processing modules for audio, transcription, LLM, and rendering
* **Services**: Callback and artifact management services
* **Models**: Pydantic data models for configuration and requests

Quick Start
-----------

To start processing a video:

.. code-block:: python

    from models import ProcessVideoRequest, ProcessingConfig
    from video_processor import VideoProcessor
    
    # Create processing request
    request = ProcessVideoRequest(
        video_id="example_123",
        video_url="https://example.com/video.mp4",
        config=ProcessingConfig()
    )
    
    # Process video
    await processor.process_video(request)

API Documentation
-----------------

.. toctree::
   :maxdepth: 2
   :caption: API Reference:

   api/main
   api/video_processor
   api/models
   api/services

Core Modules
------------

.. toctree::
   :maxdepth: 2
   :caption: Core Components:

   core/audio
   core/transcribe
   core/llm
   core/renderer
   core/utils

Installation & Setup
--------------------

.. toctree::
   :maxdepth: 2
   :caption: Setup:

   setup/installation
   setup/configuration
   setup/deployment

Indices and tables
==================

* :ref:`genindex`
* :ref:`modindex`
* :ref:`search`