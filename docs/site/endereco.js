/* Tira da barra de endereço os parâmetros de rastreio, sem mexer nos outros. */
(function () {
  'use strict';
  var u = new URL(location.href), antes = u.search;
  Array.from(u.searchParams.keys()).forEach(function (k) {
    if (/^(utm_.*|fbclid|gclid|igsh|igshid)$/i.test(k)) u.searchParams.delete(k);
  });
  if (u.search !== antes) history.replaceState(history.state, '', u.pathname + u.search + u.hash);
})();
