const sharp = require("sharp");

async function preprocess(imageBuffer, modelWidth, modelHeight) {
  const metadata = await sharp(imageBuffer).metadata();
  const origWidth = metadata.width;
  const origHeight = metadata.height;

  const image = sharp(imageBuffer).removeAlpha().resize(modelWidth, modelHeight, {
    fit: "contain",
    background: { r: 0, g: 0, b: 0 },
  });

  const { data, info } = await image.raw().toBuffer({ resolveWithObject: true });

  const floatData = new Float32Array(data.length);
  for (let i = 0; i < data.length; i++) {
    floatData[i] = data[i] / 255.0;
  }

  const chw = new Float32Array(info.width * info.height * 3);
  for (let c = 0; c < 3; c++) {
    for (let y = 0; y < info.height; y++) {
      for (let x = 0; x < info.width; x++) {
        const idxHWC = (y * info.width + x) * 3 + c;
        const idxCHW = c * info.width * info.height + y * info.width + x;
        chw[idxCHW] = floatData[idxHWC];
      }
    }
  }

  const xRatio = info.width / origWidth;
  const yRatio = info.height / origHeight;

  return { tensorData: chw, xRatio, yRatio, width: info.width, height: info.height };
}

module.exports = { preprocess };