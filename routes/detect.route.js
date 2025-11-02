const express = require("express");
const router = express.Router();
const sharp = require("sharp");
const path = require("path");
const fsp = require("fs").promises;
const { existsSync } = require("fs");
const crypto = require("crypto");
const { preprocess } = require("../utils/preprocess");
const { detect } = require("../utils/detect");

/**
 * POST /detect
 * Detects NSFW content in an image from a URL
 */
router.post("/", async (req, res) => {
    try {
        const { sessions, INPUT_SHAPES, proxyAgent } = req.app.locals;

        if (!sessions.model320 || !sessions.model640 || !sessions.nms) {
            return res.status(503).json({ error: "Models are still loading, try again later." });
        }

        const { url } = req.body;
        if (!url) return res.status(400).json({ error: "No URL provided" });

        // Fetch with proxy if configured
        const fetchOptions = proxyAgent ? { agent: proxyAgent } : {};
        const response = await fetch(url, fetchOptions);
        if (!response.ok) return res.status(400).json({ error: "Failed to fetch file" });

        const buffer = Buffer.from(await response.arrayBuffer());

        // --- Compute MD5 hash ---
        const hash = crypto.createHash("md5").update(buffer).digest("hex");

        // --- Paths ---
        const cacheDir = path.join(__dirname, "..", "cache");
        await fsp.mkdir(cacheDir, { recursive: true });

        const resultPath = path.join(cacheDir, `${hash}.json`);

        // --- Cached result ---
        if (existsSync(resultPath)) {
            const existingData = JSON.parse(await fsp.readFile(resultPath, "utf8"));
            console.log(`♻️ Using cached detection result for ${hash}`);
            return res.status(200).json(existingData);
        }

        // --- Get image dimensions ---
        const metadata = await sharp(buffer).metadata();
        const { width, height } = metadata;
        console.log(`📏 Image size: ${width}x${height}`);

        // --- Select model ---
        const use640 = width > 320 || height > 320;
        const model = use640 ? sessions.model640 : sessions.model320;
        const inputShape = use640 ? INPUT_SHAPES.model640 : INPUT_SHAPES.model320;
        const modelName = use640 ? "640m" : "320n";
        console.log(`🧠 Using ${modelName} model`);

        // --- Preprocess and detect ---
        const { tensorData, xRatio, yRatio } = await preprocess(buffer, inputShape[2], inputShape[3]);

        const result = await detect(tensorData, model, sessions.nms, {
            inputShape,
            topk: parseInt(process.env.TOPK),
            iouThreshold: parseFloat(process.env.IOU_THRESHOLD),
            scoreThreshold: parseFloat(process.env.SCORE_THRESHOLD),
            xRatio,
            yRatio,
            adultWeight: parseFloat(process.env.ADULT_WEIGHT),
        });

        const outputData = { type: "image", hash, model: modelName, ...result };
        await fsp.writeFile(resultPath, JSON.stringify(outputData, null, 2));

        console.log(`✅ Saved result: ${hash}`);
        res.status(200).json(outputData);

    } catch (err) {
        console.error(err);
        res.status(500).json({ error: "Detection failed", details: err.message });
    }
});

module.exports = router;
