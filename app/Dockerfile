FROM python:3.12-slim

# Set working directory
WORKDIR /app

# Install system dependencies
RUN apt-get update && apt-get install -y \
    ffmpeg \
    fontconfig \
    wget \
    git \
    unzip \
    && mkdir -p /usr/share/fonts/truetype/custom \
    && rm -rf /var/lib/apt/lists/*

# Copy requirements first for better caching
COPY requirements.txt .

# Install Python dependencies
RUN pip install --no-cache-dir -r requirements.txt
RUN pip install git+https://github.com/toon-format/toon-python.git

# Copy fonts directory and font download script
COPY fonts/ /app/fonts/
COPY scripts/download_fonts.sh /tmp/download_fonts.sh
RUN chmod +x /tmp/download_fonts.sh && /tmp/download_fonts.sh

# Copy application code
COPY . .

# Update font cache
RUN fc-cache -fv

# Verify font installation
RUN fc-list | grep -i "jameel.*noori.*nastaleeq" || echo "Font verification: Jameel Noori Nastaleeq font should be available"
RUN fc-list | grep -i "mangal" || echo "Font verification: Mangal font should be available"
RUN fc-list | grep -i "noto" | head -5 || echo "Noto fonts verification: Noto fonts should be available"

# Create temp directory
RUN mkdir -p /tmp/subtitle_processing

# Expose port
EXPOSE 8000

# Run the application
CMD ["python", "main.py"]

# CMD ["python", "-u", "handler.py"] 
