# Use Node.js LTS with Debian slim (onnxruntime-node requires glibc, not available in Alpine)
FROM node:18-slim

# Install required dependencies for native modules and model downloads
RUN apt-get update && apt-get install -y \
    python3 \
    make \
    g++ \
    wget \
    ca-certificates \
    && rm -rf /var/lib/apt/lists/*

# Install pnpm globally
RUN npm install -g pnpm

# Set working directory
WORKDIR /app

# Copy package files
COPY package.json pnpm-lock.yaml ./

# Install dependencies
RUN pnpm install --frozen-lockfile

# Copy application files
COPY . .

# Create cache directory
RUN mkdir -p cache

# Create models directory and download ONNX models
RUN mkdir -p models && \
    cd models && \
    echo "📥 Downloading YOLOv8 models..." && \
    wget -q --show-progress https://github.com/notAI-tech/NudeNet/releases/download/v3.4-weights/320n.onnx && \
    wget -q --show-progress https://github.com/notAI-tech/NudeNet/releases/download/v3.4-weights/640m.onnx && \
    wget -q --show-progress -O nms.onnx https://nudenet.notai.tech/model/nms-yolov8.onnx && \
    echo "✅ Models downloaded successfully" && \
    cd ..

EXPOSE 3000

# Set defaults
ENV PORT=3000 \
    TOPK=100 \
    IOU_THRESHOLD=0.5 \
    SCORE_THRESHOLD=0.3 \
    ADULT_WEIGHT=2.5 \
    NODE_ENV=production

CMD ["pnpm", "start"]
