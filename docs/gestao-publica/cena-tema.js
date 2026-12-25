/* LS Gestão Pública: estantes de caixas de arquivo, as caixas soltas, a parede organizada, a fila do protocolo e a estante pronta. */
(function () {
  'use strict';
  var sem = 11; function s(a, b) { sem = sem * 16807 % 2147483647; return a + (b - a) * sem / 2147483647; }
  var COL = 6, LIN = 3, PASSO = 1.55, ALT = 2.36, CORES = ['#0b6fa8', '#0a4f80', '#2f93c9', '#0c5f8f'];
  // Do lugar na estante para o lugar na cena, com a estante girada em torno do próprio centro.
  function naEstante(e, x, y, z) {
    var c = Math.cos(e.g), n = Math.sin(e.g);
    return { p: [e.p[0] + x * c + z * n, e.p[1] + y, e.p[2] - x * n + z * c], r: [0, e.g, 0] };
  }
  var ABRE = [{ p: [-.6, 0, 1.2], g: -.42 }, { p: [3.4, 0, -6.2], g: -.42 }];
  var FECHA = [{ p: [-1, 0, .6], g: .38 }, { p: [7.95, 0, -2.97], g: .38 }];
  var LONGE = { p: [0, -30, -20], r: [0, 0, 0], e: .001 };
  var objetos = [], i;

  for (i = 0; i < 2 * COL * LIN; i++) (function (i) {
    var est = Math.floor(i / (COL * LIN)), k = i % (COL * LIN), c = k % COL, l = Math.floor(k / COL);
    var x = (c - (COL - 1) / 2) * PASSO, y = (1 - l) * ALT - .02, puxa = k % 5 === 2 ? 1 : 0;
    var ang = (i % 9 - 4) * .165, fila = i * .92;
    objetos.push({
      tipo: 'bloco', cor: CORES[(i * 7 + est) % 4], folha: (i * 5 + est * 3) % 8, tam: [1.35, 1.9, 1.2], raio: .05, atraso: (c + l) / 9,
      poses: [
        function (t) { return naEstante(ABRE[est], x, y, puxa * .95 * Math.pow(Math.max(0, Math.sin(t * .38 + i * 1.3)), 2)); },
        { p: [s(-12, 13) + 1.5, s(-6.5, 6.5), s(-15, 3)], r: [s(-.7, .7), s(-.9, .9), s(-.6, .6)] },
        { p: [Math.sin(ang) * 10.5, (1.5 - Math.floor(i / 9)) * 2.16, 10.5 - Math.cos(ang) * 10.5 - 1.6], r: [0, -ang, 0] },
        { p: [Math.sin(fila * .33 + .5) * 3.1, -1.5, 5 - fila * 1.05], r: [0, Math.cos(fila * .33 + .5) * .55, 0] },
        naEstante(FECHA[est], x, y, 0)
      ]
    });
  })(i);

  // Prateleiras e montantes: só existem na primeira e na última cena.
  [0, 1].forEach(function (est) {
    var partes = [0, 1, 2, 3].map(function (l) { return { x: 0, y: (1.5 - l) * ALT - 0.05, tam: [COL * PASSO + .3, .12, 1.45] }; });
    [-1, 1].forEach(function (l) { partes.push({ x: l * (COL * PASSO + .3) / 2, y: 0, tam: [.14, 3 * ALT + .55, 1.5] }); });
    partes.forEach(function (q) {
      objetos.push({ tipo: 'bloco', cor: '#8fa9bb', tam: q.tam, raio: .03, atraso: .1, salto: 0, poses: [naEstante(ABRE[est], q.x, q.y, -.05), LONGE, LONGE, LONGE, naEstante(FECHA[est], q.x, q.y, -.05)] });
    });
  });

  for (i = 0; i < 9; i++) (function (i) {
    objetos.push({
      tipo: 'folha', folha: 8 + i % 5, curva: .1, atraso: i / 9,
      poses: [
        { p: [-4.2 + i * 1.5, 4.9 + (i % 3) * .5, -2 + (i % 2) * 2.4], r: [-.25, -.3 + i * .05, s(-.35, .35)], e: .5 },
        { p: [s(-8, 9) + 1, s(-5, 5), s(-6, 4)], r: [s(-.6, .6), s(-.7, .7), s(-.6, .6)], e: .9 },
        { p: [-6 + i * 1.6, 4.6, -1], r: [-.1, 0, 0], e: .001 },
        { p: [Math.sin(i * .92 * .99 + .5) * 3.1 + .2, .35 + (i % 2) * .15, 5.4 - i * 2.9], r: [-.12, Math.cos(i * .92 * .99 + .5) * .5, s(-.06, .06)], e: .56 },
        { p: [-4.2 + i * 1.05, -4.7, 4.2 - i * .3], r: [-.9, .3, 0], e: .001 }
      ]
    });
  })(i);

  function caixa(titulo, sub, fundo) { return { tipo: 'caixa', titulo: titulo, sub: sub, fundo: fundo, cor: '#0369a1' }; }
  window.LSTema = {
    entradas: '.bloco h2, .dia h2',
    fundo: '#04253d', brilho: '#1477ad', nevoa: [17, 40], poses: 5, deriva: [0, 1, .05, .04, 0], raio: 12, objetos: objetos,
    camera: [
      { o: [-1.3, 2, 13.2], a: [.2, .55, -1], lado: .62 }, { o: [-1, .5, 14], a: [.5, 0, -3], lado: .3 }, { o: [1.2, 1.4, 13], a: [0, 0, -1], lado: .66 },
      { o: [-2.4, 2.4, 11.6], a: [.2, -.7, -.5], lado: .6 }, { o: [-3.4, 1.6, 12.6], a: [1.2, 0, -.5], lado: .6 }
    ],
    folhas: [
      caixa('Almoxarifado', 'Saída 2026', '#0b6fa8'), caixa('Patrimônio', 'Termos', '#0a4f80'), caixa('Frotas', 'Viagens', '#2f93c9'), caixa('Protocolo', 'Pedidos 2026', '#0c5f8f'),
      caixa('Ouvidoria', 'Respostas', '#0b6fa8'), caixa('Inventário', 'Contagem', '#2f93c9'), caixa('Merenda', 'Lotes', '#0c5f8f'), caixa('Farmácia', 'Validades', '#0a4f80'),
      { titulo: 'Requisição\nde material', sub: 'Escola Modelo', tipo: 'lista', cor: '#0369a1' }, { titulo: 'Termo de\nresponsabilidade', cor: '#0a4f80', selo: 'MINUTA' },
      { titulo: 'Abastecimento', sub: 'Dezembro', tipo: 'tabela', cor: '#0369a1' }, { titulo: 'Protocolo', sub: 'Prazo de resposta', tipo: 'calendario', cor: '#0a4f80' }, { titulo: 'Despesa com\npessoal', tipo: 'grafico', cor: '#0369a1', acento: '#b4532a' }
    ]
  };
})();
