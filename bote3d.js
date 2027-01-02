/*
 * EL BOTE EN 3D: un frasco de vidrio con monedas, hecho con WebGL2 y sin librerías. Aquí no hay cuentas: recibe cuántas monedas y las dibuja.
 * Mientras está entero, las monedas se calculan dentro del frasco (por eso no lo atraviesan al agitarlo). Al romperse, monedas y vidrio caen al piso.
 * Si nada se mueve, deja de dibujar: no gasta batería.
 */
const Bote3D = (() => {
const { PI, sin, cos, sqrt, abs, min, max, hypot, random, atan2, exp, floor } = Math;
const A = .36, H = .055, TOPE = 62, G = 34, PISO = -1.27, NP = 10; // moneda: radio y medio grueso; tope de monedas
const mez = (a, b, t) => a + (b - a) * t, lim = (x, a, b) => x < a ? a : x > b ? b : x, suave = t => { t = lim(t, 0, 1); return t * t * (3 - 2 * t); };
// ---- vectores y giros ----
const qmul = (a, b) => [a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1], a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0], a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3], a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]];
const qn = q => { const l = hypot(q[0], q[1], q[2], q[3]) || 1; return [q[0]/l, q[1]/l, q[2]/l, q[3]/l]; }, qinv = q => [-q[0], -q[1], -q[2], q[3]];
const qeje = (x, y, z, a) => { const s = sin(a / 2); return [x*s, y*s, z*s, cos(a / 2)]; };
const gira = (q, v) => { const [x, y, z, w] = q, a = 2*(y*v[2]-z*v[1]), b = 2*(z*v[0]-x*v[2]), c = 2*(x*v[1]-y*v[0]); return [v[0]+w*a+y*c-z*b, v[1]+w*b+z*a-x*c, v[2]+w*c+x*b-y*a]; };
const slerp = (a, b, t) => { let d = a[0]*b[0]+a[1]*b[1]+a[2]*b[2]+a[3]*b[3], s = 1; if (d < 0) { d = -d; s = -1; } if (d > .9995) return qn(a.map((x, i) => mez(x, s*b[i], t))); const o = Math.acos(d), k = sin(o); return a.map((x, i) => (sin((1-t)*o)*x + s*sin(t*o)*b[i]) / k); };
const suma = (a, b) => [a[0]+b[0], a[1]+b[1], a[2]+b[2]], resta = (a, b) => [a[0]-b[0], a[1]-b[1], a[2]-b[2]], por = (a, k) => [a[0]*k, a[1]*k, a[2]*k], cruz = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]], punto = (a, b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2], uni = a => por(a, 1 / (hypot(...a) || 1));
const matriz = (q, p, s = 1) => { const [x, y, z, w] = q; return [(1-2*(y*y+z*z))*s, 2*(x*y+z*w)*s, 2*(x*z-y*w)*s, 0, 2*(x*y-z*w)*s, (1-2*(x*x+z*z))*s, 2*(y*z+x*w)*s, 0, 2*(x*z+y*w)*s, 2*(y*z-x*w)*s, (1-2*(x*x+y*y))*s, 0, p[0], p[1], p[2], 1]; };
const mm = (a, b) => { const r = new Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) r[i*4+j] = a[j]*b[i*4] + a[4+j]*b[i*4+1] + a[8+j]*b[i*4+2] + a[12+j]*b[i*4+3]; return r; };
const mira = (o, c) => { const f = uni(resta(o, c)), x = uni(cruz([0, 1, 0], f)), y = cruz(f, x); return [x[0], y[0], f[0], 0, x[1], y[1], f[1], 0, x[2], y[2], f[2], 0, -punto(x, o), -punto(y, o), -punto(f, o), 1]; };

// ---- forma del frasco: [radio y alto por fuera, radio y alto por dentro], de la base a la boca ----
const PERFIL = (() => { const P = [];
  for (let i = 0; i <= 7; i++) { const a = -PI/2 + PI/2*i/7; P.push([.8+.2*cos(a), -1.05+.2*sin(a), .78+.14*cos(a), -.96+.14*sin(a)]); }
  for (let i = 1; i <= 8; i++) P.push([1, mez(-1.05, .58, i/8), .92, mez(-.96, .56, i/8)]);
  for (let i = 1; i <= 12; i++) { const u = i/12, s = suave(u); P.push([1-.24*s, .58+.42*u, .92-.24*s, .56+.42*u]); }
  P.push([.76, 1.05, .68, 1.03]); for (let i = 1; i <= 8; i++) { const a = -PI/2 + PI*i/8; P.push([.76+.06*cos(a), 1.12+.065*sin(a), .68, 1.03+.13*i/8]); } P.push([.71, 1.195, .68, 1.175]); return P; })();
const LARGO = (() => { const L = [0]; for (let i = 1; i < PERFIL.length; i++) L.push(L[i-1] + hypot(PERFIL[i][0]-PERFIL[i-1][0], PERFIL[i][1]-PERFIL[i-1][1])); return L; })(), SMAX = LARGO[LARGO.length-1];
const enPerfil = s => { s = lim(s, 0, SMAX); let i = 1; while (i < LARGO.length-1 && LARGO[i] < s) i++; const t = (s-LARGO[i-1]) / (LARGO[i]-LARGO[i-1]), a = PERFIL[i-1], b = PERFIL[i], r = a.map((x, k) => mez(x, b[k], t)); const p = PERFIL[max(0, i-2)], n = PERFIL[min(PERFIL.length-1, i+1)], d = (j) => { const x = n[j]-p[j], y = n[j+1]-p[j+1], l = hypot(x, y) || 1; return [y/l, -x/l]; }; return { r, no: d(0), ni: d(2) }; };
const radioDentro = y => { if (y < -.96) { const t = (y+.96)/.14; return .78 + .14*sqrt(max(0, 1-t*t)); } if (y < .56) return .92; if (y > .98) return .68; return .92 - .24*suave((y-.56)/.42); };

// ---- mallas ----
const torno = (f, n, filas) => { const v = [], idx = []; filas.forEach((s, j) => { for (let i = 0; i <= n; i++) { const a = 2*PI*i/n, p = f(s), c = cos(a), z = sin(a); v.push(p[0]*c, p[1], p[0]*z, p[2]*c, p[3], p[2]*z); } if (j) for (let i = 0; i < n; i++) { const b = j*(n+1)+i, a = b-n-1; idx.push(a, b, a+1, a+1, b, b+1); } }); return { v: new Float32Array(v), i: new Uint16Array(idx) }; };
const duro = L => { const o = []; for (let i = 1; i < L.length; i++) { const a = L[i-1], b = L[i], x = b[0]-a[0], y = b[1]-a[1], l = hypot(x, y) || 1, n = [y/l, -x/l]; o.push([...a, ...n], [...b, ...n]); } return o; };
const mallaMoneda = () => { const m = [[0, -.041], [.285, -.041], [.3, -.055], [.34, -.055], [.36, -.038], [.36, .038], [.34, .055], [.3, .055], [.285, .041], [0, .041]], o = duro(m); return torno(x => x, 44, o); };
const mallaTapa = () => torno(x => x, 72, duro([[.83, 1.02], [.855, 1.02], [.87, 1.04], [.87, 1.235], [.845, 1.275], [.79, 1.29], [.74, 1.277], [0, 1.277]]).concat(duro([[0, 1.2], [.83, 1.2], [.83, 1.02]])));
const mallaVidrio = dentro => { const F = []; for (let i = 0; i <= 6; i++) { const r = i/6; F.push(dentro ? [.78*r, -1.10, 0, 1] : [.8*r, -1.25+.03*(1-r*r), 0, -1]); } for (const s of LARGO) { const e = enPerfil(s); F.push(dentro ? [e.r[2], e.r[3], -e.ni[0], -e.ni[1]] : [e.r[0], e.r[1], e.no[0], e.no[1]]); } return torno(x => x, 72, F); };

// ---- cómo se parte: celdas de Voronoi sobre el vidrio, más chicas cerca del golpe ----
const clip = (P, nx, ny, d) => { const R = []; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i+1) % P.length], x = a[0]*nx+a[1]*ny-d, y = b[0]*nx+b[1]*ny-d; if (x <= 0) R.push(a); if ((x < 0) !== (y < 0) && x !== y) { const t = x/(x-y); R.push([mez(a[0], b[0], t), mez(a[1], b[1], t)]); } } return R; };
const voronoi = (S, otras, caja) => S.map((p, i) => { let P = caja(p); for (const q of otras(i)) { const nx = q[0]-p[0], ny = q[1]-p[1]; if (nx*nx+ny*ny > 9) continue; P = clip(P, nx, ny, (q[0]*q[0]+q[1]*q[1]-p[0]*p[0]-p[1]*p[1]) / 2); if (P.length < 3) break; } return P; });
const partir = (ang, alto) => {
  const K = .96, W = 2*PI*K, h0 = [ang*K, alto], S = [], lejos = (p, d) => S.every(q => { let x = abs(p[0]-q[0]) % W; x = min(x, W-x); return hypot(x, p[1]-q[1]) > d; });
  // Telaraña: rayos que salen del golpe y anillos que los cortan
  const ray = 9, g0 = random()*6, des = Array.from({ length: ray }, () => (random()-.5)*.28); [.11, .3, .56, .92].forEach((r, k) => { for (let i = 0; i < ray; i++) { if (!k && i % 2) continue; const a = g0 + 2*PI*(i+des[i])/ray + (random()-.5)*.34, q = r*(.74+random()*.52), p = [h0[0]+q*cos(a), h0[1]+q*sin(a)]; if (p[1] > .03 && p[1] < SMAX-.03) S.push(p); } });
  for (let t = 0; t < 900 && S.length < 54; t++) { const p = [random()*W, .05+random()*(SMAX-.1)]; if (lejos(p, .38)) S.push(p); }
  const lado = voronoi(S, i => { const o = []; S.forEach((q, j) => { for (const d of [-W, 0, W]) if (j !== i || d) o.push([q[0]+d, q[1]]); }); return o; }, p => [[p[0]-3, 0], [p[0]+3, 0], [p[0]+3, SMAX], [p[0]-3, SMAX]]);
  const B = []; for (let t = 0; t < 300 && B.length < 7; t++) { const a = random()*2*PI, r = .7*sqrt(random()), p = [r*cos(a), r*sin(a)]; if (B.every(q => hypot(p[0]-q[0], p[1]-q[1]) > .42)) B.push(p); }
  const disco = []; for (let i = 0; i < 40; i++) disco.push([.8*cos(2*PI*i/40), .8*sin(2*PI*i/40)]);
  const base = voronoi(B, i => B.filter((_, j) => j !== i), () => disco);
  const mL = p => { const e = enPerfil(p[1]), a = p[0]/K, c = cos(a), s = sin(a); return { o: [e.r[0]*c, e.r[1], e.r[0]*s], i: [e.r[2]*c, e.r[3], e.r[2]*s], n: [e.no[0]*c, e.no[1], e.no[0]*s] }; };
  const mB = p => { const r2 = (p[0]*p[0]+p[1]*p[1]) / .64; return { o: [p[0], -1.25+.03*(1-r2), p[1]], i: [p[0]*.975, -1.10, p[1]*.975], n: [0, -1, 0] }; };
  const g = mL(h0).o, datos = [], celdas = []; let n = 0;
  const mete = (p, nn, k, sn) => { datos.push(...p, ...nn, k, hypot(...resta(p, g)), ...sn); n++; };
  [[lado, mL], [base, mB]].forEach(([C, m], cual) => C.forEach(P => {
    if (P.length < 3) return; const c = [0, 0], B2 = []; P.forEach(p => { c[0] += p[0]/P.length; c[1] += p[1]/P.length; });
    P.forEach((p, i) => { const q = P[(i+1) % P.length], k = max(1, Math.ceil(hypot(q[0]-p[0], q[1]-p[1]) / .13)); for (let j = 0; j < k; j++) B2.push([mez(p[0], q[0], j/k), mez(p[1], q[1], j/k)]); });
    const ini = n, pts = [], A3 = [0, 1/3, 2/3, 1].map(t => B2.map(p => m([mez(c[0], p[0], t), mez(c[1], p[1], t)]))), N = B2.length;
    for (let k = 1; k < 4; k++) for (let i = 0; i < N; i++) { const j = (i+1) % N, a = A3[k-1][i], b = A3[k-1][j], x = A3[k][i], y = A3[k][j], T = (u, v, w) => { [u, v, w].forEach(q => mete(q.o, q.n, 0, q.n)); [u, v, w].forEach(q => mete(q.i, por(q.n, -1), 1, q.n)); }; T(a, x, y); if (k > 1) T(a, y, b); }
    const cara = n; for (let i = 0; i < N; i++) { const x = A3[3][i], y = A3[3][(i+1) % N], nn = uni(cruz(resta(y.o, x.o), x.n)); [x.o, y.o, y.i, x.o, y.i, x.i].forEach((q, k) => mete(q, nn, 2, x.n)); pts.push(x.o, x.i); }
    const cinta = n; for (let i = 0; i < N; i++) { const x = A3[3][i], y = A3[3][(i+1) % N], nn = por(uni(cruz(resta(y.o, x.o), x.n)), .5), q = [[x, -1], [y, -1], [y, 1], [x, -1], [y, 1], [x, 1]]; q.forEach(([v, s]) => mete(suma(v.o, por(v.n, .004)), por(nn, s), 3, v.n)); }
    const cen = m(c).o; celdas.push({ ini, cara, cinta, fin: n, pts, cen, d: hypot(...resta(cen, g)), area: P.reduce((s, p, i) => { const q = P[(i+1) % P.length]; return s + p[0]*q[1]-q[0]*p[1]; }, 0) / 2, cual });
  }));
  return { datos: new Float32Array(datos), celdas, g };
};

// ---- colores y luz ----
const LUZ = `
uniform float uClaro;
float caja(vec3 d, vec3 c, vec3 x, vec3 y, vec2 t, float b){ float k=dot(d,c); if(k<=0.) return 0.; vec2 p=vec2(dot(d,x),dot(d,y))/k; vec2 q=smoothstep(t+b,t-b,abs(p)); return q.x*q.y; }
vec3 cielo(vec3 d, float b){
  vec3 os=mix(vec3(.012,.016,.03),vec3(.05,.065,.12),smoothstep(-.6,.9,d.y)); vec3 cl=mix(vec3(.26,.28,.34),vec3(.62,.66,.74),smoothstep(-.7,.8,d.y))*(1.-.85*smoothstep(.45,.95,-d.z)); vec3 c=mix(os,cl,uClaro);
  vec3 a=normalize(vec3(-.78,.16,.60)), ax=normalize(cross(vec3(0,1,0),a)), ay=cross(a,ax); float k=dot(d,a);
  float v=caja(d,a,ax,ay,vec2(.27,.60),.03+b); if(k>0.){ vec2 p=vec2(dot(d,ax),dot(d,ay))/k; float m=.02+b*.4; v*=mix(1.,smoothstep(0.,m,abs(p.x)-.012)*smoothstep(0.,m,abs(p.y-.12)-.012),1.-smoothstep(0.,.25,b)); }
  c+=v*vec3(5.2,5.,4.7);
  vec3 e=normalize(vec3(.95,.18,.3)), ex=normalize(cross(vec3(0,1,0),e)); c+=caja(d,e,ex,cross(e,ex),vec2(.10,.75),.05+b)*mix(vec3(1.7,2.2,3.2),vec3(1.5,1.6,1.8),uClaro);
  vec3 f=normalize(vec3(.25,.3,-1.)), fx=normalize(cross(vec3(0,1,0),f)); c+=caja(d,f,fx,cross(f,fx),vec2(1.1,.2),.08+b)*vec3(1.1,1.3,1.8)*(1.-.9*uClaro);
  vec3 g=vec3(0.,1.,0.); c+=caja(d,g,vec3(1,0,0),vec3(0,0,1),vec2(.5,.3),.1+b)*vec3(2.4,2.4,2.5);
  c+=smoothstep(.1,-1.,d.y)*mix(vec3(.05,.05,.06),vec3(.25),uClaro);
  return c; }
vec3 brillo(vec3 r){float m=max(r.r,max(r.g,r.b));return r*m/(m+.10);}
vec3 tono(vec3 x){ return pow(clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.),vec3(1./2.2)); }
`, CAB = "#version 300 es\nprecision highp float;precision highp sampler2DShadow;\n";
const SOMBRA = `uniform sampler2DShadow uSom; uniform mat4 uLuz;
float sombra(vec3 p,float s){ vec3 q=(uLuz*vec4(p,1.)).xyz*.5+.5; float r=0.; for(int i=-1;i<2;i++)for(int j=-1;j<2;j++) r+=texture(uSom,vec3(q.xy+vec2(i,j)*s/1024.,q.z-.004)); return r/9.; }`;
const PROG = {
  moneda: [`layout(location=0) in vec3 p;layout(location=1) in vec3 n;layout(location=2) in vec4 a;layout(location=3) in vec4 b;layout(location=4) in vec4 c;uniform mat4 uVP;out vec3 P,N,L;out vec2 X;out vec3 TX,TZ;
vec3 g(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);} void main(){P=a.xyz+g(b,p*a.w);N=g(b,n);TX=g(b,vec3(1,0,0));TZ=g(b,vec3(0,0,1));L=vec3(p.x,p.y,p.z);X=c.xy;gl_Position=uVP*vec4(P,1.);}`,
  `in vec3 P,N,L;in vec2 X;in vec3 TX,TZ;uniform vec3 uOjo;uniform sampler2D uCara;out vec4 o;${LUZ}${SOMBRA}
void main(){vec3 n=normalize(N);float r=length(L.xz);vec3 ay=normalize(cross(TZ,TX));float cara=abs(dot(n,ay));
 if(cara>.9&&r<.29){vec2 u=vec2(L.x*sign(L.y),L.z)/.6+.5;float e=1./128.;vec2 g=vec2(texture(uCara,u+vec2(e,0)).r-texture(uCara,u-vec2(e,0)).r,texture(uCara,u+vec2(0,e)).r-texture(uCara,u-vec2(0,e)).r);n=normalize(n-(TX*g.x*sign(L.y)+TZ*g.y)*.9);}
 else if(cara<.2){float t=atan(L.z,L.x);n=normalize(n+normalize(cross(ay,n))*cos(t*70.)*.45);}
 vec3 v=normalize(uOjo-P),R=reflect(-v,n);vec3 F0=mix(vec3(1.,.60,.15),vec3(.90,.91,.94),X.y);float nv=max(dot(n,v),0.);vec3 F=F0+(1.-F0)*pow(1.-nv,5.);
 float s=sombra(P+n*.012,1.6);vec3 dl=normalize(vec3(-.55,.85,.55));
 vec3 c=cielo(R,.16)*F*mix(.28,1.,s)+F0*(.10+.10*uClaro+max(dot(n,dl),0.)*.5*s)+F0*cielo(n,.9)*.10; c*=X.x; o=vec4(tono(c),1.);}`],
  tapa: [`layout(location=0) in vec3 p;layout(location=1) in vec3 n;uniform mat4 uVP,uM;out vec3 P,N,L,M;void main(){P=(uM*vec4(p,1.)).xyz;N=mat3(uM)*n;L=p;M=n;gl_Position=uVP*vec4(P,1.);}`,
  `in vec3 P,N,L,M;uniform vec3 uOjo;uniform mat4 uM;out vec4 o;${LUZ}
void main(){vec3 m=normalize(M);if(abs(m.y)<.3&&L.y<1.24){float t=atan(L.z,L.x);m=normalize(m+vec3(-m.z,0,m.x)*sin(t*60.)*.12*smoothstep(1.03,1.06,L.y)*smoothstep(1.24,1.2,L.y));}
 float ran=smoothstep(.0,.012,max(abs(L.x)-.42,abs(L.z)-.075));if(m.y>.9&&L.y>1.25&&ran<1.)m=normalize(m+vec3(0,0,sign(L.z))*(1.-ran)*-.8);
 vec3 n=normalize(mat3(uM)*m),v=normalize(uOjo-P);if(dot(n,v)<0.)n=-n;vec3 F0=vec3(.62,.66,.74),F=F0+(1.-F0)*pow(1.-max(dot(n,v),0.),5.);vec3 c=cielo(reflect(-v,n),.1)*F+F0*(.12+.2*uClaro);
 if(L.y>1.25&&m.y>.3)c*=mix(.03,1.,smoothstep(-.012,.0,max(abs(L.x)-.42,abs(L.z)-.075)));if(L.y<1.21&&L.y>1.19)c*=.25;o=vec4(tono(c),1.);}`],
  // El vidrio: por delante dobla un poco lo que se ve a través; por detrás solo refleja
  vidrio: [`layout(location=0) in vec3 p;layout(location=1) in vec3 n;uniform mat4 uVP,uM,uV;out vec3 P,N,NV;void main(){P=(uM*vec4(p,1.)).xyz;N=mat3(uM)*n;NV=mat3(uV)*N;gl_Position=uVP*vec4(P,1.);}`,
  `in vec3 P,N,NV;uniform vec3 uOjo;uniform sampler2D uFondo;uniform vec2 uTam;uniform float uDelante,uF;out vec4 o;${LUZ}
void main(){vec3 n=normalize(N),v=normalize(uOjo-P);float s=dot(n,v)<0.?-1.:1.;n*=s;float nv=max(dot(n,v),.001),g=1.-nv,F=.04+.96*pow(g,5.);
 vec3 R=reflect(-v,n);vec3 r=cielo(R,0.)*F+cielo(reflect(-v,normalize(n+vec3(.05,-.04,.02))),.07)*F*.3*(1.-F);
 float cam=min(.085/nv,.8);vec3 ab=exp(-cam*mix(vec3(.5,.22,.27),vec3(1.0,.5,.42),uClaro));
 if(uDelante>.5){vec2 uv=gl_FragCoord.xy/uTam;vec2 d=-normalize(NV).xy*s*(pow(g,4.)*.075+g*g*.01);vec4 t=texture(uFondo,uv+d);float q=1.-dot(ab,vec3(.333));vec3 c=t.rgb*ab+vec3(.55,.85,.9)*pow(g,3.)*mix(.07,.0,uClaro);vec3 rf=tono(brillo(r));
  float m=max(rf.r,max(rf.g,rf.b));c=c*(1.-m*.9)+rf;float al=max(max(t.a,max(q*mix(.55,.8,uClaro),uClaro*.5*pow(g,2.5))),max(c.r,max(c.g,c.b)));o=vec4(min(c,vec3(1.)),min(al,1.))*uF;}
 else{vec3 rf=tono(brillo(r)*.5+vec3(.5,.8,.85)*pow(g,4.)*.05);float m=max(rf.r,max(rf.g,rf.b));float q=(1.-dot(ab,vec3(.333)))*mix(.25,.5,uClaro);o=vec4(rf,max(m,q))*uF;}}`],
  // Pedazos, grietas y costuras. Cada punto sabe a qué distancia está del golpe
  trozo: [`layout(location=0) in vec3 p;layout(location=1) in vec3 n;layout(location=2) in vec2 k;layout(location=3) in vec3 sn;uniform mat4 uVP,uM;uniform float uAncho;out vec3 P,N,S;out vec2 K;void main(){vec3 q=p;if(k.x>2.5)q+=n*uAncho;P=(uM*vec4(q,1.)).xyz;N=mat3(uM)*n;S=mat3(uM)*sn;K=k;gl_Position=uVP*vec4(P,1.);}`,
  `in vec3 P,N,S;in vec2 K;uniform vec3 uOjo;uniform float uHasta,uModo,uLado,uF;out vec4 o;${LUZ}
void main(){vec3 v=normalize(uOjo-P);if(uModo>.5){float ld=dot(normalize(S),v);if(ld*uLado<0.)discard;float z=smoothstep(uHasta,uHasta-.22,K.y);if(z<=0.)discard;
  if(K.x>2.5){vec3 c=uModo>1.5?mix(vec3(1.,.80,.42),vec3(.80,.56,.16),uClaro)*(.75+.5*cielo(reflect(-v,normalize(S)),.3).g*.3):mix(vec3(.86,.96,1.),vec3(.28,.40,.46),uClaro);float a=z*(uModo>1.5?.85:.8)*(uLado>0.?1.:.45)*uF;o=vec4(min(c,1.)*a,a);}
  else{vec3 n=normalize(N);if(dot(n,v)<0.)n=-n;vec3 c=tono(cielo(reflect(-v,n),.05)*.35+vec3(.25,.4,.42)*.12);float a=z*.5*(uModo>1.5?.3:1.)*uF;o=vec4(c*a,a);}return;}
 vec3 n=normalize(N);if(dot(n,v)<0.)n=-n;float g=1.-max(dot(n,v),.001);float e=step(1.5,K.x);float F=mix(.05+.95*pow(g,5.),.16,e);vec3 rf=tono(brillo(cielo(reflect(-v,n),.01)*F)+vec3(.10,.26,.27)*e*mix(.16,.12,uClaro)+vec3(.4,.6,.65)*pow(g,3.)*.05);
 float m=max(rf.r,max(rf.g,rf.b));float a=max(m,mix(mix(.05,.11,uClaro)+.3*uClaro*pow(g,3.),.42,e));o=vec4(rf,a)*uF;}`],
  piso: [`layout(location=0) in vec3 p;uniform mat4 uVP;uniform float uAlto;out vec3 P;void main(){P=vec3(p.x*4.6,uAlto,p.z*4.6);gl_Position=uVP*vec4(P,1.);}`,
  `in vec3 P;uniform vec3 uJar;uniform float uHay,uClaro;out vec4 o;${SOMBRA}
void main(){float r=length(P.xz*vec2(1.,1.15));float b=smoothstep(2.9,.2,r);float s=1.-sombra(P,2.6);float d=length(P.xz-uJar.xz-vec2(.18,-.16));float alto=uJar.y;float j=smoothstep(1.35+alto,.55,d)*uHay*mix(.75,.15,min(alto,1.));
 float luz=b*mix(.10,.0,uClaro);float k=max(s*.85,j)*smoothstep(4.,1.5,r);float a=k*mix(.0,.30,uClaro);vec3 c=vec3(.62,.72,1.)*luz*(1.-k);
 float cau=uHay*smoothstep(.5,.0,abs(length((P.xz-uJar.xz-vec2(.62,-.5))*vec2(1.,1.3))-.5))*.10*(1.-min(alto,1.));c+=vec3(.9,.95,1.)*cau*(1.-.5*uClaro);o=vec4(c,max(a,max(c.r,max(c.g,c.b))));}`],
  prof: [`layout(location=0) in vec3 p;layout(location=2) in vec4 a;layout(location=3) in vec4 b;uniform mat4 uVP;vec3 g(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}void main(){gl_Position=uVP*vec4(a.xyz+g(b,p*a.w),1.);}`, `void main(){}`],
  polvo: [`layout(location=0) in vec3 p;layout(location=2) in vec4 a;layout(location=3) in vec4 b;uniform mat4 uVP;out vec3 P,N;vec3 g(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}void main(){P=a.xyz+g(b,p*a.w);N=g(b,vec3(0,1,0));gl_Position=uVP*vec4(P,1.);}`,
  `in vec3 P,N;uniform vec3 uOjo;uniform float uF;out vec4 o;${LUZ}void main(){vec3 v=normalize(uOjo-P),n=normalize(N);if(dot(n,v)<0.)n=-n;vec3 c=tono(cielo(reflect(-v,n),.05)*.5+vec3(.2,.4,.42)*.5);float a=max(.35,max(c.r,max(c.g,c.b)));o=vec4(c,a)*uF;}`],
  copia: [`void main(){vec2 p=vec2(gl_VertexID%2,gl_VertexID/2)*4.-1.;gl_Position=vec4(p,0.,1.);}`, `uniform sampler2D uFondo;uniform vec2 uTam;out vec4 o;void main(){o=texture(uFondo,gl_FragCoord.xy/uTam);}`]
};

// ---- choques: cada contacto empuja lo justo para que no se metan uno en otro ----
const MC = 5000, CT = new Float64Array(MC * 20), CI = new Int32Array(MC * 2); let nc = 0, roce = .32;
const masa = b => { const a = b.ax; return b.coin ? (x, y, z) => { const d = (b.ia-b.it)*(x*a[0]+y*a[1]+z*a[2]); return [b.it*x+d*a[0], b.it*y+d*a[1], b.it*z+d*a[2]]; } : (x, y, z) => [b.it*x, b.it*y, b.it*z]; };
const IM = 1, IA = 2 / (A*A), IT = 1 / (A*A/4 + H*H/3);
const moneda = (p, q, k) => ({ coin: true, p, q, v: [0, 0, 0], w: [0, 0, 0], im: IM, ia: IA, it: IT, ax: [0, 1, 0], rim: new Float64Array(NP*6), plata: k % 6 === 4 ? 1 : 0, tono: .93+random()*.1, esc: 1, oc: 1, r: hypot(A, H) });
const bordes = b => { const x = gira(b.q, [1, 0, 0]), y = gira(b.q, [0, 1, 0]), z = gira(b.q, [0, 0, 1]); b.ax = y; for (let i = 0; i < NP; i++) { const c = A*cos(2*PI*i/NP), s = A*sin(2*PI*i/NP); for (let k = 0; k < 3; k++) { const m = b.p[k]+x[k]*c+z[k]*s; b.rim[i*6+k] = m+y[k]*H; b.rim[i*6+3+k] = m-y[k]*H; } } };
const toca = (B, i, j, x, y, z, nx, ny, nz, prof, mu, e) => { if (nc >= MC) return; const o = nc*20, a = B[i], b = j < 0 ? null : B[j]; CI[nc*2] = i; CI[nc*2+1] = j; nc++;
  const ax = x-a.p[0], ay = y-a.p[1], az = z-a.p[2]; let bx = 0, by = 0, bz = 0; CT[o] = nx; CT[o+1] = ny; CT[o+2] = nz; CT[o+3] = ax; CT[o+4] = ay; CT[o+5] = az;
  let vx = a.v[0]+a.w[1]*az-a.w[2]*ay, vy = a.v[1]+a.w[2]*ax-a.w[0]*az, vz = a.v[2]+a.w[0]*ay-a.w[1]*ax; const inv = (b, rx, ry, rz) => { const cx = ry*nz-rz*ny, cy = rz*nx-rx*nz, cz = rx*ny-ry*nx, c2 = cx*cx+cy*cy+cz*cz; if (!b.coin) return b.im + b.it*c2; const d = cx*b.ax[0]+cy*b.ax[1]+cz*b.ax[2]; return b.im + b.it*c2+(b.ia-b.it)*d*d; };
  let k = inv(a, ax, ay, az), kt = a.im + a.it*(ax*ax+ay*ay+az*az);
  if (b) { bx = x-b.p[0]; by = y-b.p[1]; bz = z-b.p[2]; vx -= b.v[0]+b.w[1]*bz-b.w[2]*by; vy -= b.v[1]+b.w[2]*bx-b.w[0]*bz; vz -= b.v[2]+b.w[0]*by-b.w[1]*bx; k += inv(b, bx, by, bz); kt += b.im + b.it*(bx*bx+by*by+bz*bz); }
  const vn = vx*nx+vy*ny+vz*nz; CT[o+6] = bx; CT[o+7] = by; CT[o+8] = bz; CT[o+9] = prof; CT[o+10] = 1/k; CT[o+11] = 1/kt; CT[o+12] = 0; CT[o+13] = CT[o+14] = CT[o+15] = 0; CT[o+16] = mu; CT[o+17] = vn < -1.4 ? -e*vn : 0; if (-vn > (a.golpe || 0)) a.golpe = -vn; };
const empuja = (b, rx, ry, rz, x, y, z, s) => { const v = b.v, w = b.w, m = b.im*s; v[0] += x*m; v[1] += y*m; v[2] += z*m; const cx = (ry*z-rz*y)*s, cy = (rz*x-rx*z)*s, cz = (rx*y-ry*x)*s; w[0] += b.it*cx; w[1] += b.it*cy; w[2] += b.it*cz; if (b.coin) { const a = b.ax, d = (b.ia-b.it)*(cx*a[0]+cy*a[1]+cz*a[2]); w[0] += d*a[0]; w[1] += d*a[1]; w[2] += d*a[2]; } };
const resuelve = (B, dt, sesgo) => { for (let c = 0; c < nc; c++) { const o = c*20, a = B[CI[c*2]], j = CI[c*2+1], b = j < 0 ? null : B[j], nx = CT[o], ny = CT[o+1], nz = CT[o+2], ax = CT[o+3], ay = CT[o+4], az = CT[o+5], bx = CT[o+6], by = CT[o+7], bz = CT[o+8];
  const rel = () => { let x = a.v[0]+a.w[1]*az-a.w[2]*ay, y = a.v[1]+a.w[2]*ax-a.w[0]*az, z = a.v[2]+a.w[0]*ay-a.w[1]*ax; if (b) { x -= b.v[0]+b.w[1]*bz-b.w[2]*by; y -= b.v[1]+b.w[2]*bx-b.w[0]*bz; z -= b.v[2]+b.w[0]*by-b.w[1]*bx; } rx = x; ry = y; rz = z; }; let rx, ry, rz; rel();
  const p = CT[o+9], meta = p < 0 ? p/dt : sesgo ? min(2.2, .18*max(0, p-.003)/dt) : 0; let d = (max(meta, CT[o+17])-(rx*nx+ry*ny+rz*nz))*CT[o+10]; const v = CT[o+12], n = max(0, v+d); d = n-v; CT[o+12] = n; if (d) { empuja(a, ax, ay, az, nx*d, ny*d, nz*d, 1); if (b) empuja(b, bx, by, bz, nx*d, ny*d, nz*d, -1); }
  rel(); const vn = rx*nx+ry*ny+rz*nz, k = CT[o+11], t0 = CT[o+13], t1 = CT[o+14], t2 = CT[o+15]; let x = t0-(rx-vn*nx)*k, y = t1-(ry-vn*ny)*k, z = t2-(rz-vn*nz)*k; const l = sqrt(x*x+y*y+z*z), m = CT[o+16]*n; if (l > m) { const s = l ? m/l : 0; x *= s; y *= s; z *= s; } CT[o+13] = x; CT[o+14] = y; CT[o+15] = z; x -= t0; y -= t1; z -= t2; empuja(a, ax, ay, az, x, y, z, 1); if (b) empuja(b, bx, by, bz, x, y, z, -1); } };
// Un punto contra una moneda
const contraMoneda = (B, i, j, x, y, z) => { const b = B[j], dx = x-b.p[0], dy = y-b.p[1], dz = z-b.p[2], a = b.ax, h = dx*a[0]+dy*a[1]+dz*a[2], M = .006; if (h > H+M || h < -H-M) return; const ex = dx-h*a[0], ey = dy-h*a[1], ez = dz-h*a[2], r = sqrt(ex*ex+ey*ey+ez*ez); if (r > A+M) return; const s = h < 0 ? -1 : 1, pf = H-s*h, pr = A-r; if (pf < pr || r < 1e-6) { toca(B, i, j, x, y, z, a[0]*s, a[1]*s, a[2]*s, pf, roce, .22); } else toca(B, i, j, x, y, z, ex/r, ey/r, ez/r, pr, roce, .22); };
const contraFrasco = (B, i, x, y, z) => { const M = .006; if (y < -1.10+M) toca(B, i, -1, x, y, z, 0, 1, 0, -1.10-y, .35, .25); if (y > 1.17-M) toca(B, i, -1, x, y, z, 0, -1, 0, y-1.17, .3, .25); const r = hypot(x, z), R = radioDentro(y); if (r > R-.05) { const k = (radioDentro(y+.01)-radioDentro(y-.01))/.02, l = sqrt(1+k*k), p = (r-R)/l; if (p > -M) toca(B, i, -1, x, y, z, -x/r/l, k/l, -z/r/l, min(p, .2), .25, .25); } };
// Dos monedas: se busca la dirección en que están menos metidas (también si se cruzan por el medio) y se separan por ahí
const SN = [0, 1, 0]; let SF = 0;
const separa = (a, b, x, y, z) => { const p = a.ax, q = b.ax; SF = 1e9; let nx = 0, ny = 1, nz = 0;
  const mide = (X, Y, Z) => { const l = sqrt(X*X+Y*Y+Z*Z); if (l < 1e-5) return; const s = (X*x+Y*y+Z*z < 0 ? -1 : 1)/l; X *= s; Y *= s; Z *= s; const u = X*p[0]+Y*p[1]+Z*p[2], v = X*q[0]+Y*q[1]+Z*q[2], f = A*(sqrt(max(0, 1-u*u))+sqrt(max(0, 1-v*v)))+H*(abs(u)+abs(v))-(X*x+Y*y+Z*z); if (f < SF) { SF = f; nx = X; ny = Y; nz = Z; } };
  mide(p[0], p[1], p[2]); mide(q[0], q[1], q[2]); mide(x, y, z); let k = x*p[0]+y*p[1]+z*p[2]; mide(x-k*p[0], y-k*p[1], z-k*p[2]); k = x*q[0]+y*q[1]+z*q[2]; mide(x-k*q[0], y-k*q[1], z-k*q[2]);
  mide(p[1]*q[2]-p[2]*q[1], p[2]*q[0]-p[0]*q[2], p[0]*q[1]-p[1]*q[0]); k = punto(p, q) < 0 ? -1 : 1; mide(p[0]+k*q[0], p[1]+k*q[1], p[2]+k*q[2]);
  for (let d = .2; d > .02 && SF > -.006; d *= .5) { const X = nx, Y = ny, Z = nz; mide(X+d, Y, Z); mide(X-d, Y, Z); mide(X, Y+d, Z); mide(X, Y-d, Z); mide(X, Y, Z+d); mide(X, Y, Z-d); }
  SN[0] = nx; SN[1] = ny; SN[2] = nz; return SF; };
const dosMonedas = (B, i, j, x, y, z) => { const a = B[i], b = B[j], M = .006; if (separa(a, b, x, y, z) < -M) return; const [nx, ny, nz] = SN, F = SF, n0 = nc;
  const cara = (c, o, s) => { const e = o.ax, u = nx*e[0]+ny*e[1]+nz*e[2], t = A*sqrt(max(0, 1-u*u))+H*abs(u); for (let k = 0; k < NP*2; k++) { const X = c.rim[k*3], Y = c.rim[k*3+1], Z = c.rim[k*3+2], dx = X-o.p[0], dy = Y-o.p[1], dz = Z-o.p[2], d = t-s*(dx*nx+dy*ny+dz*nz); if (d < -M || d > F+.02) continue; const h = dx*e[0]+dy*e[1]+dz*e[2]; if (dx*dx+dy*dy+dz*dz-h*h > (A+M)*(A+M) || abs(h) > H+M) continue; toca(B, i, j, X, Y, Z, nx, ny, nz, d, roce, .22); } };
  cara(a, b, 1); cara(b, a, -1); if (nc > n0) return;
  const punta = (c, s, k) => { const e = c.ax, u = nx*e[0]+ny*e[1]+nz*e[2], v = [nx-u*e[0], ny-u*e[1], nz-u*e[2]], l = max(.15, hypot(...v)); return c.p[k]+s*(v[k]/l*A+(u < 0 ? -H : H)*e[k]); };
  toca(B, i, j, (punta(a, -1, 0)+punta(b, 1, 0))/2, (punta(a, -1, 1)+punta(b, 1, 1))/2, (punta(a, -1, 2)+punta(b, 1, 2))/2, nx, ny, nz, F, roce, .22); };
const paso = (B, dt, acel, mundo) => {
  nc = 0; roce = mundo ? .1 : .32; const N = B.length; for (let i = 0; i < N; i++) { const b = B[i]; if (b.fijo) { if (b.coin) bordes(b); continue; } acel(b, dt); const s = hypot(...b.v); if (s > 15) b.v = por(b.v, 15/s); const g = hypot(...b.w); if (g > 40) b.w = por(b.w, 40/g); if (b.coin) bordes(b); else b.mp = b.pts.map(p => suma(b.p, gira(b.q, p))); }
  for (let i = 0; i < N; i++) { const a = B[i]; if (a.fijo) continue;
    if (a.coin) for (let k = 0; k < NP*2; k++) { const x = a.rim[k*3], y = a.rim[k*3+1], z = a.rim[k*3+2]; if (mundo) mundo(B, i, x, y, z); else contraFrasco(B, i, x, y, z); } else for (const p of a.mp) mundo(B, i, p[0], p[1], p[2]);
    for (let j = a.coin ? i+1 : 0; j < N; j++) { const b = B[j]; if (!b.coin || b.fijo || j === i) continue; const x = a.p[0]-b.p[0], y = a.p[1]-b.p[1], z = a.p[2]-b.p[2], r = a.r+b.r; if (x*x+y*y+z*z > r*r) continue;
      if (a.coin) { dosMonedas(B, i, j, x, y, z); } else for (const p of a.mp) contraMoneda(B, i, j, p[0], p[1], p[2]); } }
  for (let k = 0; k < 5; k++) resuelve(B, dt, true);
  for (const b of B) { if (b.fijo) continue; for (let k = 0; k < 3; k++) b.p[k] += b.v[k]*dt; const w = b.w, l = hypot(...w)*dt; if (l > 1e-7) b.q = qn(qmul(qeje(w[0]*dt/l, w[1]*dt/l, w[2]*dt/l, l), b.q)); }
  resuelve(B, dt, false); resuelve(B, dt, false);
  // Último seguro: por fuerte que se agite, ninguna moneda sale del vidrio
  if (!mundo) for (const b of B) { if (b.fijo) continue; for (let v = 0; v < 2; v++) { bordes(b); let p = .02, nx = 0, ny = 0, nz = 0; for (let k = 0; k < NP*2; k++) { const x = b.rim[k*3], y = b.rim[k*3+1], z = b.rim[k*3+2], r = hypot(x, z), d = r-radioDentro(y); if (d > p) { p = d; nx = -x/r; ny = 0; nz = -z/r; } if (-1.10-y > p) { p = -1.10-y; nx = nz = 0; ny = 1; } if (y-1.17 > p) { p = y-1.17; nx = nz = 0; ny = -1; } } if (p <= .02) break; p -= .015; b.p[0] += nx*p; b.p[1] += ny*p; b.p[2] += nz*p; } }
};

class Motor3D {
  constructor() {
    const c = this.c = document.createElement("canvas"); c.className = "bo-3d"; const gl = this.gl = c.getContext("webgl2", { alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: "low-power" }); if (!gl) throw new Error("sin WebGL2");
    this.M = []; this.S = []; this.polvo = []; this.fase = "entero"; this.q = [0, 0, 0, 1]; this.w = [0, 0, 0]; this.x = [0, 0, 0]; this.v = [0, 0, 0]; this.meta = [0, 0, 0]; this.debe = [0, 0, 0]; this.grieta = 0; this.tapa = 0; this.abierto = false; this.costura = false; this.cola = []; this.quieto = 0; this.cam = 0; this.t = 0; this.lento = 1; this.q = qeje(0, 1, 0, .5);
    this.reduce = matchMedia("(prefers-reduced-motion: reduce)"); this.prepara(); this.corte(.9, 1.25); this.gestos();
    c.addEventListener("webglcontextlost", e => { e.preventDefault(); this.perdido = true; }); c.addEventListener("webglcontextrestored", () => { this.perdido = false; this.va = null; this.prepara(); this.subeCorte(); this.despierta(); });
    document.addEventListener("visibilitychange", () => { if (!document.hidden) this.despierta(); });
  }
  prepara() {
    const gl = this.gl; this.P = {}; for (const k in PROG) { const p = gl.createProgram(); PROG[k].forEach((s, i) => { const h = gl.createShader(i ? gl.FRAGMENT_SHADER : gl.VERTEX_SHADER); gl.shaderSource(h, CAB + s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(k + ": " + gl.getShaderInfoLog(h)); gl.attachShader(p, h); }); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(k + ": " + gl.getProgramInfoLog(p)); const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const a = gl.getActiveUniform(p, i).name; u[a] = gl.getUniformLocation(p, a); } this.P[k] = { p, u }; }
    const buf = (t, d, uso = gl.STATIC_DRAW) => { const b = gl.createBuffer(); gl.bindBuffer(t, b); gl.bufferData(t, d, uso); return b; };
    const malla = (m, inst) => { const a = gl.createVertexArray(); gl.bindVertexArray(a); buf(gl.ARRAY_BUFFER, m.v); [0, 1].forEach(i => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 24, i*12); }); buf(gl.ELEMENT_ARRAY_BUFFER, m.i); let ib; if (inst) { ib = buf(gl.ARRAY_BUFFER, 400*48, gl.DYNAMIC_DRAW); [2, 3, 4].forEach(i => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 48, (i-2)*16); gl.vertexAttribDivisor(i, 1); }); } gl.bindVertexArray(null); return { a, n: m.i.length, ib }; };
    this.mm = malla(mallaMoneda(), true); this.mt = malla(mallaTapa()); this.mo = malla(mallaVidrio(false)); this.mi = malla(mallaVidrio(true));
    this.mp = malla({ v: new Float32Array([-1, 0, -1, 0, 1, 0, 1, 0, -1, 0, 1, 0, 1, 0, 1, 0, 1, 0, -1, 0, 1, 0, 1, 0]), i: new Uint16Array([0, 1, 2, 0, 2, 3]) }); this.md = malla({ v: new Float32Array([-1, 0, -.6, 0, 1, 0, .9, 0, -.4, 0, 1, 0, 0, 0, 1, 0, 1, 0]), i: new Uint16Array([0, 1, 2]) }, true);
    // Relieve de la moneda: la M de la app con su palomita
    const d = document.createElement("canvas"); d.width = d.height = 256; const g = d.getContext("2d"); g.fillStyle = "#555"; g.fillRect(0, 0, 256, 256); g.filter = "blur(2px)"; g.strokeStyle = "#fff"; g.lineCap = g.lineJoin = "round"; g.lineWidth = 24; g.beginPath(); g.moveTo(68, 116); g.lineTo(68, 186); g.moveTo(68, 116); g.lineTo(116, 164); g.lineTo(190, 78); g.lineTo(190, 186); g.stroke(); g.lineWidth = 4; g.beginPath(); g.arc(128, 128, 106, 0, 7); g.stroke();
    this.tc = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.tc); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, d); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    this.ts = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.ts); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, 1024, 1024); [[gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(x => gl.texParameteri(gl.TEXTURE_2D, ...x));
    this.fs = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fs); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.ts, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null); this.tam = null;
    const l = mira([-3.6, 6, 3.6], [0, 0, 0]), e = 3.4; this.luz = mm([1/e, 0, 0, 0, 0, 1/e, 0, 0, 0, 0, -2/14, 0, 0, 0, -1.0-2/14, 1], l);
  }
  lienzos(w, h) { if (this.tam && this.tam[0] === w && this.tam[1] === h) return; const gl = this.gl; if (this.tam) { gl.deleteFramebuffer(this.fa); gl.deleteFramebuffer(this.fb); gl.deleteTexture(this.tf); gl.deleteRenderbuffer(this.r1); gl.deleteRenderbuffer(this.r2); }
    this.tam = [w, h]; const n = min(4, gl.getParameter(gl.MAX_SAMPLES)); this.fa = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fa); this.r1 = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, this.r1); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.RGBA8, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, this.r1); this.r2 = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, this.r2); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, this.r2);
    this.tf = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.tf); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, h); [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(x => gl.texParameteri(gl.TEXTURE_2D, ...x)); this.fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.tf, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null); }
  corte(ang, s) { this.K = partir(ang, s); this.subeCorte(); }
  subeCorte() { const gl = this.gl; if (this.va) { gl.deleteVertexArray(this.va); gl.deleteBuffer(this.vb); } this.va = gl.createVertexArray(); gl.bindVertexArray(this.va); this.vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.vb); gl.bufferData(gl.ARRAY_BUFFER, this.K.datos, gl.STATIC_DRAW); [[3, 0], [3, 12], [2, 24], [3, 32]].forEach(([n, o], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 44, o); }); gl.bindVertexArray(null); }

  // ---- lo que se le pide desde la app ----
  // n: monedas. Con anima, entran o salen por la ranura de la tapa
  pon({ n, abierto = false, costura = false }, anima) {
    n = lim(Math.round(n), 0, TOPE); this.costura = costura; this.abierto = abierto; if (!this.ocupado()) { const hay = this.M.filter(m => !m.sale).length + this.cola.length, mueve = anima && !this.reduce.matches;
      if (!mueve) { this.M = Bote3D.PILA.slice(0, n).map((f, i) => moneda([f[0], f[1], f[2]], qn([f[3], f[4], f[5], f[6]]), i)); this.cola = []; this.tapa = abierto ? 1 : 0; }
      else { for (let i = hay; i < n; i++) this.cola.push(1); if (n < hay) { let k = hay-n; while (k && this.cola.length) { this.cola.pop(); k--; } this.altas(k).forEach((m, i) => { m.sale = -i*.09; m.de = [...m.p]; m.dq = m.q; m.fijo = true; }); } } }
    this.despierta(); }
  altas(k) { return this.M.filter(m => !m.sale && !m.fijo).sort((a, b) => b.p[1]-a.p[1]).slice(0, k); }
  ocupado() { return this.fase !== "entero"; }
  presiona(si) { if (this.ocupado()) return; if (si && !this.grieta) { const f = gira(qinv(this.q), uni([-.25, 0, 1])); this.corte(atan2(f[2], f[0]), 1.2); } this.aprieta = si; this.despierta(); }
  // Se parte. Quedan n monedas cuando se vuelve a armar
  rompe(n, fin) {
    this.aprieta = false; n = lim(Math.round(n), 0, TOPE); this.fin = fin; if (this.reduce.matches) { this.grieta = 0; this.fase = "entero"; this.pon({ n, abierto: false, costura: true }); if (fin) fin(); return; }
    while (this.cola.length) { this.cola.pop(); } this.M = this.M.filter(m => !m.fijo); this.queda = n; this.M.forEach(m => { m.caP = [...m.p]; m.caQ = m.q; }); this.M.forEach(m => m.va = true); this.altas(max(0, this.M.length-n)).forEach(m => m.va = false);
    const sale = (p, v0) => suma(this.x, gira(this.q, p)); this.M.forEach(m => { const f = m.p, l = hypot(f[0], f[2]) || 1, e = 2+random()*4.5; m.v = suma(suma(gira(this.q, m.v), this.v), gira(this.q, [f[0]/l*e, random()*1.5, f[2]/l*e])); m.w = gira(this.q, m.w); m.p = sale(m.p); m.q = qn(qmul(this.q, m.q)); });
    // Lejos del golpe salen pedazos grandes; los que caen duro se vuelven a partir
    const C = this.K.celdas, g = []; C.forEach((c, i) => { if (c.d < .75) { g.push([i]); return; } const o = g.find(x => x.g && x.cual === c.cual && x.length < 3 && hypot(...resta(C[x[0]].cen, c.cen)) < .62 && random() < .8); if (o) o.push(i); else { const x = [i]; x.g = 1; x.cual = c.cual; g.push(x); } });
    this.S = g.map(x => this.trozo(x)); this.S.forEach(b => { const d = hypot(...resta(b.cen, this.K.g)), f = uni([b.cen[0], b.cen[1]*.25, b.cen[2]]), k = .7+4.2*exp(-d*1.3); b.q = this.q; b.p = sale(b.cen); b.v = suma(suma(gira(this.q, por(f, k*(.7+random()*.6))), this.v), [0, random()*1.4, 0]); b.w = [0, 0, 0].map(() => (random()-.5)*(3+9*exp(-d))); });
    this.polvo = []; for (let i = 0; i < 90; i++) { const c = C[floor(random()**2*C.length)], p = sale(c.pts[floor(random()*c.pts.length)]), f = uni(resta(p, this.x)); this.polvo.push({ p, v: [f[0]*(1+random()*5), random()*5, f[2]*(1+random()*5)], q: qn([random()-.5, random()-.5, random()-.5, random()-.5]), e: uni([random()-.5, random()-.5, random()-.5]), g: 5+random()*16, s: .012+random()*.03 }); }
    this.tv = { p: [...this.x], q: this.q, v: [(random()-.5)*1.5, 5.5, -.8], w: [2.2, 1, 1.6] }; this.fase = "roto"; this.grieta = 0; this.ft = 0; this.lento = .16; this.agarra = null; this.despierta();
  }
  trozo(ids) { const C = this.K.celdas; let m = 0, c = [0, 0, 0]; ids.forEach(i => { const a = abs(C[i].area); m += a; c = suma(c, por(C[i].cen, a)); }); c = por(c, 1/m); const P = ids.flatMap(i => C[i].pts).map(p => resta(p, c)), pts = []; for (let i = 0; i < 14; i++) { const y = 1-2*(i+.5)/14, r = sqrt(1-y*y), a = i*2.39996, d = [r*cos(a), y, r*sin(a)]; let b = P[0], s = -9; for (const p of P) { const k = punto(p, d); if (k > s) { s = k; b = p; } } if (!pts.includes(b)) pts.push(b); }
    const r2 = P.reduce((s, p) => s + punto(p, p), 0) / P.length, im = 1 / max(.08, m*1.2); return { ids, cen: c, p: c, q: [0, 0, 0, 1], v: [0, 0, 0], w: [0, 0, 0], im, it: im / max(.006, r2*.55), pts, r: sqrt(max(...P.map(p => punto(p, p)))), ax: [0, 1, 0] }; }
  monta(el) { if (this.c.parentNode !== el) el.appendChild(this.c); this.despierta(); }
  foto(w, h) { const o = this.c.width, a = this.c.height, c = this.cam; this.cam = 0; this.dibuja(w, h); const d = document.createElement("canvas"); d.width = w; d.height = h; d.getContext("2d").drawImage(this.c, 0, 0); this.c.width = o; this.c.height = a; this.cam = c; this.despierta(); return d; }
  // La foto chica de Hoy: el mismo bote, quieto. No toca lo que se ve en la ventana
  fotoDe(e, w, h) { const g = {}; ["M", "cola", "tapa", "abierto", "costura", "fase", "q", "x", "w", "S", "polvo", "grieta", "cam"].forEach(k => g[k] = this[k]); Object.assign(this, { fase: "entero", M: [], cola: [], S: [], polvo: [], grieta: 0, cam: 0, q: qeje(0, 1, 0, .5), x: [0, 0, 0] }); this.pon(e); this.chico = true; const d = this.foto(w, h); this.chico = false; Object.assign(this, g); return d.toDataURL(); }
  // Por si la ventana se cerró a media rotura
  reinicia() { Object.assign(this, { fase: "entero", S: [], polvo: [], M: [], cola: [], grieta: 0, aprieta: false, cam: 0, fin: null, x: [0, 0, 0], v: [0, 0, 0], w: [0, 0, 0], debe: [0, 0, 0], meta: [0, 0, 0], agarra: null, lento: 1 }); }

  // ---- el dedo: uno lo gira y lo arrastra un poco; dos lo mueven y lo ladean ----
  gestos() {
    const c = this.c, D = new Map(); c.style.touchAction = "pan-y"; const enBote = e => { const r = c.getBoundingClientRect(), k = this.mitad()*2/r.height, x = (e.clientX-r.left-r.width/2)*k-this.x[0], y = -(e.clientY-r.top-r.height/2)*k-this.x[1]+(this.cam < .5 ? .3 : 0); return abs(x) < 1.3 && abs(y) < 1.55; };
    // En el frasco el dedo mueve el frasco; fuera de él, la ventana se desliza como siempre
    c.addEventListener("touchstart", e => { if (!this.ocupado() && enBote(e.touches[0])) { e.preventDefault(); e.stopPropagation(); } }, { passive: false }); c.addEventListener("touchmove", e => { if (D.size) { e.preventDefault(); e.stopPropagation(); } }, { passive: false });
    c.addEventListener("pointerdown", e => { if (this.ocupado() || !enBote(e)) return; D.set(e.pointerId, [e.clientX, e.clientY]); try { c.setPointerCapture(e.pointerId); } catch (x) {} this.agarra = true; c.classList.add("va"); this.despierta(); });
    c.addEventListener("pointermove", e => { const a = D.get(e.pointerId); if (!a) { c.style.cursor = !this.ocupado() && enBote(e) ? "grab" : ""; return; } const dx = e.clientX-a[0], dy = e.clientY-a[1], k = this.mitad()*2/c.clientHeight;
      if (D.size === 1) { this.debe[1] += dx*.0115; this.debe[0] += dy*.0115; this.meta[0] += dx*k*.5; this.meta[1] -= dy*k*.5; }
      else { const o = [...D].find(x => x[0] !== e.pointerId)[1], g = atan2(e.clientY-o[1], e.clientX-o[0])-atan2(a[1]-o[1], a[0]-o[0]); this.debe[2] -= atan2(sin(g), cos(g)); this.meta[0] += dx*k*.5; this.meta[1] -= dy*k*.5; }
      const l = .75; this.meta[0] = lim(this.meta[0], -l, l); this.meta[1] = lim(this.meta[1], -.25, .5); a[0] = e.clientX; a[1] = e.clientY; this.despierta(); });
    const fuera = e => { if (!D.delete(e.pointerId) || D.size) return; this.agarra = null; this.meta = [0, 0, 0]; c.classList.remove("va"); this.despierta(); }; c.addEventListener("pointerup", fuera); c.addEventListener("pointercancel", fuera);
    c.tabIndex = 0; c.addEventListener("keydown", e => { const k = { ArrowLeft: [1, -.5], ArrowRight: [1, .5], ArrowUp: [0, -.4], ArrowDown: [0, .4] }[e.key]; if (k) { e.preventDefault(); this.debe[k[0]] += k[1]; this.despierta(); } });
  }
  mitad() { return this.chico ? 1.5 : mez(2.24, 2.7, suave(this.cam)); }

  despierta() { this.quieto = 0; if (!this.raf && !this.perdido) { this.ta = 0; this.raf = requestAnimationFrame(t => this.cuadro(t)); } }
  cuadro(t) { this.raf = 0; if (!this.c.isConnected || document.hidden) return; const dt = this.ta ? lim((t-this.ta) / 1000, .004, .034) : .016; // nunca 0: se divide entre él
    this.ta = t; this.avanza(dt); const r = Math.min(devicePixelRatio || 1, 2), w = Math.round(this.c.clientWidth*r), h = Math.round(this.c.clientHeight*r); if (w && h) this.dibuja(w, h); if (this.quieto < .7 && !this.raf) this.raf = requestAnimationFrame(t => this.cuadro(t)); }
  avanza(dt) {
    this.t += dt; if (this.fase === "entero") this.entero(dt); else this.roto(dt); const c = this.fase === "roto" ? 1 : this.fase === "arma" ? 1-suave(this.ft/1.5) : 0; this.cam += (c-this.cam)*(1-exp(-dt*5));
    const ab = this.abierto && !this.agarra && this.fase === "entero" && hypot(this.w[0], this.w[2]) < .4 && gira(this.q, [0, 1, 0])[1] > .98 ? 1 : 0; if (this.fase === "entero") { this.tapa += lim(ab-this.tapa, -dt*3.2, dt*1.5); if (this.tapa > 0 && this.tapa < 1) this.quieto = 0; }
  }
  entero(dt) {
    const w0 = [...this.w], up = gira(this.q, [0, 1, 0]), k = 1-exp(-dt*22), d = por(this.debe, k); this.debe = resta(this.debe, d);
    if (this.agarra || hypot(...this.debe) > .002) this.w = por(d, 1/dt); else { const e = cruz(up, [0, 1, 0]), s = up[1] < -.95 ? [1, 0, 0] : e, a = hypot(...s) || 1, ang = Math.acos(lim(up[1], -1, 1)), y = this.w[1]; for (let i = 0; i < 3; i++) this.w[i] += (s[i]/a*ang*46-this.w[i]*11)*dt; this.w[1] = mez(this.w[1], y*exp(-dt*1.5), 1-min(1, ang)); }
    const g = hypot(...this.w); if (g > 14) this.w = por(this.w, 14/g); if (g > 1e-5) this.q = qn(qmul(qeje(...por(this.w, 1/g), min(g, 14)*dt), this.q));
    const alza = 1.25*abs(up[1])+sqrt(max(0, 1-up[1]*up[1]))-1.25, obj = [this.meta[0], this.meta[1]+(this.agarra ? .12 : 0)+max(0, alza), 0], tiem = this.grieta*.018, v0 = [...this.v];
    for (let i = 0; i < 3; i++) { this.v[i] += ((obj[i]-this.x[i])*240-this.v[i]*26)*dt; this.x[i] += this.v[i]*dt; } if (tiem) { this.x[0] += (random()-.5)*tiem; this.x[2] += (random()-.5)*tiem; }
    this.x[1] = max(this.x[1], max(0, alza)-.02);
    // Dentro del frasco: la gravedad y los tirones se ven al revés
    const inv = qinv(this.q), af = por(resta(this.v, v0), 1/dt), la = hypot(...af); const a = gira(inv, resta([0, -G, 0], la > 130 ? por(af, 130/la) : af)), w = gira(inv, this.w), al = gira(inv, por(resta(this.w, w0), 1/dt)), lal = hypot(...al), alf = lal > 120 ? por(al, 120/lal) : al;
    const mov = this.agarra || hypot(...this.debe) > .01 || g > .05 || hypot(...this.v) > .03 || this.grieta || this.aprieta; this.calma = mov ? 0 : (this.calma || 0)+dt; const fr = exp(-(dt/5)*(.25+max(0, this.calma-.9)*5));
    // Monedas que entran por la ranura
    this.tc2 = (this.tc2 || 0)-dt; if (this.cola.length && this.tc2 <= 0 && this.tapa < .02) { this.cola.pop(); this.tc2 = .075; const m = moneda([(random()-.5)*.06, 2.5, 0], qmul(qeje(1, 0, 0, PI/2), qeje(0, 1, 0, random()*6)), this.M.length); m.fijo = true; m.entra = -4; this.M.push(m); }
    for (const m of this.M) { if (m.entra != null) { m.entra -= G*.6*dt; m.p[1] += m.entra*dt; this.calma = 0; if (m.p[1] < .72) { m.fijo = false; m.v = [(random()-.5)*.8, max(m.entra, -6), (random()-.5)*.8]; m.w = [(random()-.5)*5, 0, (random()-.5)*5]; m.entra = null; } } else if (m.sale != null) { m.sale += dt*1.5; this.calma = 0; const u = suave(m.sale/.5), y = max(0, m.sale-.5); if (m.sale > 0) { m.p = [mez(m.de[0], 0, u), mez(m.de[1], .7, u)+y*y*9+y*1.5, mez(m.de[2], 0, u)]; m.q = slerp(m.dq, qeje(1, 0, 0, PI/2), u); } } }
    this.M = this.M.filter(m => !(m.sale > 1.05)); if (this.cola.length) this.calma = 0;
    const acel = (b, h) => { const p = b.p, c = cruz(w, p), cc = cruz(w, c), co = cruz(w, b.v), e = cruz(alf, p); for (let i = 0; i < 3; i++) { b.v[i] = (b.v[i]+(a[i]-cc[i]-2*co[i]-e[i])*h)*fr; b.w[i] = (b.w[i]-alf[i]*h)*fr; } };
    if (this.calma < 3.2) { for (let i = 0; i < 5; i++) paso(this.M, dt/5, acel, null); this.M.forEach(m => { const r = hypot(m.p[0], m.p[2]); if (!(r < 1.1 && abs(m.p[1]) < 1.35) && !m.fijo) { m.p = [(random()-.5)*.5, .5, (random()-.5)*.5]; m.v = [0, 0, 0]; m.w = [0, 0, 0]; m.q = [0, 0, 0, 1]; } }); this.quieto = 0; } else this.quieto += dt;
    if (this.aprieta) this.grieta = min(1, this.grieta+dt/1.2); else if (this.grieta) this.grieta = max(0, this.grieta-dt*3);
  }
  roto(dt) {
    this.ft += dt; this.quieto = 0;
    if (this.fase === "roto") {
      this.lento = this.ft < .55 ? .16 : min(1, this.lento+dt*2.2); const h = dt*this.lento, fr = exp(-(h/5)*(.06+max(0, this.ft-3.2)*4)), X = 2.15;
      const acel = (b, k) => { b.v[1] -= G*k; for (let i = 0; i < 3; i++) { b.v[i] *= fr; b.w[i] *= fr; } };
      const mundo = (B, i, x, y, z) => { const e = B[i].coin ? .3 : .12, M = .006; if (y < PISO+M) toca(B, i, -1, x, y, z, 0, 1, 0, PISO-y, B[i].coin ? .16 : .4, e); if (x > X) toca(B, i, -1, x, y, z, -1, 0, 0, x-X, .1, .2); if (x < -X) toca(B, i, -1, x, y, z, 1, 0, 0, -X-x, .1, .2); if (z > 1.9) toca(B, i, -1, x, y, z, 0, 0, -1, z-1.9, .1, .2); if (z < -2.3) toca(B, i, -1, x, y, z, 0, 0, 1, -2.3-z, .1, .2); };
      for (const b of this.S) b.golpe = 0; const B = [...this.S, ...this.M]; if (h > 0) for (let i = 0; i < 5; i++) paso(B, h/5, acel, mundo);
      const nue = []; this.S = this.S.filter(b => { if (b.ids.length < 2 || b.golpe < 6) return true; b.ids.forEach(i => { const t = this.trozo([i]), r = gira(b.q, resta(t.cen, b.cen)); t.p = suma(b.p, r); t.q = b.q; t.v = suma(suma(b.v, cruz(b.w, r)), por(uni(r), .7+random()*1.6)); t.v[1] = abs(t.v[1])*.4+random()*1.5; t.w = b.w.map(x => x+(random()-.5)*9); nue.push(t); }); return false; }); this.S.push(...nue);
      for (const p of this.polvo) { if (p.ya) continue; p.v[1] -= G*h; for (let i = 0; i < 3; i++) p.p[i] += p.v[i]*h; p.q = qn(qmul(qeje(...p.e, p.g*h), p.q)); if (p.p[1] < PISO+.008) { p.p[1] = PISO+.008; if (abs(p.v[1]) < 1.2) { p.ya = true; p.q = qeje(0, 1, 0, p.g); } p.v = [p.v[0]*.6, -p.v[1]*.35, p.v[2]*.6]; p.g *= .6; } }
      const T = this.tv; T.v[1] -= G*.8*h; T.p = suma(T.p, por(T.v, h)); const wl = hypot(...T.w); T.q = qn(qmul(qeje(...por(T.w, 1/wl), wl*h), T.q)); const u = gira(T.q, [0, 1, 0]), c0 = suma(T.p, gira(T.q, [0, 1.15, 0]));
      // La tapa aparta las monedas que pisa y se queda encima de ellas
      for (const m of this.M) { if (m.fijo) continue; const d = resta(m.p, c0), g = punto(d, u), s = g < 0 ? -1 : 1, k = abs(punto(m.ax, u)), pr = .12+H*k+A*sqrt(max(0, 1-k*k))-abs(g); if (pr <= 0 || hypot(...d)**2-g*g > .95) continue; const q = min(pr, .06)*.5; m.p = suma(m.p, por(u, s*q)); T.p = resta(T.p, por(u, s*q)); const vr = (punto(m.v, u)-punto(T.v, u))*s; if (vr < 0) { m.v = suma(m.v, por(u, -s*vr*.7)); T.v = suma(T.v, por(u, s*vr*.3)); } }
      const c = suma(T.p, gira(T.q, [0, 1.15, 0])), al = .87*sqrt(max(0, 1-u[1]*u[1]))+.12; if (c[1] < PISO+al) { T.p[1] += PISO+al-c[1]; T.v = [T.v[0]*.5, max(0, -T.v[1]*.25), T.v[2]*.5]; T.w = por(T.w, .55); const e = cruz(u, [0, u[1] < 0 ? -1 : 1, 0]); T.w = suma(T.w, por(e, .9)); }
      if (this.ft > 3.9) { this.fase = "arma"; this.ft = 0; this.S.forEach(b => { b.dp = [...b.p]; b.dq = b.q; }); this.M.forEach(m => { m.dp = [...m.p]; m.dq = m.q; }); T.dp = [...T.p]; T.dq = T.q; this.x = [0, 0, 0]; this.v = [0, 0, 0]; this.w = [0, 0, 0]; this.debe = [0, 0, 0]; const y = gira(this.q, [1, 0, 0]); this.q = qeje(0, 1, 0, atan2(-y[2], y[0])); }
    } else {
      // Se vuelve a armar: cada pedazo regresa a su sitio, el de la base primero
      const T = 1.5, f = (b, p, q, de) => { const u = suave((this.ft-de)/.85), s = sin(PI*u)*.5; b.p = b.dp.map((x, i) => mez(x, p[i], u)); b.p[1] += s; b.q = slerp(b.dq, q, u); };
      for (const b of this.S) f(b, gira(this.q, b.cen), this.q, .1+(b.cen[1]+1.25)*.2); for (const m of this.M) if (m.va) f(m, gira(this.q, m.caP), qn(qmul(this.q, m.caQ)), .05); else { const u = suave(this.ft/.7); m.p = [m.dp[0], m.dp[1]+u*u*2.4, m.dp[2]]; m.q = qn(qmul(qeje(0, 1, 0, u*5), m.dq)); m.esc = 1-suave((this.ft-.35)/.35); } f(this.tv, [0, 0, 0], this.q, .6);
      if (this.ft > T) { this.M = this.M.filter(m => m.va); this.M.forEach(m => { m.p = m.caP; m.q = m.caQ; m.v = [0, 0, 0]; m.w = [0, 0, 0]; }); this.S = []; this.polvo = []; this.fase = "entero"; this.costura = true; this.calma = 0; const k = this.fin; this.fin = null; if (k) k(); }
    }
  }

  dibuja(w, h) {
    const gl = this.gl, c = this.c; if (this.perdido) return; if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } this.lienzos(w, h); const claro = this.claro ? this.claro() : document.documentElement.classList.contains("claro") ? 1 : 0;
    const inc = mez(.2, .42, suave(this.cam)), D = 9.5, ojo = [0, D*sin(inc), D*cos(inc)], cen = [0, mez(this.chico ? .03 : .33, -.2, suave(this.cam)), 0], V = mira(suma(ojo, cen), cen), f = D/this.mitad(), n = 4, F = 17, VP = mm([f*h/w, 0, 0, 0, 0, f, 0, 0, 0, 0, (F+n)/(n-F), -1, 0, 0, 2*F*n/(n-F), 0], V), oj = suma(ojo, cen), J = matriz(this.q, this.x), ent = this.fase === "entero";
    // Monedas: dónde está cada una y cuánta luz le llega
    const M = this.M, d = new Float32Array(M.length*12); M.forEach((m, i) => { let p = m.p, q = m.q; if (ent) { p = suma(this.x, gira(this.q, p)); q = qn(qmul(this.q, q)); } let oc = 0; for (const b of M) { const y = b.p[1]-m.p[1]; if (y > .05 && y < .8 && hypot(b.p[0]-m.p[0], b.p[2]-m.p[2]) < .45) oc += 1-y; } m.oc += (1/(1+oc*.28)-m.oc)*.3; d.set([...p, m.esc, ...q, m.oc*m.tono, m.plata, 0, 0], i*12); });
    gl.bindBuffer(gl.ARRAY_BUFFER, this.mm.ib); gl.bufferSubData(gl.ARRAY_BUFFER, 0, d); if (this.polvo.length) { const e = new Float32Array(this.polvo.length*12); this.polvo.forEach((p, i) => e.set([...p.p, p.s, ...p.q], i*12)); gl.bindBuffer(gl.ARRAY_BUFFER, this.md.ib); gl.bufferSubData(gl.ARRAY_BUFFER, 0, e); }
    const usa = (k, m, x = {}) => { const P = this.P[k], u = P.u; gl.useProgram(P.p); const s = { uVP: VP, uOjo: oj, uClaro: claro, uLuz: this.luz, uTam: [w, h], uF: 1, uM: m, uV: V, ...x }; for (const a in u) { const v = s[a]; if (a === "uSom") gl.uniform1i(u[a], 1); else if (a === "uCara") gl.uniform1i(u[a], 2); else if (a === "uFondo") gl.uniform1i(u[a], 0); else if (typeof v === "number") gl.uniform1f(u[a], v); else if (v && v.length === 16) gl.uniformMatrix4fv(u[a], false, v); else if (v && v.length === 3) gl.uniform3fv(u[a], v); else if (v) gl.uniform2fv(u[a], v); } return u; };
    const pinta = (m, k) => { gl.bindVertexArray(m.a); if (k == null) gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_SHORT, 0); else if (k) gl.drawElementsInstanced(gl.TRIANGLES, m.n, gl.UNSIGNED_SHORT, 0, k); };
    // La tapa: puesta, a un lado cuando el bote está abierto, o cayendo si se rompió
    let tq = this.q, tp = this.x; if (!ent) { tq = this.tv.q; tp = this.tv.p; } else if (this.tapa > 0) { const u = suave(this.tapa), q1 = qmul(qeje(0, 1, 0, -.5), qeje(1, 0, 0, -1.2)), de = suma(this.x, gira(this.q, [0, 1.15, 0])), a = [1.18, -.46, -.95]; tq = slerp(qmul(this.q, qeje(0, 1, 0, min(1, this.tapa*2)*-2)), q1, suave(this.tapa*1.4-.4)); const c0 = de.map((x, i) => mez(x, a[i], suave(this.tapa*1.5-.5))); c0[1] += sin(PI*min(1, u))*.55+(u < .99 ? .0 : 0); tp = resta(c0, gira(tq, [0, 1.15, 0])); } const TM = matriz(tq, tp);
    gl.enable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.depthMask(true); gl.disable(gl.BLEND);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, null); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fs); gl.viewport(0, 0, 1024, 1024); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 2); usa("prof", null, { uVP: this.luz }); pinta(this.mm, M.length); gl.vertexAttrib4f(2, ...tp, 1); gl.vertexAttrib4f(3, ...tq); pinta(this.mt); gl.disable(gl.POLYGON_OFFSET_FILL);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.ts); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, this.tc); gl.activeTexture(gl.TEXTURE0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fa); gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const hay = ent ? 1 : this.fase === "arma" ? suave(this.ft-.5) : 0; gl.enable(gl.BLEND); gl.depthMask(false); usa("piso", null, { uAlto: PISO, uJar: [this.x[0], max(0, this.x[1]), this.x[2]], uHay: hay }); pinta(this.mp); gl.depthMask(true); gl.disable(gl.BLEND);
    gl.activeTexture(gl.TEXTURE0); usa("tapa", TM); pinta(this.mt); usa("moneda", null); pinta(this.mm, M.length);
    gl.enable(gl.BLEND); gl.depthMask(false); const grietas = (lado) => { const g = this.grieta > 0, cos2 = this.costura && !g; if (!g && !this.costura) return; const P = usa("trozo", J, { uHasta: g ? this.grieta**1.3*3.1+.05 : .86, uModo: g ? 1 : 2, uLado: lado, uAncho: g ? .014 : .016 }); gl.bindVertexArray(this.va); for (const c of this.K.celdas) { if (cos2 && c.d > 1.2) continue; gl.drawArrays(gl.TRIANGLES, c.cara, c.fin-c.cara); } };
    if (ent) { gl.enable(gl.CULL_FACE); usa("vidrio", J, { uDelante: 0 }); gl.cullFace(gl.FRONT); pinta(this.mo); gl.cullFace(gl.BACK); pinta(this.mi); gl.disable(gl.CULL_FACE); grietas(-1); }
    else { const S = this.S.flatMap(b => b.ids.map(i => ({ b, c: this.K.celdas[i] }))), dv = uni(ojo); S.forEach(s => { s.z = punto(suma(s.b.p, gira(s.b.q, resta(s.c.cen, s.b.cen))), dv); }); S.sort((a, b) => a.z-b.z); const P = usa("trozo", J, { uModo: 0, uHasta: 9, uLado: 1, uAncho: 0 }); gl.bindVertexArray(this.va); for (const { b, c } of S) { gl.uniformMatrix4fv(P.uM, false, matriz(b.q, resta(b.p, gira(b.q, b.cen)))); gl.drawArrays(gl.TRIANGLES, c.ini, c.cinta-c.ini); } if (this.polvo.length) { usa("polvo", null, { uF: this.fase === "arma" ? 1-suave(this.ft) : 1 }); pinta(this.md, this.polvo.length); } }
    gl.depthMask(true); gl.disable(gl.BLEND); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.fa); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.fb); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.bindTexture(gl.TEXTURE_2D, this.tf); gl.disable(gl.DEPTH_TEST); usa("copia"); gl.bindVertexArray(null); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.enable(gl.DEPTH_TEST);
    if (ent) { gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK); usa("vidrio", J, { uDelante: 1 }); pinta(this.mo); gl.disable(gl.CULL_FACE); gl.enable(gl.BLEND); gl.depthMask(false); grietas(1); gl.depthMask(true); gl.disable(gl.BLEND); usa("tapa", TM); pinta(this.mt); }
  }
}
return { TOPE, PILA: [[-0.111,-1.035,-0.383,-0.586,0.033,0.81,0.022],[-0.381,-1.013,0.39,0.881,-0.053,-0.471,-0.005],[0.325,-1,0.411,-0.723,0.082,0.685,-0.033],[0.203,-0.952,-0.431,0.132,0.924,-0.1,0.343],[0.493,-0.913,0.282,-0.886,0.057,-0.419,-0.191],[0.444,-0.908,-0.346,0.041,0.477,-0.145,0.866],[-0.397,-0.89,0.408,0.848,-0.107,-0.519,-0.005],[-0.187,-0.794,0.389,0.863,-0.208,-0.46,-0.013],[-0.735,-0.758,-0.122,-0.182,0.047,0.814,0.55],[-0.466,-0.733,-0.361,0.55,-0.516,0.273,0.597],[0.525,-0.727,-0.212,-0.196,-0.222,-0.122,0.947],[0.015,-0.715,0.794,0.589,-0.401,0.429,-0.555],[-0.176,-0.706,-0.785,0.594,0.231,-0.376,-0.673],[0.405,-0.703,0.39,0.105,0.14,0.962,0.21],[0.368,-0.65,0.161,-0.965,0.167,-0.059,-0.193],[-0.138,-0.643,-0.349,-0.576,0.66,-0.259,-0.408],[-0.251,-0.635,0.359,0.206,0.068,0.941,0.258],[-0.243,-0.604,-0.359,-0.763,-0.578,-0.188,0.22],[-0.707,-0.575,-0.103,-0.443,0.196,0.742,0.463],[-0.175,-0.542,0.37,0.265,0.957,-0.119,-0.026],[0.149,-0.536,-0.546,-0.637,-0.638,-0.422,0.094],[0.416,-0.444,0.008,0.321,-0.296,-0.894,-0.096],[-0.669,-0.43,-0.069,-0.363,-0.584,0.311,-0.657],[0.484,-0.421,-0.138,-0.111,-0.905,0.314,-0.263],[-0.571,-0.416,0.565,-0.674,0.599,0.123,-0.413],[0.75,-0.415,0.298,0.077,0.331,0.707,-0.62],[0.24,-0.381,0.51,-0.007,-0.066,-0.994,-0.084],[0.465,-0.258,-0.13,0.849,-0.323,-0.381,0.175],[0.537,-0.245,-0.259,-0.341,-0.828,0.172,0.41],[-0.661,-0.219,-0.132,-0.13,0.035,0.882,0.452],[-0.515,-0.173,0.086,-0.104,0.105,0.905,0.398],[-0.315,-0.128,0.221,-0.78,0.33,0.425,0.319],[-0.271,-0.123,-0.502,-0.219,-0.058,-0.93,-0.291],[0.539,-0.114,-0.293,-0.312,-0.889,0.255,0.216],[-0.498,-0.106,-0.3,0.372,0.914,-0.14,0.085],[-0.196,-0.042,-0.526,0.301,0.85,0.023,-0.432],[0.449,-0.028,-0.452,0.157,-0.377,-0.895,-0.181],[0.311,0.019,0.533,-0.557,-0.613,0.182,-0.53],[-0.162,0.019,0.166,0.281,0.057,-0.781,-0.555],[-0.14,0.052,-0.548,0.945,-0.266,0.126,0.142],[-0.076,0.057,0.23,0.801,-0.411,-0.221,-0.375],[0.445,0.062,0.49,-0.512,-0.481,0.282,-0.654],[0.151,0.073,0.562,-0.789,0.454,0.211,0.357],[0.025,0.073,0.552,-0.38,0.036,0.728,0.569],[-0.114,0.088,0.55,0.539,-0.151,-0.629,-0.54],[0.328,0.129,-0.548,-0.898,0.28,0.141,-0.308],[0.535,0.255,0.45,0.702,-0.347,-0.377,-0.494],[-0.624,0.297,0.482,-0.142,0.562,0.651,0.491],[0.279,0.308,-0.575,-0.095,0.617,-0.417,0.66],[-0.429,0.375,0.072,0.167,0.543,0.511,-0.645],[0.309,0.414,0.15,0.4,-0.74,0.296,-0.453],[0.681,0.422,0.382,-0.175,-0.56,-0.612,0.53],[0.034,0.455,-0.368,-0.072,0.479,-0.683,0.547],[0.672,0.456,-0.276,-0.781,0.616,0.081,-0.071],[-0.526,0.476,-0.443,0.32,0.443,0.734,-0.402],[0.305,0.481,0.056,0.826,0.028,-0.267,0.496],[0.236,0.502,-0.592,-0.829,0.371,0.345,-0.235],[-0.073,0.533,-0.31,-0.681,-0.579,0.132,0.429],[-0.703,0.537,-0.287,-0.447,-0.112,0.67,-0.582],[-0.029,0.549,0.619,-0.776,-0.212,0.528,0.272],[-0.124,0.599,-0.196,0.056,-0.49,0.691,-0.528],[-0.216,0.726,0.274,-0.056,0.857,-0.464,-0.218]], crear() { try { return new Motor3D(); } catch (e) { console.error(e); return null; } }, _: { moneda, paso, TOPE, G, bordes, separa } };
})();
