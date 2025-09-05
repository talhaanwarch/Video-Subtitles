Deployment
==========

Production Deployment
--------------------

Server Requirements
~~~~~~~~~~~~~~~~~~

* **CPU**: Multi-core processor (8+ cores recommended)
* **RAM**: 16GB+ (32GB recommended for large videos)
* **Storage**: Fast SSD with sufficient space for temporary files
* **GPU**: CUDA-compatible GPU (optional, for local Whisper acceleration)
* **Network**: Stable internet connection for API calls and video downloads

Environment Setup
~~~~~~~~~~~~~~~~

1. **Create production environment file**:

.. code-block:: bash

    # .env.production
    NODE_API_URL=https://your-node-api.com
    TEMP_DIR=/opt/video-subtitles/temp
    PYTHON_ENV=production
    
    # API Keys
    GROQ_API_KEY=your_production_groq_key
    OPENAI_API_KEY=your_production_openai_key
    OPENROUTER_API_KEY=your_production_openrouter_key
    ASSEMBLYAI_API_KEY=your_production_assemblyai_key

2. **Install production dependencies**:

.. code-block:: bash

    pip install -r requirements.txt
    pip install gunicorn

3. **Run with Gunicorn**:

.. code-block:: bash

    cd app
    gunicorn main:app -w 4 -k uvicorn.workers.UvicornWorker -b 0.0.0.0:8000

Docker Deployment
~~~~~~~~~~~~~~~~

1. **Create Dockerfile**:

.. code-block:: dockerfile

    FROM python:3.11-slim
    
    # Install system dependencies
    RUN apt-get update && apt-get install -y \
        ffmpeg \
        && rm -rf /var/lib/apt/lists/*
    
    WORKDIR /app
    
    # Copy requirements and install Python dependencies
    COPY requirements.txt .
    RUN pip install --no-cache-dir -r requirements.txt
    
    # Copy application code
    COPY app/ .
    
    # Create temp directory
    RUN mkdir -p /tmp/subtitle_processing
    
    EXPOSE 8000
    
    CMD ["gunicorn", "main:app", "-w", "4", "-k", "uvicorn.workers.UvicornWorker", "-b", "0.0.0.0:8000"]

2. **Build and run container**:

.. code-block:: bash

    docker build -t video-subtitles-ai .
    docker run -d -p 8000:8000 --env-file .env.production video-subtitles-ai

Kubernetes Deployment
~~~~~~~~~~~~~~~~~~~~

1. **Create deployment manifest**:

.. code-block:: yaml

    apiVersion: apps/v1
    kind: Deployment
    metadata:
      name: video-subtitles-ai
    spec:
      replicas: 3
      selector:
        matchLabels:
          app: video-subtitles-ai
      template:
        metadata:
          labels:
            app: video-subtitles-ai
        spec:
          containers:
          - name: video-subtitles-ai
            image: your-registry/video-subtitles-ai:latest
            ports:
            - containerPort: 8000
            env:
            - name: NODE_API_URL
              value: "https://your-node-api.com"
            resources:
              requests:
                memory: "2Gi"
                cpu: "1000m"
              limits:
                memory: "8Gi"
                cpu: "4000m"

Load Balancing
~~~~~~~~~~~~~

Use a reverse proxy like Nginx for load balancing:

.. code-block:: nginx

    upstream video_subtitles_backend {
        server 127.0.0.1:8000;
        server 127.0.0.1:8001;
        server 127.0.0.1:8002;
    }
    
    server {
        listen 80;
        server_name your-domain.com;
        
        location / {
            proxy_pass http://video_subtitles_backend;
            proxy_set_header Host $host;
            proxy_set_header X-Real-IP $remote_addr;
            proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
            proxy_timeout 300s;
        }
    }

Monitoring and Logging
~~~~~~~~~~~~~~~~~~~~~

1. **Application Logging**:

.. code-block:: python

    import logging
    
    logging.basicConfig(
        level=logging.INFO,
        format='%(asctime)s - %(name)s - %(levelname)s - %(message)s',
        handlers=[
            logging.FileHandler('/var/log/video-subtitles/app.log'),
            logging.StreamHandler()
        ]
    )

2. **Health Check Endpoint**:

The application includes a `/health` endpoint for monitoring tools.

3. **Metrics Collection**:

Consider integrating with monitoring tools like Prometheus:

.. code-block:: bash

    pip install prometheus-fastapi-instrumentator

Scaling Considerations
~~~~~~~~~~~~~~~~~~~~

* **Horizontal Scaling**: Deploy multiple instances behind a load balancer
* **Vertical Scaling**: Increase CPU/RAM for processing-intensive tasks
* **Queue System**: Implement a job queue (Redis/RabbitMQ) for better task management
* **Caching**: Use Redis for caching frequently accessed data
* **Storage**: Use distributed storage for artifacts (S3, GCS, etc.)

Security
~~~~~~~

* **API Keys**: Store securely in environment variables or secret management systems
* **HTTPS**: Use SSL/TLS certificates for encrypted communication
* **Rate Limiting**: Implement rate limiting to prevent abuse
* **Input Validation**: Ensure all inputs are properly validated
* **Network Security**: Use firewalls and VPNs for secure communication