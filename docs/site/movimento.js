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
  var lacres = document.querySelectorAll('.gravura .lacre');
  var fios = document.querySelectorAll('.gravura .fio');
  if (!gsap || !lacres.length) return;

  gsap.matchMedia().add('(prefers-reduced-motion: no-preference)', function () {
    // Sem .mov a gravura está completa, inclusive se o JS não carregar.
    raiz.classList.add('mov');
    var ciclo = gsap.timeline({ onComplete: mostrarTudo });

    function mostrarTudo() {
      raiz.classList.remove('mov');
    }

    // Cada lacre fecha o ato antes que o traço siga até o próximo.
    lacres.forEach(function (lacre, i) {
      ciclo.fromTo(lacre, {
        attr: { transform: 'scale(1.42)', opacity: 0 }
      }, {
        attr: { transform: 'scale(1)', opacity: 1 },
        duration: 0.22,
        ease: 'back.out(1.5)'
      });
      if (fios[i]) {
        ciclo.fromTo(fios[i], { attr: { 'stroke-dashoffset': 1 } }, {
          attr: { 'stroke-dashoffset': 0 },
          duration: i === fios.length - 1 ? 0.66 : 0.4,
          ease: 'sine.inOut'
        }, '-=0.06');
      }
    });
    return mostrarTudo;
  });
})();
