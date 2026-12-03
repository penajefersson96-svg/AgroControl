/* =====================================================================
   store.js — datos y persistencia local (localStorage)
   Todo queda guardado en el teléfono; no requiere internet.
   ===================================================================== */
'use strict';

const Store = {
  KEY: 'agrocontrol.v2',
  OLD_KEY: 'agrocontrol.v1',
  BACKUP_KEY: 'agrocontrol.backup.v1',
  BACKUP_META_KEY: 'agrocontrol.backup.meta',
  state: null,

  /** Estructura vacía de la base de datos local */
  blank: () => ({
    version: 3,
    // tipo: 'lote' | 'individual'
    lotes: [],        // {id,tipo,nombre,fechaInicio,fechaFin,cantidadInicial,precioCompra,pesoInicial}
    pesajes: [],      // {id,loteId,fecha,peso}  (peso promedio por animal, kg)
    gastos: [],       // {id,loteId,fecha,categoria,descripcion,cantidad,unidad,kg,costoUSD,tasa,productoId,origen}
    bajas: [],        // {id,loteId,fecha,cantidad,motivo,ingresoUSD,nota}
    inventario: [],   // {id,nombre,categoria,unidad,kgPorUnidad,stock,minimo,costoProm}
    compras: [],      // {id,productoId,fecha,cantidad,costoUSD}
    movimientos: [],  // Kardex: entradas y salidas de inventario
    historialTasa: [],
    preferencias: { notificaciones: false },
    raciones: [],     // {id,loteId,productoId,kgPorAnimal,desde,aplicadoHasta,activa}
    tasa: { valor: 0, fecha: '' },
    loteActivoId: null
  }),

  load() {
    let raw = null;
    try { raw = JSON.parse(localStorage.getItem(this.KEY)); } catch (e) { /* vacío */ }
    if (!raw) {
      // Migración desde la primera versión de la app
      try { const old = JSON.parse(localStorage.getItem(this.OLD_KEY)); if (old) raw = this.migrate(old); } catch (e) { /* sin datos previos */ }
    }
    this.state = { ...this.blank(), ...(raw || {}) };
    this.normalize();
    this.save();
  },

  migrate(old) {
    const pesajes = [];
    (old.lotes || []).forEach(l => {
      if (l.pesoPromedio > 0) pesajes.push({ id: Utils.uid(), loteId: l.id, fecha: Utils.today(), peso: l.pesoPromedio });
    });
    return { ...old, pesajes };
  },

  /** Completa campos que puedan faltar (datos antiguos o importados) */
  normalize() {
    const s = this.state;
    ['lotes','pesajes','gastos','bajas','inventario','compras','raciones','movimientos','historialTasa'].forEach(k => { if (!Array.isArray(s[k])) s[k] = []; });
    s.preferencias = { notificaciones: false, ...(s.preferencias || {}) };
    s.version = 3;
    s.lotes.forEach(l => {
      l.tipo = l.tipo || 'lote';
      l.fechaFin = l.fechaFin || '';
      l.pesoInicial = l.pesoInicial || 0;
    });
    s.inventario.forEach(p => {
      if (!p.kgPorUnidad) p.kgPorUnidad = p.unidad === 'sacos' ? 40 : 1;
    });
    if (!s.lotes.find(l => l.id === s.loteActivoId)) s.loteActivoId = s.lotes[0] ? s.lotes[0].id : null;
    // Punto de partida del Kardex para inventarios creados antes de esta versión.
    s.inventario.forEach(p => {
      if (!s.movimientos.some(m => m.productoId === p.id) && Number(p.stock) > 0) {
        s.movimientos.push({ id: Utils.uid(), productoId: p.id, fecha: Utils.today(), tipo: 'saldo_inicial_migrado', delta: Number(p.stock), unidad: p.unidad, detalle: 'Saldo existente al actualizar AgroControl', creadoEn: new Date().toISOString() });
      }
    });
    if (s.tasa && s.tasa.valor > 0 && !s.historialTasa.some(x => x.fecha === s.tasa.fecha)) {
      s.historialTasa.push({ valor: s.tasa.valor, fecha: s.tasa.fecha || Utils.today(), fuente: s.tasa.fuente || 'Registro anterior', actualizadoEn: s.tasa.actualizadoEn || '' });
    }
  },

  save() {
    try {
      const anterior = localStorage.getItem(this.KEY);
      const nuevo = JSON.stringify(this.state);
      // Primero se guarda el estado principal. El respaldo diario es complementario
      // y nunca debe impedir que el guardado normal funcione por falta de espacio.
      localStorage.setItem(this.KEY, nuevo);
      try {
        const meta = JSON.parse(localStorage.getItem(this.BACKUP_META_KEY) || '{}');
        const previo = anterior ? JSON.parse(anterior) : null;
        const tieneDatos = !!(previo && ((previo.lotes || []).length || (previo.inventario || []).length || (previo.gastos || []).length || (previo.compras || []).length || (previo.bajas || []).length || (previo.tasa && previo.tasa.valor > 0)));
        if (anterior && tieneDatos && (!meta.fecha || Date.now() - meta.fecha > 24 * 60 * 60 * 1000)) {
          localStorage.setItem(this.BACKUP_KEY, anterior);
          localStorage.setItem(this.BACKUP_META_KEY, JSON.stringify({ fecha: Date.now() }));
        } else if (!meta.fecha) {
          // Evita que el primer guardado cree una copia vacía que pueda restaurarse por error.
          localStorage.setItem(this.BACKUP_META_KEY, JSON.stringify({ fecha: Date.now() }));
        }
      } catch (backupError) { /* respaldo diario best-effort; el dato principal ya quedó guardado */ }
      return true;
    } catch (e) { Utils.toast('No se pudo guardar: almacenamiento lleno. Exporta un respaldo.'); return false; }
  },

  registrarMovimiento(m) {
    if (!m || !m.productoId || !Number.isFinite(Number(m.delta)) || Number(m.delta) === 0) return;
    this.state.movimientos.push({ id: Utils.uid(), fecha: m.fecha || Utils.today(), creadoEn: new Date().toISOString(), unidad: m.unidad || '', ...m, delta: Number(m.delta) });
  },

  /* ---- Respaldo ---- */
  exportJSON() {
    const blob = new Blob([JSON.stringify(this.state, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `agrocontrol-respaldo-${Utils.today()}.json`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  },
  importJSON(texto) {
    if (typeof texto !== 'string' || texto.length > 15 * 1024 * 1024) throw new Error('El respaldo supera el tamaño permitido');
    const data = JSON.parse(texto);
    const arrays = ['lotes','pesajes','gastos','bajas','inventario','compras','raciones'];
    if (!data || typeof data !== 'object' || !Array.isArray(data.lotes) || arrays.some(k => data[k] !== undefined && !Array.isArray(data[k]))) throw new Error('Archivo inválido');
    if (data.lotes.some(l => !l || typeof l.id !== 'string' || typeof l.nombre !== 'string')) throw new Error('Registros de lotes inválidos');
    if (data.inventario && data.inventario.some(p => !p || typeof p.id !== 'string' || !Number.isFinite(Number(p.stock)) || Number(p.stock) < 0)) throw new Error('Inventario inválido');
    const previo = localStorage.getItem(this.KEY);
    if (previo) { localStorage.setItem(this.BACKUP_KEY, previo); localStorage.setItem(this.BACKUP_META_KEY, JSON.stringify({ fecha: Date.now(), motivo: 'antes de importar' })); }
    this.state = { ...this.blank(), ...data };
    this.normalize();
    if (!this.save()) throw new Error('No hay espacio para guardar el respaldo');
  },
  restoreLocalBackup() {
    const raw = localStorage.getItem(this.BACKUP_KEY);
    if (!raw) throw new Error('No existe un respaldo local');
    const data = JSON.parse(raw);
    if (!data || !Array.isArray(data.lotes) || (data.inventario && !Array.isArray(data.inventario))) throw new Error('El respaldo local está dañado');
    const current = localStorage.getItem(this.KEY);
    if (current) localStorage.setItem(this.BACKUP_KEY, current); // permite deshacer la restauración
    this.state = { ...this.blank(), ...data };
    this.normalize();
    localStorage.setItem(this.KEY, JSON.stringify(this.state));
    localStorage.setItem(this.BACKUP_META_KEY, JSON.stringify({ fecha: Date.now(), motivo: 'restauración' }));
    return true;
  },

  /* ---- Búsquedas ---- */
  lote(id) { return this.state.lotes.find(l => l.id === (id === undefined ? this.state.loteActivoId : id)); },
  producto(id) { return this.state.inventario.find(p => p.id === id); },
  racion(id) { return this.state.raciones.find(r => r.id === id); }
};
