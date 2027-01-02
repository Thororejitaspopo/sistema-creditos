// =========================================================================
// 🔒 MÓDULO DE CIERRE DE CAJA DIARIO Y AUDITORÍA (SISTEMA ALPHA V6 - BLINDADO POR ROLES)
// =========================================================================

// ⚙️ CONFIGURACIÓN DE AUDITORÍA
const COL_CODIGO_CREDITO = 'codigo_interno';
const COL_REF_CLIENTE = 'referencia';

window.deudaPendienteCierre = 0;
window.cierreCalculadoAlpha = false;
window.ultimaCajaChicaGuardada = 0;
window.fechaAuditoriaCierreAlpha = new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD local
window.gavetaAuditoriaCierreAlpha = 'gerencia'; // 'gerencia' | 'cobrador:<id>'
window.mapaPersonalCierreAlpha = {};

function getDbCierre() {
    return window.supabaseClient || supabaseClient;
}

function esGerenteCierreAlpha() {
    return !window.sesionAlpha || window.sesionAlpha.rol === 'gerente';
}

function esCobradorCierreAlpha() {
    return Boolean(window.sesionAlpha && window.sesionAlpha.rol === 'cobrador' && window.sesionAlpha.id);
}

function esSupervisorCierreAlpha() {
    return Boolean(window.sesionAlpha && window.sesionAlpha.rol === 'supervisor' && window.sesionAlpha.id);
}

function obtenerNumeroCreditoCierreAlpha(creditoObj, fallbackId) {
    if (creditoObj && creditoObj.cobrador_id !== null && creditoObj.cobrador_id !== undefined && creditoObj.numero_credito_ruta) {
        return creditoObj.numero_credito_ruta;
    }
    return fallbackId || (creditoObj ? creditoObj.id : 'N/A');
}

function construirRefClienteCierreAlpha(clienteObj) {
    if (!clienteObj) return 'REF: --0000';
    const iN = (clienteObj.nombres || '').trim().charAt(0);
    const iA = (clienteObj.apellidos || '').trim().charAt(0);
    const iniciales = (iN || iA) ? `${iN}${iA}` : extraerNombreSeguro(clienteObj).substring(0, 2);
    const u4 = clienteObj.cedula ? String(clienteObj.cedula).trim().slice(-4) : '0000';
    return `REF: ${iniciales}-${u4}`.toUpperCase();
}

function escaparHtmlCierre(txt) {
    return String(txt || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

function setTextoCierre(id, texto) {
    const el = document.getElementById(id);
    if (el) el.innerText = texto;
}

function extraerNombreSeguro(clienteObj) {
    if (!clienteObj) return 'CLIENTE DESCONOCIDO';
    if (clienteObj.nombres && clienteObj.apellidos) return `${clienteObj.nombres} ${clienteObj.apellidos}`;
    if (clienteObj.nombre && clienteObj.apellido) return `${clienteObj.nombre} ${clienteObj.apellido}`;
    return clienteObj.nombre_completo || clienteObj.nombres || clienteObj.nombre || clienteObj.cliente || 'CLIENTE';
}

function formatearFechaCierreAlpha(fechaInput, conHora = true) {
    const f = fechaInput instanceof Date ? fechaInput : new Date(fechaInput);
    if (isNaN(f.getTime())) return 'N/A';

    const dias = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
    const meses = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
    const base = `${dias[f.getDay()]} ${String(f.getDate()).padStart(2, '0')}/${meses[f.getMonth()]}/${String(f.getFullYear()).slice(-2)}`;
    if (!conHora) return base;

    const h24 = f.getHours();
    const ampm = h24 >= 12 ? 'pm' : 'am';
    const h12 = h24 % 12 || 12;
    const min = String(f.getMinutes()).padStart(2, '0');
    return `${base} | ${h12}:${min} ${ampm}`;
}

function obtenerRangoDiaCierreAlpha() {
    const raw = window.fechaAuditoriaCierreAlpha || new Date().toLocaleDateString('en-CA');
    const partes = raw.split('-').map(Number);
    const fechaBase = (partes.length === 3 && !partes.some(isNaN))
        ? new Date(partes[0], partes[1] - 1, partes[2])
        : new Date();

    const inicioDia = new Date(fechaBase.getFullYear(), fechaBase.getMonth(), fechaBase.getDate(), 0, 0, 0, 0);
    const finDia = new Date(fechaBase.getFullYear(), fechaBase.getMonth(), fechaBase.getDate(), 23, 59, 59, 999);

    return {
        fechaISO: raw,
        fechaObj: inicioDia,
        inicioISO: inicioDia.toISOString(),
        finISO: finDia.toISOString(),
        etiquetaLarga: formatearFechaCierreAlpha(inicioDia, false)
    };
}

function obtenerContextoGavetaCierre() {
    if (esCobradorCierreAlpha()) {
        const nom = `${window.sesionAlpha.nombres || ''} ${window.sesionAlpha.apellidos || ''}`.trim().toUpperCase() || window.sesionAlpha.usuario || 'COBRADOR';
        return {
            modo: 'cobrador',
            cobradorId: window.sesionAlpha.id,
            etiqueta: `COBRADOR: ${nom}`,
            puedeAjustarCruce: false
        };
    }

    if (esSupervisorCierreAlpha()) {
        const lista = Object.values(window.mapaPersonalCierreAlpha || {});
        if (window.gavetaAuditoriaCierreAlpha.startsWith('cobrador:')) {
            const idSel = window.gavetaAuditoriaCierreAlpha.replace('cobrador:', '');
            const info = window.mapaPersonalCierreAlpha[String(idSel)];
            if (info) {
                return {
                    modo: 'cobrador',
                    cobradorId: info.id,
                    etiqueta: `COBRADOR: ${info.nombre}`,
                    puedeAjustarCruce: false
                };
            }
        }
        if (lista.length > 0) {
            window.gavetaAuditoriaCierreAlpha = `cobrador:${lista[0].id}`;
            return {
                modo: 'cobrador',
                cobradorId: lista[0].id,
                etiqueta: `COBRADOR: ${lista[0].nombre}`,
                puedeAjustarCruce: false
            };
        }
        return {
            modo: 'sin_equipo',
            cobradorId: null,
            etiqueta: 'SIN COBRADORES ASIGNADOS',
            puedeAjustarCruce: false
        };
    }

    // GERENTE
    if (window.gavetaAuditoriaCierreAlpha && window.gavetaAuditoriaCierreAlpha.startsWith('cobrador:')) {
        const idSel = window.gavetaAuditoriaCierreAlpha.replace('cobrador:', '');
        const info = window.mapaPersonalCierreAlpha[String(idSel)];
        if (info) {
            return {
                modo: 'cobrador',
                cobradorId: info.id,
                etiqueta: `COBRADOR: ${info.nombre}`,
                puedeAjustarCruce: false
            };
        }
    }

    window.gavetaAuditoriaCierreAlpha = 'gerencia';
    return {
        modo: 'gerencia',
        cobradorId: null,
        etiqueta: 'GERENCIA (MATRIZ PRIVADA)',
        puedeAjustarCruce: true
    };
}

async function cargarPersonalParaCierreAlpha() {
    const db = getDbCierre();
    const mapa = {};

    if (esGerenteCierreAlpha()) {
        const { data } = await db
            .from('personal')
            .select('id, nombres, apellidos, rol, estado, saldo_caja, saldo_interes')
            .eq('rol', 'cobrador')
            .order('nombres', { ascending: true });

        (data || []).forEach(p => {
            mapa[String(p.id)] = {
                id: p.id,
                nombre: `${p.nombres || ''} ${p.apellidos || ''}`.trim().toUpperCase() || `COBRADOR #${p.id}`,
                estado: p.estado || 'activo',
                saldoCaja: parseFloat(p.saldo_caja || 0) || 0,
                saldoInteres: parseFloat(p.saldo_interes || 0) || 0
            };
        });
    } else if (esSupervisorCierreAlpha()) {
        const { data } = await db
            .from('personal')
            .select('id, nombres, apellidos, rol, estado, saldo_caja, saldo_interes')
            .eq('rol', 'cobrador')
            .eq('supervisor_id', window.sesionAlpha.id)
            .order('nombres', { ascending: true });

        (data || []).forEach(p => {
            mapa[String(p.id)] = {
                id: p.id,
                nombre: `${p.nombres || ''} ${p.apellidos || ''}`.trim().toUpperCase() || `COBRADOR #${p.id}`,
                estado: p.estado || 'activo',
                saldoCaja: parseFloat(p.saldo_caja || 0) || 0,
                saldoInteres: parseFloat(p.saldo_interes || 0) || 0
            };
        });
    }

    window.mapaPersonalCierreAlpha = mapa;
    return mapa;
}

function aplicarSeguridadBotonesCierreAlpha() {
    const modCierre = document.getElementById('mod-cierre');
    if (!modCierre) return;

    const esGerente = esGerenteCierreAlpha();
    modCierre.querySelectorAll('button').forEach(btn => {
        const fn = btn.getAttribute('onclick') || '';
        if (fn.includes('ejecutarRespaldoCorreo')) {
            btn.style.display = esGerente ? '' : 'none';
        }
    });
}

function renderizarBarraControlCierreAlpha() {
    const listaDetalle = document.getElementById('cierre-detalle-lista');
    if (!listaDetalle || !listaDetalle.parentNode) return;

    aplicarSeguridadBotonesCierreAlpha();

    let barra = document.getElementById('barra-control-cierre-alpha');
    if (!barra) {
        barra = document.createElement('div');
        barra.id = 'barra-control-cierre-alpha';
        listaDetalle.parentNode.insertBefore(barra, listaDetalle);
    }

    const esGerente = esGerenteCierreAlpha();
    const esSupervisor = esSupervisorCierreAlpha();
    const esCobrador = esCobradorCierreAlpha();
    const listaCobs = Object.values(window.mapaPersonalCierreAlpha || {});

    let selectorGavetaHTML = '';
    if (esGerente) {
        let opciones = `<option value="gerencia" ${window.gavetaAuditoriaCierreAlpha === 'gerencia' ? 'selected' : ''}>👑 Mi Caja Privada (Gerencia Matriz)</option>`;
        listaCobs.forEach(c => {
            const val = `cobrador:${c.id}`;
            const tag = c.estado !== 'activo' ? ' (Inactivo)' : '';
            opciones += `<option value="${val}" ${window.gavetaAuditoriaCierreAlpha === val ? 'selected' : ''}>🏍️ Arqueo Cobrador: ${escaparHtmlCierre(c.nombre)}${tag}</option>`;
        });
        selectorGavetaHTML = `
            <div style="flex: 1.4; min-width: 220px;">
                <label style="display: block; font-size: 11px; font-weight: 900; color: #475569; text-transform: uppercase; margin-bottom: 5px;">🛡️ Gaveta / Trabajador a Auditar</label>
                <select onchange="cambiarGavetaCierreAlpha(this.value)" style="width: 100%; padding: 10px 12px; border-radius: 8px; border: 1px solid #fcd34d; background: #fffbeb; color: #78350f; font-size: 13px; font-weight: 800; cursor: pointer;">
                    ${opciones}
                </select>
            </div>
        `;
    } else if (esSupervisor) {
        let opciones = listaCobs.length === 0
            ? `<option value="">Sin cobradores asignados</option>`
            : listaCobs.map(c => {
                const val = `cobrador:${c.id}`;
                return `<option value="${val}" ${window.gavetaAuditoriaCierreAlpha === val ? 'selected' : ''}>🏍️ Cobrador: ${escaparHtmlCierre(c.nombre)}</option>`;
            }).join('');
        selectorGavetaHTML = `
            <div style="flex: 1.4; min-width: 220px;">
                <label style="display: block; font-size: 11px; font-weight: 900; color: #475569; text-transform: uppercase; margin-bottom: 5px;">👔 Cobrador de Mi Equipo</label>
                <select onchange="cambiarGavetaCierreAlpha(this.value)" style="width: 100%; padding: 10px 12px; border-radius: 8px; border: 1px solid #93c5fd; background: #eff6ff; color: #1e40af; font-size: 13px; font-weight: 800; cursor: pointer;">
                    ${opciones}
                </select>
            </div>
        `;
    } else if (esCobrador) {
        const nom = `${window.sesionAlpha.nombres || ''} ${window.sesionAlpha.apellidos || ''}`.trim().toUpperCase();
        selectorGavetaHTML = `
            <div style="flex: 1.4; min-width: 220px;">
                <label style="display: block; font-size: 11px; font-weight: 900; color: #065f46; text-transform: uppercase; margin-bottom: 5px;">🏍️ Tu Arqueo Personal de Ruta</label>
                <div style="padding: 10px 12px; border-radius: 8px; border: 1px solid #a7f3d0; background: #ecfdf5; color: #065f46; font-size: 13px; font-weight: 900;">
                    🔒 ${escaparHtmlCierre(nom)} (Solo tus movimientos)
                </div>
            </div>
        `;
    }

    const baseVal = window.ultimaCajaChicaGuardada > 0 ? window.ultimaCajaChicaGuardada : '';

    barra.innerHTML = `
        <div style="background: #f8fafc; border: 2px solid #cbd5e1; border-radius: 12px; padding: 16px; margin-bottom: 18px; display: flex; flex-wrap: wrap; gap: 14px; align-items: flex-end; box-shadow: 0 4px 6px rgba(0,0,0,0.03);">
            ${selectorGavetaHTML}
            <div style="flex: 0.9; min-width: 165px;">
                <label style="display: block; font-size: 11px; font-weight: 900; color: #475569; text-transform: uppercase; margin-bottom: 5px;">📅 Fecha del Cierre</label>
                <input type="date" id="input-fecha-cierre-alpha" value="${escaparHtmlCierre(window.fechaAuditoriaCierreAlpha)}" onchange="cambiarFechaCierreAlpha(this.value)" style="width: 100%; padding: 9px 11px; border-radius: 8px; border: 1px solid #0284c7; background: white; color: #0f172a; font-size: 13px; font-weight: 800; box-sizing: border-box;">
            </div>
            <div style="flex: 0.9; min-width: 170px;">
                <label style="display: block; font-size: 11px; font-weight: 900; color: #475569; text-transform: uppercase; margin-bottom: 5px;">💼 Base Inicial (Caja Chica $)</label>
                <input type="number" id="input-base-caja" step="0.01" min="0" value="${baseVal}" placeholder="Ej: 0.00" oninput="window.ultimaCajaChicaGuardada = parseFloat(this.value || 0) || 0;" style="width: 100%; padding: 9px 11px; border-radius: 8px; border: 2px solid #38bdf8; background: white; color: #0f172a; font-size: 15px; font-weight: 900; text-align: center; box-sizing: border-box;">
            </div>
            <button onclick="ejecutarCierreDiario()" style="padding: 11px 18px; background: #0f172a; color: white; border: none; border-radius: 8px; font-size: 13px; font-weight: 900; cursor: pointer; white-space: nowrap;">
                🧮 Calcular Arqueo
            </button>
        </div>
    `;
}

window.cambiarGavetaCierreAlpha = function(valor) {
    window.gavetaAuditoriaCierreAlpha = valor || 'gerencia';
    window.ultimaCajaChicaGuardada = 0;
    const inpBase = document.getElementById('input-base-caja');
    if (inpBase) inpBase.value = '';
    window.ejecutarCierreDiario();
};

window.cambiarFechaCierreAlpha = function(fechaISO) {
    window.fechaAuditoriaCierreAlpha = fechaISO || new Date().toLocaleDateString('en-CA');
    window.ejecutarCierreDiario();
};

function limpiarTarjetasCierreAlpha() {
    window.cierreCalculadoAlpha = false;
    window.deudaPendienteCierre = 0;
    setTextoCierre('cierre-total-ingresos', '$0.00');
    setTextoCierre('cierre-ingreso-cap', '$0.00');
    setTextoCierre('cierre-ingreso-int', '$0.00');
    setTextoCierre('cierre-total-gastos', '$0.00');
    setTextoCierre('cierre-total-prestamos', '$0.00');
    setTextoCierre('cierre-efectivo-mano', '$0.00');
    setTextoCierre('txt-efectivo-repartir', '$0.00');
    setTextoCierre('cierre-guardar-capital', '$0.00');
    setTextoCierre('cierre-guardar-interes', '$0.00');
    setTextoCierre('cierre-banco-capital', '$0.00');
    setTextoCierre('cierre-banco-interes', '$0.00');
    const alerta = document.getElementById('alerta-cruce-bovedas');
    if (alerta) alerta.style.display = 'none';
}

// =========================================================================
// 🧮 MOTOR PRINCIPAL DE CIERRE DE CAJA (100% AISLADO POR GAVETA Y FECHA)
// =========================================================================
window.ejecutarCierreDiario = async function() {
    if (!window.sesionAlpha) {
        alert('🔒 Inicia sesión para calcular el cierre de caja.');
        return;
    }

    await cargarPersonalParaCierreAlpha();
    renderizarBarraControlCierreAlpha();

    const ctx = obtenerContextoGavetaCierre();
    const rango = obtenerRangoDiaCierreAlpha();

    if (ctx.modo === 'sin_equipo') {
        limpiarTarjetasCierreAlpha();
        const cont = document.getElementById('cierre-detalle-lista');
        if (cont) {
            cont.innerHTML = `<div style="text-align:center; padding:30px; color:#64748b; font-weight:bold;">👔 Aún no tienes cobradores asignados por Gerencia.</div>`;
        }
        return;
    }

    const cajaChicaInput = document.getElementById('input-base-caja');
    const baseCajaChica = cajaChicaInput ? (parseFloat(cajaChicaInput.value || 0) || 0) : (window.ultimaCajaChicaGuardada || 0);
    window.ultimaCajaChicaGuardada = baseCajaChica;

    setTextoCierre('cierre-total-ingresos', 'Calculando...');
    setTextoCierre('cierre-total-gastos', 'Calculando...');
    setTextoCierre('cierre-total-prestamos', 'Calculando...');
    const contDetalle = document.getElementById('cierre-detalle-lista');
    if (contDetalle) {
        contDetalle.innerHTML = '<div style="text-align: center; color: #94a3b8; padding: 20px;">⏳ Sincronizando bóvedas y referencias cruzadas...</div>';
    }

    try {
        const db = getDbCierre();
        const esModoCobrador = ctx.modo === 'cobrador';
        const cobId = ctx.cobradorId;

        let htmlDetalle = `
            <div style="background: linear-gradient(135deg, #0f172a, #1e293b); color: white; padding: 14px 18px; border-radius: 10px; margin-bottom: 14px; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 10px;">
                <div>
                    <div style="font-size: 10px; color: #94a3b8; font-weight: 900; text-transform: uppercase; letter-spacing: 0.8px;">ARQUEO AISLADO ACTIVO</div>
                    <div style="font-size: 16px; font-weight: 900; color: ${esModoCobrador ? '#fbbf24' : '#4ade80'};">${esModoCobrador ? '🏍️' : '👑'} ${escaparHtmlCierre(ctx.etiqueta)}</div>
                </div>
                <div style="background: rgba(255,255,255,0.1); padding: 6px 12px; border-radius: 8px; font-size: 12px; font-weight: 800; color: #e2e8f0;">
                    📅 ${escaparHtmlCierre(rango.etiquetaLarga)}
                </div>
            </div>
        `;

        // Si es cobrador, mostrar su saldo vivo en sistema (personal.saldo_caja / saldo_interes) como referencia de auditoría
        if (esModoCobrador) {
            const { data: perfCob } = await db
                .from('personal')
                .select('saldo_caja, saldo_interes')
                .eq('id', cobId)
                .maybeSingle();

            if (perfCob) {
                const sCaja = parseFloat(perfCob.saldo_caja || 0) || 0;
                const sInt = parseFloat(perfCob.saldo_interes || 0) || 0;
                htmlDetalle += `
                    <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 10px; margin-bottom: 14px;">
                        <div style="background: #ecfdf5; border: 1px solid #a7f3d0; border-left: 4px solid #10b981; padding: 10px 14px; border-radius: 8px;">
                            <div style="font-size: 10px; font-weight: 900; color: #065f46; text-transform: uppercase;">💵 Saldo Acumulado en Caja Capital (Vivo)</div>
                            <div style="font-size: 18px; font-weight: 900; color: #047857;">$${sCaja.toFixed(2)}</div>
                        </div>
                        <div style="background: #fffbeb; border: 1px solid #fde68a; border-left: 4px solid #f59e0b; padding: 10px 14px; border-radius: 8px;">
                            <div style="font-size: 10px; font-weight: 900; color: #92400e; text-transform: uppercase;">📈 Saldo Acumulado en Interés Ruta (Vivo)</div>
                            <div style="font-size: 18px; font-weight: 900; color: #b45309;">$${sInt.toFixed(2)}</div>
                        </div>
                    </div>
                `;
            }
        }

        if (baseCajaChica > 0) {
            htmlDetalle += `<div style="background: #f1f5f9; padding: 12px; border-radius: 5px; font-weight: bold; color: #334155; margin-bottom: 15px; border-left: 4px solid #475569;">💼 BASE INICIAL (CAJA CHICA FÍSICA): <span style="float: right; color: #0f172a;">$${baseCajaChica.toFixed(2)}</span></div>`;
        }

        // Mapa de numeración local de créditos (solo de la gaveta actual)
        let qHistCreds = db.from('creditos').select('id, cliente_id').order('id', { ascending: true });
        qHistCreds = esModoCobrador ? qHistCreds.eq('cobrador_id', cobId) : qHistCreds.is('cobrador_id', null);
        const { data: historialTodos } = await qHistCreds;

        const mapNumCreditoLocal = {};
        if (historialTodos) {
            const conteoPorCliente = {};
            historialTodos.forEach(c => {
                conteoPorCliente[c.cliente_id] = (conteoPorCliente[c.cliente_id] || 0) + 1;
                mapNumCreditoLocal[c.id] = conteoPorCliente[c.cliente_id];
            });
        }

        // ========================================================
        // A. RECAUDACIÓN (DINERO QUE ENTRÓ DE CLIENTES DE ESTA GAVETA)
        // ========================================================
        let qPagos = db
            .from('historial_pagos')
            .select(`id, numero_pago, id_credito, monto_capital, monto_interes, abono_total, fecha_pago, forma_pago, detalles_banco, cobrador_id, creditos ( *, clientes ( * ) )`)
            .gte('fecha_pago', rango.inicioISO)
            .lte('fecha_pago', rango.finISO)
            .order('fecha_pago', { ascending: false });

        qPagos = esModoCobrador ? qPagos.eq('cobrador_id', cobId) : qPagos.is('cobrador_id', null);

        const { data: pagosData, error: errPagos } = await qPagos;
        if (errPagos) throw errPagos;
        const pagos = pagosData || [];

        let totalCapitalEntranteFisico = 0;
        let totalInteresEntranteFisico = 0;
        let totalRecaudadoFisico = 0;
        let totalCapitalEntranteBanco = 0;
        let totalInteresEntranteBanco = 0;

        if (pagos.length > 0) {
            htmlDetalle += `<div style="background: #ecfdf5; padding: 8px 12px; border-radius: 5px; font-weight: bold; color: #065f46; margin-top: 10px;">📥 INGRESOS RECAUDADOS (CLIENTES)</div>`;
            pagos.forEach(pago => {
                const fechaFmt = formatearFechaCierreAlpha(pago.fecha_pago, true);
                const numAbono = pago.numero_pago || pago.id || 'N/A';
               const idCred = obtenerNumeroCreditoCierreAlpha(pago.creditos, pago.id_credito);
                const clienteObj = (pago.creditos && pago.creditos.clientes) ? pago.creditos.clientes : null;
                const nombreCliente = extraerNombreSeguro(clienteObj).toUpperCase();

               const sufijoCredito = (pago.creditos && pago.creditos[COL_CODIGO_CREDITO]) ? pago.creditos[COL_CODIGO_CREDITO] : '';
                const textoSufijo = sufijoCredito ? ` | ${sufijoCredito}` : '';
                const refCli = construirRefClienteCierreAlpha(clienteObj);

                const numLocal = mapNumCreditoLocal[pago.id_credito] || 1;
                const creCifrado = typeof window.cifrarNumeroCredito === 'function' ? window.cifrarNumeroCredito(numLocal).toUpperCase() : '';
                const etiquetaCRE = creCifrado ? `CRE #${numLocal} [${creCifrado}]` : `CRE #${numLocal}`;

                const rawMetodo = (pago.forma_pago || 'EFECTIVO').toUpperCase();
                const esTransferencia = rawMetodo.includes('TRANSF') || rawMetodo.includes('BANCO') || rawMetodo.includes('DEP');

                const capPago = parseFloat(pago.monto_capital || 0) || 0;
                const intPago = parseFloat(pago.monto_interes || 0) || 0;
                const totPago = parseFloat(pago.abono_total || 0) || 0;

                let origenTexto = esModoCobrador ? '💵 Efectivo en Mano (Cobrador)' : '🏦 Efectivo Central (Matriz)';
                let colorCaja = '#0284c7';

                if (esTransferencia) {
                    const detalleBco = pago.detalles_banco ? ` (${escaparHtmlCierre(pago.detalles_banco)})` : '';
                    origenTexto = esModoCobrador
                        ? `💳 Directo a Banco Gerencia${detalleBco} — NO suma a efectivo físico`
                        : `💳 Banco Principal (Transferencia)${detalleBco}`;
                    colorCaja = '#8b5cf6';
                    totalCapitalEntranteBanco += capPago;
                    totalInteresEntranteBanco += intPago;
                } else {
                    totalCapitalEntranteFisico += capPago;
                    totalInteresEntranteFisico += intPago;
                    totalRecaudadoFisico += totPago;
                }

                htmlDetalle += `
                <div style="display: flex; justify-content: space-between; padding: 12px 10px; border-bottom: 1px dashed #cbd5e1; font-size: 13px; background: #f8fafc;">
                    <div style="flex: 1;">
                        <strong style="color: #0f172a; text-transform: uppercase;">RECUPERACIÓN: ABONO #${escaparHtmlCierre(numAbono)} | CRE #${escaparHtmlCierre(idCred)}${escaparHtmlCierre(textoSufijo)} | ${escaparHtmlCierre(nombreCliente)}</strong>
                        <div style="color: ${colorCaja}; font-size: 11px; font-weight: bold; margin-top: 4px;">${origenTexto}</div>
                        <div style="color: #64748b; font-size: 11px; margin-top: 4px;">
                            PAGO #${escaparHtmlCierre(numAbono)} | ${escaparHtmlCierre(refCli)} | CRÉDITO #${escaparHtmlCierre(idCred)} | ${escaparHtmlCierre(etiquetaCRE)}
                        </div>
                        <div style="color: #64748b; font-size: 11px; margin-top: 2px;">
                            Capital: <span style="color:#0369a1; font-weight:bold;">$${capPago.toFixed(2)}</span> |
                            Interés: <span style="color:#a16207; font-weight:bold;">$${intPago.toFixed(2)}</span>
                        </div>
                    </div>
                    <div style="text-align: right; min-width: 130px;">
                        <span style="font-weight: 900; color: ${esTransferencia ? '#7c3aed' : '#10b981'}; font-size: 15px;">+$${totPago.toFixed(2)}</span>
                        <div style="color: #94a3b8; font-size: 10px; margin-top: 4px;">📅 ${escaparHtmlCierre(fechaFmt)}</div>
                    </div>
                </div>`;
            });
        }

        // Aviso informativo en Gerencia: transferencias de clientes de cobradores recibidas directo en Banco Gerencia hoy
        if (!esModoCobrador) {
            const { data: transfRutas } = await db
                .from('historial_pagos')
                .select('id, abono_total, monto_capital, monto_interes, forma_pago, detalles_banco, cobrador_id')
                .not('cobrador_id', 'is', null)
                .gte('fecha_pago', rango.inicioISO)
                .lte('fecha_pago', rango.finISO);

            const soloTransfRutas = (transfRutas || []).filter(p => {
                const m = (p.forma_pago || '').toUpperCase();
                return m.includes('TRANSF') || m.includes('BANCO') || m.includes('DEP');
            });

            if (soloTransfRutas.length > 0) {
                const sumTransfRutas = soloTransfRutas.reduce((s, p) => s + (parseFloat(p.abono_total || 0) || 0), 0);
                htmlDetalle += `
                    <div style="background: #eff6ff; border: 1px solid #bfdbfe; border-left: 4px solid #2563eb; padding: 10px 14px; border-radius: 8px; margin-top: 12px; font-size: 12px; color: #1e40af;">
                        🏦 <strong>Aviso Banco Gerencia (Opción A):</strong> Hoy entraron <strong>$${sumTransfRutas.toFixed(2)}</strong> en <strong>${soloTransfRutas.length} transferencia(s)</strong> de clientes de cobradores directo a tu cuenta bancaria (no se mezclan en este arqueo de tu cartera privada; audítalas eligiendo al cobrador arriba).
                    </div>
                `;
            }
        }

        // ========================================================
        // B. GASTOS VARIOS DE ESTA GAVETA (OPCIÓN 1)
        // ========================================================
        let qGastos = db
            .from('gastos_varios')
            .select('id, categoria, monto, concepto, fecha_gasto, cobrador_id')
            .gte('fecha_gasto', rango.inicioISO)
            .lte('fecha_gasto', rango.finISO)
            .order('fecha_gasto', { ascending: false });

        qGastos = esModoCobrador ? qGastos.eq('cobrador_id', cobId) : qGastos.is('cobrador_id', null);

        const { data: gastosData, error: errGastos } = await qGastos;
        if (errGastos) throw errGastos;
        const gastos = gastosData || [];

        let totalGastosHoy = 0;
        if (gastos.length > 0) {
            htmlDetalle += `<div style="background: #fef2f2; padding: 8px 12px; border-radius: 5px; font-weight: bold; color: #991b1b; margin-top: 15px;">📉 GASTOS DEL DÍA</div>`;
            gastos.forEach(gasto => {
                const mGasto = parseFloat(gasto.monto || 0) || 0;
                totalGastosHoy += mGasto;
                const fechaFmt = formatearFechaCierreAlpha(gasto.fecha_gasto, true);
                const catTxt = gasto.categoria ? `[${gasto.categoria.toUpperCase()}] ` : '';

                htmlDetalle += `
                <div style="display: flex; justify-content: space-between; padding: 12px 10px; border-bottom: 1px dashed #cbd5e1; font-size: 13px; background: #fef4f4;">
                    <div style="flex: 1;">
                        <strong style="color: #7f1d1d; text-transform: uppercase;">GASTO: ${escaparHtmlCierre(catTxt)}${escaparHtmlCierre(gasto.concepto || 'GASTO VARIO')}</strong>
                        <div style="color: #991b1b; font-size: 11px; font-weight: bold; margin-top: 4px;">${esModoCobrador ? '🏍️ Gasto de Ruta (Deducido en Cierre)' : '🏦 Efectivo Matriz'}</div>
                    </div>
                    <div style="text-align: right; min-width: 130px;">
                        <span style="font-weight: 900; color: #ef4444; font-size: 15px;">-$${mGasto.toFixed(2)}</span>
                        <div style="color: #94a3b8; font-size: 10px; margin-top: 4px;">📅 ${escaparHtmlCierre(fechaFmt)}</div>
                    </div>
                </div>`;
            });
        }

        // ========================================================
        // C. PRÉSTAMOS ENTREGADOS EN EFECTIVO DE ESTA GAVETA
        // ========================================================
        let qCreditos = db
            .from('creditos')
            .select(`*, clientes ( * )`)
            .gte('fecha_emision', rango.inicioISO)
            .lte('fecha_emision', rango.finISO)
            .order('fecha_emision', { ascending: false });

        qCreditos = esModoCobrador ? qCreditos.eq('cobrador_id', cobId) : qCreditos.is('cobrador_id', null);

        const { data: creditosData, error: errCreditos } = await qCreditos;
        if (errCreditos) throw errCreditos;
        const creditos = creditosData || [];

        let totalPrestadoHoy = 0;
        if (creditos.length > 0) {
            const creditosEfectivo = creditos.filter(c => {
                const forma = (c.forma_entrega || '').toString().toUpperCase();
                if (esModoCobrador) {
                    return !forma.includes('TRANSF') && !forma.includes('BANCO');
                }
                return forma === '1' || forma.includes('EFECTIVO') || forma === '';
            });

            if (creditosEfectivo.length > 0) {
                htmlDetalle += `<div style="background: #fffbeb; padding: 8px 12px; border-radius: 5px; font-weight: bold; color: #b45309; margin-top: 15px;">💸 PRÉSTAMOS ENTREGADOS (EFECTIVO)</div>`;

                creditosEfectivo.forEach(credito => {
                    const montoPrestado = parseFloat(credito.monto_capital || credito.monto || 0) || 0;
                    totalPrestadoHoy += montoPrestado;

                    const fechaFmt = formatearFechaCierreAlpha(credito.fecha_emision, true);
                    const clienteObj = credito.clientes ? credito.clientes : null;
                    const nombreCliente = extraerNombreSeguro(clienteObj).toUpperCase();
                  const idCred = obtenerNumeroCreditoCierreAlpha(credito, credito.id);
        const sufijoCredito = credito[COL_CODIGO_CREDITO] ? credito[COL_CODIGO_CREDITO] : '';
                    const textoSufijo = sufijoCredito ? ` | ${sufijoCredito}` : '';
                    const refCli = construirRefClienteCierreAlpha(clienteObj);

                    const numLocal = mapNumCreditoLocal[credito.id] || 1;
                    const creCifrado = typeof window.cifrarNumeroCredito === 'function' ? window.cifrarNumeroCredito(numLocal).toUpperCase() : '';
                    const etiquetaCRE = creCifrado ? `CRE #${numLocal} [${creCifrado}]` : `CRE #${numLocal}`;

                    htmlDetalle += `
                    <div style="display: flex; justify-content: space-between; padding: 12px 10px; border-bottom: 1px dashed #cbd5e1; font-size: 13px; background: #fffcf0;">
                        <div style="flex: 1;">
                            <strong style="color: #92400e; text-transform: uppercase;">DESEMBOLSO: CRE #${escaparHtmlCierre(idCred)}${escaparHtmlCierre(textoSufijo)} | ${escaparHtmlCierre(nombreCliente)}</strong>
                            <div style="color: #b45309; font-size: 11px; font-weight: bold; margin-top: 4px;">${esModoCobrador ? '🏍️ Caja Operativa del Cobrador' : '🏦 Efectivo Central (Matriz)'}</div>
                            <div style="color: #64748b; font-size: 11px; margin-top: 4px;">
                                ${escaparHtmlCierre(refCli)} | ${escaparHtmlCierre(etiquetaCRE)} | ENTREGA EN EFECTIVO DIRECTO
                            </div>
                        </div>
                        <div style="text-align: right; min-width: 130px;">
                            <span style="font-weight: 900; color: #f59e0b; font-size: 15px;">-$${montoPrestado.toFixed(2)}</span>
                            <div style="color: #94a3b8; font-size: 10px; margin-top: 4px;">📅 ${escaparHtmlCierre(fechaFmt)}</div>
                        </div>
                    </div>`;
                });
            }
        }

        // ========================================================
        // D. MOVIMIENTOS DIRECTOS DE CAJA (MATRIZ PARA GERENTE / FONDEOS PARA COBRADOR)
        // ========================================================
        let totalInyeccionesCapitalHoy = 0;
        let totalRetirosCapitalHoy = 0;
        let totalRetirosInteresHoy = 0;
        let huboMovsDirectos = false;

        if (!esModoCobrador) {
            // SOLO GERENTE: historial_capital y movimientos_utilidad
            const { data: movsCapital, error: errCapital } = await db
                .from('historial_capital')
                .select('monto, concepto, fecha_movimiento')
                .gte('fecha_movimiento', rango.inicioISO)
                .lte('fecha_movimiento', rango.finISO)
                .order('fecha_movimiento', { ascending: false });

            if (errCapital) throw errCapital;

            if (movsCapital && movsCapital.length > 0) {
                let htmlCapital = '';
                let huboInyeccion = false;

                movsCapital.forEach(mov => {
                    const monto = parseFloat(mov.monto || 0) || 0;
                    if (monto > 0) {
                        huboInyeccion = true;
                        huboMovsDirectos = true;
                        const conceptoTexto = (mov.concepto || '').toUpperCase();
                        const esRecuperacion = conceptoTexto.includes('RECUPERACIÓN') || conceptoTexto.includes('RECUPERACION');

                        if (!esRecuperacion) {
                            totalInyeccionesCapitalHoy += monto;
                        }

                        const fechaFmt = formatearFechaCierreAlpha(mov.fecha_movimiento, true);

                        htmlCapital += `
                        <div style="display: flex; justify-content: space-between; padding: 12px 10px; border-bottom: 1px dashed #cbd5e1; font-size: 13px; background: #f0f9ff;">
                            <div style="flex: 1;">
                                <strong style="color: #0369a1; text-transform: uppercase;">INYECCIÓN / REPOSICIÓN DE CAPITAL</strong>
                                <div style="color: #0284c7; font-size: 11px; font-weight: bold; margin-top: 4px;">🏦 Efectivo Central (Matriz)</div>
                                <div style="color: #64748b; font-size: 11px; margin-top: 4px; font-style: italic;">
                                    CONCEPTO: ${escaparHtmlCierre(mov.concepto || 'MOVIMIENTO MANUAL')}
                                </div>
                            </div>
                            <div style="text-align: right; min-width: 130px;">
                                <span style="font-weight: 900; color: #0369a1; font-size: 15px;">+$${monto.toFixed(2)}</span>
                                <div style="color: #94a3b8; font-size: 10px; margin-top: 4px;">📅 ${escaparHtmlCierre(fechaFmt)}</div>
                            </div>
                        </div>`;
                    }
                });

                if (huboInyeccion) {
                    htmlDetalle += `<div style="background: #e0f2fe; padding: 8px 12px; border-radius: 5px; font-weight: bold; color: #0369a1; margin-top: 15px;">🔄 MOVIMIENTOS DIRECTOS A CAPITAL</div>` + htmlCapital;
                }
            }

            const { data: movsInteres, error: errInteres } = await db
                .from('movimientos_utilidad')
                .select('monto, concepto, fecha, tipo')
                .gte('fecha', rango.inicioISO)
                .lte('fecha', rango.finISO)
                .order('fecha', { ascending: false });

            if (!errInteres && movsInteres && movsInteres.length > 0) {
                let htmlInteres = '';
                let huboInyeccionInteres = false;

                movsInteres.forEach(mov => {
                    const monto = parseFloat(mov.monto || 0) || 0;
                    if (monto > 0 && mov.tipo !== 'RETIRO') {
                        huboInyeccionInteres = true;
                        huboMovsDirectos = true;
                        const fechaFmt = formatearFechaCierreAlpha(mov.fecha, true);

                        htmlInteres += `
                        <div style="display: flex; justify-content: space-between; padding: 12px 10px; border-bottom: 1px dashed #cbd5e1; font-size: 13px; background: #fefce8;">
                            <div style="flex: 1;">
                                <strong style="color: #a16207; text-transform: uppercase;">INYECCIÓN / INTERÉS</strong>
                                <div style="color: #ca8a04; font-size: 11px; font-weight: bold; margin-top: 4px;">🏦 Efectivo Central (Matriz)</div>
                                <div style="color: #64748b; font-size: 11px; margin-top: 4px; font-style: italic;">
                                    CONCEPTO: ${escaparHtmlCierre(mov.concepto || 'MOVIMIENTO AUTOMÁTICO')}
                                </div>
                            </div>
                            <div style="text-align: right; min-width: 130px;">
                                <span style="font-weight: 900; color: #a16207; font-size: 15px;">+$${monto.toFixed(2)}</span>
                                <div style="color: #94a3b8; font-size: 10px; margin-top: 4px;">📅 ${escaparHtmlCierre(fechaFmt)}</div>
                            </div>
                        </div>`;
                    }
                });

                if (huboInyeccionInteres) {
                    htmlDetalle += `<div style="background: #fef9c3; padding: 8px 12px; border-radius: 5px; font-weight: bold; color: #a16207; margin-top: 15px;">🔄 MOVIMIENTOS DIRECTOS A INTERÉS</div>` + htmlInteres;
                }
            }
        } else {
            // SOLO COBRADOR: fondeos y retiros registrados por Gerencia ese día en historial_caja_cobradores
            const { data: movsCob } = await db
                .from('historial_caja_cobradores')
                .select('*')
                .eq('cobrador_id', cobId)
                .gte('created_at', rango.inicioISO)
                .lte('created_at', rango.finISO)
                .order('created_at', { ascending: false });

            const soloGerenciaCob = (movsCob || []).filter(m => {
                const t = (m.tipo || '').toUpperCase();
                return t.includes('FONDEO') || t.includes('RETIRO') || t.includes('RENDICION') || t.includes('LIQUIDACION') || t.includes('AJUSTE');
            });

            if (soloGerenciaCob.length > 0) {
                let htmlMovCob = '';
                soloGerenciaCob.forEach(m => {
                    const monto = parseFloat(m.monto || 0) || 0;
                    if (monto <= 0) return;

                    huboMovsDirectos = true;
                    const esIngreso = m.naturaleza === 'INGRESO';
                    const esInteres = (m.boveda || '').toUpperCase() === 'INTERES';
                    const fechaFmt = formatearFechaCierreAlpha(m.created_at, true);

                    if (esIngreso) {
                        totalInyeccionesCapitalHoy += monto;
                    } else if (esInteres) {
                        totalRetirosInteresHoy += monto;
                    } else {
                        totalRetirosCapitalHoy += monto;
                    }

                    htmlMovCob += `
                    <div style="display: flex; justify-content: space-between; padding: 12px 10px; border-bottom: 1px dashed #cbd5e1; font-size: 13px; background: ${esIngreso ? '#f0f9ff' : '#fff1f2'};">
                        <div style="flex: 1;">
                            <strong style="color: ${esIngreso ? '#0369a1' : '#be123c'}; text-transform: uppercase;">${escaparHtmlCierre(m.tipo || 'MOVIMIENTO GERENCIA')} (${esInteres ? 'INTERÉS' : 'CAPITAL'})</strong>
                            <div style="color: #475569; font-size: 11px; font-weight: bold; margin-top: 4px;">👤 ${escaparHtmlCierre(m.realizado_por || 'GERENCIA')} • ${escaparHtmlCierre(m.metodo_pago || 'EFECTIVO')}</div>
                            <div style="color: #64748b; font-size: 11px; margin-top: 4px; font-style: italic;">
                                CONCEPTO: ${escaparHtmlCierre(m.concepto || 'Movimiento de bóveda')}
                            </div>
                        </div>
                        <div style="text-align: right; min-width: 130px;">
                            <span style="font-weight: 900; color: ${esIngreso ? '#0369a1' : '#be123c'}; font-size: 15px;">${esIngreso ? '+' : '-'}$${monto.toFixed(2)}</span>
                            <div style="color: #94a3b8; font-size: 10px; margin-top: 4px;">📅 ${escaparHtmlCierre(fechaFmt)}</div>
                        </div>
                    </div>`;
                });

                if (htmlMovCob) {
                    htmlDetalle += `<div style="background: #e0f2fe; padding: 8px 12px; border-radius: 5px; font-weight: bold; color: #0369a1; margin-top: 15px;">🔄 FONDEOS Y RETIROS CON GERENCIA (DEL DÍA)</div>` + htmlMovCob;
                }
            }
        }

        if (pagos.length === 0 && gastos.length === 0 && creditos.length === 0 && !huboMovsDirectos && baseCajaChica === 0) {
            htmlDetalle += `<div style="text-align: center; color: #64748b; padding: 24px; background: #f8fafc; border-radius: 8px; border: 1px dashed #cbd5e1;">No se registraron movimientos para <strong>${escaparHtmlCierre(ctx.etiqueta)}</strong> en la fecha <strong>${escaparHtmlCierre(rango.etiquetaLarga)}</strong>.</div>`;
        }

        if (contDetalle) contDetalle.innerHTML = htmlDetalle;

        // ========================================================
        // E. EL CÁLCULO FÍSICO Y DIGITAL (CON CAJA CHICA INCLUIDA)
        // ========================================================
        const salidasDeEfectivo = totalGastosHoy + totalPrestadoHoy + totalRetirosCapitalHoy + totalRetirosInteresHoy;
        const efectivoFisicoEnMano = baseCajaChica + totalRecaudadoFisico + totalInyeccionesCapitalHoy - salidasDeEfectivo;
        const totalRecaudadoDiaFisicoYDigital = totalRecaudadoFisico + totalCapitalEntranteBanco + totalInteresEntranteBanco;

        setTextoCierre('cierre-total-ingresos', `$${totalRecaudadoDiaFisicoYDigital.toFixed(2)}`);
        setTextoCierre('cierre-ingreso-cap', `$${(totalCapitalEntranteFisico + totalCapitalEntranteBanco).toFixed(2)}`);
        setTextoCierre('cierre-ingreso-int', `$${(totalInteresEntranteFisico + totalInteresEntranteBanco).toFixed(2)}`);
        setTextoCierre('cierre-total-gastos', `$${totalGastosHoy.toFixed(2)}`);
        setTextoCierre('cierre-total-prestamos', `$${totalPrestadoHoy.toFixed(2)}`);
        setTextoCierre('cierre-efectivo-mano', `$${efectivoFisicoEnMano.toFixed(2)}`);
        setTextoCierre('txt-efectivo-repartir', `$${efectivoFisicoEnMano.toFixed(2)}`);

        // ========================================================
        // F. EL JUEZ CONTABLE (FÍSICO)
        // ========================================================
        let capitalAGuardar = baseCajaChica + totalCapitalEntranteFisico + totalInyeccionesCapitalHoy - totalPrestadoHoy - totalRetirosCapitalHoy;
        let interesAGuardar = totalInteresEntranteFisico - totalRetirosInteresHoy;

        let deudaInterna = 0;
        window.deudaPendienteCierre = 0;
        const alertaBox = document.getElementById('alerta-cruce-bovedas');

        if (totalGastosHoy <= Math.max(interesAGuardar, 0)) {
            interesAGuardar = interesAGuardar - totalGastosHoy;
            if (alertaBox) alertaBox.style.display = 'none';
        } else {
            const interesDisponible = Math.max(interesAGuardar, 0);
            const gastosNoCubiertos = totalGastosHoy - interesDisponible;
            interesAGuardar = interesAGuardar - interesDisponible;
            capitalAGuardar = capitalAGuardar - gastosNoCubiertos;
            deudaInterna = gastosNoCubiertos - totalInyeccionesCapitalHoy;

            if (deudaInterna > 0.001 && alertaBox) {
                alertaBox.style.display = 'block';
                if (ctx.puedeAjustarCruce) {
                    window.deudaPendienteCierre = deudaInterna;
                    alertaBox.innerHTML = `
                        <h4 style="color: #b91c1c; margin: 0 0 10px 0; font-size: 16px;">⚠️ ATENCIÓN: REPOSICIÓN DE FONDOS REQUERIDA</h4>
                        <p style="color: #991b1b; font-size: 14px; margin: 0 0 15px 0;">
                            El Capital físico fue usado para pagar los <strong>gastos</strong> de hoy.
                            La Bóveda de Intereses histórica <strong>LE DEBE $${deudaInterna.toFixed(2)}</strong> al Capital para cuadrar su maleta real.
                        </p>
                        <button onclick="ejecutarAjusteDeCruce()" style="background: #dc2626; color: white; border: none; padding: 10px 20px; border-radius: 6px; font-weight: bold; cursor: pointer; box-shadow: 0 4px 6px rgba(220, 38, 38, 0.3);">
                            ✅ Aplicar Ajuste Automático en Sistema
                        </button>
                    `;
                } else {
                    alertaBox.innerHTML = `
                        <h4 style="color: #b91c1c; margin: 0 0 8px 0; font-size: 15px;">⚠️ AVISO DE RENDICIÓN DE CAJA</h4>
                        <p style="color: #991b1b; font-size: 13px; margin: 0;">
                            Los gastos del día superaron el interés recaudado en efectivo por <strong>$${deudaInterna.toFixed(2)}</strong> (cubierto temporalmente con capital de ruta). Reportar este cruce a Gerencia en la rendición de caja.
                        </p>
                    `;
                }
            } else if (alertaBox) {
                alertaBox.style.display = 'none';
            }
        }

        const elEfectivoMano = document.getElementById('cierre-efectivo-mano');
        if (elEfectivoMano) {
            elEfectivoMano.style.color = efectivoFisicoEnMano < 0 ? '#ef4444' : '#38bdf8';
        }

        setTextoCierre('cierre-guardar-capital', `$${capitalAGuardar.toFixed(2)}`);
        setTextoCierre('cierre-guardar-interes', `$${interesAGuardar.toFixed(2)}`);
        setTextoCierre('cierre-banco-capital', `$${totalCapitalEntranteBanco.toFixed(2)}`);
        setTextoCierre('cierre-banco-interes', `$${totalInteresEntranteBanco.toFixed(2)}`);

        window.cierreCalculadoAlpha = true;

    } catch (error) {
        console.error('Error en el cierre de caja:', error);
        alert('❌ Error al procesar la auditoría: ' + error.message);
    }
};

// =========================================================================
// ⚖️ AJUSTE AUTOMÁTICO DE CRUCE (EXCLUSIVO GERENCIA MATRIZ)
// =========================================================================
window.ejecutarAjusteDeCruce = async function() {
    if (!esGerenteCierreAlpha() || window.gavetaAuditoriaCierreAlpha !== 'gerencia') {
        alert('🔒 Operación restringida: este ajuste aplica exclusivamente a la Bóveda Matriz de Gerencia.');
        return;
    }

    const monto = window.deudaPendienteCierre;
    if (!monto || monto <= 0) return;

    const confirmacion = confirm(`¿Autoriza transferir internamente $${monto.toFixed(2)} desde sus UTILIDADES acumuladas hacia el CAPITAL para cubrir el descuadre físico de hoy?\n\n(Esto evita que usted tenga que sacar dinero de su bolsillo).`);
    if (!confirmacion) return;

    try {
        const db = getDbCierre();

        await db.from('movimientos_utilidad').insert([{
            tipo: 'RETIRO',
            monto: monto,
            concepto: 'AJUSTE AUTOMÁTICO: COBERTURA DE DÉFICIT DE CAPITAL (CIERRE DIARIO)',
            origen: 'EFECTIVO',
            fecha: new Date().toISOString()
        }]);

        await db.from('historial_capital').insert([{
            caja_id: 1,
            monto: monto,
            concepto: 'REPOSICIÓN AUTOMÁTICA DESDE BÓVEDA DE UTILIDADES (CIERRE DIARIO)',
            fecha_movimiento: new Date().toISOString()
        }]);

        const { data: caja } = await db.from('cajas_capital').select('saldo_actual').eq('id', 1).single();
        if (caja) {
            const nuevoSaldo = parseFloat(caja.saldo_actual || 0) + monto;
            await db.from('cajas_capital').update({ saldo_actual: nuevoSaldo }).eq('id', 1);
        }

        alert(`✅ ¡Ajuste realizado! Se han transferido $${monto.toFixed(2)} al capital.\n\nLa contabilidad vuelve a estar balanceada.`);
        window.ejecutarCierreDiario();

    } catch (error) {
        console.error('Error al aplicar el ajuste automático:', error);
        alert('❌ Ocurrió un error al intentar balancear la base de datos.');
    }
};

// =========================================================================
// 🪄 INICIALIZADOR SEGURO AL ABRIR EL MÓDULO CIERRE
// =========================================================================
async function prepararPantallaCierreAlpha() {
    window.ultimaCajaChicaGuardada = 0;
    window.fechaAuditoriaCierreAlpha = new Date().toLocaleDateString('en-CA');
    if (esGerenteCierreAlpha()) {
        window.gavetaAuditoriaCierreAlpha = 'gerencia';
    }
    limpiarTarjetasCierreAlpha();
    await cargarPersonalParaCierreAlpha();
    renderizarBarraControlCierreAlpha();

    const contDetalle = document.getElementById('cierre-detalle-lista');
    if (contDetalle) {
        const ctx = obtenerContextoGavetaCierre();
        contDetalle.innerHTML = `
            <div style="background: #f8fafc; padding: 25px; border-radius: 10px; text-align: center; border: 2px dashed #cbd5e1;">
                <h4 style="margin: 0 0 8px 0; color: #1e293b; font-size: 16px;">🔒 Listo para Auditar: ${escaparHtmlCierre(ctx.etiqueta)}</h4>
                <p style="font-size: 13px; color: #64748b; margin: 0;">Verifique la fecha, ingrese su <strong>Base Inicial (Caja Chica)</strong> si aplica y presione <strong>Calcular Arqueo</strong>.</p>
            </div>
        `;
    }
}

function enlazarAperturaModuloCierreAlpha() {
    if (typeof window.cambiarModulo !== 'function' || window.cambiarModulo.__cierreAisladoAlpha) return;
    const originalCambiarModuloCierre = window.cambiarModulo;

    window.cambiarModulo = function(idModulo) {
        const res = originalCambiarModuloCierre.apply(this, arguments);
        if (idModulo === 'cierre') {
            prepararPantallaCierreAlpha();
        }
        return res;
    };
    window.cambiarModulo.__cierreAisladoAlpha = true;
}

document.addEventListener('DOMContentLoaded', () => {
    setTimeout(enlazarAperturaModuloCierreAlpha, 600);
});

// =========================================================================
// 🖨️ MOTOR PDF DE CIERRE DE CAJA DIARIO OFICIAL (AISLADO POR GAVETA Y FECHA)
// =========================================================================
window.generarPDFCierreDiario = async function() {
    try {
        if (typeof window.jspdf === 'undefined') {
            alert('⚠️ La librería de PDF no está cargada en el sistema.');
            return;
        }

        if (!window.cierreCalculadoAlpha) {
            alert("⚠️ Por favor, primero presione 'Calcular Arqueo' antes de generar el PDF.");
            return;
        }

        const ctx = obtenerContextoGavetaCierre();
        if (ctx.modo === 'sin_equipo') {
            alert('⚠️ No tienes un cobrador seleccionado para emitir el arqueo.');
            return;
        }

        const esModoCobrador = ctx.modo === 'cobrador';
        const cobId = ctx.cobradorId;
        const rango = obtenerRangoDiaCierreAlpha();
        const db = getDbCierre();

        alert('⏳ Recopilando la Radiografía del Día para el PDF... Presione Aceptar y espere un momento.');

        const { jsPDF } = window.jspdf;
        const doc = new jsPDF('portrait', 'mm', 'a4');

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(22);
        doc.setTextColor(15, 23, 42);
        doc.text('SISTEMA ALPHA V6', 14, 18);

        doc.setFontSize(13);
        doc.setTextColor(2, 132, 199);
        doc.text(`ARQUEO Y CIERRE DE CAJA — ${ctx.etiqueta}`, 14, 26);

        doc.setFontSize(9);
        doc.setTextColor(100, 116, 139);
        doc.setFont(undefined, 'normal');
        doc.text(`Fecha Auditada: ${rango.etiquetaLarga.toUpperCase()}  |  Generado: ${formatearFechaCierreAlpha(new Date(), true).toUpperCase()}`, 14, 32);
        doc.setDrawColor(200, 200, 200);
        doc.line(14, 35, 196, 35);

        const valEfectivoMano = document.getElementById('cierre-efectivo-mano')?.innerText || '$0.00';
        const valIngresos = document.getElementById('cierre-total-ingresos')?.innerText || '$0.00';
        const valGastos = document.getElementById('cierre-total-gastos')?.innerText || '$0.00';
        const valPrestamos = document.getElementById('cierre-total-prestamos')?.innerText || '$0.00';

        doc.setFillColor(15, 23, 42);
        doc.roundedRect(14, 40, 182, 25, 3, 3, 'F');
        doc.setFontSize(10);
        doc.setTextColor(148, 163, 184);
        doc.setFont(undefined, 'bold');
        doc.text('EFECTIVO FÍSICO TOTAL QUE DEBE TENER EN SU MANO:', 20, 49);
        doc.setFontSize(22);
        doc.setTextColor(56, 189, 248);
        doc.text(valEfectivoMano, 20, 59);

        doc.setFontSize(11);
        doc.setTextColor(15, 23, 42);
        doc.text('RESUMEN DE MOVIMIENTOS DEL DÍA', 14, 74);

        doc.setFillColor(236, 253, 245); doc.roundedRect(14, 78, 58, 16, 2, 2, 'F');
        doc.setFontSize(8); doc.setTextColor(6, 78, 59); doc.text('TOTAL RECAUDADO', 17, 84);
        doc.setFontSize(12); doc.text(valIngresos, 17, 91);

        doc.setFillColor(254, 242, 242); doc.roundedRect(76, 78, 58, 16, 2, 2, 'F');
        doc.setFontSize(8); doc.setTextColor(153, 27, 27); doc.text('GASTOS VARIOS', 79, 84);
        doc.setFontSize(12); doc.text(valGastos, 79, 91);

        doc.setFillColor(255, 251, 235); doc.roundedRect(138, 78, 58, 16, 2, 2, 'F');
        doc.setFontSize(8); doc.setTextColor(180, 83, 9); doc.text('PRÉSTAMOS ENTREGADOS', 141, 84);
        doc.setFontSize(12); doc.text(valPrestamos, 141, 91);

        doc.setFontSize(11);
        doc.setTextColor(15, 23, 42);
        doc.text('SEPARACIÓN DE FONDOS', 14, 104);
        doc.setDrawColor(200, 200, 200);
        doc.line(14, 107, 196, 107);

        let yPos = 111;
        const pintarCajita = (titulo, idElemento, colorBg, colorTxt) => {
            const valor = document.getElementById(idElemento) ? document.getElementById(idElemento).innerText : '$0.00';
            doc.setFillColor(...colorBg); doc.roundedRect(14, yPos, 182, 10, 1, 1, 'F');
            doc.setFontSize(9); doc.setTextColor(...colorTxt); doc.text(titulo, 18, yPos + 7);
            doc.setFontSize(10); doc.text(valor, 180, yPos + 7, { align: 'right' });
            yPos += 12;
        };

        pintarCajita(esModoCobrador ? 'CAPITAL DE RUTA (Efectivo en Mano)' : 'CAJA FUERTE DE CAPITAL (Efectivo)', 'cierre-guardar-capital', [241, 245, 249], [15, 23, 42]);
        pintarCajita(esModoCobrador ? 'UTILIDAD / INTERÉS DE RUTA (Efectivo a Rendir)' : 'CAJA FUERTE DE UTILIDADES (Ganancia en Efectivo)', 'cierre-guardar-interes', [254, 252, 232], [161, 98, 7]);
        pintarCajita(esModoCobrador ? 'CAPITAL TRANSFERIDO DIRECTO A BANCO GERENCIA' : 'CAPITAL EN BANCOS (Transferencias)', 'cierre-banco-capital', [245, 243, 255], [109, 40, 217]);
        pintarCajita(esModoCobrador ? 'INTERÉS TRANSFERIDO DIRECTO A BANCO GERENCIA' : 'UTILIDADES EN BANCOS (Transferencias)', 'cierre-banco-interes', [253, 244, 255], [192, 38, 211]);

        const datosTabla = [];
        const baseCajaChica = window.ultimaCajaChicaGuardada || 0;
        if (baseCajaChica > 0) {
            const fechaBase = new Date(rango.fechaObj);
            fechaBase.setHours(8, 0, 0, 0);
            datosTabla.push({
                fechaObj: fechaBase,
                hora: '08:00 am',
                operacion: 'BASE INICIAL',
                detalle: 'CAJA CHICA DEL DÍA',
                caja: 'EFECTIVO',
                monto: `+$${baseCajaChica.toFixed(2)}`
            });
        }

        // Pagos aislados
        let qPagos = db.from('historial_pagos').select(`*, creditos (*, clientes (*))`).gte('fecha_pago', rango.inicioISO).lte('fecha_pago', rango.finISO);
        qPagos = esModoCobrador ? qPagos.eq('cobrador_id', cobId) : qPagos.is('cobrador_id', null);
        const { data: pagos } = await qPagos;
        (pagos || []).forEach(p => {
            const cli = (p.creditos && p.creditos.clientes) ? `${p.creditos.clientes.nombres} ${p.creditos.clientes.apellidos}` : 'CLIENTE';
            const rawMet = (p.forma_pago || 'EFECTIVO').toUpperCase();
            const esTrf = rawMet.includes('TRANSF') || rawMet.includes('BANCO') || rawMet.includes('DEP');
            const cajaTxt = (esModoCobrador && esTrf) ? 'BANCO GERENCIA' : rawMet;
            const detalle = `${cli.toUpperCase()}\n[Cap: $${parseFloat(p.monto_capital || 0).toFixed(2)} | Int: $${parseFloat(p.monto_interes || 0).toFixed(2)}]`;
            datosTabla.push({
                fechaObj: new Date(p.fecha_pago),
                hora: new Date(p.fecha_pago).toLocaleTimeString('es-EC', { hour: '2-digit', minute: '2-digit' }),
                operacion: 'INGRESO (ABONO)',
                detalle: detalle,
                caja: cajaTxt,
                monto: `+$${parseFloat(p.abono_total || 0).toFixed(2)}`
            });
        });

        // Gastos aislados
        let qGastos = db.from('gastos_varios').select('*').gte('fecha_gasto', rango.inicioISO).lte('fecha_gasto', rango.finISO);
        qGastos = esModoCobrador ? qGastos.eq('cobrador_id', cobId) : qGastos.is('cobrador_id', null);
        const { data: gastos } = await qGastos;
        (gastos || []).forEach(g => {
            datosTabla.push({
                fechaObj: new Date(g.fecha_gasto),
                hora: new Date(g.fecha_gasto).toLocaleTimeString('es-EC', { hour: '2-digit', minute: '2-digit' }),
                operacion: 'GASTO DEL DÍA',
                detalle: `${g.categoria ? '[' + g.categoria.toUpperCase() + '] ' : ''}${(g.concepto || 'VARIO').toUpperCase()}`,
                caja: 'EFECTIVO',
                monto: `-$${parseFloat(g.monto || 0).toFixed(2)}`
            });
        });

        // Préstamos aislados
        let qCreditos = db.from('creditos').select('*, clientes (*)').gte('fecha_emision', rango.inicioISO).lte('fecha_emision', rango.finISO);
        qCreditos = esModoCobrador ? qCreditos.eq('cobrador_id', cobId) : qCreditos.is('cobrador_id', null);
        const { data: creditos } = await qCreditos;
        (creditos || []).filter(c => {
            const forma = (c.forma_entrega || '').toString().toUpperCase();
            if (esModoCobrador) return !forma.includes('TRANSF') && !forma.includes('BANCO');
            return forma === '1' || forma.includes('EFECTIVO') || forma === '';
        }).forEach(c => {
            const cli = c.clientes ? `${c.clientes.nombres} ${c.clientes.apellidos}` : 'CLIENTE';
            const montoPrestado = parseFloat(c.monto_capital || c.monto || 0);
            datosTabla.push({
                fechaObj: new Date(c.fecha_emision),
                hora: new Date(c.fecha_emision).toLocaleTimeString('es-EC', { hour: '2-digit', minute: '2-digit' }),
                operacion: 'NUEVO PRÉSTAMO',
                detalle: cli.toUpperCase(),
                caja: 'EFECTIVO',
                monto: `-$${montoPrestado.toFixed(2)}`
            });
        });

        // Movimientos directos (Gerencia: historial_capital | Cobrador: historial_caja_cobradores)
        if (!esModoCobrador) {
            const { data: movsCapital } = await db.from('historial_capital').select('*').gte('fecha_movimiento', rango.inicioISO).lte('fecha_movimiento', rango.finISO);
            (movsCapital || []).forEach(mov => {
                const montoNum = parseFloat(mov.monto || 0);
                const conceptoLimpio = (mov.concepto || '').replace(/[^a-zA-Z0-9áéíóúÁÉÍÓÚñÑüÜ\s\.,;:\-\_\(\)\[\]\|#\$%&!¿\?]/g, ' ').replace(/\s+/g, ' ').trim().toUpperCase();
                if (montoNum > 0 && !conceptoLimpio.includes('RECUPERACION') && !conceptoLimpio.includes('RECUPERACIÓN')) {
                    datosTabla.push({
                        fechaObj: new Date(mov.fecha_movimiento),
                        hora: new Date(mov.fecha_movimiento).toLocaleTimeString('es-EC', { hour: '2-digit', minute: '2-digit' }),
                        operacion: 'INYECCIÓN CAPITAL',
                        detalle: conceptoLimpio || 'FONDEO DE CAJA',
                        caja: 'EFECTIVO',
                        monto: `+$${montoNum.toFixed(2)}`
                    });
                }
            });
        } else {
            const { data: movsCob } = await db.from('historial_caja_cobradores').select('*').eq('cobrador_id', cobId).gte('created_at', rango.inicioISO).lte('created_at', rango.finISO);
            (movsCob || []).filter(m => {
                const t = (m.tipo || '').toUpperCase();
                return t.includes('FONDEO') || t.includes('RETIRO') || t.includes('RENDICION') || t.includes('LIQUIDACION') || t.includes('AJUSTE');
            }).forEach(m => {
                const montoNum = parseFloat(m.monto || 0);
                if (montoNum <= 0) return;
                const esIng = m.naturaleza === 'INGRESO';
                datosTabla.push({
                    fechaObj: new Date(m.created_at),
                    hora: new Date(m.created_at).toLocaleTimeString('es-EC', { hour: '2-digit', minute: '2-digit' }),
                    operacion: (m.tipo || 'MOV. GERENCIA').toUpperCase(),
                    detalle: (m.concepto || 'MOVIMIENTO GERENCIA').toUpperCase(),
                    caja: (m.metodo_pago || 'EFECTIVO').toUpperCase(),
                    monto: `${esIng ? '+' : '-'}$${montoNum.toFixed(2)}`
                });
            });
        }

        datosTabla.sort((a, b) => a.fechaObj - b.fechaObj);
        const filasPDF = datosTabla.length > 0
            ? datosTabla.map(d => [d.hora, d.operacion, d.detalle, d.caja, d.monto])
            : [['--', 'SIN MOVIMIENTOS', 'No se registraron movimientos en esta fecha', '--', '$0.00']];

        doc.setFontSize(11);
        doc.setTextColor(15, 23, 42);
        doc.text('DETALLE DE AUDITORÍA (RADIOGRAFÍA DEL DÍA)', 14, yPos + 10);

        doc.autoTable({
            startY: yPos + 14,
            head: [['HORA', 'OPERACIÓN', 'CLIENTE / CONCEPTO', 'CAJA', 'VALOR']],
            body: filasPDF,
            theme: 'striped',
            headStyles: { fillColor: [15, 23, 42], textColor: 255, fontSize: 8 },
            styles: { fontSize: 8, cellPadding: 3 },
            columnStyles: {
                0: { cellWidth: 20 },
                1: { cellWidth: 35 },
                2: { cellWidth: 'auto' },
                3: { cellWidth: 28 },
                4: { halign: 'right', fontStyle: 'bold', cellWidth: 22 }
            },
            didParseCell: function(data) {
                if (data.section === 'body' && data.column.index === 4) {
                    if (data.cell.raw.startsWith('+')) data.cell.styles.textColor = [16, 185, 129];
                    else if (data.cell.raw.startsWith('-')) data.cell.styles.textColor = [220, 38, 38];
                }
            }
        });

        let finalY = doc.lastAutoTable.finalY + 30;
        if (finalY > 260) {
            doc.addPage();
            finalY = 40;
        }

        doc.setDrawColor(0, 0, 0);
        doc.line(30, finalY, 80, finalY);
        doc.setFontSize(9);
        doc.setFont(undefined, 'normal');
        doc.setTextColor(15, 23, 42);
        doc.text(esModoCobrador ? 'Firma del Cobrador' : 'Firma del Cajero / Operador', 55, finalY + 5, { align: 'center' });

        doc.line(130, finalY, 180, finalY);
        doc.text('Firma de Gerencia / Auditoría', 155, finalY + 5, { align: 'center' });

        doc.setFontSize(8);
        doc.setTextColor(150, 150, 150);
        doc.text('Documento auditado por Sistema Alpha V6. Todo sobrante o faltante es responsabilidad del operador.', 14, 280);

        const slug = ctx.etiqueta.replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_|_$/g, '');
        doc.save(`Arqueo_${slug}_${rango.fechaISO}.pdf`);

    } catch (error) {
        console.error('Error crítico al generar PDF de Cierre:', error);
        alert('❌ Ocurrió un error al intentar generar la papeleta: ' + error.message);
    }
};

// =========================================================================
// 🛡️ MOTOR DE RESPALDO TOTAL (EXCLUSIVO GERENCIA — BLOQUEADO PARA OTROS ROLES)
// =========================================================================
window.ejecutarRespaldoCorreo = async function(ev) {
    if (!esGerenteCierreAlpha()) {
        alert('🔒 Acceso denegado: el respaldo general de la empresa es exclusivo de Gerencia.');
        return;
    }

    const correoDestino = 'micredi2020@gmail.com';
    const btn = (ev && ev.currentTarget) || (typeof event !== 'undefined' && event?.currentTarget) || null;
    const textoOriginal = btn ? btn.innerHTML : '';

    try {
        if (btn) {
            btn.innerHTML = '⏳ CIFRANDO TODA LA EMPRESA...';
            btn.style.opacity = '0.7';
            btn.disabled = true;
        }

        const db = getDbCierre();
        const [resClientes, resCreditos, resCajas] = await Promise.all([
            db.from('clientes').select('nombres, apellidos, cedula').order('nombres', { ascending: true }),
            db.from('creditos').select('id, monto_capital, total_pagar, monto_mora, estado, clientes(nombres, apellidos), historial_pagos(abono_total)').in('estado', ['activo', 'congelado']).order('id', { ascending: true }),
            db.from('cajas_capital').select('saldo_actual')
        ]);

        const fechaCorte = formatearFechaCierreAlpha(new Date(), true).toUpperCase();

        const ocultarNombre = (nombres, apellidos) => {
            const n = nombres ? nombres.trim().charAt(0).toUpperCase() + '.' : '';
            const a = apellidos ? apellidos.trim().split(' ')[0].toUpperCase() : '';
            return `${n} ${a}`.trim() || 'CLIENTE';
        };
        const ocultarCedula = (ced) => ced && ced.length > 4 ? `******${ced.slice(-4)}` : 'N/A';

        const encriptarDinero = (monto) => {
            const dicc = { '1': 'h', '2': 'y', '3': 'r', '4': 'v', '5': 't', '6': 'n', '7': 'g', '8': 'j', '9': 'ñ', '0': 'p' };
            const textoNumero = parseFloat(monto).toFixed(2);
            return textoNumero.split('').map(caracter => dicc[caracter] || caracter).join('');
        };

        let cuerpo = `===========================================\n`;
        cuerpo += `🏛️ ALPHA FINANCIAL - RESPALDO DE SEGURIDAD\n`;
        cuerpo += `===========================================\n`;
        cuerpo += `FECHA DE LA FOTO: ${fechaCorte}\n\n`;

        cuerpo += `1. 👥 BASE DE DATOS DE CLIENTES\n`;
        cuerpo += `-------------------------------------------\n`;
        if (resClientes.data && resClientes.data.length > 0) {
            resClientes.data.forEach(c => {
                cuerpo += `• ${ocultarNombre(c.nombres, c.apellidos)} | ID: ${ocultarCedula(c.cedula)}\n`;
            });
            cuerpo += `\n`;
        } else {
            cuerpo += `(Base vacía)\n\n`;
        }

        cuerpo += `2. 💸 ESTADO DE CRÉDITOS ACTIVOS\n`;
        cuerpo += `-------------------------------------------\n`;
        let capitalEnCalle = 0;

        if (resCreditos.data && resCreditos.data.length > 0) {
            resCreditos.data.forEach(cred => {
                const cli = cred.clientes || {};
                const deudaTotal = parseFloat(cred.total_pagar || 0) + parseFloat(cred.monto_mora || 0);
                const todosLosPagos = cred.historial_pagos || [];
                const totalAbonado = todosLosPagos.reduce((sum, hist) => sum + (parseFloat(hist.abono_total) || 0), 0);
                let saldoRestante = deudaTotal - totalAbonado;
                if (saldoRestante < 0) saldoRestante = 0;

                capitalEnCalle += saldoRestante;
                cuerpo += `• CRE #${cred.id} | ${ocultarNombre(cli.nombres, cli.apellidos)} -> SALDO: $${saldoRestante.toFixed(2)} [${cred.estado.toUpperCase()}]\n`;
            });

            cuerpo += `\n📊 INDICADOR GLOBAL DE CARTERA: ${encriptarDinero(capitalEnCalle)}\n\n`;
        } else {
            cuerpo += `(Sin créditos activos)\n\n`;
        }

        cuerpo += `3. 🏦 RESERVA INTERNA\n`;
        cuerpo += `-------------------------------------------\n`;
        if (resCajas.data && resCajas.data.length > 0) {
            let totalCaja = 0;
            resCajas.data.forEach(c => totalCaja += parseFloat(c.saldo_actual || 0));
            cuerpo += `• ÍNDICE DE LIQUIDEZ: ${encriptarDinero(totalCaja)}\n`;
        }

        const SERVICE_ID = 'service_dmkw6fk';
        const TEMPLATE_ID = 'template_j0udm4n';

        await emailjs.send(SERVICE_ID, TEMPLATE_ID, {
            asunto_reporte: 'FULL BACKUP - ALPHA V6',
            mensaje_respaldo: cuerpo,
            correo_admin: correoDestino
        });

        if (btn) {
            btn.innerHTML = '✅ ¡BACKUP MILITAR ENVIADO!';
            btn.style.background = '#10b981';
            btn.style.color = 'white';

            setTimeout(() => {
                btn.innerHTML = textoOriginal;
                btn.style.background = '#0f172a';
                btn.style.opacity = '1';
                btn.disabled = false;
            }, 4000);
        }

    } catch (error) {
        console.error('Error EmailJS:', error);
        alert('❌ Error al enviar. Revise la consola.');
        if (btn) {
            btn.innerHTML = textoOriginal || "<span style='font-size: 16px;'>🛡️</span> ENVIAR RESPALDO";
            btn.style.opacity = '1';
            btn.disabled = false;
        }
    }
};