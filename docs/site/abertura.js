/* Rolagem da página: um único laço amortece a posição e move cena, textos e painéis juntos.
   A roda do mouse anda em degraus; o laço transforma os degraus em movimento contínuo.
   Com movimento reduzido, ou janela baixa demais, tudo fica no fluxo normal. */
(function () {
  'use strict';

  var d = document, h = d.documentElement;
  var parado = window.matchMedia('(prefers-reduced-motion: reduce), (max-height: 599px)');
  function $$(s, c) { return Array.prototype.slice.call((c || d).querySelectorAll(s)); }
  function faixa(v, a, b) { return Math.max(0, Math.min(1, (v - a) / (b - a))); }

  var secao = d.querySelector('.palco3d'), tela = d.querySelector('.palco3d-tela'), passos = $$('.fala', secao), N = passos.length;
  var cena = null, topoCena = 0, curso = 1, alt = 1, alvo = 0, pos = 0, velho = 0, laco = 0, visivel = true, pintou = false, sujo = true, andava = false, noTopo = null;
  // Parada a página, o movimento desacelera e para antes de 5 s (WCAG 2.2.2); rolar ou mover o mouse retoma.
  var relogio = 8, mexeu = 0;
  function mexer() { mexeu = performance.now(); acordar(); }
  var rolam = $$('[data-rola]').map(function (el) { return { el: el, y: 0, h: 1, v: -1 }; });

  // Blocos que entram com a rolagem, listados no tema de cada site.
  if (window.LSTema && window.LSTema.entradas) $$(window.LSTema.entradas).forEach(function (el) { el.classList.add('surge'); });

  // Medidas lidas só quando o tamanho muda, nunca durante a rolagem.
  function medir() {
    alt = window.innerHeight;
    topoCena = secao.getBoundingClientRect().top + window.scrollY; curso = Math.max(1, secao.offsetHeight - alt);
    rolam.forEach(function (r) { var y = 0, e = r.el; while (e) { y += e.offsetTop; e = e.offsetParent; } r.y = y; r.h = r.el.offsetHeight; });
    sujo = true; acordar();
  }

  function textos(p) {
    var meio = 1 / (N - 1), saida = 1 - faixa(pos - topoCena - curso, alt * .3, alt * .65);
    passos.forEach(function (el, i) {
      var f = (p - i * meio) / meio, v = 1 - faixa(Math.abs(f), .3, .49);
      if (i === N - 1 && f >= 0) v = saida;
      if (el._v === v && (v === 0 || v === 1)) return;
      el._v = v;
      el.style.opacity = v.toFixed(3);
      el.style.transform = 'translate3d(0,' + (-f * 90 * (1 - v)).toFixed(1) + 'px,0)';
      el.style.pointerEvents = v > .5 ? '' : 'none';
    });
  }

  function quadro(t) {
    laco = 0;
    var dt = velho ? (t - velho) / 1000 : 0; velho = t;
    if (parado.matches || d.hidden) { velho = 0; return; }
    alvo = window.scrollY;
    pos += (alvo - pos) * (1 - Math.exp(-Math.min(dt, .1) * 7.5));
    if (Math.abs(alvo - pos) < .3) pos = alvo;
    var ritmo = 1 - faixa(t - mexeu, 3200, 4800); relogio += Math.min(dt, .1) * ritmo;
    var andando = pos !== alvo, sobre = alvo < topoCena + curso + alt - 60;
    if (sobre !== noTopo) { noTopo = sobre; h.classList.toggle('sobre-cena', sobre); }
    if (visivel || sujo) {
      var p = faixa(pos, topoCena, topoCena + curso);
      textos(p);
      // No modo leve, parado é parado: a cena só redesenha com a página andando e fecha com um quadro nítido.
      if (cena && (!cena.leve || andando || andava || sujo || !pintou)) {
        var fez = cena.quadro(p * (N - 1), relogio, dt, cena.leve && !andando);
        if (fez && !pintou) { pintou = true; mexeu = t; ritmo = 1; h.classList.add('cena-pronta'); }
      }
    }
    rolam.forEach(function (r) {
      var v = faixa(pos + alt - r.y, 0, Math.min(alt, r.h) * .95);
      if (Math.abs(v - r.v) < .0005) return;
      r.v = v; r.el.style.setProperty('--p', v.toFixed(4));
    });
    sujo = false; andava = andando;
    if (andando || (visivel && cena && (!pintou || (ritmo > 0 && !cena.leve)))) acordar(); else velho = 0;
  }
  function acordar() { if (!laco) laco = requestAnimationFrame(quadro); }

  function modo() {
    h.classList.toggle('cena-mov', !parado.matches);
    if (parado.matches) {
      h.classList.remove('sobre-cena'); noTopo = null;
      passos.forEach(function (el) { el.removeAttribute('style'); el._v = null; });
      rolam.forEach(function (r) { r.el.style.removeProperty('--p'); r.v = -1; });
      (function parada() { if (parado.matches && cena) { if (cena.quadro(0, 8, 0)) h.classList.add('cena-pronta'); else requestAnimationFrame(parada); } })();
    }
    medir(); pos = window.scrollY; acordar();
  }

  /* Entradas em sequência: irmãos que chegam juntos entram um depois do outro. */
  var olho = new IntersectionObserver(function (es) {
    var n = 0;
    es.forEach(function (e) {
      if (!e.isIntersecting && e.boundingClientRect.top > 0) return;
      e.target.style.transitionDelay = e.boundingClientRect.top > 0 ? Math.min(n++, 6) * 70 + 'ms' : '0ms';
      e.target.classList.add('visto'); olho.unobserve(e.target);
    });
  }, { rootMargin: '0px 0px -8% 0px' });
  $$('.surge').forEach(function (el) { olho.observe(el); });

  new IntersectionObserver(function (es) { visivel = es[es.length - 1].isIntersecting; if (visivel) acordar(); }).observe(secao);
  window.addEventListener('scroll', mexer, { passive: true });
  d.addEventListener('visibilitychange', acordar);
  parado.addEventListener('change', modo);
  // Placa de vídeo reiniciada: a cena volta em branco e precisa ser redesenhada mesmo com a página parada.
  tela.addEventListener('webglcontextrestored', function () { pintou = false; requestAnimationFrame(modo); });
  new ResizeObserver(medir).observe(d.body);
  window.addEventListener('resize', medir);
  secao.addEventListener('pointermove', function (e) {
    if (cena && e.pointerType === 'mouse') { cena.ponteiro(e.clientX / window.innerWidth * 2 - 1, 1 - e.clientY / alt * 2); if (!parado.matches) mexer(); }
  }, { passive: true });
  // Teclado: o foco num texto fora da vez leva a rolagem até ele.
  secao.addEventListener('focusin', function (e) {
    var i = passos.indexOf(e.target.closest('.fala'));
    if (i >= 0 && !parado.matches && passos[i]._v < .5) window.scrollTo(0, topoCena + curso * i / (N - 1));
  });

  modo();
  // A cena nasce depois do primeiro desenho da página, com as fontes prontas para as folhas.
  (d.fonts ? d.fonts.ready : Promise.resolve()).then(function () {
    requestAnimationFrame(function () {
      cena = window.LSCena && window.LSTema ? window.LSCena(tela, window.LSTema) : null;
      if (cena) { window.LSAtiva = cena; modo(); } else tela.hidden = true;
    });
  });
})();
