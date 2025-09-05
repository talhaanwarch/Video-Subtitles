Video Rendering
===============

Main Renderer
-------------

.. automodule:: core.renderer.main
   :members:
   :undoc-members:
   :show-inheritance:

Rendering Utilities
-------------------

.. automodule:: core.renderer.utils
   :members:
   :undoc-members:
   :show-inheritance:

Burned Subtitles
----------------

.. automodule:: core.renderer.burn
   :members:
   :undoc-members:
   :show-inheritance:

Soft Subtitles
--------------

.. automodule:: core.renderer.soft
   :members:
   :undoc-members:
   :show-inheritance:

Font Management
---------------

Font Configuration
~~~~~~~~~~~~~~~~~

.. automodule:: core.renderer.fonts.config
   :members:
   :undoc-members:
   :show-inheritance:

Font Validation
~~~~~~~~~~~~~~~

.. automodule:: core.renderer.fonts.validator
   :members:
   :undoc-members:
   :show-inheritance:

Rendering Options
----------------

The rendering system supports multiple output formats:

* **Burned Subtitles**: Permanently embedded subtitles in video
* **Soft Subtitles**: Separate subtitle track that can be toggled
* **Custom Styling**: Font selection, size, color, and positioning
* **Multi-language Fonts**: Automatic font selection for different languages

Features
--------

* **FFmpeg Integration**: Professional video processing capabilities
* **Font Auto-detection**: Automatic font selection based on target language
* **Style Customization**: Full control over subtitle appearance
* **Quality Preservation**: Maintains video quality during processing
* **Format Support**: Support for various video and subtitle formats