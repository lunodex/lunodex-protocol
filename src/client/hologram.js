// Animated rendering of the LUNO emblem on a WebGL canvas. The still image stays underneath as fallback.
import { still, onMotionChange } from './motion.js';

const VERTEX = 'attribute vec2 p;varying vec2 v;void main(){v=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}';

// Face anchors are measured on the supplied logo: eyes (.414,.542)/(.608,.542), lip seam .752, chin .86.
const FRAGMENT = `precision mediump float;
varying vec2 v;
uniform sampler2D art;
uniform float time, voice;
uniform vec3 glint, tint, shade;
float hash(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*15731.743);}
float noise(vec2 p){vec2 c=floor(p),f=fract(p);f*=f*(3.-2.*f);
 return mix(mix(hash(c),hash(c+vec2(1.,0.)),f.x),mix(hash(c+vec2(0.,1.)),hash(c+1.),f.x),f.y);}
float spot(vec2 p,vec2 c,vec2 r){vec2 d=(p-c)/r;return exp(-dot(d,d));}
void main(){
 vec2 uv=v;
 vec2 eyeL=vec2(.414,.542), eyeR=vec2(.608,.542);
 float keep=clamp(spot(uv,eyeL,vec2(.075,.042))+spot(uv,eyeR,vec2(.075,.042))+spot(uv,vec2(.513,.64),vec2(.055,.08))+spot(uv,vec2(.513,.752),vec2(.1,.046)),0.,1.);
 float hair=1.-spot(uv,vec2(.513,.63),vec2(.18,.25));
 vec2 drift=vec2(noise(uv*4.2+vec2(time*.09,-time*.06)),noise(uv*4.2+vec2(5.1-time*.07,time*.1)))-.5;
 vec2 ripple=vec2(noise(uv*9.+drift*2.+time*.15),noise(uv*9.-drift*2.-time*.13+2.7))-.5;
 uv+=(drift*.012+ripple*.0045)*(1.-keep)*(.35+.65*hair)*(1.+voice*.8);
 uv+=vec2(sin(time*.31),cos(time*.23))*.0022*(1.-keep*.7);
 float jaw=smoothstep(.742,.772,uv.y)*(1.-smoothstep(.85,.92,uv.y))*(1.-smoothstep(.06,.17,abs(uv.x-.513)));
 uv.y-=jaw*voice*.014;
 vec4 base=texture2D(art,uv);
 vec4 ghost=texture2D(art,(uv-.5)*1.018+.5+drift*.006);
 vec3 col=base.rgb; float a=base.a;
 col=max(col,ghost.rgb*tint*(.55+.25*voice));
 a=max(a,ghost.a*(.35+.2*voice));
 col.b=max(col.b,texture2D(art,uv+vec2(.0018,0.)).b);
 float lum=dot(base.rgb,vec3(.3,.55,.15));
 float thread=pow(noise(uv*vec2(26.,12.)+vec2(0.,-time*.9)+drift*6.),6.)*2.2;
 col+=glint*thread*smoothstep(.18,.6,lum)*(.25+.5*hair+.6*voice);
 float gap=spot(uv,vec2(.513,.752),vec2(.065,.007+voice*.009));
 col*=1.-gap*voice*.55;
 col+=glint*spot(uv,vec2(.513,.776),vec2(.075,.02))*lum*voice*.8;
 float blink=smoothstep(0.,.04,abs(fract(time*.137)-.5)-.455);
 float eyes=spot(v,eyeL,vec2(.028,.015))+spot(v,eyeR,vec2(.028,.015));
 col+=glint*eyes*(.2+.5*voice)*(1.-blink*.85)*a;
 col+=shade*(spot(v,eyeL,vec2(.085,.048))+spot(v,eyeR,vec2(.085,.048)))*(.06+.16*voice)*a;
 col*=(1.+voice*.18)*(.94+.06*sin(v.y*900.+time*2.));
 col=col/(1.+max(col.r,max(col.g,col.b))*.14);
 vec2 edge=smoothstep(vec2(0.),vec2(.05),v)*smoothstep(vec2(0.),vec2(.05),1.-v);
 a=clamp(a,0.,1.)*edge.x*edge.y;
 gl_FragColor=vec4(min(col*edge.x*edge.y,vec3(a)),a);
}`;

function channels(name) {
  const hex = getComputedStyle(document.documentElement).getPropertyValue(name).trim().slice(1);
  return [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
}

export function hologram(holder) {
  const img = holder.querySelector('img');
  const state = { speaking: false };
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  let gl = null, uniforms = null, raf = 0, last = 0, time = 0, voice = 0, onScreen = true, lost = false;

  const fallback = () => { lost = true; cancelAnimationFrame(raf); raf = 0; holder.classList.remove('is-live'); canvas.remove(); };

  function setup() {
    if (gl || lost || still() || !img.complete || !img.naturalWidth) return;
    gl = canvas.getContext('webgl', { premultipliedAlpha: true, alpha: true, antialias: false });
    if (!gl) return fallback();
    const program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
      const s = gl.createShader(type);
      gl.shaderSource(s, source);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) return fallback();
      gl.attachShader(program, s);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return fallback();
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const at = gl.getAttribLocation(program, 'p');
    gl.enableVertexAttribArray(at);
    gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    for (const [k, val] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, val);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    uniforms = { time: gl.getUniformLocation(program, 'time'), voice: gl.getUniformLocation(program, 'voice') };
    gl.uniform3fv(gl.getUniformLocation(program, 'glint'), channels('--c-ice'));
    gl.uniform3fv(gl.getUniformLocation(program, 'tint'), channels('--c-azure'));
    gl.uniform3fv(gl.getUniformLocation(program, 'shade'), channels('--c-headline'));
    holder.append(canvas);
    holder.classList.add('is-live');
    resize();
    run();
  }

  function resize() {
    if (!gl) return;
    const side = Math.min(1024, Math.max(1, Math.round(canvas.getBoundingClientRect().width * Math.min(devicePixelRatio || 1, 1.75))));
    if (canvas.width !== side) { canvas.width = side; canvas.height = side; gl.viewport(0, 0, side, side); }
    draw();
  }
  function draw() {
    if (!gl) return;
    gl.uniform1f(uniforms.time, time);
    gl.uniform1f(uniforms.voice, voice);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    holder.dataset.frames = String(Number(holder.dataset.frames || 0) + 1);
  }
  function frame(now) {
    const step = last ? Math.min((now - last) / 1000, 0.05) : 0.016;
    last = now;
    time += step;
    const target = state.speaking ? 0.55 + 0.3 * Math.sin(time * 6.3) * Math.sin(time * 2.1) : 0;
    voice += (target - voice) * Math.min(1, step * (target > voice ? 18 : 10));
    draw();
    raf = requestAnimationFrame(frame);
  }
  function stop() { cancelAnimationFrame(raf); raf = 0; }
  function run() { if (gl && !lost && !raf && onScreen && !document.hidden && !still()) { last = 0; raf = requestAnimationFrame(frame); } }

  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); fallback(); });
  new ResizeObserver(resize).observe(holder);
  new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; if (onScreen) run(); else stop(); }).observe(holder);
  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : run()));
  onMotionChange(() => {
    if (still()) { stop(); holder.classList.remove('is-live'); }
    else if (gl) { holder.classList.add('is-live'); run(); }
    else setup();
  });
  if (img.complete) setup(); else img.addEventListener('load', setup, { once: true });

  return { speak(on) { state.speaking = !!on; holder.parentElement?.querySelector('.voice')?.classList.toggle('is-speaking', !!on); } };
}
