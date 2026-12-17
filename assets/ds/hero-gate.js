/* Monsters Ink: live hero "the gate lattice".
   A hex lattice of checkpoints with a gate beam sweeping up through it; points the beam has passed hold green.
   WebGPU first, WebGL fallback, nothing at all if neither (the photo stays). Lazy: started after load + idle.
   Paused when offscreen or the tab is hidden. Never runs under prefers-reduced-motion or Save-Data,
   never on a software (CPU) renderer, and retires itself if the device cannot hold the frame rate. */
(() => {
  const canvas = document.querySelector('canvas[data-hero-gate]');
  if (!canvas) return;
  const mq = matchMedia('(prefers-reduced-motion: reduce)');
  const saveData = navigator.connection && navigator.connection.saveData;
  if (mq.matches || saveData) return;

  const FRAG_GLSL = `#version 300 es
precision highp float;
uniform vec2 uRes; uniform float uTime; out vec4 o;
vec2 hexv(vec2 p){ vec2 r=vec2(1.,1.7320508); vec2 h=r*.5; vec2 a=mod(p,r)-h; vec2 b=mod(p-h,r)-h; return dot(a,a)<dot(b,b)?a:b; }
void main(){
  vec2 frag=vec2(gl_FragCoord.x, uRes.y-gl_FragCoord.y);
  float s=uRes.x<700.?26.:36.; vec2 p=frag/s;
  vec2 g=hexv(p); vec2 id=p-g; float d=length(g);
  float beam=1.15-fract(uTime*.06)*1.4;            // sweeps bottom to top, normalised y
  float y=frag.y/uRes.y; float cy=(id.y*s)/uRes.y;
  float passed=smoothstep(0.,.25,cy-beam);           // points below the beam have been checked
  float jitter=fract(sin(dot(id,vec2(12.9898,78.233)))*43758.5453);
  float node=(1.-smoothstep(.04,.11,d))*(.35+.65*step(.55,jitter));
  float ring=(1.-smoothstep(0.,.02,abs(d-.5)))*.12;
  float glow=exp(-abs(y-beam)*28.)*.85;
  vec3 teal=vec3(.435,.839,.827); vec3 held=vec3(.29,.87,.5);
  vec3 col=mix(teal,held,passed)*node*(.55+.45*passed) + teal*ring + teal*glow*.35 + held*glow*node;
  float fade=smoothstep(0.,.18,y)*(1.-smoothstep(.55,1.,y)*.6);
  float a=clamp(max(max(col.r,col.g),col.b),0.,1.)*fade;
  o=vec4(col*fade,a);
}`;
  const VERT_GLSL = `#version 300 es
in vec2 p; void main(){ gl_Position=vec4(p,0.,1.); }`;

  const WGSL = `
struct U { res: vec2f, time: f32, pad: f32 };
@group(0) @binding(0) var<uniform> u: U;
@vertex fn vs(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f {
  var q = array<vec2f,3>(vec2f(-1.,-3.), vec2f(-1.,1.), vec2f(3.,1.));
  return vec4f(q[i], 0., 1.);
}
fn fmod(a: vec2f, b: vec2f) -> vec2f { return a - b*floor(a/b); }
fn hexv(p: vec2f) -> vec2f { let r=vec2f(1.,1.7320508); let h=r*.5; let a=fmod(p,r)-h; let b=fmod(p-h,r)-h; return select(b,a,dot(a,a)<dot(b,b)); }
@fragment fn fs(@builtin(position) fc: vec4f) -> @location(0) vec4f {
  let frag = fc.xy;
  let s = select(36., 26., u.res.x < 700.); let p = frag/s;
  let g = hexv(p); let id = p-g; let d = length(g);
  let beam = 1.15 - fract(u.time*.06)*1.4;
  let y = frag.y/u.res.y; let cy = (id.y*s)/u.res.y;
  let passed = smoothstep(0., .25, cy-beam);
  let jitter = fract(sin(dot(id, vec2f(12.9898,78.233)))*43758.5453);
  let node = (1.-smoothstep(.04,.11,d))*(.35+.65*step(.55,jitter));
  let ring = (1.-smoothstep(0.,.02,abs(d-.5)))*.12;
  let glow = exp(-abs(y-beam)*28.)*.85;
  let teal = vec3f(.435,.839,.827); let held = vec3f(.29,.87,.5);
  let col = mix(teal,held,passed)*node*(.55+.45*passed) + teal*ring + teal*glow*.35 + held*glow*node;
  let fade = smoothstep(0.,.18,y)*(1.-smoothstep(.55,1.,y)*.6);
  let a = clamp(max(max(col.r,col.g),col.b),0.,1.)*fade;
  return vec4f(col*fade, a);
}`;

  let draw = null, running = false, visible = false, raf = 0, t0 = performance.now(), last = 0;
  const DPR = Math.min(devicePixelRatio || 1, 1.5);
  function size(){ const r = canvas.getBoundingClientRect(); const w = Math.max(1, Math.round(r.width*DPR)), h = Math.max(1, Math.round(r.height*DPR)); if (canvas.width!==w||canvas.height!==h){ canvas.width=w; canvas.height=h; } }

  async function initWebGPU(){
    if (!navigator.gpu) return null;
    const adapter = await navigator.gpu.requestAdapter({ powerPreference:'low-power' }); if (!adapter) return null;
    // Software adapters (SwiftShader etc.) are slow and composite unreliably: let WebGL take over.
    const info = adapter.info || {};
    if (adapter.isFallbackAdapter || info.isFallbackAdapter || /swiftshader/i.test((info.vendor||'') + ' ' + (info.description||'') + ' ' + (info.architecture||''))) return null;
    const device = await adapter.requestDevice();
    const ctx = canvas.getContext('webgpu'); if (!ctx) return null;
    const format = navigator.gpu.getPreferredCanvasFormat();
    ctx.configure({ device, format, alphaMode:'premultiplied' });
    const mod = device.createShaderModule({ code: WGSL });
    const pipe = device.createRenderPipeline({ layout:'auto', vertex:{ module:mod, entryPoint:'vs' }, fragment:{ module:mod, entryPoint:'fs', targets:[{ format }] }, primitive:{ topology:'triangle-list' } });
    const ubuf = device.createBuffer({ size:16, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
    const bind = device.createBindGroup({ layout: pipe.getBindGroupLayout(0), entries:[{ binding:0, resource:{ buffer:ubuf } }] });
    return (t) => {
      device.queue.writeBuffer(ubuf, 0, new Float32Array([canvas.width, canvas.height, t, 0]));
      const enc = device.createCommandEncoder();
      const pass = enc.beginRenderPass({ colorAttachments:[{ view: ctx.getCurrentTexture().createView(), loadOp:'clear', clearValue:{r:0,g:0,b:0,a:0}, storeOp:'store' }] });
      pass.setPipeline(pipe); pass.setBindGroup(0, bind); pass.draw(3); pass.end();
      device.queue.submit([enc.finish()]);
    };
  }
  function initWebGL(){
    const gl = canvas.getContext('webgl2', { premultipliedAlpha:true, alpha:true, antialias:false, powerPreference:'low-power', failIfMajorPerformanceCaveat:true });
    if (!gl) return null;
    // No GPU (SwiftShader, llvmpipe, Microsoft Basic Render): the shader would run on the CPU and cost seconds of main thread. Keep the photo.
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    const renderer = String(gl.getParameter(dbg ? dbg.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || '');
    if (/swiftshader|llvmpipe|softpipe|software|basic render/i.test(renderer)) { const lose = gl.getExtension('WEBGL_lose_context'); if (lose) lose.loseContext(); return null; }
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null; };
    const vs = sh(gl.VERTEX_SHADER, VERT_GLSL), fs = sh(gl.FRAGMENT_SHADER, FRAG_GLSL); if (!vs || !fs) return null;
    const pr = gl.createProgram(); gl.attachShader(pr, vs); gl.attachShader(pr, fs); gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return null;
    gl.useProgram(pr);
    const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 3,-1, -1,3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const uRes = gl.getUniformLocation(pr, 'uRes'), uTime = gl.getUniformLocation(pr, 'uTime');
    return (t) => { gl.viewport(0, 0, canvas.width, canvas.height); gl.uniform2f(uRes, canvas.width, canvas.height); gl.uniform1f(uTime, t); gl.clearColor(0,0,0,0); gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.TRIANGLES, 0, 3); };
  }

  // Frame-cost watchdog: if the device cannot hold the sweep (most of the first 24 drawn frames arrive late), stop for good and keep the photo.
  let drawn = 0, late = 0, prev = 0;
  function retire(){ running = false; if (raf) cancelAnimationFrame(raf), raf = 0; canvas.classList.remove('is-live'); canvas.dataset.engine = 'retired'; setTimeout(() => canvas.remove(), 700); }
  function frame(now){
    raf = 0; if (!running) return;
    if (now - last > 1000/30){
      if (prev && drawn < 24){ if (now - prev > 70) late++; if (late >= 12) return retire(); }
      last = now; size(); const c0 = performance.now(); draw((now - t0)/1000); if (performance.now() - c0 > 50) late++;
      drawn++; prev = performance.now();
    }
    raf = requestAnimationFrame(frame);
  }
  function update(){ const want = visible && !document.hidden && !mq.matches; if (want && !running){ running = true; prev = 0; raf = requestAnimationFrame(frame); } else if (!want && running){ running = false; if (raf) cancelAnimationFrame(raf), raf = 0; } }

  async function start(){
    const force = new URLSearchParams(location.search).get('hero-engine');
    try { draw = force === 'webgl' ? null : await initWebGPU(); canvas.dataset.engine = draw ? 'webgpu' : ''; } catch (e) { draw = null; }
    if (!draw){ try { draw = initWebGL(); canvas.dataset.engine = draw ? 'webgl2' : 'none'; } catch (e) { draw = null; } }
    if (!draw){ canvas.remove(); return; }
    canvas.classList.add('is-live');
    new IntersectionObserver((es) => { visible = es[0].isIntersecting; update(); }).observe(canvas);
    document.addEventListener('visibilitychange', update);
    mq.addEventListener('change', update);
  }
  const later = () => (window.requestIdleCallback ? requestIdleCallback(start, { timeout: 2500 }) : setTimeout(start, 1200));
  if (document.readyState === 'complete') later(); else addEventListener('load', later, { once:true });
})();
