// WebGL: camera background plus the Doom video warped onto the hand quad.

const BG_VS = `
attribute vec2 a_pos;
varying vec2 v_uv;
uniform float u_mirror;
void main() {
  v_uv = vec2(u_mirror > 0.5 ? 1.0 - a_pos.x : a_pos.x, a_pos.y);
  gl_Position = vec4(a_pos.x * 2.0 - 1.0, 1.0 - a_pos.y * 2.0, 0.0, 1.0);
}`;

const BG_FS = `
precision mediump float;
varying vec2 v_uv;
uniform sampler2D u_tex;
void main() {
  gl_FragColor = vec4(texture2D(u_tex, v_uv).rgb, 1.0);
}`;

const PANEL_VS = `
attribute vec2 a_unit;
uniform mat3 u_h;
varying vec2 v_uv;
void main() {
  v_uv = a_unit;
  vec3 p = u_h * vec3(a_unit, 1.0);
  vec2 xy = p.xy / p.z;
  gl_Position = vec4(xy.x * 2.0 - 1.0, 1.0 - xy.y * 2.0, 0.0, 1.0);
}`;

const PANEL_FS = `
precision mediump float;
varying vec2 v_uv;
uniform sampler2D u_tex;
uniform vec3 u_rim;
uniform float u_time;
uniform float u_alpha;
void main() {
  vec3 c = texture2D(u_tex, v_uv).rgb;
  float edge = min(min(v_uv.x, 1.0 - v_uv.x), min(v_uv.y, 1.0 - v_uv.y));
  float rim = smoothstep(0.04, 0.0, edge);
  c = mix(c, u_rim, rim * 0.8);
  float vig = smoothstep(0.95, 0.25, length((v_uv - 0.5) * vec2(1.0, 1.35)));
  c *= mix(0.72, 1.0, vig);
  c += 0.035 * sin(v_uv.y * 540.0 + u_time * 6.0);
  gl_FragColor = vec4(c, u_alpha);
}`;

function compile(gl, type, src) {
  const sh = gl.createShader(type);
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    throw new Error(gl.getShaderInfoLog(sh) || 'Shader compile failed');
  }
  return sh;
}

function program(gl, vs, fs) {
  const p = gl.createProgram();
  gl.attachShader(p, compile(gl, gl.VERTEX_SHADER, vs));
  gl.attachShader(p, compile(gl, gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    throw new Error(gl.getProgramInfoLog(p) || 'Program link failed');
  }
  return p;
}

// Homography that maps the unit square (0,0),(1,0),(1,1),(0,1)
// onto the four corners TL, TR, BR, BL. Returns a column-major mat3.
export function squareToQuad(c) {
  const [p0, p1, p2, p3] = c;
  const dx1 = p1.x - p2.x;
  const dx2 = p3.x - p2.x;
  const sx = p0.x - p1.x + p2.x - p3.x;
  const dy1 = p1.y - p2.y;
  const dy2 = p3.y - p2.y;
  const sy = p0.y - p1.y + p2.y - p3.y;
  const den = dx1 * dy2 - dx2 * dy1;
  if (Math.abs(den) < 1e-9) return null;
  const g = (sx * dy2 - dx2 * sy) / den;
  const h = (dx1 * sy - sx * dy1) / den;
  const a = p1.x - p0.x + g * p1.x;
  const b = p3.x - p0.x + h * p3.x;
  const d = p1.y - p0.y + g * p1.y;
  const e = p3.y - p0.y + h * p3.y;
  return new Float32Array([a, d, g, b, e, h, p0.x, p0.y, 1]);
}

export function hexToRgb01(hex) {
  const n = parseInt(hex.replace('#', ''), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => v / 255);
}

export class PanelRenderer {
  constructor(canvas, cfg) {
    this.cfg = cfg;
    this.canvas = canvas;
    const opts = { alpha: true, antialias: true, premultipliedAlpha: false, preserveDrawingBuffer: true };
    const gl = canvas.getContext('webgl', opts) || canvas.getContext('experimental-webgl', opts);
    if (!gl) throw new Error('WebGL is not available in this browser.');
    this.gl = gl;

    this.bgProg = program(gl, BG_VS, BG_FS);
    this.bgPos = gl.getAttribLocation(this.bgProg, 'a_pos');
    this.bgTex = gl.getUniformLocation(this.bgProg, 'u_tex');
    this.bgMirror = gl.getUniformLocation(this.bgProg, 'u_mirror');

    this.panelProg = program(gl, PANEL_VS, PANEL_FS);
    this.panelUnit = gl.getAttribLocation(this.panelProg, 'a_unit');
    this.panelTex = gl.getUniformLocation(this.panelProg, 'u_tex');
    this.panelH = gl.getUniformLocation(this.panelProg, 'u_h');
    this.panelRim = gl.getUniformLocation(this.panelProg, 'u_rim');
    this.panelTime = gl.getUniformLocation(this.panelProg, 'u_time');
    this.panelAlpha = gl.getUniformLocation(this.panelProg, 'u_alpha');

    this.bgBuf = this.makeBuffer(this.bgPos, [0, 0, 1, 0, 0, 1, 1, 1]);
    this.panelBuf = this.makeBuffer(this.panelUnit, [0, 0, 1, 0, 0, 1, 1, 1]);

    this.bgTexture = this.makeTexture();
    this.panelTexture = this.makeTexture();
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  }

  makeBuffer(loc, data) {
    const gl = this.gl;
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
    return { buf, loc };
  }

  makeTexture() {
    const gl = this.gl;
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    return tex;
  }

  upload(tex, video) {
    const gl = this.gl;
    if (!video || video.readyState < 2) return false;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, video);
    return true;
  }

  draw({ cameraVideo, doomVideo, quad, time, alpha, mirror, rim }) {
    const gl = this.gl;
    const w = this.canvas.width;
    const h = this.canvas.height;
    gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);

    // Camera
    if (this.upload(this.bgTexture, cameraVideo)) {
      gl.useProgram(this.bgProg);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.bgBuf.buf);
      gl.enableVertexAttribArray(this.bgPos);
      gl.vertexAttribPointer(this.bgPos, 2, gl.FLOAT, false, 0, 0);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.bgTexture);
      gl.uniform1i(this.bgTex, 0);
      gl.uniform1f(this.bgMirror, mirror ? 1 : 0);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }

    // Warped panel
    if (quad && alpha > 0.01 && this.upload(this.panelTexture, doomVideo)) {
      const h3 = squareToQuad(
        quad.map((p) => ({ x: p.x / 1, y: p.y / 1 }))
      );
      if (h3) {
        gl.useProgram(this.panelProg);
        gl.bindBuffer(gl.ARRAY_BUFFER, this.panelBuf.buf);
        gl.enableVertexAttribArray(this.panelUnit);
        gl.vertexAttribPointer(this.panelUnit, 2, gl.FLOAT, false, 0, 0);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, this.panelTexture);
        gl.uniform1i(this.panelTex, 0);
        gl.uniformMatrix3fv(this.panelH, false, h3);
        const [r, g, b] = hexToRgb01(rim);
        gl.uniform3f(this.panelRim, r, g, b);
        gl.uniform1f(this.panelTime, time);
        gl.uniform1f(this.panelAlpha, alpha);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
    }
  }
}
