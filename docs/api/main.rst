Main API Module
===============

.. automodule:: main
   :members:
   :undoc-members:
   :show-inheritance:

FastAPI Application
------------------

The main module contains the FastAPI application with health check and video processing endpoints.

Key Components
--------------

* **FastAPI App**: Main application instance with lifespan management
* **Health Endpoints**: Status and health check endpoints
* **Video Processing**: Background video processing endpoint
* **Service Integration**: Integration with callback and artifact services

Endpoints
---------

.. autofunction:: main.root
.. autofunction:: main.health_check
.. autofunction:: main.process_video

Lifespan Management
------------------

.. autofunction:: main.lifespan