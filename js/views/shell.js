/* =====================================================================
   views/shell.js — cabecera y navegación inferior
   ===================================================================== */
'use strict';

Views.header = function () {
  const s = Store.state;
  const opciones = s.lotes.map(l =>
    [l.id, `${l.nombre} · ${l.tipo === 'individual' ? 'Cerdo individual' : 'Lote de ' + l.cantidadInicial}`]);
  const fechaTasa = s.tasa.fecha ? fecha(s.tasa.fecha) : 'Sin consultar';
  const estadoTasa = s.tasa.valor ? (s.tasa.metodo === 'manual' ? 'Manual' : (navigator.onLine === false ? 'Guardada sin conexión' : 'BCV')) : 'Sin tasa';
  return `
    <div class="row">
      <div class="brand"><img src="icons/icon-192.png" alt="">AgroControl <span class="version-tag">v1.0.1</span></div>
      <button class="chip" data-action="openTasa" aria-label="Tasa BCV">
        ${Icons.get('coin')}USD ${s.tasa.valor ? 'Bs ' + dec(s.tasa.valor, 4) : 'consultar'}
      </button>
    </div>
    ${s.tasa.valor ? `<div class="rate-meta">${estadoTasa} · Vigente: ${fechaTasa}${s.tasa.actualizadoEn ? ' · Consulta: ' + new Date(s.tasa.actualizadoEn).toLocaleTimeString('es-VE', {hour:'2-digit',minute:'2-digit'}) : ''}</div>` : ''}
    ${s.lotes.length ? `<div class="ctx"><select class="field" data-change="selLote" aria-label="Registro activo">${UI.options(opciones, s.loteActivoId)}</select></div>` : ''}`;
};

Views.nav = function () {
  const items = [['panel', 'chart', 'Panel'], ['registro', 'edit', 'Registro'], ['inventario', 'box', 'Inventario'], ['ciclos', 'trend', 'Ciclos'], ['lotes', 'layers', 'Lotes']];
  const alertas = Calc.alertas().length;
  return `<div class="nav-inner">${items.map(([k, ic, t]) => `
    <button data-action="nav" data-tab="${k}" class="${UI.tab === k ? 'on' : ''}">
      ${Icons.get(ic)}<span>${t}</span>
      ${k === 'inventario' && alertas ? `<span class="pip">${alertas}</span>` : ''}
    </button>`).join('')}</div>`;
};
