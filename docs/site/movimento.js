/*
 * O desenho do trilho usa GSAP e ScrollTrigger locais.
 * O andamento altera só atributos do SVG e classes, para manter a CSP.
 */
(function () {
  'use strict';

  var raiz = document.documentElement;
  var secao = document.getElementById('modulos');
  var fases = Array.from(secao.querySelectorAll('.fase'));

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
  if (!window.gsap || !window.ScrollTrigger) return;
  var gsap = window.gsap;
  gsap.registerPlugin(window.ScrollTrigger);

  gsap.matchMedia().add('(prefers-reduced-motion: no-preference)', function () {
    var janela = document.querySelector('#percurso rect');
    raiz.classList.add('mov');

    // O recorte acompanha o arco sem modificar o tracejado das fases externas.
    gsap.fromTo(janela, { attr: { width: 0 } }, {
      attr: { width: 680 },
      ease: 'sine.inOut',
      duration: 1.6
    });

    var linha = gsap.timeline({
      scrollTrigger: { trigger: '.linha-fases', start: 'top 80%', once: true }
    });
    fases.forEach(function (fase) {
      linha.call(function () { fase.classList.add('ativa'); });
      var trecho = fase.querySelector('.trecho line');
      if (trecho) {
        linha.fromTo(trecho, { attr: { y2: 0 } }, {
          attr: { y2: 100 },
          duration: 0.32,
          ease: 'none'
        });
      }
    });

    // matchMedia reverte os atributos do SVG e descarta a animação e o gatilho.
    return function () {
      raiz.classList.remove('mov');
      fases.forEach(function (fase) { fase.classList.remove('ativa'); });
    };
  });
})();
