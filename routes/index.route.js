const express = require("express");
const router = express.Router();

/**
 * GET /
 * Service status endpoint
 */
router.get("/", (req, res) => {
    const { sessions, startTime } = req.app.locals;
    const modelsLoaded = !!(sessions.model320 && sessions.model640 && sessions.nms);
    const uptime = Math.floor((Date.now() - startTime) / 1000);

    res.status(modelsLoaded ? 200 : 503).json({
        service: "NSFW Detection API",
        status: modelsLoaded ? "ready" : "loading",
        models: {
            model320: !!sessions.model320,
            model640: !!sessions.model640,
            nms: !!sessions.nms
        },
        uptime: `${uptime}s`,
        endpoints: {
            status: "GET /",
            detect: "POST /detect { url }"
        }
    });
});

module.exports = router;
