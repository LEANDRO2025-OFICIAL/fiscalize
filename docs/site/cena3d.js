/* Cena 3D da abertura: folhas, pranchetas, pastas e elos com espessura, sombra e página desenhada.
   WebGL2 puro, sem biblioteca. Sem WebGL2 devolve null e a página fica só com o fundo.
   Uso: var cena = LSCena(canvas, tema); cena.quadro(estado, segundos, intervalo). */
(function () {
  'use strict';

  var LUZ = [-.42, .62, .66];

  var COMUM = [
    'uniform mat4 vp; uniform vec2 desvio;',
    'vec3 rodar(vec4 q, vec3 v){ return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v); }',
    // Laje de cantos redondos (anel=0) ou elo de corrente (anel=1), curvada no eixo y.
    'void forma(out vec3 p, out vec3 n, out vec2 uv){',
    ' vec2 meio=tam.xy*.5; vec2 q=vec2(canto.x*(meio.x-pos.w)+canto.z*pos.w, canto.y*(meio.y-pos.w)+canto.w*pos.w);',
    ' if(anel>.5){ q+=canto.zw*tam.z*lado.x; p=vec3(q,tam.z*lado.y); n=vec3(canto.zw*lado.x,lado.y); uv=vec2(0.); }',
    ' else { p=vec3(q,lado.y*tam.z*.5); n=mix(vec3(0.,0.,lado.y),vec3(canto.zw,0.),lado.x);',
    '  uv=q/tam.xy+.5; float h=q.y/tam.y; p.z+=tam.w*h*h*tam.y; n=normalize(vec3(n.x,n.y-2.*tam.w*h*n.z,n.z)); }',
    ' p=rodar(giro,p)+pos.xyz; n=rodar(giro,n);',
    '}'
  ].join('\n');
  var ENTRA = [
    '#version 300 es', 'precision highp float;',
    'layout(location=0) in vec4 canto; layout(location=1) in vec2 lado;',
    'layout(location=2) in vec4 pos; layout(location=3) in vec4 giro; layout(location=4) in vec4 tam;',
    'layout(location=5) in vec4 cor; layout(location=6) in vec4 extra;', // extra: folha, brilho, apagado, livre
    'uniform float anel;'
  ].join('\n');

  var AR = [
    'uniform vec2 janela; uniform vec3 fundo, brilhoFundo; uniform vec2 foco;',
    'vec3 ar(vec2 s){ vec2 d=(s-foco)*vec2(janela.x/janela.y,1.); return fundo+brilhoFundo*exp(-dot(d,d)*2.6); }',
    'vec3 sair(vec3 c){ return pow(clamp(c,0.,1.),vec3(1./2.2)); }'
  ].join('\n');

  var VERT = [ENTRA, COMUM, AR,
    'uniform mat4 sombraVP; uniform vec4 grade; uniform vec3 olho; uniform vec2 nevoa;',
    'out vec4 va; out vec3 vn, vp3, vs; out vec2 vuv; flat out vec4 vcor; flat out vec3 vex; out float frente;',
    'void main(){ vec3 p,n; vec2 uv; forma(p,n,uv); vn=n; vp3=p;',
    ' vs=(sombraVP*vec4(p+n*.03,1.)).xyz*.5+.5; vcor=cor; vex=extra.xyz;',
    ' frente=(lado.x<.5&&lado.y>0.&&anel<.5)?1.:0.;',
    ' float f=max(extra.x,0.); vec2 c=vec2(mod(f,grade.x),floor(f/grade.x));',
    ' vuv=(c+vec2(uv.x,1.-uv.y)*(1.-2.*grade.zw)+grade.zw)/grade.xy;',
    ' gl_Position=vp*vec4(p,1.); gl_Position.xy+=desvio*gl_Position.w;',
    ' va=vec4(ar(gl_Position.xy/max(gl_Position.w,.1)*.5+.5),clamp(smoothstep(nevoa.x,nevoa.y,length(olho-p))*.96+extra.z,0.,1.)); }'
  ].join('\n');

  var FRAG = ['#version 300 es', 'precision highp float; precision highp sampler2DShadow;',
    'in vec4 va; in vec3 vn, vp3, vs; in vec2 vuv; flat in vec4 vcor; flat in vec3 vex; in float frente;',
    'uniform sampler2D folhas; uniform sampler2DShadow sombra; uniform vec3 olho, luz, brilhoFundo; uniform float comSombra;',
    'out vec4 saida;',
    'vec3 sair(vec3 c){ return pow(clamp(c,0.,1.),vec3(1./2.2)); }',
    'void main(){',
    ' vec3 n=normalize(vn), v=normalize(olho-vp3); if(dot(n,v)<0.) n=-n;',
    ' vec3 base=vcor.rgb; if(vex.x>=0.&&frente>.5) base=texture(folhas,vuv).rgb*mix(vec3(1.),vcor.rgb,.25);',
    ' float s=1.;',
    ' if(comSombra>.5&&all(greaterThan(vs.xy,vec2(.01)))&&all(lessThan(vs.xy,vec2(.99)))){',
    '  float t=1.3/1024.; vec3 q=vec3(vs.xy,vs.z-.0016);',
    '  s=(texture(sombra,q+vec3(-t,-t*.4,0.))+texture(sombra,q+vec3(t*.4,-t,0.))+texture(sombra,q+vec3(t,t*.4,0.))+texture(sombra,q+vec3(-t*.4,t,0.)))*.25; }',
    ' float d=max(dot(n,luz),0.)*s;',
    ' float e=0.; if(vex.y>.15) e=pow(max(dot(n,normalize(luz+v)),0.),mix(18.,90.,vex.y))*vex.y*s;',
    ' float borda=1.-max(dot(n,v),0.); borda*=borda*borda;',
    ' vec3 c=base*(vec3(1.,.965,.9)*d*1.02+vec3(.27,.31,.38)*(.68+.32*n.y)+.05);',
    ' c+=vec3(1.,.97,.92)*e*.75+brilhoFundo*borda*1.1;',
    ' c=mix(c,va.rgb,va.a); saida=vec4(sair(c),1.); }'
  ].join('\n');

  var VFUNDO = '#version 300 es\nprecision highp float; void main(){ vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.); gl_Position=vec4(p,.99999,1.); }';
  var FFUNDO = ['#version 300 es', 'precision highp float; out vec4 saida;', AR,
    'void main(){ vec3 c=sair(ar(gl_FragCoord.xy/janela)); c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/255.; saida=vec4(c,1.); }'].join('\n');
  var VSOMBRA = [ENTRA, COMUM, 'void main(){ vec3 p,n; vec2 uv; forma(p,n,uv); gl_Position=vp*vec4(p,1.); gl_Position.xy+=desvio*0.; }'].join('\n');
  var FSOMBRA = '#version 300 es\nprecision lowp float; void main(){}';

  /* Contas pequenas de vetor, quatérnio e matriz. */
  function quat(r) {
    var x = r[0] / 2, y = r[1] / 2, z = r[2] / 2, a = Math.sin(x), b = Math.cos(x), c = Math.sin(y), d = Math.cos(y), e = Math.sin(z), f = Math.cos(z);
    return [a * d * f - b * c * e, b * c * f + a * d * e, b * d * e - a * c * f, b * d * f + a * c * e]; // ordem x, y, z
  }
  function vezes(a, b) {
    return [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
      a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
  }
  function rodar(q, v) {
    var x = q[1] * v[2] - q[2] * v[1] + q[3] * v[0], y = q[2] * v[0] - q[0] * v[2] + q[3] * v[1], z = q[0] * v[1] - q[1] * v[0] + q[3] * v[2];
    return [v[0] + 2 * (q[1] * z - q[2] * y), v[1] + 2 * (q[2] * x - q[0] * z), v[2] + 2 * (q[0] * y - q[1] * x)];
  }
  function entre(a, b, t) { return a + (b - a) * t; }
  function entre3(a, b, t) { return [entre(a[0], b[0], t), entre(a[1], b[1], t), entre(a[2], b[2], t)]; }
  function girar(a, b, t) {
    var s = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3] < 0 ? -1 : 1;
    var r = [0, 1, 2, 3].map(function (i) { return entre(a[i], b[i] * s, t); });
    var m = Math.hypot(r[0], r[1], r[2], r[3]) || 1;
    return r.map(function (v) { return v / m; });
  }
  function suave(t) { t = Math.max(0, Math.min(1, t)); return t * t * t * (t * (t * 6 - 15) + 10); }
  function norma(v) { var m = Math.hypot(v[0], v[1], v[2]); return [v[0] / m, v[1] / m, v[2] / m]; }
  function cruz(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function mira(o, a) {
    var z = norma([o[0] - a[0], o[1] - a[1], o[2] - a[2]]), x = norma(cruz([0, 1, 0], z)), y = cruz(z, x);
    return [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0,
      -(x[0] * o[0] + x[1] * o[1] + x[2] * o[2]), -(y[0] * o[0] + y[1] * o[1] + y[2] * o[2]), -(z[0] * o[0] + z[1] * o[1] + z[2] * o[2]), 1];
  }
  function mult(a, b) {
    var r = new Float32Array(16);
    for (var i = 0; i < 4; i++) for (var j = 0; j < 4; j++) r[i * 4 + j] = a[j] * b[i * 4] + a[4 + j] * b[i * 4 + 1] + a[8 + j] * b[i * 4 + 2] + a[12 + j] * b[i * 4 + 3];
    return r;
  }
  function linear(hex) {
    return [1, 3, 5].map(function (i) { return Math.pow(parseInt(hex.substr(i, 2), 16) / 255, 2.2); });
  }

  /* Malhas: a laje tem frente, verso e lateral; o elo é um tubo em volta do mesmo contorno. */
  function malhaLaje() {
    var v = [], k = [], fila = [], N = 4, M = 4, i;
    for (i = 0; i <= N; i++) { var a = Math.PI / 2 * (1 - i / N); fila.push([1, Math.cos(a), Math.sin(a)]); }
    for (i = 1; i < M; i++) fila.push([1 - 2 * i / M, 1, 0]);
    for (i = 0; i <= N; i++) { var b = -Math.PI / 2 * i / N; fila.push([-1, Math.cos(b), Math.sin(b)]); }
    [1, -1].forEach(function (z) {
      var ini = v.length / 6;
      fila.forEach(function (f) { v.push(-1, f[0], -f[1], f[2], 0, z, 1, f[0], f[1], f[2], 0, z); });
      for (i = 0; i < fila.length - 1; i++) { var o = ini + i * 2; k.push(o, o + 2, o + 1, o + 1, o + 2, o + 3); }
    });
    var volta = fila.map(function (f) { return [1, f[0], f[1], f[2]]; }).concat(fila.slice().reverse().map(function (f) { return [-1, f[0], -f[1], f[2]]; }));
    var ini2 = v.length / 6;
    volta.forEach(function (c) { v.push(c[0], c[1], c[2], c[3], 1, 1, c[0], c[1], c[2], c[3], 1, -1); });
    for (i = 0; i < volta.length; i++) { var p = ini2 + i * 2, q = ini2 + (i + 1) % volta.length * 2; k.push(p, q, p + 1, p + 1, q, q + 1); }
    return { v: v, k: k };
  }
  // Papel fino não mostra a lateral: frente e verso com poucas faces.
  function malhaPapel() {
    var v = [], k = [], M = 4;
    [1, -1].forEach(function (z) {
      var ini = v.length / 6, i;
      for (i = 0; i <= M; i++) { var x = 1 - 2 * i / M, b = i % M ? 0 : x; v.push(x, -1, b, -1, 0, z, x, 1, b, 1, 0, z); }
      for (i = 0; i < M; i++) { var o = ini + i * 2; k.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
    });
    return { v: v, k: k };
  }
  function malhaElo() {
    var v = [], k = [], volta = [], N = 7, T = 9, i, j;
    [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]].forEach(function (c) {
      for (i = 0; i <= N; i++) { var a = Math.PI / 2 * (c[2] + i / N); volta.push([c[0], c[1], Math.cos(a), Math.sin(a)]); }
    });
    volta.forEach(function (c) { for (j = 0; j < T; j++) { var b = j / T * Math.PI * 2; v.push(c[0], c[1], c[2], c[3], Math.cos(b), Math.sin(b)); } });
    for (i = 0; i < volta.length; i++) for (j = 0; j < T; j++) {
      var p = i * T, q = (i + 1) % volta.length * T, u = (j + 1) % T;
      k.push(p + j, q + j, p + u, p + u, q + j, q + u);
    }
    return { v: v, k: k };
  }

  // Frente da caixa de arquivo: etiqueta com o título e o furo por onde se puxa.
  function frenteDeCaixa(g, L, A, d) {
    var m = L * .1, y = A * .13, h = A * .4, corpo = L * .125;
    g.fillStyle = d.fundo; g.fillRect(0, 0, L, A);
    g.fillStyle = '#fbfaf5'; g.fillRect(m, y, L - 2 * m, h);
    g.fillStyle = d.cor; g.fillRect(m, y, L - 2 * m, A * .022);
    g.textBaseline = 'alphabetic'; g.fillStyle = '#12263a';
    do { g.font = '600 ' + corpo + 'px "Source Serif 4",Georgia,serif'; corpo *= .95; } while (g.measureText(d.titulo).width > L - 3 * m);
    g.fillText(d.titulo, m * 1.5, y + A * .13);
    g.font = '500 ' + L * .062 + 'px "Plex",sans-serif'; g.fillStyle = '#4b6072'; g.fillText(d.sub, m * 1.5, y + A * .19);
    g.fillStyle = '#b9c6d0'; [.25, .3, .35].forEach(function (v, i) { g.fillRect(m * 1.5, y + A * v, (L - 3 * m) * [1, .86, .55][i], A * .009); });
    g.fillStyle = '#021521'; g.beginPath(); g.arc(L / 2, A * .74, L * .11, 0, 6.2832); g.fill();
    g.strokeStyle = '#ffffff30'; g.lineWidth = L * .012; g.stroke();
  }

  /* Página desenhada: título legível, texto em traços, tabela, gráfico, calendário ou código. */
  function pagina(g, L, A, d) {
    if (d.tipo === 'caixa') { frenteDeCaixa(g, L, A, d); return; }
    var m = L * .1, cor = d.cor || '#1e3a7b', y = A * .085, i, j, x;
    var fundo = d.fundo || '#fbfaf5', tinta = d.tinta || '#1d2a3a', traco = d.traco || '#a9b2bb';
    var sem = 1; for (i = 0; i < d.titulo.length; i++) sem = (sem * 31 + d.titulo.charCodeAt(i)) % 9973;
    function acaso() { sem = (sem * 16807 + 11) % 2147483647; return sem / 2147483647; }
    function linha(x0, y0, w, h, c) { g.fillStyle = c || traco; g.beginPath(); g.roundRect(x0, y0, w, h, h / 2); g.fill(); }
    function paragrafo(n, w0) { for (var p = 0; p < n; p++) { linha(m, y, (w0 || L - 2 * m) * (p === n - 1 ? .45 + acaso() * .3 : .93 + acaso() * .07), A * .0085); y += A * .0235; } y += A * .016; }
    g.fillStyle = fundo; g.fillRect(0, 0, L, A);
    g.fillStyle = cor; g.fillRect(m, y - A * .022, L * .16, A * .009);
    g.textBaseline = 'alphabetic'; g.fillStyle = tinta;
    var corpo = L * .092; g.font = '600 ' + corpo + 'px "Serifa","Source Serif 4",Georgia,serif';
    d.titulo.split('\n').forEach(function (t) { while (g.measureText(t).width > L - 2 * m) { corpo *= .94; g.font = '600 ' + corpo + 'px "Serifa","Source Serif 4",Georgia,serif'; } });
    y += corpo * .95; d.titulo.split('\n').forEach(function (t) { g.fillText(t, m, y); y += corpo * 1.08; });
    if (d.sub) { g.font = '500 ' + L * .042 + 'px "Plex","IBM Plex Sans",sans-serif'; g.fillStyle = traco === '#a9b2bb' ? '#5d6a77' : traco; g.fillText(d.sub, m, y); }
    y += A * .035; g.fillStyle = d.regua || '#d5dadf'; g.fillRect(m, y, L - 2 * m, 2); y += A * .035;
    var W = L - 2 * m;
    if (d.tipo === 'tabela') {
      paragrafo(2); g.fillStyle = cor; g.fillRect(m, y, W, A * .042); linha(m + 12, y + A * .017, W * .22, A * .009, '#ffffffcc'); linha(m + W * .74, y + A * .017, W * .18, A * .009, '#ffffffcc'); y += A * .042;
      for (i = 0; i < 8; i++) { if (i % 2) { g.fillStyle = '#eef1f3'; g.fillRect(m, y, W, A * .042); } linha(m + 12, y + A * .017, W * (.28 + acaso() * .26), A * .0085); linha(m + W * .62, y + A * .017, W * .07, A * .0085); linha(m + W * (.78 + acaso() * .05), y + A * .017, W * .15, A * .0085, '#74808c'); y += A * .042; }
      y += A * .018; linha(m + W * .55, y, W * .43, A * .016, cor); y += A * .05; paragrafo(3);
    } else if (d.tipo === 'grafico') {
      paragrafo(2); var h = A * .27; g.fillStyle = '#eef1f4'; g.fillRect(m, y, W, h);
      for (i = 0; i < 7; i++) { var b = h * (.22 + .1 * i * (.75 + acaso() * .35)); g.fillStyle = i === 6 ? (d.acento || cor) : cor + '99'; g.fillRect(m + W * (.06 + i * .131), y + h - b, W * .085, b); }
      y += h + A * .035; paragrafo(4); paragrafo(3);
    } else if (d.tipo === 'lista') {
      for (i = 0; i < 7; i++) {
        var falta = d.falta === i; g.strokeStyle = falta ? '#b4532a' : cor; g.lineWidth = L * .009; g.strokeRect(m, y, L * .052, L * .052);
        if (!falta) { g.beginPath(); g.moveTo(m + L * .012, y + L * .027); g.lineTo(m + L * .024, y + L * .04); g.lineTo(m + L * .047, y + L * .008); g.stroke(); }
        linha(m + L * .1, y + 3, W * (.42 + acaso() * .3), A * .0105, falta ? '#b4532a' : '#6f7b87'); linha(m + L * .1, y + A * .023, W * (.55 + acaso() * .25), A * .0075); y += A * .079;
      }
    } else if (d.tipo === 'calendario') {
      paragrafo(1); var cw = W / 6, ch = A * .088;
      for (i = 0; i < 6; i++) for (j = 0; j < 6; j++) { x = m + j * cw; g.strokeStyle = '#cfd6dc'; g.lineWidth = 2; g.strokeRect(x, y + i * ch, cw, ch); if (acaso() > .62) { g.fillStyle = acaso() > .8 ? (d.acento || '#c98a2b') : cor + 'cc'; g.fillRect(x + cw * .14, y + i * ch + ch * .45, cw * .72, ch * .34); } }
    } else if (d.tipo === 'codigo') {
      var cs = ['#8fd0c0', '#e2b870', '#9db8dc', '#dfe7ee'];
      for (i = 0; i < 15; i++) { x = m + (i === 0 || i === 14 ? 0 : L * .06 * (1 + (i % 5 === 3))); linha(x, y, W * (.12 + acaso() * .14), A * .013, cs[i % 3]); if (i && i < 14) linha(x + W * .32, y, W * (.15 + acaso() * .3), A * .013, cs[3]); y += A * .044; }
    } else {
      paragrafo(4); if (d.marca) { g.fillStyle = d.marca; g.fillRect(m - 6, y - A * .012, W * .86, A * .055); } paragrafo(3); linha(m, y, W * .38, A * .013, cor); y += A * .034; paragrafo(5); paragrafo(4); linha(m, y, W * .3, A * .013, cor); y += A * .034; paragrafo(4);
    }
    if (d.selo) {
      g.save(); g.translate(L * .74, A * .885); g.rotate(-.09); g.font = '600 ' + L * .046 + 'px "Plex","IBM Plex Sans",sans-serif'; var lw = g.measureText(d.selo).width + L * .07;
      g.fillStyle = fundo; g.fillRect(-lw / 2, -L * .05, lw, L * .1); g.strokeStyle = g.fillStyle = d.corSelo || cor; g.lineWidth = L * .009; g.strokeRect(-lw / 2, -L * .05, lw, L * .1); g.textAlign = 'center'; g.fillText(d.selo, 0, L * .017); g.restore();
    }
    // Sombra leve nas bordas dá corpo ao papel.
    var s = g.createLinearGradient(0, 0, L, A); s.addColorStop(0, '#ffffff22'); s.addColorStop(.6, '#00000000'); s.addColorStop(1, '#00000014'); g.fillStyle = s; g.fillRect(0, 0, L, A);
  }

  /* Cada objeto é montado com lajes: [deslocamento, giro x, tamanho, raio, folha, cor, brilho, curva]. */
  var PAPEL = '#f4f2ea', METAL = '#c3ccd6';
  function montar(o) {
    var c = o.cor || '#2a4a86', f = o.folha == null ? -1 : o.folha, cv = o.curva || 0;
    if (o.tipo === 'prancheta') return [
      [[0, 0, 0], 0, [2.62, 3.62, .11], .16, -1, c, .35, 0],
      [[.02, -.12, .095], 0, [2.24, 3.12, .07], .03, -1, PAPEL, .05, 0],
      [[0, -.11, .15], 0, [2.24, 3.12, .02], .03, f, '#ffffff', .08, .012],
      [[0, 1.5, .2], 0, [1.24, .4, .07], .1, -1, METAL, 1, 0],
      [[0, 1.68, .25], 0, [.62, .34, .12], .13, -1, METAL, 1, 0]];
    if (o.tipo === 'pasta') return [
      [[0, .06, -.09], 0, [2.6, 3.4, .05], .08, -1, c, .2, 0],
      [[-.62, 1.82, -.09], 0, [1.1, .4, .05], .1, -1, c, .2, 0],
      [[.04, .1, -.02], 0, [2.3, 3.14, .05], .02, -1, PAPEL, .05, 0],
      [[0, .03, .04], 0, [2.3, 3.14, .03], .02, f, '#ffffff', .08, 0],
      [[0, -.62, .1], .06, [2.6, 2.05, .05], .08, -1, c, .3, 0]];
    if (o.tipo === 'maco') return [0, 1, 2, 3, 4].map(function (i) {
      return [[(i * 37 % 5 - 2) * .025, (i * 53 % 5 - 2) * .022, i * .055], 0, [2.2, 3.08, .035], .03, i === 4 ? f : -1, i === 4 ? '#ffffff' : PAPEL, .07, i === 4 ? cv : 0]; });
    if (o.tipo === 'envelope') return [
      [[0, 0, -.12], 0, [4.4, 2.9, .06], .1, -1, c, .25, 0],
      [[0, -.42, .16], .04, [4.4, 2.06, .06], .1, -1, c, .35, 0],
      [[0, -.42, .2], .04, [1.5, .5, .02], .05, -1, PAPEL, .1, 0]];
    if (o.tipo === 'bloco') return [[[0, 0, 0], 0, o.tam || [1.5, 1.5, .3], o.raio || .14, f, c, .35, 0]];
    if (o.tipo === 'capa') return [[[0, 0, 0], 0, o.tam || [2.7, 3.7, .12], .12, f, f < 0 ? c : '#ffffff', .35, 0]];
    return [[[0, 0, 0], 0, [2.2, 3.08, .03], .03, f, f < 0 ? PAPEL : '#ffffff', .1, cv]]; // folha solta
  }

  function programa(gl, v, f) {
    var p = gl.createProgram();
    [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]].forEach(function (x) { var s = gl.createShader(x[0]); gl.shaderSource(s, x[1]); gl.compileShader(s); gl.attachShader(p, s); });
    gl.linkProgram(p);
    return p;
  }

  // Navegador desenhando pelo processador (sem placa de vídeo ativa): a cena entra no modo leve.
  function semPlaca() {
    var g = document.createElement('canvas').getContext('webgl2'); if (!g) return true;
    var x = g.getExtension('WEBGL_debug_renderer_info'), nome = String(g.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : g.RENDERER)), fim = g.getExtension('WEBGL_lose_context');
    if (fim) fim.loseContext();
    return /swiftshader|llvmpipe|software|basic render/i.test(nome);
  }

  window.LSCena = function (tela, tema) {
    var leve = semPlaca(), gl = tela.getContext('webgl2', { antialias: !leve, alpha: false, powerPreference: 'high-performance' });
    if (!gl) return null;
    var pequeno = Math.min(window.innerWidth, window.innerHeight) < 600;
    var solidos = [], elos = [], F = 20;
    tema.objetos.forEach(function (o, i) {
      o.i = i; o.sorte = (i * 0.618034) % 1;
      o.fixo = o.poses.map(function (p) { return typeof p === 'function' ? null : { p: p.p, q: quat(p.r || [0, 0, 0]), e: p.e == null ? 1 : p.e, g: p.g || 1, x: p.x || 0 }; });
      if (o.tipo === 'elo') { elos.push(o); return; }
      o.partes = montar(o).map(function (t) { return { d: t[0], q: t[1] ? quat([t[1], 0, 0]) : null, tam: t[2], raio: t[3], folha: t[4], cor: linear(t[5]), brilho: t[6], curva: t[7] }; });
      solidos.push(o);
    });
    elos.forEach(function (o) { o.partes = [{ d: [0, 0, 0], q: null, tam: o.tam || [1.7, .8, .085], raio: (o.tam || [1.7, .8])[1] / 2, folha: -1, cor: linear(o.cor || METAL), brilho: .9, curva: 0 }]; });
    var nSol = 0, nFino = 0, nElo = elos.length;
    solidos.forEach(function (o) { o.partes.forEach(function (r) { r.fino = r.tam[2] <= .03 && r.raio <= .03; if (r.fino) nFino++; else nSol++; }); });
    var dados = new Float32Array((nSol + nFino + nElo) * F), todos = solidos.concat(elos);
    var prs, us, laje, papel, elo, vazio, buf, tex, mapa, fb, atlas, feitas = 0, pronto = false, par, sombraOk = !leve;
    var fundo = linear(tema.fundo), brilho = linear(tema.brilho).map(function (v) { return v * .4; });

    function preparar() {
      par = gl.getExtension('KHR_parallel_shader_compile');
      pronto = false;
      prs = [programa(gl, VERT, FRAG), programa(gl, VSOMBRA, FSOMBRA), programa(gl, VFUNDO, FFUNDO)];
    }
    // A compilação corre em segundo plano; só depois dela a cena ganha malha e textura.
    function concluir() {
      if (par && !prs.every(function (p) { return gl.getProgramParameter(p, par.COMPLETION_STATUS_KHR); })) return false;
      // As páginas são desenhadas duas por quadro, para a abertura do site não engasgar.
      var col = 4, lin = Math.ceil(tema.folhas.length / 4), L = pequeno || leve ? 256 : 512, A = Math.round(L * 1.4), c = atlas, g;
      if (!c) { c = atlas = document.createElement('canvas'); c.width = L * col; c.height = A * lin; }
      if (feitas < tema.folhas.length) {
        g = c.getContext('2d');
        tema.folhas.slice(feitas, feitas + 2).forEach(function (d, n) { var i = feitas + n; g.save(); g.translate(i % col * L, Math.floor(i / col) * A); g.beginPath(); g.rect(0, 0, L, A); g.clip(); pagina(g, L, A, d); g.restore(); });
        feitas += 2; return false;
      }
      prs.forEach(function (p) { if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); });
      us = prs.map(function (p) { var u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (var i = 0; i < n; i++) { var nome = gl.getActiveUniform(p, i).name; u[nome] = gl.getUniformLocation(p, nome); } return u; });
      buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, dados.byteLength, gl.DYNAMIC_DRAW);
      function vao(m, ini) {
        var a = gl.createVertexArray(), b = gl.createBuffer(), e = gl.createBuffer(); gl.bindVertexArray(a);
        gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(m.v), gl.STATIC_DRAW);
        gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 24, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 24, 16);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, e); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(m.k), gl.STATIC_DRAW);
        gl.bindBuffer(gl.ARRAY_BUFFER, buf);
        for (var i = 0; i < 5; i++) { gl.enableVertexAttribArray(2 + i); gl.vertexAttribPointer(2 + i, 4, gl.FLOAT, false, F * 4, ini * F * 4 + i * 16); gl.vertexAttribDivisor(2 + i, 1); }
        return { a: a, n: m.k.length };
      }
      laje = vao(malhaLaje(), 0); papel = vao(malhaPapel(), nSol); elo = vao(malhaElo(), nSol + nFino); vazio = gl.createVertexArray(); gl.bindVertexArray(null);

      tex = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      var an = gl.getExtension('EXT_texture_filter_anisotropic'); if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, leve ? 1 : 4);

      mapa = gl.createTexture(); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, mapa); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, 1024, 1024);
      [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE]].forEach(function (x) { gl.texParameteri(gl.TEXTURE_2D, x[0], x[1]); });
      fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, mapa, 0); gl.drawBuffers([gl.NONE]); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.useProgram(prs[0]); gl.uniform1i(us[0].folhas, 0); gl.uniform1i(us[0].sombra, 1); gl.uniform4f(us[0].grade, col, lin, .004, .004);
      gl.enable(gl.DEPTH_TEST);
      return (pronto = true);
    }

    function atualizar(estado, t) {
      var ks = 0, kf = nSol * F, ke = (nSol + nFino) * F, ult = tema.poses - 1;
      // De perto para longe: o que está na frente poupa o desenho do que fica atrás.
      todos.sort(function (a, b) { return (b.z || 0) - (a.z || 0); });
      todos.forEach(function (o) {
        var a = Math.min(Math.floor(estado), ult - 1), f = estado - a, atraso = (o.atraso == null ? o.sorte : o.atraso) * .22;
        var m = suave((f - .12 - atraso) / .44);
        function pose(n) { if (o.fixo[n]) return o.fixo[n]; var p = o.poses[n](t, estado); return { p: p.p, q: quat(p.r || [0, 0, 0]), e: p.e == null ? 1 : p.e, g: p.g || 1, x: p.x || 0 }; }
        var A = m < 1 ? pose(a) : null, B = m > 0 ? pose(a + 1) : null, p, q, e, g, x;
        if (!B) { p = A.p; q = A.q; e = A.e; g = A.g; x = A.x; } else if (!A) { p = B.p; q = B.q; e = B.e; g = B.g; x = B.x; } else {
          p = entre3(A.p, B.p, m); q = girar(A.q, B.q, m); e = entre(A.e, B.e, m); g = entre(A.g, B.g, m); x = entre(A.x, B.x, m);
          p[2] += Math.sin(m * Math.PI) * (o.salto == null ? 1.1 : o.salto); // arco: ninguém atravessa ninguém em linha reta
        }
        o.z = p[2];
        var s = o.sorte * 6.283, amp = entre(tema.deriva[a], tema.deriva[a + 1], m);
        if (amp) { p = [p[0] + Math.sin(t * .32 + s) * .34 * amp, p[1] + Math.cos(t * .27 + s * 1.7) * .4 * amp, p[2]]; q = vezes(q, quat([Math.sin(t * .3 + s * 2) * .16 * amp, Math.cos(t * .24 + s) * .2 * amp, Math.sin(t * .2 + s * 3) * .07 * amp])); }
        o.partes.forEach(function (r) {
          var d = rodar(q, [r.d[0] * e, r.d[1] * e, r.d[2] * e * g]), w = r.q ? vezes(q, r.q) : q;
          var k = o.tipo === 'elo' ? ke : r.fino ? kf : ks;
          dados.set([p[0] + d[0], p[1] + d[1], p[2] + d[2], r.raio * e, w[0], w[1], w[2], w[3], r.tam[0] * e, r.tam[1] * e, r.tam[2] * e * g, r.curva,
            r.cor[0], r.cor[1], r.cor[2], 1, r.folha, r.brilho, x, 0], k);
          if (o.tipo === 'elo') ke += F; else if (r.fino) kf += F; else ks += F;
        });
      });
      gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, dados);
    }
    function pintar(u) {
      gl.uniform1f(u.anel, 0); gl.bindVertexArray(laje.a); gl.drawElementsInstanced(gl.TRIANGLES, laje.n, gl.UNSIGNED_SHORT, 0, nSol);
      if (nFino) { gl.bindVertexArray(papel.a); gl.drawElementsInstanced(gl.TRIANGLES, papel.n, gl.UNSIGNED_SHORT, 0, nFino); }
      if (nElo) { gl.uniform1f(u.anel, 1); gl.bindVertexArray(elo.a); gl.drawElementsInstanced(gl.TRIANGLES, elo.n, gl.UNSIGNED_SHORT, 0, nElo); }
    }

    /* Resolução que se ajusta à máquina: se os quadros atrasam, desenha menos pontos em vez de travar. */
    var escala = leve ? .5 : 1, soma = 0, conta = 0;
    function aliviar(dt) {
      if (dt <= 0) return;
      soma += Math.min(dt, .25);
      if (++conta < 24 && soma < .5) return;
      var media = soma / conta; soma = conta = 0;
      if (media > .03 && sombraOk) sombraOk = false;
      else if (media > .0215 && escala > .5) escala = Math.max(.5, escala * (media > .034 ? .7 : .84));
    }

    var px = 0, py = 0, ax = 0, ay = 0, luz = norma(LUZ);
    try { preparar(); } catch (e) { return null; }
    tela.addEventListener('webglcontextlost', function (e) { e.preventDefault(); pronto = false; });
    tela.addEventListener('webglcontextrestored', preparar);

    return {
      leve: leve,
      ponteiro: function (x, y) { ax = x; ay = y; },
      situacao: function () { return { escala: escala, sombra: sombraOk, largura: tela.width, altura: tela.height, pecas: nSol + nFino + nElo }; },
      quadro: function (estado, t, dt, nitido) {
        if (gl.isContextLost()) return false;
        if (!pronto && !concluir()) return false;
        aliviar(dt);
        var d = Math.min(window.devicePixelRatio || 1, pequeno ? 1.75 : 1.5, Math.sqrt(2.4e6 / Math.max(1, tela.clientWidth * tela.clientHeight))) * (nitido ? 1 : escala), L = Math.round(tela.clientWidth * d), A = Math.round(tela.clientHeight * d);
        if (!L || !A) return false;
        if (tela.width !== L || tela.height !== A) { tela.width = L; tela.height = A; }
        var ult = tema.poses - 1; estado = Math.max(0, Math.min(ult, estado));
        atualizar(estado, t);
        var am = 1 - Math.exp(-Math.min(dt || 0, .1) * 4); px += (ax - px) * am; py += (ay - py) * am;

        // A câmera nunca para: anda junto com a rolagem do começo ao fim.
        var a = Math.min(Math.floor(estado), ult - 1), f = estado - a, C = tema.camera, m = f * f * (3 - 2 * f) * .75 + f * .25, asp = L / A, largo = asp > 1;
        var o = entre3(C[a].o, C[a + 1].o, m), v = entre3(C[a].a, C[a + 1].a, m), lado = entre(C[a].lado, C[a + 1].lado, m);
        { var r = largo ? 1 + lado * .22 : tema.recuo || 1.25; o = [v[0] + (o[0] - v[0]) * r, v[1] + (o[1] - v[1]) * r, v[2] + (o[2] - v[2]) * r]; }
        o = [o[0] + px * .7, o[1] + py * .5, o[2]];
        var fo = largo ? 1.9 : 1.55, n = .5, lo = 70;
        var proj = [fo / asp, 0, 0, 0, 0, fo, 0, 0, 0, 0, -(lo + n) / (lo - n), -1, 0, 0, -2 * lo * n / (lo - n), 0];
        var vp = mult(proj, mira(o, v)), R = tema.raio || 11;
        var lv = mira([v[0] + luz[0] * 25, v[1] + luz[1] * 25, v[2] + luz[2] * 25], v), svp = mult([1 / R, 0, 0, 0, 0, 1 / R, 0, 0, 0, 0, -2 / 50, 0, 0, 0, -1, 1], lv);
        var dx = largo ? lado * .68 : 0, dy = largo ? 0 : Math.abs(lado) * .34;

        if (sombraOk) {
          gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, 1024, 1024); gl.clear(gl.DEPTH_BUFFER_BIT);
          gl.useProgram(prs[1]); gl.uniformMatrix4fv(us[1].vp, false, svp); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 2);
          pintar(us[1]); gl.disable(gl.POLYGON_OFFSET_FILL); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        }
        gl.viewport(0, 0, L, A); gl.clear(gl.DEPTH_BUFFER_BIT);
        [0, 2].forEach(function (i) { var u = us[i]; gl.useProgram(prs[i]); gl.uniform2f(u.janela, L, A); gl.uniform3fv(u.fundo, fundo); gl.uniform3fv(u.brilhoFundo, brilho); gl.uniform2f(u.foco, .5 + dx * .5 + (largo ? .06 : 0), .52 + dy * .5); });
        gl.useProgram(prs[0]); var u = us[0];
        gl.uniformMatrix4fv(u.vp, false, vp); gl.uniformMatrix4fv(u.sombraVP, false, svp); gl.uniform2f(u.desvio, dx, dy);
        gl.uniform3fv(u.olho, o); gl.uniform3fv(u.luz, luz); gl.uniform2f(u.nevoa, tema.nevoa[0], tema.nevoa[1]); gl.uniform1f(u.comSombra, sombraOk ? 1 : 0);
        pintar(u);
        // O fundo entra por último e só pinta o que sobrou.
        gl.depthFunc(gl.LEQUAL); gl.useProgram(prs[2]); gl.bindVertexArray(vazio); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.depthFunc(gl.LESS);
        return true;
      }
    };
  };
})();
