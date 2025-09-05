Speech Recognition
==================

Main Transcription
------------------

.. automodule:: core.transcribe.main
   :members:
   :undoc-members:
   :show-inheritance:

Transcription Utilities
-----------------------

.. automodule:: core.transcribe.utils
   :members:
   :undoc-members:
   :show-inheritance:

Local Whisper
-------------

.. automodule:: core.transcribe.local_whisper
   :members:
   :undoc-members:
   :show-inheritance:

Groq Whisper
------------

.. automodule:: core.transcribe.groq_whisper
   :members:
   :undoc-members:
   :show-inheritance:

AssemblyAI
----------

.. automodule:: core.transcribe.assemblyai
   :members:
   :undoc-members:
   :show-inheritance:

Supported Backends
------------------

The transcription system supports multiple ASR backends:

* **Local Whisper**: On-device processing using OpenAI Whisper models
* **Groq Whisper**: Cloud-based Whisper via Groq's fast inference API
* **AssemblyAI**: Professional-grade speech recognition service

Features
--------

* **Multi-format Output**: JSON and SRT subtitle generation
* **Language Detection**: Automatic language identification
* **Timestamp Accuracy**: Precise word-level timing information
* **Batch Processing**: Efficient handling of long audio files