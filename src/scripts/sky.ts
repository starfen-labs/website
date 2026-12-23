import { isStill, onMotion } from "./motion";

// The aurora over the fen: a sky of slow curtains and stars that, below the horizon, eases into the
// page. One fragment shader, drawn at a fraction of the screen's size and scaled up.

const VERTEX = `
attribute vec2 a;
void main() { gl_Position = vec4(a, 0.0, 1.0); }
`;

const FRAGMENT = `
precision highp float;
uniform vec2 u_res;
uniform float u_time;
uniform float u_h;
uniform float u_px;
uniform float u_low;
uniform float u_day;

const vec3 GREEN = vec3(0.102, 1.0, 0.608);
const vec3 GLACIER = vec3(0.286, 0.918, 0.949);
const vec3 VIOLET = vec3(0.573, 0.514, 1.0);
const vec3 PINK = vec3(1.0, 0.498, 0.753);
const vec3 VOID = vec3(0.012, 0.016, 0.035);
const vec3 DUSK = vec3(0.094, 0.106, 0.176);
const vec3 DAY_LOW = vec3(0.933, 0.945, 0.984);
const vec3 DAY_TOP = vec3(0.79, 0.84, 0.97);
const vec3 DAY_GREEN = vec3(0.47, 0.97, 0.76);
const vec3 DAY_GLACIER = vec3(0.5, 0.9, 0.97);
const vec3 DAY_VIOLET = vec3(0.67, 0.62, 1.0);
const vec3 DAY_PINK = vec3(1.0, 0.66, 0.84);

float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash(i);
  float b = hash(i + vec2(1.0, 0.0));
  float c = hash(i + vec2(0.0, 1.0));
  float d = hash(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    v += a * noise(p);
    p = p * 2.03 + vec2(1.7, 9.2);
    a *= 0.5;
  }
  return v;
}

// The aurora's own light at x (across, in screen heights) and s (0 at the horizon, 1 at the top).
vec3 aurora(float x, float s, float t) {
  vec3 col = vec3(0.0);

  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    float drift = t * (0.03 + 0.012 * fi);
    // The curtain's lower edge, where it is brightest: a slow line that folds.
    float edge = (0.4 + 0.15 * fi) * u_low
      + 0.1 * sin(x * (0.8 + 0.3 * fi) + drift * 1.7 + fi * 2.3)
      + 0.05 * sin(x * (2.1 + 0.5 * fi) - drift * 1.2 + fi)
      + 0.09 * (fbm(vec2(x * 0.6 + drift * 0.7, fi * 4.1 + t * 0.01)) - 0.5);
    float d = s - edge;
    float body = smoothstep(-0.025, 0.004, d) * exp(-max(d, 0.0) * (3.4 + 1.2 * fi));
    float r = fbm(vec2(x * (10.0 + 4.0 * fi) + drift * 2.5 + fi * 7.0, d * 1.4 + t * 0.05));
    float rays = 0.18 + 2.1 * pow(r, 2.2);
    float presence = smoothstep(0.24, 0.62, fbm(vec2(x * 0.3 - t * 0.016 + fi * 11.0, fi * 2.0 + t * 0.004)));
    vec3 low = i == 0 ? GREEN : (i == 1 ? mix(GREEN, GLACIER, 0.35) : GLACIER);
    vec3 high = i == 1 ? PINK : VIOLET;
    vec3 tone = mix(low, high, smoothstep(0.0, 0.3, d));
    col += tone * body * rays * presence * (1.25 - 0.3 * fi);
    col += low * presence * rays * 0.45 * exp(-abs(d) * 45.0);
    col += tone * presence * 0.06 * exp(-abs(d) * 5.0);
  }
  return col;
}

// By day the same curtains are broad washes of pastel light on a bright sky, as through colored
// glass: soft above their edge, with no rays.
vec3 daySky(float x, float s, float t) {
  vec3 col = mix(DAY_LOW, DAY_TOP, smoothstep(0.0, 1.0, s));
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    float drift = t * (0.03 + 0.012 * fi);
    float edge = (0.4 + 0.15 * fi) * u_low
      + 0.1 * sin(x * (0.8 + 0.3 * fi) + drift * 1.7 + fi * 2.3)
      + 0.05 * sin(x * (2.1 + 0.5 * fi) - drift * 1.2 + fi)
      + 0.09 * (fbm(vec2(x * 0.6 + drift * 0.7, fi * 4.1 + t * 0.01)) - 0.5);
    float d = s - edge;
    float body = smoothstep(-0.2, 0.05, d) * exp(-max(d, 0.0) * (2.3 + 0.8 * fi));
    float presence = smoothstep(0.12, 0.56, fbm(vec2(x * 0.3 - t * 0.016 + fi * 11.0, fi * 2.0 + t * 0.004)));
    float sheen = 0.7 + 0.6 * fbm(vec2(x * 2.2 + drift * 1.5 + fi * 7.0, d * 0.9 + t * 0.03));
    vec3 low = i == 0 ? DAY_GREEN : (i == 1 ? mix(DAY_GREEN, DAY_GLACIER, 0.5) : DAY_GLACIER);
    vec3 high = i == 1 ? DAY_PINK : DAY_VIOLET;
    vec3 tone = mix(low, high, smoothstep(0.02, 0.38, d));
    col = mix(col, tone, clamp(body * presence * sheen * (0.8 - 0.1 * fi), 0.0, 0.86));
    col = mix(col, vec3(1.0), presence * 0.2 * exp(-abs(d) * 10.0));
  }
  return col;
}

// At night the light adds to a dark sky.
vec3 sky(float x, float s, float t) {
  if (u_day < 0.5) return mix(DUSK * 0.9, VOID, smoothstep(0.0, 0.8, s)) + VIOLET * 0.06 * exp(-s * 4.0) + aurora(x, s, t);
  return daySky(x, s, t);
}

void main() {
  vec2 frag = gl_FragCoord.xy;
  float aspect = u_res.x / u_res.y;
  vec2 uv = frag / u_res;
  float down = 1.0 - uv.y;
  float x = uv.x * aspect;
  float t = u_time;
  vec3 col;
  float below = 0.0;

  if (down < u_h) {
    float s = (u_h - down) / u_h;
    col = sky(x, s, t);
    vec2 p = frag * u_px / 7.0;
    vec2 cell = floor(p);
    float star = hash(cell);
    vec2 at = vec2(hash(cell + 17.0), hash(cell + 41.0)) * 0.6 + 0.2;
    float dot_ = smoothstep(0.16, 0.0, length(fract(p) - at));
    float twinkle = 0.55 + 0.45 * sin(t * (0.8 + star * 2.5) + star * 40.0);
    float lit = step(0.975, star) * dot_ * twinkle * smoothstep(0.05, 0.45, s);
    col += vec3(0.86, 0.9, 1.0) * lit * (0.35 + 0.65 * fract(star * 97.0)) * (1.0 - u_day);
  } else {
    // Under the horizon there's no water, so no ripples, line or seam: the sky there eases into the page.
    below = smoothstep(0.0, 0.8, (down - u_h) / (1.0 - u_h));
    col = sky(x, 0.0, t);
  }

  vec2 c = uv - 0.5;
  col *= 1.0 - dot(c, c) * mix(0.5, 0.0, u_day);
  if (u_day < 0.5) col = 1.0 - exp(-col * 1.15);
  col = max(mix(vec3(dot(col, vec3(0.3, 0.59, 0.11))), col, mix(1.3, 1.12, u_day)), 0.0);
  col = mix(col, mix(VOID, DAY_LOW, u_day), below);
  col += (hash(frag + fract(t)) - 0.5) / 255.0;
  gl_FragColor = vec4(col, 1.0);
}
`;

/** Builds the sky's program and hands it to `ready`, or null if it can't be built. Where the GPU can
 * (KHR_parallel_shader_compile), it compiles while the page goes on, instead of holding it up. */
function build(gl: WebGLRenderingContext, ready: (program: WebGLProgram | null) => void) {
  const program = gl.createProgram();
  if (!program) return ready(null);
  for (const [kind, source] of [
    [gl.VERTEX_SHADER, VERTEX],
    [gl.FRAGMENT_SHADER, FRAGMENT],
  ] as const) {
    const shader = gl.createShader(kind);
    if (!shader) return ready(null);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  const parallel = gl.getExtension("KHR_parallel_shader_compile");
  const check = () => {
    if (parallel && !gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR)) requestAnimationFrame(check);
    else ready(gl.getProgramParameter(program, gl.LINK_STATUS) ? program : null);
  };
  check();
}

/** Starts the sky in `canvas`, with the horizon where `horizon` is. `offset` (seconds) shows
 * another moment of the aurora, and a `low` under 1 brings its curtains nearer the horizon. */
export function start(canvas: HTMLCanvasElement, horizon: HTMLElement, offset = 0, low = 1) {
  // One flat triangle, so no depth or stencil buffers.
  const gl = canvas.getContext("webgl", { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: "low-power" });
  if (!gl) return;
  let res: WebGLUniformLocation | null = null;
  let time: WebGLUniformLocation | null = null;
  let h: WebGLUniformLocation | null = null;
  let px: WebGLUniformLocation | null = null;
  let day: WebGLUniformLocation | null = null;
  const tone = () => gl.uniform1f(day, document.documentElement.getAttribute("data-sky") === "day" ? 1 : 0);

  // What the GPU draws with, once it's built. It's built again if the GPU takes it away, as iOS can after a lock.
  const use = (program: WebGLProgram) => {
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const a = gl.getAttribLocation(program, "a");
    gl.enableVertexAttribArray(a);
    gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    res = gl.getUniformLocation(program, "u_res");
    time = gl.getUniformLocation(program, "u_time");
    h = gl.getUniformLocation(program, "u_h");
    px = gl.getUniformLocation(program, "u_px");
    day = gl.getUniformLocation(program, "u_day");
    tone();
    gl.uniform1f(gl.getUniformLocation(program, "u_low"), low);
  };
  let ready = false;
  let lost = false;

  const less = matchMedia("(prefers-reduced-motion: reduce)");
  let scale = 0.5;
  let visible = true;
  let frame = 0;
  let small = false;
  const moment = 26 + offset;
  // Seconds of aurora shown so far. Only time that's shown moves it, so a pause holds it where it is.
  let shown = moment;
  let last = 0;
  let drawn = 0;

  const size = () => {
    const box = canvas.getBoundingClientRect();
    // Phones get fewer pixels: the aurora is soft, and their GPUs are slow.
    small = box.width < 700;
    scale = small ? 0.5 : Math.min(0.62, 1400 / Math.max(box.width, 1)) * Math.min(devicePixelRatio, 1.5);
    canvas.width = Math.max(1, Math.round(box.width * scale));
    canvas.height = Math.max(1, Math.round(box.height * scale));
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(res, canvas.width, canvas.height);
    gl.uniform1f(px, 1 / scale);
    const line = horizon.getBoundingClientRect().top - box.top;
    gl.uniform1f(h, Math.min(0.95, Math.max(0.3, line / Math.max(box.height, 1))));
  };

  const draw = () => {
    if (!ready || lost) return;
    gl.uniform1f(time, less.matches ? moment : shown);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (!("lit" in canvas.dataset)) canvas.dataset.lit = "";
  };

  // About thirty frames a second on every screen: the aurora moves slowly, and the GPU does half the work.
  const loop = (now: number) => {
    frame = 0;
    if (!ready || !visible || isStill() || document.hidden || lost) {
      last = 0;
      drawn = 0;
      return;
    }
    if (last) shown += Math.min(now - last, 100) / 1000;
    last = now;
    if (now - drawn >= 30) {
      drawn = now;
      draw();
    }
    frame = requestAnimationFrame(loop);
  };

  const go = () => {
    if (!frame) frame = requestAnimationFrame(loop);
  };

  size();
  draw();
  new ResizeObserver(() => {
    size();
    draw();
  }).observe(canvas);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) go();
  }).observe(canvas);
  // A window moved to a screen of another density keeps its size, so no resize tells of it.
  const density = () =>
    matchMedia(`(resolution: ${devicePixelRatio}dppx)`).addEventListener(
      "change",
      () => {
        size();
        draw();
        density();
      },
      { once: true },
    );
  density();
  document.addEventListener("visibilitychange", () => !document.hidden && go());
  onMotion(() => {
    draw();
    go();
  });
  // The page's sky turned: this frame is drawn in its light at once, still or not.
  document.addEventListener("sky", () => {
    tone();
    draw();
  });
  // While it's lost, the sky fades out to the gradient behind it, and it comes back when it can.
  canvas.addEventListener("webglcontextlost", (event) => {
    event.preventDefault();
    lost = true;
    delete canvas.dataset.lit;
  });
  canvas.addEventListener("webglcontextrestored", () =>
    build(gl, (program) => {
      if (!program) return;
      use(program);
      lost = false;
      size();
      draw();
      go();
    }),
  );
  build(gl, (program) => {
    if (!program) return;
    use(program);
    ready = true;
    size();
    draw();
    go();
  });
}
