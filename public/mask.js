// One local U²-Net session per Closet Sprint. Only a thumbnail enters the model.
import { env, InferenceSession, Tensor } from "/ort/ort.wasm.bundle.min.mjs";

env.wasm.numThreads = 1;
env.wasm.wasmPaths = new URL("/ort/", self.location.href).href;
let session;
const side = 320,
  area = side * side;
const means = [0.485, 0.456, 0.406],
  deviations = [0.229, 0.224, 0.225];

self.onmessage = async ({ data }) => {
  try {
    session ??= await InferenceSession.create("/u2netp.onnx", {
      executionProviders: ["wasm"],
    });
    const pixels = new Uint8ClampedArray(data);
    const input = new Float32Array(3 * area);
    let peak = 1;
    for (let i = 0; i < area; i++)
      peak = Math.max(
        peak,
        pixels[i * 4],
        pixels[i * 4 + 1],
        pixels[i * 4 + 2],
      );
    for (let channel = 0; channel < 3; channel++) {
      for (let i = 0; i < area; i++) {
        input[channel * area + i] =
          (pixels[i * 4 + channel] / peak - means[channel]) /
          deviations[channel];
      }
    }
    const output = session.outputNames[0];
    const result = await session.run(
      {
        [session.inputNames[0]]: new Tensor("float32", input, [
          1,
          3,
          side,
          side,
        ]),
      },
      [output],
    );
    const scores = result[output].data;
    const mask = new Uint8ClampedArray(area * 4);
    let kept = 0,
      border = 0,
      uncertain = 0;
    for (let i = 0; i < area; i++) {
      const score = scores[i];
      if (score > 0.5) {
        kept++;
        if (
          i < side ||
          i >= area - side ||
          i % side === 0 ||
          i % side === side - 1
        )
          border++;
      }
      if (score > 0.2 && score < 0.8) uncertain++;
      // Keep solid fabric opaque and blend only at the boundary.
      const t = Math.max(0, Math.min(1, (score - 0.16) / 0.64));
      mask[4 * i + 3] = 255 * t * t * (3 - 2 * t);
    }
    const issues = [];
    if (border > 12) issues.push("Check edges");
    if (uncertain > area * 0.09) issues.push("Check fine details");
    if (kept < area * 0.012 || kept > area * 0.97)
      throw Error("No distinct foreground");
    self.postMessage({ mask: mask.buffer, issues }, [mask.buffer]);
  } catch {
    self.postMessage({
      issues: ["Automatic cutout unavailable. Original kept for review."],
    });
  }
};
