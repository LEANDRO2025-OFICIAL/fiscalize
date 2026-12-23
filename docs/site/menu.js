/* Menu do site: abre e fecha no celular. O mesmo comportamento vale em todos os sites da LS AGI Brasil. */
(function () {
  'use strict';
  var doc = document.documentElement;
  var botao = document.querySelector('.menu-botao');
  var menu = document.getElementById('menu');

  if (botao && menu) {
    var alternarMenu = function (abrir) {
      menu.classList.toggle('aberto', abrir);
      doc.classList.toggle('menu-aberto', abrir);
      botao.setAttribute('aria-expanded', abrir ? 'true' : 'false');
    };
    var foraDoMenu = function (e) { if (!menu.contains(e.target) && !botao.contains(e.target)) alternarMenu(false); };
    botao.addEventListener('click', function () { alternarMenu(!menu.classList.contains('aberto')); });
    menu.addEventListener('click', function (e) { if (e.target.closest('a')) alternarMenu(false); });
    document.addEventListener('click', foraDoMenu);
    document.addEventListener('focusin', foraDoMenu);
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && menu.classList.contains('aberto')) { alternarMenu(false); botao.focus(); }
    });
    window.addEventListener('resize', function () { if (!botao.offsetWidth) alternarMenu(false); });
  }
})();
