# NSFW Detection API

A self-hosted NSFW (Not Safe For Work) content detection API powered by ONNX Runtime and YOLOv8 models. This service analyzes images from URLs and provides detailed detection results with confidence scores.

## Table of Contents

- [NSFW Detection API](#nsfw-detection-api)
  - [Table of Contents](#table-of-contents)
  - [Features](#features)
  - [Prerequisites](#prerequisites)
    - [Docker (Recommended)](#docker-recommended)
    - [Manual Installation](#manual-installation)
  - [Installation](#installation)
    - [Option 1: Docker (Zero Setup - Recommended)](#option-1-docker-zero-setup---recommended)
    - [Option 2: Manual Installation](#option-2-manual-installation)
  - [Usage](#usage)
    - [Start the server:](#start-the-server)
    - [API Endpoints](#api-endpoints)
      - [`GET /` - Service Status](#get----service-status)
      - [`POST /detect` - Analyze Image](#post-detect---analyze-image)
    - [Example Request](#example-request)
  - [Configuration](#configuration)
    - [Environment Variables](#environment-variables)
    - [Model Selection](#model-selection)
  - [Project Structure](#project-structure)
  - [Caching](#caching)
  - [Development](#development)
    - [Running in Development](#running-in-development)
  - [Deployment](#deployment)
    - [Docker Deployment (Recommended)](#docker-deployment-recommended)
    - [Manual Deployment](#manual-deployment)
  - [Credits](#credits)
  - [Troubleshooting](#troubleshooting)
    - [Models not loading](#models-not-loading)
    - [Authentication errors](#authentication-errors)
    - [Proxy issues](#proxy-issues)
  - [Contributing](#contributing)
  - [Support](#support)

## Features

- 🔒 **Optional API Key Authentication** - Secure your endpoint with custom API keys (optional)
- 🎯 **Dual Model Support** - Automatically selects between 320n (fast) and 640m (accurate) models based on image size
- 💾 **Result Caching** - MD5-based caching prevents redundant processing
- 🌐 **Proxy Support** - Built-in HTTP proxy configuration for restricted networks
- ⚡ **High Performance** - Powered by ONNX Runtime for fast inference
- 📊 **Detailed Detection** - Returns bounding boxes, confidence scores, and classification results

## Prerequisites

### Docker (Recommended)
- Docker and Docker Compose

### Manual Installation
- Node.js 18.x or higher
- pnpm (recommended) or npm

## Installation

### Option 1: Docker (Zero Setup - Recommended)

The easiest way to run the API is using Docker. Everything is handled automatically including pnpm installation, model downloads, and dependency setup.

1. Clone the repository:
```bash
git clone https://github.com/puv/nsfw-api.git
cd nsfw-api
```

2. Run with Docker Compose:
```bash
docker-compose up -d
```

That's it! The API will be available at `http://localhost:3000`.

To view logs:
```bash
docker-compose logs -f
```

To stop the service:
```bash
docker-compose down
```

**Configure via docker-compose.yml:**
Edit `docker-compose.yml` to set environment variables like `API_KEY`, `PORT`, etc.

**Or run with Docker directly:**
```bash
docker build -t nsfw-api .
docker run -p 3000:3000 nsfw-api
```

### Option 2: Manual Installation

1. Clone the repository:
```bash
git clone https://github.com/puv/nsfw-api.git
cd nsfw-api
```

2. Install dependencies:
```bash
pnpm install
# or
npm install
```

3. Download the ONNX model files from [NudeNet](https://github.com/notAI-tech/NudeNet/):
```bash
# Create models directory
mkdir -p models

# Download the model files
cd models

# Download using wget
wget https://github.com/notAI-tech/NudeNet/releases/download/v3.4-weights/320n.onnx
wget https://github.com/notAI-tech/NudeNet/releases/download/v3.4-weights/640m.onnx
wget https://nudenet.notai.tech/model/nms-yolov8.onnx -O nms.onnx

# Or using curl
curl -L -O https://github.com/notAI-tech/NudeNet/releases/download/v3.4-weights/320n.onnx
curl -L -O https://github.com/notAI-tech/NudeNet/releases/download/v3.4-weights/640m.onnx
curl -L -o nms.onnx https://nudenet.notai.tech/model/nms-yolov8.onnx

cd ..
```

**Note:** Model files are not included in this repository due to their size (~112 MB total). The download URLs and configuration are specified in [`config.json`](config.json).

4. Copy the example environment file and configure it:
```bash
cp .env.example .env
```

5. (Optional) Generate a secure API key for authentication:
```bash
openssl rand -hex 32
```

6. Edit `.env` and set your configuration:
```env
PORT=3000
API_KEY=your-generated-api-key-here  # Optional - leave empty or omit to disable authentication
TOPK=100
IOU_THRESHOLD=0.5
SCORE_THRESHOLD=0.3
ADULT_WEIGHT=2.5
HTTP_PROXY=  # Optional
```

**Note:** If `API_KEY` is not set or left empty, the `/detect` endpoint will be publicly accessible without authentication.

## Usage

### Start the server:
```bash
pnpm start
# or
npm start
```

The API will be available at `http://localhost:3000` (or your configured PORT).

### API Endpoints

#### `GET /` - Service Status
Check if the service is running and models are loaded.

**Response:**
```json
{
  "service": "NSFW Detection API",
  "status": "ready",
  "models": {
    "model320": true,
    "model640": true,
    "nms": true
  },
  "uptime": "120s",
  "endpoints": {
    "status": "GET /",
    "detect": "POST /detect { url }"
  }
}
```

#### `POST /detect` - Analyze Image
Analyze an image from a URL for NSFW content.

**Headers (only required if API_KEY is set):**
```
Authorization: Bearer your-api-key
```

**Request Body:**
```json
{
  "url": "https://example.com/image.jpg"
}
```

**Response:**
```json
{
  "type": "image",
  "hash": "abc123def456",
  "model": "320n",
  "confidence": {
    "SAFE": 0.85,
    "QUESTIONABLE": 0.12,
    "ADULT": 0.03
  },
  "boxes": [
    {
      "label": "FACE_FEMALE",
      "category": "SAFE",
      "probability": 0.92,
      "bounding": [100, 50, 120, 150]
    }
  ]
}
```

**Response Fields:**
- `type` - Content type (always "image")
- `hash` - MD5 hash of the image
- `model` - Model used for detection ("320n" or "640m")
- `confidence` - Overall confidence scores for each category
  - `SAFE` - Safe content score (0-1)
  - `QUESTIONABLE` - Questionable/suggestive content score (0-1)
  - `ADULT` - Adult/NSFW content score (0-1)
- `boxes` - Array of detected objects with bounding boxes
  - `label` - Detected object label
  - `category` - Category of the detection (SAFE/QUESTIONABLE/ADULT)
  - `probability` - Detection confidence (0-1)
  - `bounding` - Bounding box coordinates [x, y, width, height]

### Example Request

Using curl:
```bash
curl -X POST http://localhost:3000/detect \
  -H "Authorization: Bearer your-api-key" \
  -H "Content-Type: application/json" \
  -d '{"url": "https://example.com/image.jpg"}'
```

Using JavaScript:
```javascript
const response = await fetch('http://localhost:3000/detect', {
  method: 'POST',
  headers: {
    'Authorization': 'Bearer your-api-key',
    'Content-Type': 'application/json'
  },
  body: JSON.stringify({
    url: 'https://example.com/image.jpg'
  })
});

const result = await response.json();
console.log(result);
```

## Configuration

### Environment Variables

| Variable          | Required | Default | Description                                                 |
| ----------------- | -------- | ------- | ----------------------------------------------------------- |
| `PORT`            | Yes      | 3000    | Port number for the API server                              |
| `API_KEY`         | No       | -       | API key for authentication (if not set, endpoint is public) |
| `TOPK`            | Yes      | 100     | Maximum number of detections to process                     |
| `IOU_THRESHOLD`   | Yes      | 0.5     | Intersection over Union threshold for NMS (0-1)             |
| `SCORE_THRESHOLD` | Yes      | 0.3     | Minimum confidence score for detections (0-1)               |
| `ADULT_WEIGHT`    | Yes      | 2.5     | Score multiplier for adult content categories               |
| `HTTP_PROXY`      | No       | -       | HTTP proxy URL (format: `http://host:port`)                 |

### Model Selection

The API automatically selects the appropriate model based on image dimensions:
- **320n model**: Used for images ≤ 320x320 pixels (faster)
- **640m model**: Used for images > 320x320 pixels (more accurate)

## Project Structure

```
nsfw-api/
├── index.js            # Main server and API endpoints
├── package.json        # Dependencies and scripts
├── .env                # Environment configuration (not in git)
├── .env.example        # Example environment configuration
├── .gitignore          # Git ignore rules
├── LICENSE             # MIT License
├── models/             # ONNX model files
│   ├── 320n.onnx       # YOLOv8 nano model (320x320)
│   ├── 640m.onnx       # YOLOv8 medium model (640x640)
│   └── nms.onnx        # Non-Maximum Suppression model
├── utils/              # Utility modules
│   ├── detect.js       # Detection logic
│   ├── preprocess.js   # Image preprocessing
│   └── labels.json     # Category labels
└── scan/               # Cached detection JSON files
```

## Caching

Detection results are cached based on MD5 hash of the input image. Cached results are stored in `scan/` directory and are automatically reused for identical images, improving performance and reducing redundant processing.

## Development

### Running in Development
```bash
pnpm start
```

## Deployment

### Docker Deployment (Recommended)

The easiest way to deploy is using Docker:

```bash
# Build the image
docker build -t nsfw-api .

# Run the container
docker run -d \
  --name nsfw-api \
  -p 3000:3000 \
  -e API_KEY=your-secure-key \
  -v $(pwd)/cache:/app/cache \
  --restart unless-stopped \
  nsfw-api
```

Or use Docker Compose for persistent configuration:

```bash
# Edit docker-compose.yml with your settings
docker-compose up -d
```

### Manual Deployment

1. Ensure Node.js 18+ is installed on the server
2. Clone repository and install dependencies
3. Download model files (see Installation step 3)
4. Configure `.env` file with production settings
5. Use a process manager like PM2:
```bash
npm install -g pm2
pm2 start index.js --name nsfw-api
pm2 save
pm2 startup
```

## Credits

This project uses ONNX models derived from [NudeNet](https://github.com/notAI-tech/NudeNet/) by notAI-tech. NudeNet is a neural network-based nudity detection library that provides the foundation for the detection capabilities in this API.

## Troubleshooting

### Models not loading
- Verify model files exist in `models/` directory
- Check file permissions
- Ensure sufficient memory (models require ~500MB RAM)

### Authentication errors
- Verify API key is set in `.env`
- Check header format: `Authorization: Bearer <key>`
- Ensure no extra whitespace in API key

### Proxy issues
- Verify `HTTP_PROXY` format: `http://host:port`
- Test proxy connectivity outside the application
- Check proxy authentication if required

## Contributing

Contributions are welcome! Please:
1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Submit a pull request

## Support

For issues and questions, please open an issue on GitHub.
