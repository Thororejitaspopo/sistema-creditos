// =========================================================================
// 💸 MÓDULO DE GASTOS VARIOS (AISLADO POR ROLES + AUDITORÍA 30 TRABAJADORES)
// Opción 1: Registro histórico por trabajador para deducción en Cierre de Caja
// =========================================================================

window.filtroTiempoGastosAlpha = 'hoy';        // 'hoy' | 'ayer' | 'fecha' | 'mes' | 'todos'
window.fechaEspecificaGastosAlpha = new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD local
window.filtroTrabajadorGastosAlpha = 'gerencia'; // 'gerencia' | 'todos' | 'cobrador:<id>'
window.mapaPersonalGastosAlpha = {};
let procesandoGastoAlpha = false;

function getDbGastos() {
    return window.supabaseClient || supabaseClient;
}

function esCobradorGastosAlpha() {
    return Boolean(window.sesionAlpha && window.sesionAlpha.rol === 'cobrador' && window.sesionAlpha.id);
}

function esSupervisorGastosAlpha() {
    return Boolean(window.sesionAlpha && window.sesionAlpha.rol === 'supervisor' && window.sesionAlpha.id);
}

function esGerenteGastosAlpha() {
    return !window.sesionAlpha || window.sesionAlpha.rol === 'gerente';
}

function escaparHtmlGastos(txt) {
    return String(txt || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

function formatearFechaGastoAlpha(fechaInput) {
    const f = fechaInput ? new Date(fechaInput) : new Date();
    if (isNaN(f.getTime())) return 'N/A';

    const dias = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
    const meses = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

    const diaSem = dias[f.getDay()];
    const diaNum = String(f.getDate()).padStart(2, '0');
    const mesTxt = meses[f.getMonth()];
    const anio2 = String(f.getFullYear()).slice(-2);

    const horas24 = f.getHours();
    const ampm = horas24 >= 12 ? 'pm' : 'am';
    const hora12 = horas24 % 12 || 12;
    const min = String(f.getMinutes()).padStart(2, '0');

    return `${diaSem} ${diaNum}/${mesTxt}/${anio2} | ${hora12}:${min} ${ampm}`;
}

function obtenerRangoFechasGastosAlpha() {
    const modo = window.filtroTiempoGastosAlpha || 'hoy';
    const ahora = new Date();

    if (modo === 'hoy') {
        const ini = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate(), 0, 0, 0, 0);
        const fin = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate(), 23, 59, 59, 999);
        return { inicioISO: ini.toISOString(), finISO: fin.toISOString(), etiqueta: 'Hoy' };
    }

    if (modo === 'ayer') {
        const ayer = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate() - 1);
        const ini = new Date(ayer.getFullYear(), ayer.getMonth(), ayer.getDate(), 0, 0, 0, 0);
        const fin = new Date(ayer.getFullYear(), ayer.getMonth(), ayer.getDate(), 23, 59, 59, 999);
        return { inicioISO: ini.toISOString(), finISO: fin.toISOString(), etiqueta: 'Ayer' };
    }

    if (modo === 'fecha') {
        const raw = window.fechaEspecificaGastosAlpha || new Date().toLocaleDateString('en-CA');
        const partes = raw.split('-').map(Number);
        if (partes.length === 3 && !partes.some(isNaN)) {
            const ini = new Date(partes[0], partes[1] - 1, partes[2], 0, 0, 0, 0);
            const fin = new Date(partes[0], partes[1] - 1, partes[2], 23, 59, 59, 999);
            return { inicioISO: ini.toISOString(), finISO: fin.toISOString(), etiqueta: `Día ${raw}` };
        }
    }

    if (modo === 'mes') {
        const ini = new Date(ahora.getFullYear(), ahora.getMonth(), 1, 0, 0, 0, 0);
        const fin = new Date(ahora.getFullYear(), ahora.getMonth() + 1, 0, 23, 59, 59, 999);
        const meses = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
        return { inicioISO: ini.toISOString(), finISO: fin.toISOString(), etiqueta: `Mes: ${meses[ahora.getMonth()]} ${ahora.getFullYear()}` };
    }

    return { inicioISO: null, finISO: null, etiqueta: 'Todo el Historial' };
}

async function cargarPersonalParaFiltroGastos() {
    const db = getDbGastos();
    const mapa = {};

    if (esGerenteGastosAlpha()) {
        const { data } = await db
            .from('personal')
            .select('id, nombres, apellidos, rol, estado')
            .eq('rol', 'cobrador')
            .order('nombres', { ascending: true });

        (data || []).forEach(p => {
            mapa[String(p.id)] = {
                id: p.id,
                nombre: `${p.nombres || ''} ${p.apellidos || ''}`.trim().toUpperCase() || `COBRADOR #${p.id}`,
                estado: p.estado || 'activo'
            };
        });
    } else if (esSupervisorGastosAlpha()) {
        const { data } = await db
            .from('personal')
            .select('id, nombres, apellidos, rol, estado')
            .eq('rol', 'cobrador')
            .eq('supervisor_id', window.sesionAlpha.id)
            .order('nombres', { ascending: true });

        (data || []).forEach(p => {
            mapa[String(p.id)] = {
                id: p.id,
                nombre: `${p.nombres || ''} ${p.apellidos || ''}`.trim().toUpperCase() || `COBRADOR #${p.id}`,
                estado: p.estado || 'activo'
            };
        });
    }

    window.mapaPersonalGastosAlpha = mapa;
    return mapa;
}

function renderizarBarraFiltrosGastosAlpha(contenedorLista) {
    if (!contenedorLista || !contenedorLista.parentNode) return;

    let barra = document.getElementById('barra-filtros-gastos-alpha');
    if (!barra) {
        barra = document.createElement('div');
        barra.id = 'barra-filtros-gastos-alpha';
        contenedorLista.parentNode.insertBefore(barra, contenedorLista);
    }

    const esGerente = esGerenteGastosAlpha();
    const esSupervisor = esSupervisorGastosAlpha();
    const esCobrador = esCobradorGastosAlpha();
    const listaCobs = Object.values(window.mapaPersonalGastosAlpha || {});

    let selectorTrabajadorHTML = '';

    if (esGerente) {
        let opcionesTrab = `
            <option value="gerencia" ${window.filtroTrabajadorGastosAlpha === 'gerencia' ? 'selected' : ''}>👑 Solo Gerencia (Propios)</option>
            <option value="todos" ${window.filtroTrabajadorGastosAlpha === 'todos' ? 'selected' : ''}>🌐 Todos (Gerencia + Cobradores)</option>
        `;
        listaCobs.forEach(c => {
            const val = `cobrador:${c.id}`;
            const tagInactivo = c.estado && c.estado !== 'activo' ? ' (Inactivo)' : '';
            opcionesTrab += `<option value="${val}" ${window.filtroTrabajadorGastosAlpha === val ? 'selected' : ''}>🏍️ ${escaparHtmlGastos(c.nombre)}${tagInactivo}</option>`;
        });

        selectorTrabajadorHTML = `
            <div style="flex: 1; min-width: 190px;">
                <label style="display: block; font-size: 10px; font-weight: 900; color: #475569; text-transform: uppercase; margin-bottom: 4px;">👤 Trabajador / Gaveta</label>
                <select onchange="cambiarFiltroTrabajadorGastos(this.value)" style="width: 100%; padding: 8px 10px; border-radius: 6px; border: 1px solid #fcd34d; background: #fffbeb; color: #78350f; font-size: 12px; font-weight: 800; cursor: pointer;">
                    ${opcionesTrab}
                </select>
            </div>
        `;
    } else if (esSupervisor) {
        let opcionesEq = `<option value="equipo" ${window.filtroTrabajadorGastosAlpha === 'equipo' ? 'selected' : ''}>👔 Todo Mi Equipo Asignado</option>`;
        listaCobs.forEach(c => {
            const val = `cobrador:${c.id}`;
            opcionesEq += `<option value="${val}" ${window.filtroTrabajadorGastosAlpha === val ? 'selected' : ''}>🏍️ ${escaparHtmlGastos(c.nombre)}</option>`;
        });

        selectorTrabajadorHTML = `
            <div style="flex: 1; min-width: 190px;">
                <label style="display: block; font-size: 10px; font-weight: 900; color: #475569; text-transform: uppercase; margin-bottom: 4px;">👔 Auditoría de Equipo</label>
                <select onchange="cambiarFiltroTrabajadorGastos(this.value)" style="width: 100%; padding: 8px 10px; border-radius: 6px; border: 1px solid #93c5fd; background: #eff6ff; color: #1e40af; font-size: 12px; font-weight: 800; cursor: pointer;">
                    ${opcionesEq}
                </select>
            </div>
        `;
    } else if (esCobrador) {
        const nomCob = `${window.sesionAlpha.nombres || ''} ${window.sesionAlpha.apellidos || ''}`.trim().toUpperCase();
        selectorTrabajadorHTML = `
            <div style="width: 100%; background: #ecfdf5; border: 1px solid #a7f3d0; border-left: 4px solid #059669; border-radius: 6px; padding: 8px 10px; font-size: 11px; color: #065f46; font-weight: 700;">
                🏍️ <strong>Mis Gastos de Ruta (${escaparHtmlGastos(nomCob)}):</strong> tus registros se deducen en el Cierre de Caja diario (no alteran tu caja disponible en vivo).
            </div>
        `;
    }

    const mostrarInputFecha = window.filtroTiempoGastosAlpha === 'fecha';

    barra.innerHTML = `
        <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 12px; margin-bottom: 12px; display: flex; flex-wrap: wrap; gap: 10px; align-items: flex-end;">
            ${selectorTrabajadorHTML}
            <div style="flex: 1; min-width: 150px;">
                <label style="display: block; font-size: 10px; font-weight: 900; color: #475569; text-transform: uppercase; margin-bottom: 4px;">📅 Periodo</label>
                <select onchange="cambiarFiltroTiempoGastos(this.value)" style="width: 100%; padding: 8px 10px; border-radius: 6px; border: 1px solid #cbd5e1; background: white; color: #0f172a; font-size: 12px; font-weight: 800; cursor: pointer;">
                    <option value="hoy" ${window.filtroTiempoGastosAlpha === 'hoy' ? 'selected' : ''}>📅 Hoy</option>
                    <option value="ayer" ${window.filtroTiempoGastosAlpha === 'ayer' ? 'selected' : ''}>⏪ Ayer</option>
                    <option value="fecha" ${window.filtroTiempoGastosAlpha === 'fecha' ? 'selected' : ''}>🗓️ Elegir Día Exacto</option>
                    <option value="mes" ${window.filtroTiempoGastosAlpha === 'mes' ? 'selected' : ''}>📆 Mes Actual</option>
                    <option value="todos" ${window.filtroTiempoGastosAlpha === 'todos' ? 'selected' : ''}>🌍 Todo el Historial</option>
                </select>
            </div>
            ${mostrarInputFecha ? `
                <div style="min-width: 145px;">
                    <label style="display: block; font-size: 10px; font-weight: 900; color: #475569; text-transform: uppercase; margin-bottom: 4px;">📌 Día</label>
                    <input type="date" value="${escaparHtmlGastos(window.fechaEspecificaGastosAlpha)}" onchange="cambiarFechaExactaGastos(this.value)" style="width: 100%; padding: 7px 9px; border-radius: 6px; border: 1px solid #0284c7; background: white; color: #0f172a; font-size: 12px; font-weight: 700;">
                </div>
            ` : ''}
            <button onclick="cargarGastosDeHoy()" title="Actualizar lista" style="padding: 8px 12px; background: #0f172a; color: white; border: none; border-radius: 6px; font-size: 12px; font-weight: 800; cursor: pointer;">
                🔄
            </button>
        </div>
        <div id="resumen-trabajadores-gastos-alpha" style="margin-bottom: 10px;"></div>
    `;
}

window.cambiarFiltroTrabajadorGastos = function(valor) {
    window.filtroTrabajadorGastosAlpha = valor || 'gerencia';
    window.cargarGastosDeHoy();
};

window.cambiarFiltroTiempoGastos = function(valor) {
    window.filtroTiempoGastosAlpha = valor || 'hoy';
    if (window.filtroTiempoGastosAlpha === 'fecha' && !window.fechaEspecificaGastosAlpha) {
        window.fechaEspecificaGastosAlpha = new Date().toLocaleDateString('en-CA');
    }
    window.cargarGastosDeHoy();
};

window.cambiarFechaExactaGastos = function(fechaISO) {
    window.fechaEspecificaGastosAlpha = fechaISO || new Date().toLocaleDateString('en-CA');
    window.cargarGastosDeHoy();
};

// =========================================================================
// 📋 CARGAR HISTORIAL DE GASTOS (AISLADO POR ROL + FILTRO FECHA Y PERSONAL)
// =========================================================================
window.cargarGastosDeHoy = async function() {
    const contenedorLista = document.getElementById('lista-gastos-hoy');
    const lblTotal = document.getElementById('total-gastos-hoy-txt');
    if (!contenedorLista) return;

    if (!window.sesionAlpha) {
        contenedorLista.innerHTML = '<div style="text-align: center; padding: 20px; color: #94a3b8;">🔒 Inicia sesión para consultar gastos.</div>';
        if (lblTotal) lblTotal.innerText = '$0.00';
        return;
    }

    const esGerente = esGerenteGastosAlpha();
    const esSupervisor = esSupervisorGastosAlpha();
    const esCobrador = esCobradorGastosAlpha();

    if (esSupervisor && !window.filtroTrabajadorGastosAlpha.startsWith('cobrador:')) {
        window.filtroTrabajadorGastosAlpha = 'equipo';
    }

    try {
        await cargarPersonalParaFiltroGastos();
        renderizarBarraFiltrosGastosAlpha(contenedorLista);

        const contResumen = document.getElementById('resumen-trabajadores-gastos-alpha');
        if (contResumen) contResumen.innerHTML = '';

        contenedorLista.innerHTML = '<div style="text-align: center; padding: 20px; color: #94a3b8; font-weight: 600;">⏳ Consultando gastos...</div>';
        if (lblTotal) lblTotal.innerText = '$0.00';

        const db = getDbGastos();
        const { inicioISO, finISO, etiqueta } = obtenerRangoFechasGastosAlpha();

        let consulta = db
            .from('gastos_varios')
            .select('*')
            .order('fecha_gasto', { ascending: false })
            .limit(400);

        if (inicioISO) consulta = consulta.gte('fecha_gasto', inicioISO);
        if (finISO) consulta = consulta.lte('fecha_gasto', finISO);

        // 🔒 AISLAMIENTO ESTRICTO POR GAVETA
        if (esCobrador) {
            consulta = consulta.eq('cobrador_id', window.sesionAlpha.id);
        } else if (esSupervisor) {
            const idsEquipo = Object.values(window.mapaPersonalGastosAlpha || {}).map(c => c.id);
            if (idsEquipo.length === 0) {
                contenedorLista.innerHTML = '<div style="text-align: center; padding: 20px; color: #64748b;">👔 Aún no tienes cobradores asignados.</div>';
                return;
            }
            if (window.filtroTrabajadorGastosAlpha.startsWith('cobrador:')) {
                const idSel = window.filtroTrabajadorGastosAlpha.replace('cobrador:', '');
                if (!idsEquipo.some(id => String(id) === String(idSel))) {
                    contenedorLista.innerHTML = '<div style="text-align: center; padding: 20px; color: #b91c1c;">🔒 Cobrador fuera de tu equipo.</div>';
                    return;
                }
                consulta = consulta.eq('cobrador_id', idSel);
            } else {
                consulta = consulta.in('cobrador_id', idsEquipo);
            }
        } else {
            // GERENTE
            if (window.filtroTrabajadorGastosAlpha === 'gerencia') {
                consulta = consulta.is('cobrador_id', null);
            } else if (window.filtroTrabajadorGastosAlpha.startsWith('cobrador:')) {
                const idSel = window.filtroTrabajadorGastosAlpha.replace('cobrador:', '');
                consulta = consulta.eq('cobrador_id', idSel);
            }
            // Si es 'todos', trae Gerencia + todos los cobradores
        }

        const { data, error } = await consulta;
        if (error) throw error;

        if (!data || data.length === 0) {
            contenedorLista.innerHTML = `
                <div style="text-align: center; padding: 24px 12px; color: #10b981; font-weight: bold; background: #f8fafc; border-radius: 8px; border: 1px dashed #cbd5e1;">
                    No hay gastos registrados para <strong>${escaparHtmlGastos(etiqueta)}</strong>. ¡Excelente control!
                </div>`;
            return;
        }

        let html = '';
        let total = 0;
        const acumuladoPorResponsable = {};

        data.forEach(gasto => {
            const montoNum = parseFloat(gasto.monto) || 0;
            total += montoNum;

            const fechaFormat = formatearFechaGastoAlpha(gasto.fecha_gasto);
            const tieneCobrador = gasto.cobrador_id !== null && gasto.cobrador_id !== undefined;
            const infoCob = tieneCobrador ? window.mapaPersonalGastosAlpha[String(gasto.cobrador_id)] : null;

            let nombreResp = 'GERENCIA';
            if (tieneCobrador) {
                if (infoCob) {
                    nombreResp = infoCob.nombre;
                } else if (gasto.registrado_por) {
                    nombreResp = String(gasto.registrado_por).replace(/^COBRADOR:\s*/i, '').trim().toUpperCase();
                } else {
                    nombreResp = `COBRADOR #${gasto.cobrador_id}`;
                }
            }

            const claveResumen = tieneCobrador ? `🏍️ ${nombreResp}` : '👑 GERENCIA';
            acumuladoPorResponsable[claveResumen] = (acumuladoPorResponsable[claveResumen] || 0) + montoNum;

            const badgeResponsable = tieneCobrador
                ? `<span style="background: #fff7ed; color: #c2410c; border: 1px solid #fdba74; padding: 2px 7px; border-radius: 6px; font-size: 10px; font-weight: 900;">🏍️ ${escaparHtmlGastos(nombreResp)}</span>`
                : `<span style="background: #fef9c3; color: #854d0e; border: 1px solid #fde047; padding: 2px 7px; border-radius: 6px; font-size: 10px; font-weight: 900;">👑 GERENCIA</span>`;

            const btnEliminarHTML = esGerente
                ? `<button onclick="eliminarGastoAuditoriaAlpha(${gasto.id})" title="Eliminar gasto (Solo Gerencia)" style="background: #fee2e2; color: #b91c1c; border: 1px solid #fecaca; border-radius: 6px; padding: 4px 7px; font-size: 11px; cursor: pointer;">🗑️</button>`
                : '';

            html += `
                <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-left: 4px solid ${tieneCobrador ? '#f97316' : '#0284c7'}; padding: 12px; border-radius: 8px; margin-bottom: 10px; display: flex; justify-content: space-between; align-items: center; gap: 10px;">
                    <div style="flex: 1; min-width: 180px;">
                        <div style="display: flex; align-items: center; gap: 6px; flex-wrap: wrap; margin-bottom: 4px;">
                            <span style="font-size: 11px; color: #0284c7; font-weight: 900; text-transform: uppercase;">${escaparHtmlGastos(gasto.categoria)}</span>
                            ${badgeResponsable}
                        </div>
                        <div style="font-size: 13px; color: #0f172a; font-weight: 700;">${escaparHtmlGastos(gasto.concepto)}</div>
                        <div style="font-size: 11px; color: #64748b; margin-top: 3px;">📅 ${escaparHtmlGastos(fechaFormat)}</div>
                    </div>
                    <div style="display: flex; align-items: center; gap: 10px;">
                        <div style="font-size: 16px; font-weight: 900; color: #ef4444; white-space: nowrap;">
                            -$${montoNum.toFixed(2)}
                        </div>
                        ${btnEliminarHTML}
                    </div>
                </div>`;
        });

        // Resumen compacto por trabajador cuando Gerente mira "Todos" o Supervisor mira "Equipo"
        if (contResumen && ((esGerente && window.filtroTrabajadorGastosAlpha === 'todos') || (esSupervisor && window.filtroTrabajadorGastosAlpha === 'equipo'))) {
            const chips = Object.entries(acumuladoPorResponsable)
                .sort((a, b) => b[1] - a[1])
                .map(([resp, sum]) => `
                    <span style="background: white; border: 1px solid #cbd5e1; padding: 4px 9px; border-radius: 14px; font-size: 11px; font-weight: 800; color: #0f172a;">
                        ${escaparHtmlGastos(resp)}: <strong style="color: #dc2626;">$${sum.toFixed(2)}</strong>
                    </span>
                `).join('');

            contResumen.innerHTML = `
                <div style="background: #f1f5f9; border: 1px solid #cbd5e1; border-radius: 8px; padding: 8px 10px;">
                    <div style="font-size: 10px; font-weight: 900; color: #475569; text-transform: uppercase; margin-bottom: 6px;">📊 Desglose por Trabajador (${escaparHtmlGastos(etiqueta)} • ${data.length} registro(s)):</div>
                    <div style="display: flex; flex-wrap: wrap; gap: 6px;">${chips}</div>
                </div>
            `;
        }

        contenedorLista.innerHTML = html;
        if (lblTotal) lblTotal.innerText = `$${total.toFixed(2)}`;

    } catch (error) {
        console.error('Error al cargar gastos:', error);
        contenedorLista.innerHTML = `<div style="color: red; text-align: center; padding: 10px;">❌ Error de conexión con la Bóveda: ${escaparHtmlGastos(error.message)}</div>`;
    }
};

// =========================================================================
// ➕ REGISTRAR GASTO DIARIO (CON FIRMA REAL Y cobrador_id — OPCIÓN 1)
// =========================================================================
window.registrarGastoDiario = async function() {
    if (procesandoGastoAlpha) return;

    if (!window.sesionAlpha) {
        alert('🔒 Debe iniciar sesión para registrar gastos.');
        return;
    }

    if (esSupervisorGastosAlpha()) {
        alert('🔒 El perfil de Supervisor es de solo auditoría y no puede registrar gastos.');
        return;
    }

    const categoria = document.getElementById('gasto-categoria').value;
    const monto = Math.round((parseFloat(document.getElementById('gasto-monto').value) || 0) * 100) / 100;
    const concepto = document.getElementById('gasto-concepto').value.trim();

    if (!categoria) {
        alert('⚠️ Es obligatorio seleccionar una categoría para clasificar el gasto.');
        return;
    }
    if (isNaN(monto) || monto <= 0) {
        alert('⚠️ El monto debe ser un valor numérico superior a $0.00.');
        return;
    }
    if (concepto === '') {
        alert('⚠️ Ingrese un detalle exacto para la auditoría (Ej: Compra de llanta trasera).');
        return;
    }

    const esCobrador = esCobradorGastosAlpha();
    const nombreCob = esCobrador
        ? (`${window.sesionAlpha.nombres || ''} ${window.sesionAlpha.apellidos || ''}`.trim().toUpperCase() || window.sesionAlpha.usuario || 'COBRADOR')
        : 'GERENCIA (Administración)';

    const etiquetaQuien = esCobrador ? `COBRADOR: ${nombreCob}` : 'GERENCIA (Administración)';
    const confirmacion = confirm(`¿Autoriza registrar un egreso de $${monto.toFixed(2)} por "${concepto}"?\n\nResponsable: ${etiquetaQuien}`);
    if (!confirmacion) return;

    procesandoGastoAlpha = true;

    try {
        const { error } = await getDbGastos()
            .from('gastos_varios')
            .insert([{
                categoria: categoria,
                monto: monto,
                concepto: concepto,
                registrado_por: etiquetaQuien,
                cobrador_id: esCobrador ? window.sesionAlpha.id : null,
                fecha_gasto: new Date().toISOString()
            }]);

        if (error) throw error;

        alert('✅ Egreso guardado correctamente. Este valor quedará registrado en tu historial y se deducirá en el Cierre de Caja del día.');

        document.getElementById('gasto-categoria').value = '';
        document.getElementById('gasto-monto').value = '';
        document.getElementById('gasto-concepto').value = '';

        // Mostrar "Hoy" al instante para confirmar visualmente el registro
        window.filtroTiempoGastosAlpha = 'hoy';
        if (esGerenteGastosAlpha()) {
            window.filtroTrabajadorGastosAlpha = 'gerencia';
        }
        await window.cargarGastosDeHoy();

    } catch (error) {
        console.error('Error al procesar el egreso:', error);
        alert('❌ Falla en el servidor: ' + error.message);
    } finally {
        procesandoGastoAlpha = false;
    }
};

// =========================================================================
// 🗑️ ELIMINAR GASTO (EXCLUSIVO GERENCIA PARA CORREGIR ERRORES DE TIPEO)
// =========================================================================
window.eliminarGastoAuditoriaAlpha = async function(idGasto) {
    if (!esGerenteGastosAlpha()) {
        alert('🔒 Solo Gerencia tiene permiso para eliminar gastos registrados.');
        return;
    }

    if (!confirm('⚠️ AUDITORÍA GERENCIAL\n\n¿Está seguro de eliminar este registro de gasto? Esta acción no se puede deshacer.')) return;

    try {
        const { error } = await getDbGastos()
            .from('gastos_varios')
            .delete()
            .eq('id', idGasto);

        if (error) throw error;

        alert('✅ Gasto eliminado correctamente.');
        await window.cargarGastosDeHoy();
    } catch (error) {
        alert('❌ Error al eliminar gasto: ' + error.message);
    }
};

// =========================================================================
// ⚙️ INTERCEPTOR AUTOMÁTICO AL ABRIR "GASTOS VARIOS"
// =========================================================================
function enlazarAperturaModuloGastosAlpha() {
    if (typeof window.cambiarModulo !== 'function' || window.cambiarModulo.__gastosAisladoAlpha) return;
    const originalCambiarModuloGastos = window.cambiarModulo;

    window.cambiarModulo = function(idModulo) {
        const res = originalCambiarModuloGastos.apply(this, arguments);
        if (idModulo === 'gastos') {
            window.cargarGastosDeHoy();
        }
        return res;
    };
    window.cambiarModulo.__gastosAisladoAlpha = true;
}

document.addEventListener('DOMContentLoaded', () => {
    setTimeout(enlazarAperturaModuloGastosAlpha, 550);
});