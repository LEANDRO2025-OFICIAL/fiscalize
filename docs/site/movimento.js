(function () {
  'use strict';

  var raiz = document.documentElement;

  function navegacao() {
    var links = Array.from(document.querySelectorAll('#topo nav a[href^="#"]'));
    var secoes = links.map(function (link) {
      return document.getElementById(link.hash.slice(1));
    });
    var agendado = false;

    function atualizar() {
      agendado = false;
      var referencia = window.innerHeight * 0.35;
      links.forEach(function (link, i) {
        var limites = secoes[i].getBoundingClientRect();
        if (limites.top <= referencia && limites.bottom > referencia) {
          link.setAttribute('aria-current', 'location');
        } else {
          link.removeAttribute('aria-current');
        }
      });
    }

    function agendar() {
      if (agendado) return;
      agendado = true;
      window.requestAnimationFrame(atualizar);
    }

    window.addEventListener('scroll', agendar, { passive: true });
    window.addEventListener('resize', agendar);
    atualizar();
  }

  navegacao();
  var gsap = window.gsap;
  var ScrollTrigger = window.ScrollTrigger;
  if (!gsap || !ScrollTrigger) return;
  gsap.registerPlugin(ScrollTrigger);

  function abertura() {
    var fios = document.querySelectorAll('.gravura .fio');
    var cena = gsap.timeline();
    document.querySelectorAll('.gravura .lacre').forEach(function (lacre, i) {
      cena.fromTo(lacre, {
        attr: { transform: 'scale(1.42)', opacity: 0 }
      }, {
        attr: { transform: 'scale(1)', opacity: 1 },
        duration: 0.22,
        ease: 'back.out(1.5)'
      });
      if (fios[i]) {
        cena.fromTo(fios[i], { attr: { 'stroke-dashoffset': 1 } }, {
          attr: { 'stroke-dashoffset': 0 },
          duration: i === fios.length - 1 ? 0.66 : 0.4,
          ease: 'sine.inOut'
        }, '-=0.06');
      }
    });
  }

  function revelar(elemento) {
    elemento.classList.add('revelar');
    ScrollTrigger.create({
      trigger: elemento,
      start: 'top 94%',
      once: true,
      onEnter: function () { elemento.classList.add('visivel'); }
    });
  }

  function selarAtos() {
    var selos = document.querySelectorAll('.friso .selo');
    var ultimo = selos.length - 1;
    var estreito = window.matchMedia('(max-width: 900px) and (min-height: 600px)');
    // No celular a gravura acompanha a lista. Nas demais telas ela se
    // completa na entrada do painel, antes que o cabeçalho possa encobri-la.
    var cena = gsap.timeline({
      scrollTrigger: {
        trigger: '.ciclo',
        start: 'top 85%',
        end: function () { return estreito.matches ? 'bottom 60%' : 'top 38%'; },
        scrub: 0.25
      }
    });
    cena.fromTo('.tinta', { attr: { 'stroke-dashoffset': 1 } }, {
      attr: { 'stroke-dashoffset': 0 }, duration: ultimo, ease: 'none'
    });
    selos.forEach(function (selo, i) {
      cena.fromTo(selo, { attr: { opacity: 0, transform: 'scale(1.7)' } }, {
        attr: { opacity: 1, transform: 'scale(1)' },
        duration: i === ultimo ? 0.85 : 0.48,
        ease: 'back.out(1.6)'
      }, i);
    });
    cena.fromTo('.capa-final', { attr: { transform: 'rotate(9) scale(.48)' } }, {
      attr: { transform: 'rotate(0) scale(.64)' },
      duration: 1.2, ease: 'back.out(1.4)'
    }, ultimo - 0.55);
    cena.fromTo('.onda', { attr: { r: 0, opacity: 1 } }, {
      attr: { r: 99, opacity: 0 }, duration: 0.8, ease: 'power1.out'
    }, ultimo + 0.35);
  }

  function contar(numero) {
    var texto = numero.textContent;
    var casas = (texto.split(',')[1] || '').length;
    var contador = { valor: 0 };
    var leitura = document.createElement('span');
    leitura.setAttribute('aria-hidden', 'true');
    // A cifra original reserva a largura e continua disponível ao leitor de tela.
    numero.appendChild(leitura);
    gsap.to(contador, {
      valor: Number(texto.replace(',', '.')),
      duration: 1.1,
      ease: 'power2.out',
      scrollTrigger: { trigger: numero, start: 'top 92%', once: true },
      onUpdate: function () {
        leitura.textContent = contador.valor.toFixed(casas).replace('.', ',');
      },
      onComplete: function () { leitura.remove(); }
    });
  }

  gsap.matchMedia().add('(prefers-reduced-motion: no-preference)', function () {
    raiz.classList.add('mov');
    abertura();
    selarAtos();
    var blocos = document.querySelectorAll(
      '.fatos span, .fase, .numeros div, .recursos div, .elo, .seg div, .perfil, .retrato, .trajetoria dl'
    );
    blocos.forEach(revelar);
    document.querySelectorAll('.contagem').forEach(contar);

    // A animação pausada só muda com o scroll, sem gravar estilos no elemento.
    var retrato = document.querySelector('.foto img').animate([
      { transform: 'translateY(-3%) scale(1.07)' },
      { transform: 'translateY(3%) scale(1.07)' }
    ], { duration: 1000, fill: 'both' });
    retrato.pause();
    ScrollTrigger.create({
      trigger: '.retrato',
      start: 'top bottom',
      end: 'bottom top',
      onUpdate: function (estado) { retrato.currentTime = estado.progress * 1000; }
    });
    return function () {
      raiz.classList.remove('mov');
      retrato.cancel();
      blocos.forEach(function (bloco) { bloco.classList.remove('revelar', 'visivel'); });
      document.querySelectorAll('.contagem span').forEach(function (span) { span.remove(); });
    };
  });

  document.fonts.ready.then(function () { ScrollTrigger.refresh(); });
})();
