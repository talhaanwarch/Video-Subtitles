Installation
============

Requirements
------------

* Python 3.8 or higher
* FFmpeg (for audio/video processing)
* CUDA-compatible GPU (optional, for local Whisper acceleration)

System Dependencies
------------------

Ubuntu/Debian:

.. code-block:: bash

    sudo apt update
    sudo apt install python3 python3-pip ffmpeg

macOS:

.. code-block:: bash

    brew install python ffmpeg

Windows:

1. Install Python from https://python.org
2. Install FFmpeg from https://ffmpeg.org
3. Add FFmpeg to your system PATH

Python Dependencies
------------------

Install the required Python packages:

.. code-block:: bash

    pip install fastapi uvicorn pydantic requests python-dotenv
    pip install torch torchvision torchaudio  # For local Whisper
    pip install openai-whisper  # For local Whisper models
    pip install spleeter  # For audio separation (optional)

Environment Setup
----------------

Create a `.env` file in your project root:

.. code-block:: bash

    NODE_API_URL=http://localhost:4000
    TEMP_DIR=/tmp/subtitle_processing
    
    # API Keys (optional, based on your configuration)
    GROQ_API_KEY=your_groq_key_here
    OPENAI_API_KEY=your_openai_key_here
    OPENROUTER_API_KEY=your_openrouter_key_here
    ASSEMBLYAI_API_KEY=your_assemblyai_key_here

Running the Application
----------------------

Start the FastAPI server:

.. code-block:: bash

    cd app
    python main.py

Or using uvicorn directly:

.. code-block:: bash

    cd app
    uvicorn main:app --host 0.0.0.0 --port 8000 --reload

The API will be available at `http://localhost:8000`

Docker Setup (Optional)
-----------------------

If you have a Dockerfile, you can run the application in a container:

.. code-block:: bash

    docker build -t video-subtitles-ai .
    docker run -p 8000:8000 video-subtitles-ai