# Create docker image
docker build -f Dockerfile.gpu -t pyautovidifygpu .


docker run -d --name pyautovidify-container \
  --gpus all \
  --add-host=host.docker.internal:host-gateway \
  -e "NODE_API_URL=http://host.docker.internal:4000" \
  -e "OPENROUTER_API_KEY=a1b2c3d4e5f6" \
  -e "INTERNAL_API_KEY=a1b2c3d4e5f6" \
  -p 8000:8000 \
  pyautovidify:v1

Breakdown of the command:

-d: Runs the container in detached mode (in the background).

--name my-app-container: Assigns a memorable name to your running container.

--add-host=host.docker.internal:host-gateway: Maps host.docker.internal to the host machine's IP address for container-to-host communication.

-e "VAR=value": Sets the environment variable VAR to value inside the container.

-p 8080:5000: Publishes or maps port 8080 on your host machine to port 5000 inside the container.

my-runpod-image:1.0: The name and tag of the image you want to run.

Another way. This will automatically pick .env

docker run -d --name pyautovidify-container \
  --gpus all \
  --add-host=host.docker.internal:host-gateway \
  --env-file .env \
  -p 8000:8000 \
  pyautovidify:v4

WE need to change NODE_API_URL=http://host.docker.internal:4000

# Push Docker Image to Docker Hub


## Step 1: Login to Docker Hub
```bash
docker login
```
Enter your Docker Hub username and password when prompted.

## Step 2: Tag Your Image for Docker Hub
Replace `yourusername` with your actual Docker Hub username:
```bash
docker tag pyautovidifygpu:latest talhaanwar/pyautovidify:latest
```

## Step 3: Push to Docker Hub
```bash
docker push talhaanwar/pyautovidify:latest
```

