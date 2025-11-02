const ort = require("onnxruntime-node");
const labelsJson = require("./labels.json");

// Flatten labels and track category
const labels = {};
const labelCategories = {};

for (const [category, map] of Object.entries(labelsJson)) {
  for (const [key, value] of Object.entries(map)) {
    const index = parseInt(key);
    labels[index] = value;
    labelCategories[index] = category;
  }
}

/**
 * Run YOLOv8 detection
 */
async function detect(tensorData, session, nmsSession, options) {
  const {
    inputShape,
    topk,
    iouThreshold,
    scoreThreshold,
    xRatio,
    yRatio,
    adultWeight,
  } = options;

  const tensor = new ort.Tensor("float32", tensorData, inputShape);
  const config = new ort.Tensor("float32", new Float32Array([topk, iouThreshold, scoreThreshold]));

  const output = await session.run({ images: tensor });
  const output0 = output[Object.keys(output)[0]];

  let selected = output0;
  if (nmsSession) {
    const nmsOutput = await nmsSession.run({ detection: output0, config });
    selected = nmsOutput[Object.keys(nmsOutput)[0]];
  }

  const boxes = [];
  let questionableSum = 0;
  let adultSum = 0;

  for (let idx = 0; idx < selected.dims[1]; idx++) {
    const data = selected.data.slice(idx * selected.dims[2], (idx + 1) * selected.dims[2]);
    const box = data.slice(0, 4);
    const scores = data.slice(4);
    const score = Math.max(...scores);
    if (score < scoreThreshold) continue;

    const labelIndex = scores.indexOf(score);
    const label = labels[labelIndex] || `UNKNOWN(${labelIndex})`;
    const category = labelCategories[labelIndex] || "UNKNOWN";

    const [x, y, w, h] = [
      (box[0] - 0.5 * box[2]) / xRatio,
      (box[1] - 0.5 * box[3]) / yRatio,
      box[2] / xRatio,
      box[3] / yRatio,
    ];

    boxes.push({ label, category, probability: score, bounding: [x, y, w, h] });

    if (category === "QUESTIONABLE") questionableSum += score;
    else if (category === "ADULT") adultSum += score * adultWeight;
  }

  let confidence = { QUESTIONABLE: 0, ADULT: 0 };

  const total = 1 + questionableSum + adultSum;
  if (total > 0) {
    confidence.SAFE = 1 / total;
    confidence.QUESTIONABLE = questionableSum / total;
    confidence.ADULT = adultSum / total;
  }

  return { confidence, boxes };
}

module.exports = { detect };
