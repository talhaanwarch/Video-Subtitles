FROM python:3.12-slim

# Set working directory
WORKDIR /app

# Install system dependencies
RUN apt-get update && apt-get install -y \
    ffmpeg \
    fontconfig \
    && mkdir -p /usr/share/fonts/truetype/custom \
    fontconfig \
    && mkdir -p /usr/share/fonts/truetype/custom \
    && rm -rf /var/lib/apt/lists/*

# Copy requirements first for better caching
COPY requirements.txt .

# Install Python dependencies
RUN pip install --no-cache-dir -r requirements.txt

# Copy fonts directory and then install the specific font
COPY fonts/ /tmp/fonts/
RUN cp "/tmp/fonts/Jameel Noori Nastaleeq Regular.ttf" /usr/share/fonts/truetype/custom/ && rm -rf /tmp/fonts

# Copy application code
COPY . .

# Update font cache
RUN fc-cache -fv

# Verify font installation
RUN fc-list | grep -i "jameel.*noori.*nastaleeq" || echo "Font verification: Jameel Noori Nastaleeq font should be available"

# Create temp directory
RUN mkdir -p /tmp/subtitle_processing

# Expose port
EXPOSE 8000

# Run the RunPod handler
#CMD ["python", "main.py"] # for direct run
CMD ["python", "-u", "handler.py"] 
# for runpod