/* =====================================================================
   rate.js — consulta BCV Today, valida vigencia y conserva último valor.
   La tasa guardada sigue disponible sin conexión.
   ===================================================================== */
'use strict';

const RateService = {
  ENDPOINTS: [
    'https://bcv.today/api/v1/rate.json',
    'https://cdn.jsdelivr.net/gh/grupoclip/bcv-api/site/api/v1/rate.json'
  ],
  _running: false,
  addHistory(rate) {
    const s = Store.state;
    if (!Array.isArray(s.historialTasa)) s.historialTasa = [];
    const fecha = rate.fecha || Utils.today();
    const existing = s.historialTasa.find(x => x.fecha === fecha);
    const item = { fecha, valor: Number(rate.valor), fuente: rate.fuente || 'BCV Today', actualizadoEn: rate.actualizadoEn || new Date().toISOString() };
    if (existing) Object.assign(existing, item); else s.historialTasa.push(item);
    s.historialTasa.sort((a,b) => (a.fecha || '').localeCompare(b.fecha || ''));
    if (s.historialTasa.length > 730) s.historialTasa = s.historialTasa.slice(-730);
  },
  async refresh(force = false) {
    if (this._running || navigator.onLine === false) return false;
    const current = Store.state.tasa || {};
    if (!force && current.metodo !== 'manual' && current.actualizadoEn && Date.now() - new Date(current.actualizadoEn).getTime() < 30 * 60 * 1000) return false;
    this._running = true;
    let lastError = null;
    try {
      for (const url of this.ENDPOINTS) {
        try {
          const controller = new AbortController();
          const timeout = setTimeout(() => controller.abort(), 10000);
          let response;
          try { response = await fetch(url, { method: 'GET', cache: 'no-store', headers: { 'Accept': 'application/json' }, signal: controller.signal }); }
          finally { clearTimeout(timeout); }
          if (!response.ok) throw new Error('HTTP ' + response.status);
          const data = await response.json();
          const usd = Number(data.USD);
          const effective = String(data.effective_date || data.date || '');
          if (!Number.isFinite(usd) || usd <= 0 || !/^\d{4}-\d{2}-\d{2}$/.test(effective)) throw new Error('Respuesta BCV inválida');
          if (current.metodo !== 'manual' && current.fecha && effective < current.fecha) throw new Error('La API devolvió una fecha anterior a la tasa guardada');
          const updatedAt = data.updated_at && !Number.isNaN(Date.parse(data.updated_at)) ? new Date(data.updated_at).toISOString() : '';
          const edadFuenteHoras = updatedAt ? (Date.now() - Date.parse(updatedAt)) / 3600000 : Infinity;
          if (edadFuenteHoras > 48) throw new Error('La fuente no ha publicado una captura reciente');
          const rate = { valor: usd, fecha: effective, fuente: 'BCV Today', metodo: 'automatico', actualizadoEn: new Date().toISOString(), publicadoEn: updatedAt, estado: 'actualizada' };
          Store.state.tasa = rate;
          this.addHistory(rate);
          Store.save();
          if (typeof App !== 'undefined' && document.getElementById('header')) App.render();
          if (force) Utils.toast('Tasa BCV actualizada: ' + bs(usd));
          return true;
        } catch (e) { lastError = e; }
      }
      if (force) Utils.toast('No se pudo consultar el BCV. Se conserva la última tasa guardada.');
      return false;
    } finally { this._running = false; }
  }
};
