/* =====================================================================
   notifications.js — permisos y alertas locales de inventario.
   Push con la app cerrada requiere un servidor push futuro.
   ===================================================================== */
'use strict';

const Notifications = {
  KEY: 'agrocontrol.notification.last-alert',
  async enable() {
    if (!('Notification' in window)) return Utils.toast('Este navegador no admite notificaciones.');
    if (!('serviceWorker' in navigator) || !location.protocol.startsWith('https') && location.hostname !== 'localhost') return Utils.toast('Las notificaciones requieren HTTPS.');
    try {
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') { Store.state.preferencias.notificaciones = false; Store.save(); return Utils.toast('No se concedió el permiso de notificaciones.'); }
      Store.state.preferencias.notificaciones = true;
      Store.save();
      Utils.toast('Notificaciones activadas en este dispositivo.');
      this.check(true);
    } catch (e) { Utils.toast('No se pudieron activar las notificaciones.'); }
  },
  async check(force = false) {
    if (!Store.state || !Store.state.preferencias || !Store.state.preferencias.notificaciones) return;
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    const alerts = Calc.alertas();
    if (!alerts.length) { try { localStorage.removeItem(this.KEY); } catch (e) {} return; }
    const summary = alerts.map(x => `${x.p.id}:${x.e.nivel}:${Math.floor(x.p.stock * 100)}`).sort().join('|');
    try { if (!force && localStorage.getItem(this.KEY) === summary) return; } catch (e) {}
    const names = alerts.slice(0, 4).map(x => x.p.nombre + ' (' + dec(x.p.stock, 2) + ' ' + x.p.unidad + ')');
    const body = names.join(' · ') + (alerts.length > 4 ? ` · y ${alerts.length - 4} más` : '');
    try {
      if ('serviceWorker' in navigator) {
        const reg = await navigator.serviceWorker.ready;
        await reg.showNotification('AgroControl: inventario bajo', { body, icon: './icons/icon-192.png', badge: './icons/icon-192.png', tag: 'agrocontrol-inventory', renotify: true, data: { url: './index.html' } });
      } else new Notification('AgroControl: inventario bajo', { body });
      localStorage.setItem(this.KEY, summary);
    } catch (e) { /* El navegador puede bloquear notificaciones en primer plano. */ }
  }
};
