// Orthographic CAD renderer. Lines use the same projection and depth buffer as
// their source faces, so hidden edges change continuously as the camera moves.
const camera = `
uniform mat3 view;
uniform vec3 center;
uniform vec2 scale;
uniform float depth;
vec4 project(vec3 point) {
  vec3 p = view * (point * .01 - center);
  return vec4(p.xy * scale, -p.z / depth, 1.);
}
`;

const surfaceVertex = `#version 300 es
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
layout(location=2) in float material;
out vec3 n;
flat out float kind;
${camera}
void main(){
  gl_Position = project(position);
  n = view * normal;
  kind = material;
}`;

const surfaceFragment = `#version 300 es
precision highp float;
in vec3 n;
flat in float kind;
uniform float strength;
uniform int mode;
out vec4 pixel;
void main(){
  vec3 N = normalize(n);
  vec3 light = normalize(vec3(-.45,.85,.65));
  float diffuse = max(0., dot(N, light));
  float rim = pow(1. - abs(N.z), 3.);
  float shine = pow(max(0., dot(N,normalize(light+vec3(0.,0.,1.)))),22.);
  vec3 color = vec3(.44,.82,.80);
  if(kind == 1.) color = vec3(.10,.27,.36);
  if(kind == 2.) color = vec3(.93,.82,.52);
  if(kind == 3.) color = vec3(.10,.65,.52);
  color = color * (.42 + .68 * diffuse) + .21 * rim + .26 * shine;
  if(mode == 0) color = vec3(.08,.16,.29) + vec3(.06,.12,.15) * diffuse + .22 * rim;
  pixel = vec4(color, strength);
}`;

// Expand each edge to an anti-aliased strip of constant screen width. The
// fourth coordinate stores distance along the chain, in tenths of a mm.
const lineVertex = `#version 300 es
layout(location=0) in vec4 a;
layout(location=1) in vec4 b;
uniform vec2 size;
uniform float width;
out float across;
out float along;
${camera}
void main(){
  vec4 start = project(a.xyz);
  vec4 end = project(b.xyz);
  vec2 delta = (end.xy - start.xy) * size;
  vec2 side = vec2(-delta.y, delta.x) / max(.001,length(delta));
  bool first = gl_VertexID < 2;
  across = gl_VertexID % 2 == 0 ? -1. : 1.;
  along = (first ? a.w : b.w) * .1;
  gl_Position = first ? start : end;
  gl_Position.xy += side * across * width / size;
  gl_Position.z -= .0014;
}`;

const lineFragment = `#version 300 es
precision highp float;
in float across;
in float along;
uniform float strength;
uniform float dots;
uniform vec3 ink;
out vec4 pixel;
void main(){
  float edge = 1. - smoothstep(.28,1.,abs(across));
  float dash = smoothstep(.24,.49,abs(fract(along / 2.55) - .5));
  pixel = vec4(ink, strength * edge * mix(1., dash, dots));
}`;

function program(gl, vertex, fragment) {
  const p = gl.createProgram();
  for (const [type, code] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, code);
    gl.compileShader(shader);
    gl.attachShader(p, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p));
  const uniforms = {};
  for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) {
    const { name } = gl.getActiveUniform(p, i);
    uniforms[name] = gl.getUniformLocation(p, name);
  }
  return { p, ...uniforms };
}

// See scripts/tour_geometry.py for the file layout.
function upload(gl, data) {
  const header = new DataView(data, 0, 20);
  if (header.getUint32(0, true) !== 0x52554f54) throw Error("Not a tour assembly");
  const count = header.getUint32(4, true);
  let offset = 20;
  function buffer(bytes, target = gl.ARRAY_BUFFER) {
    gl.bindBuffer(target, gl.createBuffer());
    gl.bufferData(target, new Uint8Array(data, offset, bytes), gl.STATIC_DRAW);
    offset += bytes;
  }
  function attribute(index, count, type, stride, start, normalized = false) {
    gl.enableVertexAttribArray(index);
    gl.vertexAttribPointer(index, count, type, normalized, stride, start);
  }
  // Contiguous batches: the context drawing, then each highlightable group.
  return Array.from({ length: count }, () => {
    const header = new DataView(data, offset, 12);
    const vertices = header.getUint32(0, true);
    const indices = header.getUint32(4, true);
    const lines = header.getUint32(8, true);
    offset += 12;
    const surface = gl.createVertexArray();
    gl.bindVertexArray(surface);
    buffer(vertices * 10);
    attribute(0, 3, gl.SHORT, 10, 0);
    attribute(1, 3, gl.BYTE, 10, 6, true);
    attribute(2, 1, gl.UNSIGNED_BYTE, 10, 9);
    buffer(indices * 4, gl.ELEMENT_ARRAY_BUFFER);
    const wire = gl.createVertexArray();
    gl.bindVertexArray(wire);
    buffer(lines * 16);
    for (let i = 0; i < 2; i++) {
      attribute(i, 4, gl.SHORT, 16, 8 * i);
      gl.vertexAttribDivisor(i, 1);
    }
    return { surface, wire, indices, lines };
  });
}

export async function createRenderer(canvas, url) {
  const gl = canvas.getContext("webgl2", {
    alpha: true,
    antialias: true,
    powerPreference: "low-power",
  });
  if (!gl) throw Error("WebGL 2 unavailable");
  const response = await fetch(url);
  if (!response.ok) throw Error("Assembly unavailable");
  const stream = response.body.pipeThrough(new DecompressionStream("gzip"));
  const data = await new Response(stream).arrayBuffer();
  const header = new DataView(data, 0, 20);
  const frame = [header.getFloat32(8, true), header.getFloat32(12, true)];
  const depth = header.getFloat32(16, true);

  function setup() {
    const faces = program(gl, surfaceVertex, surfaceFragment);
    const lines = program(gl, lineVertex, lineFragment);
    const batches = upload(gl, data);
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

    function fill(list, mode, amount) {
      gl.useProgram(faces.p);
      gl.depthMask(true);
      gl.depthFunc(gl.LEQUAL);
      gl.uniform1i(faces.mode, mode);
      gl.uniform1f(faces.strength, amount);
      for (const batch of list) {
        gl.bindVertexArray(batch.surface);
        gl.drawElements(gl.TRIANGLES, batch.indices, gl.UNSIGNED_INT, 0);
      }
    }
    function stroke(list, hidden, amount, dots, color) {
      if (amount < 0.005) return;
      gl.useProgram(lines.p);
      gl.depthMask(false);
      gl.depthFunc(hidden ? gl.GREATER : gl.LEQUAL);
      gl.uniform1f(lines.strength, amount);
      gl.uniform1f(lines.dots, dots);
      gl.uniform3fv(lines.ink, color);
      for (const batch of list) {
        gl.bindVertexArray(batch.wire);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, batch.lines);
      }
    }

    // idle: weight of the overview shot. focus[i]: highlight of group i (0 unused).
    return function draw(yaw, elevation, zoom, center, idle, focus) {
      const { width, height } = canvas;
      const c = Math.cos(yaw),
        s = Math.sin(yaw),
        h = Math.cos(elevation),
        v = Math.sin(elevation);
      const view = [c, -s * v, s * h, 0, h, v, -s, -c * v, c * h];
      const pixels = Math.min(width / frame[0], height / frame[1]) * zoom;
      gl.viewport(0, 0, width, height);
      gl.depthMask(true);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      for (const shader of [faces, lines]) {
        gl.useProgram(shader.p);
        gl.uniformMatrix3fv(shader.view, false, view);
        gl.uniform3fv(shader.center, center);
        gl.uniform1f(shader.depth, depth);
        gl.uniform2f(shader.scale, (2 * pixels) / width, (2 * pixels) / height);
      }
      gl.uniform2f(lines.size, width, height);
      gl.uniform1f(lines.width, Math.min(3.5, Math.max(1.8, width / 495)));
      // Fade the assembly to dotted construction lines, then depth-test each
      // selected group in isolation so covers don't conceal the working parts.
      // Establish depth before blending so the ordering of the CAD parts
      // never changes the transparency of a visible surface.
      gl.colorMask(false, false, false, false);
      fill(batches, 0, 1);
      gl.colorMask(true, true, true, true);
      if (idle > 0.001) fill(batches, 0, 0.57 * idle);
      stroke(batches, true, 0.32 * idle, 1, [0.63, 0.88, 1]);
      stroke(batches, false, 0.43 + 0.55 * idle, 1 - idle, [0.82, 0.97, 1]);
      for (let i = 1; i < batches.length; i++) {
        const weight = focus[i] || 0;
        if (weight < 0.001) continue;
        const selected = [batches[i]];
        gl.depthMask(true);
        gl.clear(gl.DEPTH_BUFFER_BIT);
        gl.colorMask(false, false, false, false);
        fill(selected, 1, 1);
        gl.colorMask(true, true, true, true);
        fill(selected, 1, weight);
        stroke(selected, false, 0.56 * weight, 0, [0.85, 1, 0.96]);
      }
    };
  }
  let draw = setup();
  canvas.addEventListener("webglcontextlost", (e) => e.preventDefault());
  canvas.addEventListener("webglcontextrestored", () => {
    draw = setup();
    canvas.dispatchEvent(new Event("redraw"));
  });
  return (...args) => draw(...args);
}
