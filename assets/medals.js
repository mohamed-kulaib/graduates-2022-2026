"use strict";
// 3D medals: a small WebGL coin with the emblem on the front and on the back.
// Without WebGL, the plain <img> inside each [data-medal] stays visible.
const VS = `attribute vec3 p;attribute vec3 n;attribute vec3 k;uniform mat3 R;varying vec3 N,P,L;varying float K;
void main(){L=p;K=k.x;N=R*n;vec3 q=R*p;P=q;float d=4.6;gl_Position=vec4(q.xy*d/1.18,-q.z,d-q.z);}`;
const FS = `precision highp float;uniform sampler2D T;uniform mat3 R;varying vec3 N,P,L;varying float K;
vec3 tex(vec2 u){vec4 t=texture2D(T,u);return mix(vec3(.05,.12,.24),t.rgb,t.a);}
float lum(vec2 u){return dot(tex(u),vec3(.3,.59,.11));}
void main(){vec3 n=normalize(N),c;float m=1.;
 if(K<.5){float s=L.z>0.?1.:-1.;vec2 u=vec2(L.x*s,-L.y)*.5+.5;c=tex(u);float e=1.5/512.;
  vec2 g=vec2(lum(u+vec2(e,0.))-lum(u-vec2(e,0.)),lum(u-vec2(0.,e))-lum(u+vec2(0.,e)));
  n=normalize(n+R*vec3(-g.x*s,-g.y,0.)*.55);float hi=max(c.r,max(c.g,c.b)),lo=min(c.r,min(c.g,c.b));m=smoothstep(.12,.4,hi)*step(c.b,c.g+.02)*smoothstep(.08,.25,hi-lo);}
 else{c=vec3(.86,.64,.28);if(K>1.5){float a=atan(L.y,L.x);c*=.72+.4*smoothstep(-.35,.55,sin(a*110.));}}
 vec3 v=normalize(vec3(0.,0.,4.6)-P),l1=normalize(vec3(-.45,.75,.9)),l2=normalize(vec3(.8,-.1,.55));
 float d=max(dot(n,l1),0.)*.62+max(dot(n,l2),0.)*.28+.38;
 float s1=pow(max(dot(n,normalize(l1+v)),0.),38.),s2=pow(max(dot(n,normalize(l2+v)),0.),22.);
 vec3 o=c*d+vec3(1.,.9,.66)*(s1*.62+s2*.3)*mix(.22,1.,m)+vec3(1.,.82,.45)*pow(1.-max(dot(n,v),0.),4.)*.3;gl_FragColor=vec4(o,1.);}`;
function buildCoin() {
    const out = [];
    const steps = 128;
    const half = 0.095;
    const at = (a, r, z) => [Math.cos(a) * r, Math.sin(a) * r, z];
    const put = (p, n, part) => out.push(...p, ...n, part, 0, 0);
    for (let i = 0; i < steps; i += 1) {
        const a = (i / steps) * Math.PI * 2;
        const b = ((i + 1) / steps) * Math.PI * 2;
        for (const side of [1, -1]) {
            const z = half * side;
            const face = [0, 0, side];
            put([0, 0, z], face, 0);
            put(at(a, 0.97, z), face, 0);
            put(at(b, 0.97, z), face, 0);
            const bevel = (t) => [Math.cos(t) * 0.62, Math.sin(t) * 0.62, 0.78 * side];
            const [p, q, r, s] = [at(a, 0.97, z), at(b, 0.97, z), at(a, 1, z * 0.8), at(b, 1, z * 0.8)];
            put(p, bevel(a), 1);
            put(r, bevel(a), 1);
            put(q, bevel(b), 1);
            put(q, bevel(b), 1);
            put(r, bevel(a), 1);
            put(s, bevel(b), 1);
        }
        const n1 = [Math.cos(a), Math.sin(a), 0];
        const n2 = [Math.cos(b), Math.sin(b), 0];
        const h = half * 0.8;
        put(at(a, 1, h), n1, 2);
        put(at(a, 1, -h), n1, 2);
        put(at(b, 1, h), n2, 2);
        put(at(b, 1, h), n2, 2);
        put(at(a, 1, -h), n1, 2);
        put(at(b, 1, -h), n2, 2);
    }
    return new Float32Array(out);
}
const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const mesh = buildCoin();
const coins = [];
function setup(coin, img) {
    const canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    const gl = canvas.getContext('webgl', { antialias: true, alpha: true });
    if (!gl)
        return;
    const program = gl.createProgram();
    if (!program)
        return;
    for (const [type, source] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) {
        const shader = gl.createShader(type);
        if (!shader)
            return;
        gl.shaderSource(shader, source);
        gl.compileShader(shader);
        gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS))
        return;
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, mesh, gl.STATIC_DRAW);
    ['p', 'n', 'k'].forEach((name, i) => {
        const loc = gl.getAttribLocation(program, name);
        gl.enableVertexAttribArray(loc);
        gl.vertexAttribPointer(loc, 3, gl.FLOAT, false, 36, i * 12);
    });
    // The emblem is redrawn on a square power-of-two canvas, so any uploaded size works.
    const square = document.createElement('canvas');
    square.width = 512;
    square.height = 512;
    const ctx = square.getContext('2d');
    if (!ctx)
        return;
    const scale = 512 / Math.max(img.naturalWidth, img.naturalHeight);
    const [w, h] = [img.naturalWidth * scale, img.naturalHeight * scale];
    ctx.drawImage(img, (512 - w) / 2, (512 - h) / 2, w, h);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, square);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.enable(gl.DEPTH_TEST);
    const rotation = gl.getUniformLocation(program, 'R');
    coin.draw = (yaw, tilt) => {
        const size = Math.round(canvas.clientWidth * Math.min(window.devicePixelRatio || 1, 2.5));
        if (!size)
            return;
        if (canvas.width !== size) {
            canvas.width = size;
            canvas.height = size;
            gl.viewport(0, 0, size, size);
        }
        const [c, s, C, S] = [Math.cos(yaw), Math.sin(yaw), Math.cos(tilt), Math.sin(tilt)];
        gl.uniformMatrix3fv(rotation, false, [c, s * S, -s * C, 0, C, S, s, -c * S, c * C]);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        gl.drawArrays(gl.TRIANGLES, 0, mesh.length / 9);
    };
    canvas.addEventListener('webglcontextlost', () => {
        coin.draw = null;
        coin.el.classList.remove('is-3d');
    });
    coin.el.append(canvas);
    coin.el.classList.add('is-3d');
    wake();
}
let clock = 0;
let last = 0;
let running = false;
// Full turns that linger on each face, so the emblem stays readable.
function frame(now) {
    const dt = Math.min(now - last, 50) / 1000;
    last = now;
    if (!still && !coins.some((coin) => coin.dragX !== null))
        clock += dt;
    let active = false;
    for (const coin of coins) {
        if (coin.dragX === null) {
            coin.offset += coin.speed;
            coin.speed *= 0.965;
            if (Math.abs(coin.speed) < 0.0005)
                coin.speed = 0;
        }
        if (!coin.seen || !coin.draw)
            continue;
        if (!still || coin.speed || coin.dragX !== null)
            active = true;
        const turn = clock * 0.72 + coin.phase;
        const yaw = still ? 0.42 : turn - 0.4 * Math.sin(2 * turn);
        coin.draw(yaw + coin.offset, still ? 0.1 : 0.1 + Math.sin(clock * 0.9 + coin.phase) * 0.07);
    }
    if (active)
        requestAnimationFrame(frame);
    else
        running = false;
}
function wake() {
    if (running)
        return;
    running = true;
    last = performance.now();
    requestAnimationFrame(frame);
}
document.querySelectorAll('[data-medal]').forEach((el, i) => {
    const img = el.querySelector('img');
    if (!img)
        return;
    const coin = { el, offset: 0, speed: 0, dragX: null, moved: 0, phase: (i % 2) * 2.6, seen: false, draw: null };
    coins.push(coin);
    el.addEventListener('pointerdown', (e) => {
        coin.dragX = e.clientX;
        coin.moved = 0;
        el.setPointerCapture(e.pointerId);
        wake();
    });
    el.addEventListener('pointermove', (e) => {
        if (coin.dragX === null)
            return;
        const delta = (e.clientX - coin.dragX) * 0.022;
        coin.dragX = e.clientX;
        coin.moved += Math.abs(delta);
        coin.offset += delta;
        coin.speed = delta;
    });
    const release = () => { coin.dragX = null; };
    el.addEventListener('pointerup', () => {
        if (coin.dragX !== null && coin.moved < 0.12)
            coin.speed = 0.3;
        release();
        wake();
    });
    el.addEventListener('pointercancel', release);
    let started = false;
    new IntersectionObserver((entries) => {
        coin.seen = entries[entries.length - 1].isIntersecting;
        if (!coin.seen)
            return;
        if (!started) {
            started = true;
            if (img.complete && img.naturalWidth)
                setup(coin, img);
            else
                img.addEventListener('load', () => setup(coin, img), { once: true });
        }
        wake();
    }).observe(el);
});
window.addEventListener('resize', wake);
