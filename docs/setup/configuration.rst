Configuration
=============

Processing Configuration
-----------------------

The application uses a hierarchical configuration system based on Pydantic models.

Basic Configuration
~~~~~~~~~~~~~~~~~~

.. code-block:: python

    from models import ProcessingConfig, ASRConfig, LLMConfig
    
    config = ProcessingConfig(
        video=VideoConfig(input_language="en"),
        asr=ASRConfig(
            backend="local_whisper",
            whisper_model="large-v3"
        ),
        llm=LLMConfig(
            backend="openrouter",
            model="google/gemini-2.0-flash-001"
        )
    )

ASR Backend Options
~~~~~~~~~~~~~~~~~~

**Local Whisper**

.. code-block:: python

    asr_config = ASRConfig(
        backend="local_whisper",
        whisper_model="large-v3"  # Options: tiny, base, small, medium, large, large-v2, large-v3
    )

**Groq Whisper**

.. code-block:: python

    asr_config = ASRConfig(
        backend="groq_whisper",
        groq_model="whisper-large-v3"
    )

**AssemblyAI**

.. code-block:: python

    asr_config = ASRConfig(
        backend="assemblyai"
    )

LLM Configuration
~~~~~~~~~~~~~~~~

**Enhancement Settings**

.. code-block:: python

    llm_config = LLMConfig(
        backend="openrouter",
        model="google/gemini-2.0-flash-001",
        enhancer=EnhancerConfig(enabled=True)
    )

**Translation Settings**

.. code-block:: python

    llm_config = LLMConfig(
        backend="openai",
        model="gpt-4",
        translator=TranslatorConfig(
            enabled=True,
            target_language="spanish",
            font_name="Arial"
        )
    )

Subtitle Rendering
~~~~~~~~~~~~~~~~~

**Burned Subtitles**

.. code-block:: python

    subtitles_config = SubtitlesConfig(
        enabled=True,
        mode="burn",
        font_size=24,
        box_opacity=0.8
    )

**Soft Subtitles**

.. code-block:: python

    subtitles_config = SubtitlesConfig(
        enabled=True,
        mode="soft"
    )

Audio Processing
~~~~~~~~~~~~~~~

**With Vocal Separation**

.. code-block:: python

    audio_config = AudioConfig(
        separation=VocalsSeparationConfig(enabled=True)
    )

API Keys
~~~~~~~~

Configure API keys in your environment:

.. code-block:: bash

    export GROQ_API_KEY="your_groq_key"
    export OPENAI_API_KEY="your_openai_key"
    export OPENROUTER_API_KEY="your_openrouter_key"
    export ASSEMBLYAI_API_KEY="your_assemblyai_key"

Or use the API configuration model:

.. code-block:: python

    api_config = APIConfig(
        groq_api_key="your_groq_key",
        openai_api_key="your_openai_key",
        openrouter_api_key="your_openrouter_key",
        assemblyai_api_key="your_assemblyai_key"
    )

Complete Example
~~~~~~~~~~~~~~~

.. code-block:: python

    complete_config = ProcessingConfig(
        video=VideoConfig(input_language="en"),
        audio=AudioConfig(
            separation=VocalsSeparationConfig(enabled=True)
        ),
        asr=ASRConfig(
            backend="local_whisper",
            whisper_model="large-v3"
        ),
        llm=LLMConfig(
            backend="openrouter",
            model="google/gemini-2.0-flash-001",
            enhancer=EnhancerConfig(enabled=True),
            translator=TranslatorConfig(
                enabled=True,
                target_language="spanish"
            )
        ),
        subtitles=SubtitlesConfig(
            enabled=True,
            mode="burn",
            font_size=26,
            box_opacity=0.9
        )
    )