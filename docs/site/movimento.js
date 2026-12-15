/*
 * O desenho do trilho usa GSAP e ScrollTrigger locais.
 * O andamento altera só atributos do SVG e classes, para manter a CSP.
 */
(function () {
  'use strict';

  var raiz = document.documentElement;
  var secao = document.getElementById('modulos');
  var fases = Array.from(secao.querySelectorAll('.fase'));
  var preferencia = window.matchMedia('(prefers-reduced-motion: reduce)');
  var animacao;
  var gatilho;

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

  function desligar() {
    raiz.classList.remove('mov');
    if (gatilho) gatilho.kill();
    if (animacao) animacao.kill();
    fases.forEach(function (fase) {
      fase.classList.remove('ativa');
      var trecho = fase.querySelector('.trecho');
      if (!trecho) return;
      trecho.classList.remove('desenhado');
      trecho.querySelector('.trecho-horizontal').setAttribute('x2', 100);
      trecho.querySelector('.trecho-vertical').setAttribute('y2', 100);
    });
  }

  function ligar() {
    if (preferencia.matches || !window.gsap || !window.ScrollTrigger) return;
    var gsap = window.gsap;
    var ScrollTrigger = window.ScrollTrigger;
    gsap.registerPlugin(ScrollTrigger);

    animacao = gsap.timeline({ paused: true });
    fases.forEach(function (fase) {
      animacao.call(function () { fase.classList.add('ativa'); });

      var trecho = fase.querySelector('.trecho');
      if (!trecho) return;
      var horizontal = trecho.querySelector('.trecho-horizontal');
      var vertical = trecho.querySelector('.trecho-vertical');
      var progresso = { fim: 0 };

      animacao.to(progresso, {
        fim: 100,
        duration: 0.24,
        ease: 'none',
        onStart: function () {
          horizontal.setAttribute('x2', 0);
          vertical.setAttribute('y2', 0);
          trecho.classList.add('desenhado');
        },
        onUpdate: function () {
          horizontal.setAttribute('x2', progresso.fim);
          vertical.setAttribute('y2', progresso.fim);
        }
      });
    });

    gatilho = ScrollTrigger.create({
      trigger: secao,
      start: 'top 76%',
      once: true,
      onEnter: function () { animacao.play(); }
    });
    raiz.classList.add('mov');
  }

  navegacao();
  ligar();
  function atualizarPreferencia() {
    if (preferencia.matches) desligar();
    else ligar();
  }
  if (preferencia.addEventListener) preferencia.addEventListener('change', atualizarPreferencia);
  else preferencia.addListener(atualizarPreferencia);
})();
