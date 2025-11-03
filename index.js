require("dotenv").config();
const express = require("express");
const ort = require("onnxruntime-node");
const path = require("path");
const { HttpsProxyAgent } = require("https-proxy-agent");

const app = express();
app.use(express.json());

// --- Validate required environment variables ---
const requiredEnvVars = ['PORT', 'TOPK', 'IOU_THRESHOLD', 'SCORE_THRESHOLD', 'ADULT_WEIGHT'];
const missingEnvVars = requiredEnvVars.filter(varName => !process.env[varName]);

if (missingEnvVars.length > 0) {
	console.error(`❌ Missing required environment variables: ${missingEnvVars.join(', ')}`);
	console.error('Please check your .env file and ensure all required variables are set.');
	process.exit(1);
}

// --- Check if API key is configured ---
const isApiKeyEnabled = !!process.env.API_KEY;
if (isApiKeyEnabled) {
	console.log('🔐 API key authentication enabled');
} else {
	console.log('⚠️  API key authentication disabled - endpoint is publicly accessible');
}

// --- API Key authentication middleware ---
const authenticateAPIKey = (req, res, next) => {
	// Skip authentication if API key is not configured
	if (!process.env.API_KEY) {
		return next();
	}

	const apiKey = req.headers['authorization']?.replace('Bearer ', '');

	if (!apiKey) {
		return res.status(401).json({ error: 'API key is required. Provide it via Authorization: Bearer <key>' });
	}

	if (apiKey !== process.env.API_KEY) {
		return res.status(403).json({ error: 'Invalid API key' });
	}

	next();
};

// --- Proxy configuration ---
const proxyAgent = process.env.HTTP_PROXY ? new HttpsProxyAgent(process.env.HTTP_PROXY) : null;
if (proxyAgent) {
	console.log(`🔒 Using HTTP proxy: ${process.env.HTTP_PROXY}`);
}

// --- Global model sessions ---
let sessions = {
	model320: null,
	model640: null,
	nms: null,
};

// --- Model input shapes ---
const INPUT_SHAPES = {
	model320: [1, 3, 320, 320],
	model640: [1, 3, 640, 640],
};

// --- Track startup time ---
const startTime = Date.now();

// --- Store app-wide data in app.locals ---
app.locals.sessions = sessions;
app.locals.INPUT_SHAPES = INPUT_SHAPES;
app.locals.proxyAgent = proxyAgent;
app.locals.startTime = startTime;

// --- Routes ---
const indexRouter = require("./routes/index.route");
const detectRouter = require("./routes/detect.route");

app.use("/", indexRouter);
app.use("/detect", authenticateAPIKey, detectRouter);

// --- Start server & preload models ---
const PORT = parseInt(process.env.PORT);
app.listen(PORT, async () => {
	console.log(`🚀 NSFW ONNX API running at http://localhost:${PORT}`);
	try {
		console.log("🔄 Loading YOLOv8 models...");

		sessions.model320 = await ort.InferenceSession.create(
			path.join(__dirname, "./models/320n.onnx"),
			{ intraOpNumThreads: 1, interOpNumThreads: 1 }
		);

		sessions.model640 = await ort.InferenceSession.create(
			path.join(__dirname, "./models/640m.onnx"),
			{ intraOpNumThreads: 1, interOpNumThreads: 1 }
		);

		sessions.nms = await ort.InferenceSession.create(
			path.join(__dirname, "./models/nms.onnx"),
			{ intraOpNumThreads: 1, interOpNumThreads: 1 }
		);

		console.log("✅ All models loaded successfully!");
	} catch (err) {
		console.error("❌ Failed to load one or more models:", err);
	}
});
