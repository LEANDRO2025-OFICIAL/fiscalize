/* CicloGov: atos soltos, ciclo da contratação girando e dossiê encadernado. */
(function () {
  'use strict';
  var sem = 23; function s(a, b) { sem = sem * 16807 % 2147483647; return a + (b - a) * sem / 2147483647; }
  var objetos = [], i, N = 9, POR = 5, R = 6.6;
  for (i = 0; i < N * POR; i++) {
    var et = i % N, cam = Math.floor(i / N);
    objetos.push((function (i, et, cam, x, y, z, r) {
      function roda(raio, afasta) {
        return function (t, e) {
          var a = et / N * 6.2832 + t * .07 + e * .5, q = raio + cam * afasta;
          // Roda inclinada, com cada etapa virada para fora e as folhas em camadas atrás.
          return { p: [Math.cos(a) * q, Math.sin(a) * q * .34 + (cam ? -.18 * cam : 0), Math.sin(a) * -q * .94 - cam * .1], r: [.05, Math.cos(a) * .5, 0], e: cam ? .94 : 1 };
        };
      }
      return {
        tipo: cam === 0 ? 'prancheta' : cam === 1 ? 'pasta' : 'folha', cor: ['#2450a4', '#2f6fb8', '#36588c'][et % 3], folha: et, curva: .1, atraso: et / N,
        poses: [
          roda(R, .42),
          { p: [x, y, z], r: r },
          roda(R + .5, .5),
          { p: [0, (i / 45 - .5) * 3.6, 0], r: [-1.5708, 0, .5 + s(-.02, .02)], e: 1.45 },
          { p: [i % 2 * .02, 0, (i / 45 - .5) * 1.5], r: [0, 0, 0], e: 1.45, x: 0 }
        ]
      };
    })(i, et, cam, s(-13, 13) + 1.5, s(-7.5, 7.5), s(-15, 4), [s(-.7, .7), s(-.8, .8), s(-.5, .5)]));
  }
  objetos.forEach(function (o, k) { var q = o.poses[4], z = q.p[2]; o.poses[4] = { p: [z * Math.sin(.55), k * .001, z * Math.cos(.55)], r: [0, .55, 0], e: 1.45 }; });
  // Capas do dossiê e as argolas que prendem tudo.
  [-1, 1].forEach(function (f) {
    objetos.push({ tipo: 'capa', cor: '#1c3f8f', folha: f > 0 ? 9 : null, tam: [2.86, 3.9, .1], atraso: .6, salto: 0, poses: [0, 0, 0, 1, 2].map(function (v) {
      if (!v) return { p: [f * 26, -4, -22], r: [0, 1.4, 0], e: 1.45 };
      return v === 1 ? { p: [0, f * 2.75, 0], r: [-1.5708, 0, .5], e: 1.45 } : { p: [f * 1.12 * Math.sin(.55), 0, f * 1.12 * Math.cos(.55)], r: [0, .55, 0], e: 1.45 };
    }) });
  });
  [-1, 0, 1].forEach(function (k) {
    objetos.push({ tipo: 'elo', cor: '#cfd8e4', tam: [2.7, 1, .09], atraso: .9, salto: 0, poses: [0, 0, 0, 0, 1].map(function (v) { return { p: [-2.02 * Math.cos(.55) + (v ? 0 : -9), k * 1.75, 2.02 * Math.sin(.55)], r: [1.5708, 0, 1.5708 - .55], e: v ? 1 : .001 }; }) });
  });
  window.LSTema = {
    entradas: '.bloco h2, .etapas-abre',
    fundo: '#07152b', brilho: '#204a90', nevoa: [16, 40], poses: 5, deriva: [.12, 1, .12, 0, 0], raio: 12, objetos: objetos,
    camera: [
      { o: [0, 4.6, 15.5], a: [0, 0, -.5], lado: .62 }, { o: [-1, .5, 14], a: [.5, 0, -3], lado: .3 }, { o: [1.5, 5.6, 15.5], a: [0, -.2, -.5], lado: .62 },
      { o: [-3, 3.8, 11.5], a: [0, 0, 0], lado: .6 }, { o: [-1.8, 1.4, 10.4], a: [0, 0, 0], lado: .6 }
    ],
    folhas: [
      { titulo: 'Plano anual', sub: 'Contratações do exercício', tipo: 'calendario', cor: '#1e3a7b' }, { titulo: 'Estudo técnico\npreliminar', cor: '#1e3a7b', selo: 'MINUTA' }, { titulo: 'Pesquisa\nde preços', tipo: 'tabela', cor: '#1e3a7b' },
      { titulo: 'Edital', sub: 'Minuta para revisão', cor: '#1e3a7b', selo: 'MINUTA' }, { titulo: 'Contrato', sub: 'Vigência e garantias', cor: '#1e3a7b' }, { titulo: 'Medição', sub: 'Saldo por item', tipo: 'tabela', cor: '#114fae' },
      { titulo: 'Glosa', sub: 'Motivo registrado', tipo: 'tabela', cor: '#9a4a1f' }, { titulo: 'Recebimento', tipo: 'lista', cor: '#114fae' }, { titulo: 'Prestação\nde contas', tipo: 'grafico', cor: '#1e3a7b', acento: '#114fae' },
      { titulo: 'Dossiê do\ncontrato', sub: 'Exemplo fictício', tipo: 'lista', cor: '#9fc0ff', fundo: '#173680', tinta: '#ffffff', traco: '#7f9fdc', regua: '#5f83c9' }
    ]
  };
})();
