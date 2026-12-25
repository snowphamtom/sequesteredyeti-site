// White plaster under one light: soft shadows walked across the relief, dark in the folds, and light passed from slope to slope.
"use strict";
const LIGHT = cv => {
  const gl = cv.getContext("webgl2", { antialias: false, alpha: false }); if (!gl) return null;
  const VS = `#version 300 es
  out vec2 v; void main(){ vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.); v=p*.5+.5; gl_Position=vec4(p,0,1); }`;
  const FS = `#version 300 es
  precision highp float; in vec2 v; out vec4 o; uniform sampler2D uH; uniform vec4 uView; uniform vec3 uSun; uniform vec2 uPx;
  const float RISE=1.; float H(vec2 p){ return RISE*textureLod(uH,p*vec2(1.,.5),0.).r; } float B(vec2 p,float l){ return RISE*textureLod(uH,p*vec2(1.,.5),l).r; }
  float h1(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
  void main(){
    vec2 p=uView.xy+v*uView.zw; float e=1./1024., h=H(p); vec2 pc=clamp(p,vec2(e),vec2(1.-e,2.-e));
    vec2 g=vec2(H(pc+vec2(e,0))-H(pc-vec2(e,0)),H(pc+vec2(0,e))-H(pc-vec2(0,e)))/(2.*e); vec3 n=normalize(vec3(-g,1.));
    vec2 to=uSun.xy-p; vec3 L=normalize(vec3(to,uSun.z)); float slope=L.z/max(length(L.xy),.05); vec2 d=normalize(L.xy);
    float lit=1., j=h1(gl_FragCoord.xy); for(int i=0;i<90;i++){ float t=.0016+.62*pow((float(i)+j)/90.,1.7), over=(B(p+d*t,clamp(log2(t*20.),0.,2.5))-h)*.42-t*slope; lit=min(lit,1.-clamp(over/(t*.26+.0008),0.,1.)); if(lit<=0.) break; }
    float fold=0.; for(int k=0;k<6;k++){ float l=1.5+float(k)*1.05, r=exp2(l)*e; fold+=clamp((B(p,l)-h)/r*.55,-.35,.42)*(k<2?.55:1.); } float ao=exp(-max(fold,0.)*.62)*(1.+.05*clamp(-fold,0.,1.5));
    float key=max(dot(n,L),0.)*lit, fall=1.25/(1.+dot(to,to)*.16);
    float back=max(dot(n,normalize(vec3(-d*.8,.45))),0.); // light coming back off the wall and the far slopes
    vec3 c=vec3(1.,.985,.965)*key*fall*1.04+vec3(.86,.86,.88)*(.29+.10*n.y)*ao+vec3(.98,.86,.82)*back*.20*ao;
    c*=vec3(.905,.900,.892); c*=1.-.10*smoothstep(.55,1.5,length((p-vec2(.5,1.))*vec2(.62,.8)));
    c=c/(1.+max(c-.82,0.)*.9); o=vec4(pow(clamp(c,0.,1.),vec3(1./2.05))+(j-.5)/255.,1.); }`;
  const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); gl.attachShader(p, h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(h)); }
  gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p)); const u = n => gl.getUniformLocation(p, n), U = { v: u("uView"), s: u("uSun") }; gl.bindVertexArray(gl.createVertexArray());
  let tex = null;
  const set = r => { if (tex) gl.deleteTexture(tex); tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); 
    // the blurred copies are made here, so no graphics extension is needed
    let w = r.W, h = r.H, a = r.z, n = 0; for (;;) { gl.texImage2D(gl.TEXTURE_2D, n, gl.R16F, w, h, 0, gl.RED, gl.FLOAT, a); if (n === 8 || w < 2 || h < 2) break; const W = w >> 1, H = h >> 1, b = new Float32Array(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const o = 2 * x + 2 * y * w; b[x + y * W] = (a[o] + a[o + 1] + a[o + w] + a[o + w + 1]) * .25; } a = b; w = W; h = H; n++; }
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, n); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); };
  const draw = (view, sun) => { if (!tex) return; gl.viewport(0, 0, cv.width, cv.height); gl.useProgram(p); gl.uniform4fv(U.v, view); gl.uniform3fv(U.s, sun); gl.drawArrays(gl.TRIANGLES, 0, 3); };
  return { gl, set, draw };
};
