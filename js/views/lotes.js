/* =====================================================================
   views/lotes.js — lista de lotes / cerdos y respaldo de datos
   ===================================================================== */
'use strict';

Views.lotes = function () {
  const s = Store.state;

  const lista = s.lotes.length ? s.lotes.map(l => {
    const c = Calc.lote(l), activo = l.id === s.loteActivoId, ind = l.tipo === 'individual';
    return `<div class="card" ${activo ? 'style="border-color:var(--brand)"' : ''}>
      <div class="item-head">
        <div><div class="name">${esc(l.nombre)}</div>
          <div class="muted small">${ind ? 'Cerdo individual' : 'Lote de ' + l.cantidadInicial + ' animales'}</div></div>
        <div style="display:flex;gap:6px">${activo ? UI.badge('Abierto', 'brand') : ''}${UI.estadoBadge(c.estado)}</div>
      </div>
      <div class="rows" style="margin-top:10px">
        <div><span>Inicio</span><b class="num">${fecha(l.fechaInicio)}</b></div>
        <div><span>Fin</span><b class="num">${l.fechaFin ? fecha(l.fechaFin) : 'Sin definir'}</b></div>
        <div><span>${ind ? 'Estado' : 'Vivos'}</span><b class="num">${ind ? (c.vivos ? 'Vivo' : 'Baja') : c.vivos + ' / ' + l.cantidadInicial}</b></div>
        <div><span>Costo acumulado</span><b class="num">${usd(c.total)}</b></div>
      </div>
      <div class="actions">
        <button class="btn primary sm" data-action="selLoteBtn" data-id="${l.id}">Abrir</button>
        <button class="btn secondary sm" data-action="openLote" data-id="${l.id}">Editar</button>
        ${c.estado !== 'finalizado' ? `<button class="btn secondary sm" data-action="finLote" data-id="${l.id}">Finalizar hoy</button>` : ''}
        <button class="btn danger sm" data-action="delLote" data-id="${l.id}" aria-label="Borrar">${Icons.get('trash')}</button>
      </div>
    </div>`;
  }).join('') : UI.empty('layers', 'Sin registros', 'Crea tu primer cerdo o lote.');

  const tieneBackupLocal = !!localStorage.getItem(Store.BACKUP_KEY);
  const respaldo = `
    <div class="card">
      <h2>Respaldo de datos</h2>
      <p class="muted small" style="margin-bottom:12px">Tus datos siguen guardados en el almacenamiento local del dispositivo y AgroControl funciona sin internet. Se crea un respaldo local automático periódico; además, descarga un JSON antes de cambiar de teléfono o navegador.</p>
      <div class="actions" style="margin-top:0">
        <button class="btn secondary sm" data-action="exportar">${Icons.get('download')}Exportar</button>
        ${tieneBackupLocal ? `<button class="btn secondary sm" data-action="restoreLocalBackup">Restaurar copia local</button>` : ''}
        <label class="btn secondary sm" style="cursor:pointer">${Icons.get('upload')}Importar
          <input type="file" accept="application/json,.json" data-change="importar" hidden></label>
      </div>
    </div>`;

  const guia = `
    <div class="card guide-card">
      <h2>Guía rápida de AgroControl</h2>
      <p>¿Es tu primera vez? Recorre las secciones con una explicación en pantalla.</p>
      <button class="btn primary block" data-action="startTour">Iniciar recorrido por la app</button>
      <p class="hint" style="margin-bottom:10px">Tutorial de uso. No se cargan datos ficticios ni se reemplaza tu información.</p>
      <details open><summary>1. ¿Por dónde comienzo?</summary><p>Primero crea un cerdo individual o un lote con el botón «Nuevo cerdo o lote». Escribe un nombre que puedas reconocer, la fecha de inicio y la cantidad inicial. Si conoces el precio de compra y el peso inicial, regístralos para que los costos y resultados tengan una base correcta.</p></details>
      <details><summary>2. ¿Qué muestra el Panel?</summary><p>El Panel resume el registro activo: animales vivos, días de crianza, gastos acumulados, consumo y datos principales del ciclo. Si manejas varios lotes, selecciónalo desde la lista de lotes para consultar sus cifras. Los indicadores dependen de la información que hayas registrado.</p></details>
      <details><summary>3. ¿Cómo registro compras y existencias?</summary><p>En Inventario agrega alimentos, medicinas, vacunas y otros insumos. Define unidad, cantidad disponible, costo y nivel mínimo. Cada vez que compres, utiliza «Compra» para sumar existencias y actualizar el costo promedio. Evita modificar el stock manualmente para que el historial de movimientos sea coherente.</p></details>
      <details><summary>4. ¿Cómo registro alimentación y gastos?</summary><p>En Registro puedes guardar gastos, pesajes, bajas y usos de productos. Para automatizar el alimento, configura una ración diaria: elige el producto, la etapa y los kilogramos por animal. AgroControl calcula el consumo según los animales vivos y descuenta los días pendientes cuando la app está activa. Revisa el inventario para confirmar que haya suficiente alimento.</p></details>
      <details><summary>5. ¿Cómo entiendo los costos y la tasa BCV?</summary><p>Los gastos se registran en dólares y se muestra su equivalente en bolívares usando la tasa disponible en ese momento. La tasa se actualiza al tener conexión; si no hay internet, se conserva el último valor válido. El historial de gastos conserva la tasa con la que fue registrado y no se recalcula al cambiar la tasa actual.</p></details>
      <details><summary>6. ¿Cómo cierro o finalizo un ciclo?</summary><p>Desde la lista de lotes utiliza «Finalizar hoy» cuando corresponda y completa los datos de cierre que solicita la aplicación, como peso final vivo y peso de canal. Revisa que la fecha y los pesos estén correctos antes de guardar. El historial permite consultar los ciclos registrados y sus costos.</p></details>
      <details><summary>7. ¿Qué significan las alertas?</summary><p>Cuando un producto llega al mínimo configurado, AgroControl puede mostrar una advertencia de inventario bajo. Puedes activar las notificaciones del navegador desde Inventario y aceptar el permiso. Las alertas locales se revisan al abrir o utilizar la aplicación; las notificaciones remotas cuando la app está cerrada requieren un servicio push externo.</p></details>
      <details><summary>8. ¿Cómo hago una copia de seguridad?</summary><p>En esta pantalla, dentro de «Respaldo de datos», pulsa «Exportar» y guarda el archivo JSON fuera del teléfono. Para recuperar la información, pulsa «Importar» y selecciona ese archivo. También puede aparecer la opción de restaurar la copia local anterior. Haz respaldos periódicos, especialmente antes de cambiar de teléfono o navegador.</p></details>
      <details><summary>9. ¿Puedo usar AgroControl sin internet?</summary><p>Sí. Abre la app al menos una vez con conexión para que se instale y descargue sus archivos. Después podrás consultar y registrar información localmente. Las consultas de tasa BCV y otras funciones que necesitan internet se reanudarán cuando vuelva la conexión. Los datos locales no se sincronizan automáticamente entre dispositivos.</p></details>
      <details><summary>10. Recomendación para mantener datos confiables</summary><p>Registra compras, consumos, gastos, pesajes y bajas el mismo día que ocurren. Comprueba que el lote activo sea el correcto antes de guardar. Exporta respaldos con frecuencia y verifica el archivo antes de borrar datos o cambiar de dispositivo.</p></details>
    </div>`;

  return `<div class="stack">
    <button class="btn primary block" data-action="openLote">${Icons.get('plus')}Nuevo cerdo o lote</button>
    ${lista}
    ${respaldo}
    ${guia}
  </div>`;
};
