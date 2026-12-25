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

  function revelar(elemento) {
    elemento.classList.add('revelar');
    ScrollTrigger.create({
      trigger: elemento,
      start: 'top 94%',
      once: true,
      onEnter: function () { elemento.classList.add('visivel'); }
    });
  }

  // A rolagem enche a roda e troca a etapa; clicar numa etapa rola até ela.
  function girarEtapas() {
    var secao = document.getElementById('etapas');
    var palco = secao.querySelector('.etapas-palco');
    var arco = secao.querySelector('.roda-arco');
    var centro = secao.querySelector('.roda-centro');
    var links = Array.from(secao.querySelectorAll('.roda a'));
    var textos = Array.from(secao.querySelectorAll('.etapa'));
    var fim = links.length - 1;
    var estado = { passo: 0 };
    var atual = -1;

    function desenhar() {
      arco.style.strokeDashoffset = 8 - estado.passo;
      var i = Math.round(estado.passo);
      if (i === atual) return;
      atual = i;
      centro.textContent = i + 1;
      links.forEach(function (link, k) {
        link.toggleAttribute('aria-current', k === i);
        if (k === i) link.setAttribute('aria-current', 'step');
        link.parentNode.classList.toggle('feita', k < i);
        textos[k].classList.toggle('ativa', k === i);
        textos[k].classList.toggle('passou', k < i);
      });
    }

    secao.classList.add('etapas-mov');
    var cena = gsap.to(estado, {
      passo: fim,
      ease: 'none',
      onUpdate: desenhar,
      scrollTrigger: { trigger: palco, start: 'top 80px', end: 'bottom bottom', scrub: 0.4 }
    });
    function ir(evento) {
      var faixa = cena.scrollTrigger;
      evento.preventDefault();
      window.scrollTo({ top: faixa.start + (faixa.end - faixa.start) * links.indexOf(evento.currentTarget) / fim, behavior: 'smooth' });
    }
    links.forEach(function (link) { link.addEventListener('click', ir); });
    desenhar();
    return function () {
      secao.classList.remove('etapas-mov');
      links.forEach(function (link) { link.removeEventListener('click', ir); link.removeAttribute('aria-current'); });
    };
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

  if (document.getElementById('etapas')) gsap.matchMedia().add('(prefers-reduced-motion: no-preference) and (min-width: 960px) and (min-height: 660px)', girarEtapas);
  gsap.matchMedia().add('(prefers-reduced-motion: no-preference)', function () {
    raiz.classList.add('mov');
    var blocos = document.querySelectorAll(
      '.respostas > div, .tela-dupla > div, .produtos tbody tr, .elo, .seg div, .perfil, .retrato, .trajetoria dl'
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
