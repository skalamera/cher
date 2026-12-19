onmessage = ({ data: { pixels, w, h } }) => {
  const a = new Uint8ClampedArray(pixels),
    n = w * h,
    seen = new Uint8Array(n),
    q = new Uint32Array(n);
  const corners = [0, w - 1, n - w, n - 1].map((i) =>
    a.slice(i * 4, i * 4 + 3),
  );
  const dist = (i, c) =>
    Math.abs(a[i] - c[0]) +
    Math.abs(a[i + 1] - c[1]) +
    Math.abs(a[i + 2] - c[2]);
  let end = 0,
    head = 0,
    edge = 0,
    light = 0,
    sharp = 0;
  function add(k) {
    if (seen[k]) return;
    seen[k] = 1;
    const i = k * 4;
    if (corners.some((c) => dist(i, c) < 85)) q[end++] = k;
  }
  for (let i = 0; i < n; i += 12) {
    light += a[4 * i + 1];
    if (i > w) sharp += Math.abs(a[4 * i + 1] - a[4 * (i - w) + 1]);
  }
  for (let x = 0; x < w; x++) {
    add(x);
    add(n - w + x);
  }
  for (let y = 0; y < h; y++) {
    add(y * w);
    add((y + 1) * w - 1);
  }
  edge = 1 - end / (2 * (w + h));
  while (head < end) {
    let i = q[head++];
    a[i * 4 + 3] = 0;
    if (i % w) add(i - 1);
    if (i % w < w - 1) add(i + 1);
    if (i >= w) add(i - w);
    if (i < n - w) add(i + w);
  }
  const issues = [
    edge > 0.08 && "Check edges",
    end / n < 0.18 && "Busy background",
    end / n > 0.93 && "Missing detail",
    (light * 12) / n < 65 && "Low light",
    (sharp * 12) / n < 1.3 && "Check focus",
    Math.min(w, h) < 500 && "Low resolution",
  ].filter(Boolean);
  postMessage({ pixels: a.buffer, issues }, [a.buffer]);
};
