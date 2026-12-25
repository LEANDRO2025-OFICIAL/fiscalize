/* O relógio acompanha a leitura: os ponteiros andam até a hora do momento que está na tela. */
(function () {
  'use strict';
  var quadro = document.querySelector('.dia-quadro');
  var hora = quadro.querySelector('.ponteiro-hora'), minuto = quadro.querySelector('.ponteiro-minuto'), leitura = quadro.querySelector('.relogio-hora');
  var momentos = Array.from(quadro.querySelectorAll('.hora'));

  function marcar(ativo) {
    var p = ativo.dataset.hora.split(':'), total = Number(p[0]) * 60 + Number(p[1]);
    momentos.forEach(function (m) { m.classList.toggle('ativa', m === ativo); });
    leitura.textContent = ativo.dataset.hora;
    hora.style.transform = 'rotate(' + total / 2 + 'deg)';
    minuto.style.transform = 'rotate(' + total * 6 + 'deg)';
  }
  quadro.classList.add('com-relogio');
  marcar(momentos[0]);
  var olho = new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) marcar(e.target); });
  }, { rootMargin: '-45% 0px -54% 0px' });
  momentos.forEach(function (m) { olho.observe(m); });
})();
