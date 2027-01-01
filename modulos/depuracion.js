/* ==========================================================================
   MÓDULO DE DEPURACIÓN, RECTIFICACIÓN Y RESTAURACIÓN (ALPHA V9 — AISLADO)
   ========================================================================== */

window.categoriaActivaPapelera = 'clientes';
window.subTabActivosPapelera = 'pagos'; // 'creditos' | 'pagos'
window.carteraActivaPapelera = 'gerencia';
window.mapCobradoresPapelera = {};
let procesandoAccionDepuracionAlpha = false;

function getDbDepuracion() {
    return window.supabaseClient || supabaseClient;
}

function esGerenteAutorizadoPapelera() {
    return !(window.sesionAlpha && window.sesionAlpha.rol !== 'gerente');
}

function redondearMonedaDep(val) {
    return Math.round((parseFloat(val) || 0) * 100) / 100;
}

function formatearFechaDepAlpha(fechaISO, incluirSegundos = false) {
    if (!fechaISO) return 'N/A';
    const f = new Date(fechaISO);
    if (isNaN(f.getTime())) return 'Fecha inválida';
    const dias = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
    const meses = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
    let hora = f.getHours();
    const ampm = hora >= 12 ? 'p.m.' : 'a.m.';
    hora = hora % 12 || 12;
    const min = String(f.getMinutes()).padStart(2, '0');
    const seg = String(f.getSeconds()).padStart(2, '0');
    const numDia = String(f.getDate()).padStart(2, '0');
    const horaTxt = incluirSegundos ? `${String(hora).padStart(2, '0')}:${min}:${seg} ${ampm}` : `${String(hora).padStart(2, '0')}:${min} ${ampm}`;
    return `${dias[f.getDay()]} ${numDia}/${meses[f.getMonth()]}/${f.getFullYear()} | ${horaTxt}`;
}

// =========================================================================
// 🧩 INYECTAR BOTÓN "🛠️ Editar / Anular Activos" SIN TOCAR index.html
// =========================================================================
function inyectarBotonActivosDepuracion() {
    if (document.getElementById('btn-depuracion-activos-alpha')) return;
    const btnCat = document.querySelector("#mod-eliminar button[onclick*='cargarPapelera']")
        || document.querySelector("button[onclick*='cargarPapelera']");
    if (!btnCat || !btnCat.parentElement) return;

    const btnNuevo = document.createElement('button');
    btnNuevo.id = 'btn-depuracion-activos-alpha';
    btnNuevo.type = 'button';
    btnNuevo.setAttribute('onclick', "cargarPapelera('activos_gestion')");
    btnNuevo.innerHTML = '🛠️ Editar / Anular Activos';
    btnNuevo.style.cssText = 'padding: 10px 16px; background: linear-gradient(135deg, #dc2626, #991b1b); color: white; border: none; border-radius: 8px; font-weight: 800; font-size: 13px; cursor: pointer; box-shadow: 0 3px 8px rgba(220,38,38,0.28); display: inline-flex; align-items: center; gap: 6px;';
    btnCat.parentElement.appendChild(btnNuevo);
}

document.addEventListener('DOMContentLoaded', () => {
    setTimeout(inyectarBotonActivosDepuracion, 300);
});
setTimeout(inyectarBotonActivosDepuracion, 600);

window.cambiarCarteraPapelera = function(valor) {
    window.carteraActivaPapelera = valor || 'gerencia';
    cargarPapelera(window.categoriaActivaPapelera || 'clientes');
};

window.cambiarSubTabActivosPapelera = function(subTab) {
    window.subTabActivosPapelera = subTab === 'creditos' ? 'creditos' : 'pagos';
    cargarPapelera('activos_gestion');
};

function crearBadgeDuenoPapelera(cobradorId, mapCobradores) {
    const esCob = cobradorId !== null && cobradorId !== undefined && cobradorId !== '';
    if (esCob) {
        const nom = mapCobradores[cobradorId] || `COBRADOR #${cobradorId}`;
        return `<span style="background: #fef3c7; color: #92400e; font-size: 11px; padding: 4px 8px; border-radius: 6px; font-weight: 900; border: 1px solid #fde68a;">🏍️ ${nom}</span>`;
    }
    return `<span style="background: #f1f5f9; color: #334155; font-size: 11px; padding: 4px 8px; border-radius: 6px; font-weight: 800; border: 1px solid #cbd5e1;">👑 GERENCIA</span>`;
}

function prepararFiltroCarteraPapelera(contenedor, listaCompleta, obtenerCobradorId, listaCobradores, mapCobradores) {
    inyectarBotonActivosDepuracion();

    let totalGerencia = 0;
    let totalRutas = 0;
    const conteoPorCob = {};

    (listaCompleta || []).forEach(item => {
        const cobId = obtenerCobradorId(item);
        const esCob = cobId !== null && cobId !== undefined && cobId !== '';
        if (esCob) {
            totalRutas++;
            conteoPorCob[cobId] = (conteoPorCob[cobId] || 0) + 1;
        } else {
            totalGerencia++;
        }
    });

    let barra = document.getElementById('barra-filtro-cartera-papelera');
    if (!barra && contenedor && contenedor.parentNode) {
        barra = document.createElement('div');
        barra.id = 'barra-filtro-cartera-papelera';
        barra.style.cssText = 'display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 10px; margin-bottom: 14px; padding: 12px 14px; background: #f8fafc; border: 1px solid #cbd5e1; border-left: 5px solid #ef4444; border-radius: 8px;';
        const btnCat = contenedor.parentNode.querySelector("button[onclick*='cargarPapelera']") || document.querySelector("#mod-eliminar button[onclick*='cargarPapelera']");
        const filaBotones = btnCat ? btnCat.parentElement : null;
        if (filaBotones && filaBotones.parentNode) {
            filaBotones.parentNode.insertBefore(barra, filaBotones);
        } else {
            contenedor.parentNode.insertBefore(barra, contenedor);
        }
    }

    if (barra) {
        const cobradoresOrdenados = [...(listaCobradores || [])].sort((a, b) => {
            const cA = conteoPorCob[a.id] || 0;
            const cB = conteoPorCob[b.id] || 0;
            if (cB !== cA) return cB - cA;
            return (mapCobradores[a.id] || '').localeCompare(mapCobradores[b.id] || '');
        });

        const opcionesCobs = cobradoresOrdenados.map(p => {
            const cnt = conteoPorCob[p.id] || 0;
            return `<option value="cob_${p.id}">🏍️ ${mapCobradores[p.id]} (${cnt})</option>`;
        }).join('');

        barra.innerHTML = `
            <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">
                <span style="font-size: 12px; font-weight: 900; color: #0f172a; text-transform: uppercase;">📂 Cartera / Gaveta:</span>
                <select id="filtro-cartera-papelera-select" onchange="cambiarCarteraPapelera(this.value)" style="padding: 8px 12px; border: 1px solid #94a3b8; border-radius: 6px; font-size: 13px; font-weight: 800; color: #0f172a; background: #ffffff; cursor: pointer; min-width: 260px;">
                    <option value="gerencia">👑 Solo Gerencia — Cartera Privada (${totalGerencia})</option>
                    <option value="rutas">🏍️ Solo Rutas de Cobradores (${totalRutas})</option>
                    <option value="todos">🌐 Empresa Completa — Todos (${(listaCompleta || []).length})</option>
                    ${opcionesCobs ? `<optgroup label="— Filtrar por Cobrador Específico —">${opcionesCobs}</optgroup>` : ''}
                </select>
            </div>
            <div style="font-size: 11px; color: #475569; font-weight: bold;">
                🔒 Ediciones, anulaciones y restauraciones de cobradores ajustan la caja del cobrador (nunca Caja Matriz).
            </div>
        `;

        const selectEl = document.getElementById('filtro-cartera-papelera-select');
        if (selectEl) {
            const existe = Array.from(selectEl.options).some(o => o.value === window.carteraActivaPapelera);
            if (!existe) window.carteraActivaPapelera = 'gerencia';
            selectEl.value = window.carteraActivaPapelera;
        }
    }

    const modo = window.carteraActivaPapelera || 'gerencia';
    return (listaCompleta || []).filter(item => {
        const cobId = obtenerCobradorId(item);
        const esCob = cobId !== null && cobId !== undefined && cobId !== '';
        if (modo === 'gerencia') return !esCob;
        if (modo === 'rutas') return esCob;
        if (modo === 'todos') return true;
        if (modo.startsWith('cob_')) {
            const idTarget = modo.replace('cob_', '');
            return esCob && String(cobId) === idTarget;
        }
        return !esCob;
    });
}

async function calcularCodigoCreditoDepAlpha(credito, cliente) {
    const db = getDbDepuracion();
    const inicialN = (cliente?.nombres || 'X').trim().charAt(0).toUpperCase();
    const inicialA = (cliente?.apellidos || 'X').trim().charAt(0).toUpperCase();
    const ultimos4 = (cliente?.cedula || '0000').trim().slice(-4);
    const refFinal = `${inicialN}${inicialA}-${ultimos4}`;

    const esCob = credito.cobrador_id !== null && credito.cobrador_id !== undefined && credito.cobrador_id !== '';
    let q = db.from('creditos').select('id').eq('cliente_id', credito.cliente_id).order('id', { ascending: true });
    q = esCob ? q.eq('cobrador_id', credito.cobrador_id) : q.is('cobrador_id', null);

    const { data: todos } = await q;
    let numeroCredito = 1;
    if (todos) {
        const idx = todos.findIndex(c => c.id === credito.id);
        if (idx !== -1) numeroCredito = idx + 1;
    }

    const codigoCifrado = typeof cifrarNumeroCredito === 'function' ? cifrarNumeroCredito(numeroCredito).toUpperCase() : '?';
    return {
        refFinal,
        numeroCredito,
        codigoCifrado,
        etiquetaCRE: `CRE #${numeroCredito} [${codigoCifrado}]`,
        creCifradoCorto: `CRE #${codigoCifrado}`,
        codigoOficial: `${refFinal} | CRE #${numeroCredito} [${codigoCifrado}]`,
        codigoSMS: `${refFinal} | CRE #${codigoCifrado}`
    };
}

function refrescarVistasTrasDepuracion() {
    if (typeof cargarPapelera === 'function') cargarPapelera(window.categoriaActivaPapelera || 'activos_gestion');
    if (typeof cargarHistorialCreditos === 'function') cargarHistorialCreditos();
    if (typeof cargarDatosCapital === 'function') cargarDatosCapital();
    if (typeof cargarHistorialCapital === 'function') cargarHistorialCapital();
    if (typeof cargarSaldosEnSelectorCredito === 'function') cargarSaldosEnSelectorCredito();
    if (typeof window.despertarRobotDashboard === 'function') window.despertarRobotDashboard();
}

// =========================================================================
// 📂 CARGADOR PRINCIPAL DEL CENTRO DE DEPURACIÓN Y RECTIFICACIÓN
// =========================================================================
async function cargarPapelera(categoria) {
    const contenedor = document.getElementById('contenedor-papelera');
    if (!contenedor) return;

    inyectarBotonActivosDepuracion();

    if (!esGerenteAutorizadoPapelera()) {
        contenedor.innerHTML = `<p style="color:#ef4444; font-weight:bold; text-align:center;">🔒 Acceso denegado: el módulo Depurar / Eliminar es 100% exclusivo de Gerencia.</p>`;
        return;
    }

    window.categoriaActivaPapelera = categoria;

    const buscadorGlobal = document.getElementById('input-buscador-global-papelera');
    if (buscadorGlobal) buscadorGlobal.value = '';

    const db = getDbDepuracion();

    let listaCobradores = [];
    const mapCobradores = {};
    try {
        const { data: cobs } = await db
            .from('personal')
            .select('id, nombres, apellidos, usuario')
            .eq('rol', 'cobrador');
        listaCobradores = cobs || [];
        listaCobradores.forEach(p => {
            const nom = `${p.nombres || ''} ${p.apellidos || ''}`.trim() || p.usuario || `COBRADOR #${p.id}`;
            mapCobradores[p.id] = nom.toUpperCase();
        });
        window.mapCobradoresPapelera = mapCobradores;
    } catch (e) {
        console.warn('No se pudo cargar lista de cobradores en papelera:', e);
    }

    // =====================================================================
    // 🛠️ SECCIÓN NUEVA: EDITAR / ANULAR ACTIVOS (CRÉDITOS Y PAGOS)
    // =====================================================================
    if (categoria === 'activos_gestion') {
        contenedor.innerHTML = '<p style="color:#64748b; font-size:13px;">⏳ Cargando registros activos para auditoría y rectificación...</p>';
        try {
            const subTab = window.subTabActivosPapelera || 'pagos';

            const [resCreditos, resPagos, resHistCred] = await Promise.all([
                db.from('creditos')
                    .select(`id, cobrador_id, numero_credito_ruta, monto_capital, tasa_interes, total_pagar, monto_mora, saldo_pendiente, valor_cuota, num_cuotas, frecuencia_pago, forma_entrega, fecha_emision, estado, cliente_id, clientes!inner(nombres, apellidos, cedula), historial_pagos(id, abono_total)`)
                    .in('estado', ['activo', 'congelado'])
                    .order('id', { ascending: false }),
                db.from('historial_pagos')
                    .select(`id, id_credito, cobrador_id, abono_total, monto_interes, monto_capital, forma_pago, detalles_banco, fecha_pago, numero_pago, creditos!inner(id, cobrador_id, numero_credito_ruta, estado, cliente_id, clientes(nombres, apellidos, cedula))`)
                    .order('fecha_pago', { ascending: false })
                    .limit(200),
                db.from('creditos')
                    .select('id, cliente_id, cobrador_id')
                    .order('id', { ascending: true })
            ]);

            if (resCreditos.error) throw resCreditos.error;
            if (resPagos.error) throw resPagos.error;

            const todosCreditosActivos = resCreditos.data || [];
            const todosPagosRecientes = resPagos.data || [];

            const mapaNumeroCredito = {};
            if (resHistCred.data) {
                const conteos = {};
                resHistCred.data.forEach(c => {
                    const clave = `${c.cobrador_id || 'G'}_${c.cliente_id}`;
                    conteos[clave] = (conteos[clave] || 0) + 1;
                    mapaNumeroCredito[c.id] = conteos[clave];
                });
            }

            // Si estamos en la sub-pestaña de pagos, el contador del desplegable cuenta pagos; si en créditos, cuenta créditos
            const creditosFiltrados = prepararFiltroCarteraPapelera(
                contenedor,
                subTab === 'creditos' ? todosCreditosActivos : todosPagosRecientes,
                item => {
                    if (subTab === 'creditos') return item.cobrador_id;
                    return item.creditos ? item.creditos.cobrador_id : (item.cobrador_id ?? null);
                },
                listaCobradores,
                mapCobradores
            );

            // Filtramos ambas listas con el modo de cartera activo para mostrar conteos reales en las dos sub-pestañas
            const modo = window.carteraActivaPapelera || 'gerencia';
            const cumpleModo = (cobId) => {
                const esCob = cobId !== null && cobId !== undefined && cobId !== '';
                if (modo === 'gerencia') return !esCob;
                if (modo === 'rutas') return esCob;
                if (modo === 'todos') return true;
                if (modo.startsWith('cob_')) return esCob && String(cobId) === modo.replace('cob_', '');
                return !esCob;
            };

            const listaCreditos = todosCreditosActivos.filter(c => cumpleModo(c.cobrador_id));
            const listaPagos = todosPagosRecientes.filter(p => cumpleModo(p.creditos ? p.creditos.cobrador_id : (p.cobrador_id ?? null)));

            const barraSubTabs = `
                <div style="display: flex; gap: 10px; margin-bottom: 16px; flex-wrap: wrap; background: #f1f5f9; padding: 8px; border-radius: 10px; border: 1px solid #cbd5e1;">
                    <button type="button" onclick="cambiarSubTabActivosPapelera('pagos')" style="flex: 1; min-width: 210px; padding: 10px 14px; border-radius: 8px; border: none; font-weight: 900; font-size: 13px; cursor: pointer; background: ${subTab === 'pagos' ? '#0f172a' : '#ffffff'}; color: ${subTab === 'pagos' ? '#ffffff' : '#334155'}; box-shadow: 0 2px 4px rgba(0,0,0,0.06);">
                        💵 Pagos / Abonos Registrados (${listaPagos.length})
                    </button>
                    <button type="button" onclick="cambiarSubTabActivosPapelera('creditos')" style="flex: 1; min-width: 210px; padding: 10px 14px; border-radius: 8px; border: none; font-weight: 900; font-size: 13px; cursor: pointer; background: ${subTab === 'creditos' ? '#0f172a' : '#ffffff'}; color: ${subTab === 'creditos' ? '#ffffff' : '#334155'}; box-shadow: 0 2px 4px rgba(0,0,0,0.06);">
                        💳 Créditos Activos / Congelados (${listaCreditos.length})
                    </button>
                </div>
            `;

            if (subTab === 'pagos') {
                if (listaPagos.length === 0) {
                    contenedor.innerHTML = barraSubTabs + `<p style="color: #64748b; font-weight: bold; text-align: center; padding: 25px;">✨ No hay pagos registrados en esta cartera.</p>`;
                    return;
                }

                const htmlPagos = listaPagos.map(p => {
                    const cred = p.creditos || {};
                    const cli = cred.clientes || {};
                    const cobId = cred.cobrador_id ?? p.cobrador_id ?? null;
                    const esCob = cobId !== null && cobId !== undefined && cobId !== '';
                    const idCredVisible = (esCob && cred.numero_credito_ruta) ? cred.numero_credito_ruta : p.id_credito;
                    const badgeDueno = crearBadgeDuenoPapelera(cobId, mapCobradores);
                    const cobNombre = esCob ? (mapCobradores[cobId] || '') : 'gerencia';

                    const nombreCliente = `${cli.nombres || ''} ${cli.apellidos || ''}`.trim().toUpperCase() || 'CLIENTE';
                    const iN = (cli.nombres || 'X').trim().charAt(0).toUpperCase();
                    const iA = (cli.apellidos || 'X').trim().charAt(0).toUpperCase();
                    const refFinal = `REF: ${iN}${iA}-${(cli.cedula || '0000').trim().slice(-4)}`;

                    const numCre = mapaNumeroCredito[p.id_credito] || '?';
                    const creCif = typeof cifrarNumeroCredito === 'function' ? cifrarNumeroCredito(numCre).toUpperCase() : '?';
                    const etiquetaCRE = `CRE #${numCre} [${creCif}]`;

                    const metodoUpper = (p.forma_pago || 'EFECTIVO').toUpperCase();
                    const esTransf = metodoUpper.includes('TRANSFER') || metodoUpper.includes('BANCO');
                    const notaBancoCob = (esCob && esTransf)
                        ? `<span style="background: #dbeafe; color: #1d4ed8; font-size: 10px; padding: 3px 7px; border-radius: 6px; font-weight: 800;">🏦 Directo Banco Gerencia (No mueve caja cobrador)</span>`
                        : '';
                    const badgeFinalizado = cred.estado === 'finalizado'
                        ? `<span style="background: #ede9fe; color: #6d28d9; font-size: 10px; padding: 3px 7px; border-radius: 6px; font-weight: 800;">🏆 CRÉDITO LIQUIDADO</span>`
                        : '';

                    const montoAbono = parseFloat(p.abono_total || 0);
                    const montoInt = parseFloat(p.monto_interes || 0);
                    const montoCap = parseFloat(p.monto_capital || 0);
                    const fechaTxt = formatearFechaDepAlpha(p.fecha_pago, true);

                    const textoBusqueda = `${nombreCliente} ${cli.cedula || ''} ${refFinal} ${idCredVisible} ${p.id_credito} pago #${p.numero_pago || ''} ${metodoUpper} ${montoAbono.toFixed(2)} ${cobNombre}`.toLowerCase();

                    return `
                    <div class="item-papelera-global" data-busqueda="${textoBusqueda}" style="background: #fff; border: 1px solid #cbd5e1; border-left: 6px solid #10b981; border-radius: 10px; padding: 15px; margin-bottom: 12px; box-shadow: 0 3px 6px rgba(0,0,0,0.06);">
                        <div style="display: flex; gap: 6px; align-items: center; margin-bottom: 10px; flex-wrap: wrap; border-bottom: 1px solid #e2e8f0; padding-bottom: 8px;">
                            <span style="background: #0f172a; color: #ffffff; font-size: 11px; padding: 4px 8px; border-radius: 6px; font-weight: 900;">PAGO #${p.numero_pago || '?'}</span>
                            <span style="background: #f1f5f9; color: #334155; font-size: 11px; padding: 4px 8px; border-radius: 6px; font-weight: 900; border: 1px solid #cbd5e1;">${refFinal}</span>
                            <span style="background: #e0f2fe; color: #0369a1; font-size: 11px; padding: 4px 8px; border-radius: 6px; font-weight: 900;">CRÉDITO #${idCredVisible}</span>
                            <span style="background: #fef08a; color: #854d0e; font-size: 11px; padding: 4px 8px; border-radius: 6px; font-weight: 900;">${etiquetaCRE}</span>
                            ${badgeDueno}
                            <span style="background: ${esTransf ? '#dbeafe' : '#dcfce7'}; color: ${esTransf ? '#1d4ed8' : '#15803d'}; font-size: 11px; padding: 4px 8px; border-radius: 6px; font-weight: 900;">${metodoUpper}</span>
                            ${badgeFinalizado}
                            ${notaBancoCob}
                        </div>

                        <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 12px;">
                            <div>
                                <h3 style="margin: 0 0 4px 0; font-size: 15px; color: #0f172a; font-weight: 900;">👤 ${nombreCliente}</h3>
                                <div style="font-size: 12px; color: #475569;">📅 ${fechaTxt}${p.detalles_banco ? ` • 🏦 <b>${p.detalles_banco}</b>` : ''}</div>
                                <div style="margin-top: 6px; display: flex; gap: 12px; font-size: 12px; font-weight: 700;">
                                    <span style="color: #ca8a04;">💼 Interés: $${montoInt.toFixed(2)}</span>
                                    <span style="color: #0284c7;">🏦 Capital: $${montoCap.toFixed(2)}</span>
                                </div>
                            </div>
                            <div style="text-align: right;">
                                <div style="font-size: 10px; color: #64748b; font-weight: 800; text-transform: uppercase;">Monto Abonado</div>
                                <div style="font-size: 24px; font-weight: 900; color: #059669;">+$${montoAbono.toFixed(2)}</div>
                            </div>
                        </div>

                        <div style="display: flex; gap: 8px; margin-top: 12px; padding-top: 10px; border-top: 1px dashed #cbd5e1; flex-wrap: wrap;">
                            <button type="button" onclick="editarPagoDesdeDepuracion(${p.id})" style="flex: 1; min-width: 160px; padding: 9px 12px; background: #f59e0b; color: #0f172a; border: none; border-radius: 6px; font-weight: 900; font-size: 12px; cursor: pointer;">
                                ✏️ Editar Monto ($${montoAbono.toFixed(2)})
                            </button>
                            <button type="button" onclick="anularPagoDesdeDepuracion(${p.id})" style="flex: 1; min-width: 160px; padding: 9px 12px; background: #ef4444; color: white; border: none; border-radius: 6px; font-weight: 900; font-size: 12px; cursor: pointer;">
                                🗑️ Anular Pago y Reversar
                            </button>
                        </div>
                    </div>`;
                }).join('');

                contenedor.innerHTML = barraSubTabs + htmlPagos;
                return;
            }

            // SUB-TAB: CRÉDITOS ACTIVOS / CONGELADOS
            if (listaCreditos.length === 0) {
                contenedor.innerHTML = barraSubTabs + `<p style="color: #64748b; font-weight: bold; text-align: center; padding: 25px;">✨ No hay créditos activos o congelados en esta cartera.</p>`;
                return;
            }

            const htmlCreditosAct = listaCreditos.map(cre => {
                const cli = cre.clientes || {};
                const nombreCliente = `${cli.nombres || ''} ${cli.apellidos || ''}`.trim().toUpperCase();
                const iN = (cli.nombres || 'X').trim().charAt(0).toUpperCase();
                const iA = (cli.apellidos || 'X').trim().charAt(0).toUpperCase();
                const refFinal = `REF: ${iN}${iA}-${(cli.cedula || '0000').trim().slice(-4)}`;

                const esCob = cre.cobrador_id !== null && cre.cobrador_id !== undefined && cre.cobrador_id !== '';
                const idVisible = (esCob && cre.numero_credito_ruta) ? cre.numero_credito_ruta : cre.id;
                const badgeDueno = crearBadgeDuenoPapelera(cre.cobrador_id, mapCobradores);
                const cobNombre = esCob ? (mapCobradores[cre.cobrador_id] || '') : 'gerencia';

                const numCre = mapaNumeroCredito[cre.id] || '?';
                const creCif = typeof cifrarNumeroCredito === 'function' ? cifrarNumeroCredito(numCre).toUpperCase() : '?';
                const etiquetaCRE = `CRE #${numCre} [${creCif}]`;

                const pagosCred = cre.historial_pagos || [];
                const numAbonos = pagosCred.length;
                const totalAbonado = pagosCred.reduce((s, p) => s + (parseFloat(p.abono_total) || 0), 0);

                const capital = parseFloat(cre.monto_capital || 0);
                const total = parseFloat(cre.total_pagar || 0);
                const mora = parseFloat(cre.monto_mora || 0);
                const saldoReal = Math.max(0, redondearMonedaDep((total + mora) - totalAbonado));
                const cuota = parseFloat(cre.valor_cuota || 0);
                const esCongelado = cre.estado === 'congelado';
                const fechaEmisionTxt = formatearFechaDepAlpha(cre.fecha_emision, false);

                const textoBusqueda = `${nombreCliente} ${cli.cedula || ''} ${refFinal} ${idVisible} ${cre.id} ${capital.toFixed(2)} ${cobNombre}`.toLowerCase();

                return `
                <div class="item-papelera-global" data-busqueda="${textoBusqueda}" style="background: #fff; border: 1px solid #cbd5e1; border-left: 6px solid ${esCongelado ? '#0284c7' : '#f59e0b'}; border-radius: 10px; padding: 15px; margin-bottom: 12px; box-shadow: 0 3px 6px rgba(0,0,0,0.06);">
                    <div style="display: flex; gap: 6px; align-items: center; margin-bottom: 10px; flex-wrap: wrap; border-bottom: 1px solid #e2e8f0; padding-bottom: 8px;">
                        <span style="background: #f1f5f9; color: #334155; font-size: 11px; padding: 4px 8px; border-radius: 6px; font-weight: 900; border: 1px solid #cbd5e1;">${refFinal}</span>
                        <span style="background: #e0f2fe; color: #0369a1; font-size: 11px; padding: 4px 8px; border-radius: 6px; font-weight: 900;">CRÉDITO #${idVisible}</span>
                        <span style="background: #fef08a; color: #854d0e; font-size: 11px; padding: 4px 8px; border-radius: 6px; font-weight: 900;">${etiquetaCRE}</span>
                        ${badgeDueno}
                        <span style="background: ${esCongelado ? '#dbeafe' : '#dcfce7'}; color: ${esCongelado ? '#1d4ed8' : '#15803d'}; font-size: 11px; padding: 4px 8px; border-radius: 6px; font-weight: 900;">${esCongelado ? '🧊 CONGELADO' : '✅ ACTIVO'}</span>
                        <span style="background: #f8fafc; color: #475569; border: 1px solid #cbd5e1; font-size: 11px; padding: 4px 8px; border-radius: 6px; font-weight: 800;">🧾 ${numAbonos} abono(s)</span>
                    </div>

                    <h3 style="margin: 0 0 4px 0; font-size: 16px; color: #0f172a; font-weight: 900;">👤 ${nombreCliente}</h3>
                    <p style="margin: 0 0 10px 0; font-size: 12px; color: #64748b;">🆔 Cédula: ${cli.cedula || 'N/A'} • 🗓️ Emitido: <b>${fechaEmisionTxt}</b></p>

                    <div style="background: #f8fafc; padding: 12px; border-radius: 8px; border: 1px dashed #94a3b8; margin-bottom: 12px;">
                        <div style="display: flex; justify-content: space-between; flex-wrap: wrap; gap: 10px; font-size: 13px;">
                            <span><strong>Capital:</strong> $${capital.toFixed(2)}</span>
                            <span><strong>Tasa:</strong> ${parseFloat(cre.tasa_interes || 0)}%</span>
                            <span><strong>Cuota:</strong> $${cuota.toFixed(2)} (${cre.num_cuotas || 0})</span>
                            <span style="color: #15803d; font-weight: 800;">✅ Abonado: $${totalAbonado.toFixed(2)}</span>
                            <span style="color: #dc2626; font-weight: 900;">📉 Saldo: $${saldoReal.toFixed(2)}</span>
                        </div>
                        <div style="margin-top: 6px; font-size: 11px; color: #475569; border-top: 1px solid #e2e8f0; padding-top: 6px;">
                            🔄 ${cre.frecuencia_pago || 'Diario'} • 💳 Origen: <b>${cre.forma_entrega || 'Efectivo'}</b>${mora > 0 ? ` • 🚨 <b style="color:#dc2626;">Mora: $${mora.toFixed(2)}</b>` : ''}
                        </div>
                    </div>

                    <div style="display: flex; gap: 8px; flex-wrap: wrap;">
                        <button type="button" onclick="editarCreditoDesdeDepuracion(${cre.id})" style="flex: 1; min-width: 170px; padding: 10px 12px; background: #f59e0b; color: #0f172a; border: none; border-radius: 6px; font-weight: 900; font-size: 12px; cursor: pointer;">
                            ✏️ Editar Capital ($${capital.toFixed(2)})
                        </button>
                        <button type="button" onclick="anularCreditoDesdeDepuracion(${cre.id})" style="flex: 1; min-width: 170px; padding: 10px 12px; background: #ef4444; color: white; border: none; border-radius: 6px; font-weight: 900; font-size: 12px; cursor: pointer;">
                            🚫 Anular Crédito y Devolver Capital
                        </button>
                    </div>
                </div>`;
            }).join('');

            contenedor.innerHTML = barraSubTabs + htmlCreditosAct;
        } catch (error) {
            contenedor.innerHTML = `<p style="color:red; font-size:13px;">❌ Error al cargar activos: ${error.message}</p>`;
        }
        return;
    }

    // =====================================================================
    // SECCIÓN A: CLIENTES ARCHIVADOS
    // =====================================================================
    if (categoria === 'clientes') {
        contenedor.innerHTML = '<p style="color:#64748b; font-size:13px;">Buscando clientes en el archivo...</p>';
        try {
            const { data: archivadosTodos, error } = await db
                .from('clientes')
                .select('*')
                .eq('estado', 'inactivo')
                .order('id', { ascending: false });

            if (error) throw error;

            const archivados = prepararFiltroCarteraPapelera(
                contenedor,
                archivadosTodos || [],
                c => c.cobrador_id,
                listaCobradores,
                mapCobradores
            );

            if (archivados.length === 0) {
                contenedor.innerHTML = `<p style="color: #10b981; font-weight: bold;">✨ El archivo de clientes está limpio en esta cartera.</p>`;
                return;
            }

            contenedor.innerHTML = archivados.map(c => {
                const nombreCompleto = `${c.nombres || ''} ${c.apellidos || ''}`.trim().toUpperCase();
                const nombreSafe = nombreCompleto.replace(/'/g, "\\'");
                const cobNombre = c.cobrador_id ? (mapCobradores[c.cobrador_id] || '') : 'gerencia';
                const badgeDueno = crearBadgeDuenoPapelera(c.cobrador_id, mapCobradores);
                const textoBusqueda = `${nombreCompleto} ${c.cedula || ''} ${c.id} ${cobNombre}`.toLowerCase();

                return `
                <div class="item-papelera-global" data-busqueda="${textoBusqueda}" style="background: #fff; border: 1px solid #e2e8f0; border-left: 5px solid #64748b; border-radius: 8px; padding: 15px; margin-bottom: 10px; box-shadow: 0 2px 5px rgba(0,0,0,0.05);">
                    <div style="display: flex; justify-content: space-between; align-items: start; gap: 8px;">
                        <div>
                            <div style="display: flex; gap: 6px; align-items: center; flex-wrap: wrap;">
                                <span style="background: #f1f5f9; color: #475569; font-size: 11px; padding: 4px 8px; border-radius: 6px; font-weight: bold;">ID CLI: ${c.id}</span>
                                ${badgeDueno}
                            </div>
                            <h3 style="margin: 8px 0 4px 0; font-size: 14px; color: #1e293b;">${nombreCompleto}</h3>
                            <p style="margin: 0; font-size: 12px; color: #64748b;">🆔 Cédula: ${c.cedula || 'N/A'}</p>
                        </div>
                        <span style="font-size: 20px;">👥</span>
                    </div>
                    <div style="margin-top: 15px; display: flex; gap: 8px; border-top: 1px dashed #cbd5e1; padding-top: 12px;">
                        <button onclick="reactivarClienteDesdePapelera(${c.id}, '${nombreSafe}')" style="flex: 1; padding: 8px; background: #10b981; color: white; border: none; border-radius: 5px; font-weight: bold; cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 5px;">♻️ Restaurar</button>
                        <button onclick="forzarEliminacionCliente(${c.id}, '${nombreSafe}')" style="padding: 8px 12px; background: #ef4444; color: white; border: none; border-radius: 5px; cursor: pointer;">💥</button>
                    </div>
                </div>`;
            }).join('');
        } catch (error) { contenedor.innerHTML = `<p style="color:red; font-size:13px;">Error: ${error.message}</p>`; }
    }
    // =====================================================================
    // 🌟 SECCIÓN B: CRÉDITOS ANULADOS
    // =====================================================================
    else if (categoria === 'creditos') {
        contenedor.innerHTML = '<p style="color:#64748b; font-size:13px;">Abriendo bóveda de auditoría de créditos anulados...</p>';
        try {
            const { data: anuladosTodos, error } = await db
                .from('creditos')
                .select(`id, cobrador_id, numero_credito_ruta, monto_capital, tasa_interes, total_pagar, valor_cuota, num_cuotas, frecuencia_pago, forma_entrega, fecha_emision, cliente_id, clientes!inner(nombres, apellidos, cedula)`)
                .eq('estado', 'inactivo')
                .order('id', { ascending: false });

            if (error) throw error;

            const anulados = prepararFiltroCarteraPapelera(
                contenedor,
                anuladosTodos || [],
                cre => cre.cobrador_id,
                listaCobradores,
                mapCobradores
            );

            if (anulados.length === 0) {
                contenedor.innerHTML = `<p style="color: #0284c7; font-weight: bold;">✨ No hay créditos anulados en esta cartera.</p>`;
                return;
            }

            const { data: todosLosCreditos } = await db
                .from('creditos')
                .select('id, cliente_id, cobrador_id')
                .order('id', { ascending: true });

            let mapaNumeroCredito = {};
            if (todosLosCreditos) {
                let conteos = {};
                todosLosCreditos.forEach(c => {
                    const clave = `${c.cobrador_id || 'G'}_${c.cliente_id}`;
                    conteos[clave] = (conteos[clave] || 0) + 1;
                    mapaNumeroCredito[c.id] = conteos[clave];
                });
            }

            contenedor.innerHTML = anulados.map(cre => {
                const cli = cre.clientes || {};
                const nombreCliente = `${cli.nombres || ''} ${cli.apellidos || ''}`.trim().toUpperCase();
                const iN = (cli.nombres || 'X').trim().charAt(0).toUpperCase();
                const iA = (cli.apellidos || 'X').trim().charAt(0).toUpperCase();
                const u4 = (cli.cedula || '0000').trim().slice(-4);
                const refFinal = `REF: ${iN}${iA}-${u4}`;

                const esCob = cre.cobrador_id !== null && cre.cobrador_id !== undefined && cre.cobrador_id !== '';
                const idVisible = (esCob && cre.numero_credito_ruta) ? cre.numero_credito_ruta : cre.id;
                const badgeDueno = crearBadgeDuenoPapelera(cre.cobrador_id, mapCobradores);
                const cobNombre = esCob ? (mapCobradores[cre.cobrador_id] || '') : 'gerencia';

                let numeroCredito = mapaNumeroCredito[cre.id] || '?';
                let creCifrado = typeof cifrarNumeroCredito === 'function' ? cifrarNumeroCredito(numeroCredito).toUpperCase() : '?';
                let etiquetaCRE = `CRE #${numeroCredito} [${creCifrado}]`;

                const capital = parseFloat(cre.monto_capital) || 0;
                const total = parseFloat(cre.total_pagar) || 0;
                const interesPorcentaje = ~~cre.tasa_interes ? cre.tasa_interes : 0;
                const cuota = parseFloat(cre.valor_cuota) || 0;
                const fechaEmisionTxt = formatearFechaDepAlpha(cre.fecha_emision, false);
                const formaSafe = (cre.forma_entrega || 'Efectivo').replace(/'/g, "\\'");

                const textoBusqueda = `${nombreCliente} ${cli.cedula || ''} ${refFinal} ${idVisible} ${cre.id} ${capital} ${cobNombre}`.toLowerCase();

                return `
                <div class="item-papelera-global" data-busqueda="${textoBusqueda}" style="background: #fff; border: 1px solid #cbd5e1; border-left: 6px solid #ef4444; border-radius: 10px; padding: 15px; margin-bottom: 12px; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.1);">

                    <div style="display: flex; gap: 8px; align-items: center; margin-bottom: 10px; flex-wrap: wrap; border-bottom: 1px solid #e2e8f0; padding-bottom: 10px;">
                        <span style="background: #f1f5f9; color: #334155; font-size: 11px; padding: 4px 8px; border-radius: 6px; font-weight: 900; border: 1px solid #cbd5e1;">${refFinal}</span>
                        <span style="background: #fee2e2; color: #b91c1c; font-size: 11px; padding: 4px 8px; border-radius: 6px; font-weight: 900; border: 1px solid #fecaca;">CRÉDITO #${idVisible}</span>
                        <span style="background: #fef08a; color: #854d0e; font-size: 11px; padding: 4px 8px; border-radius: 6px; font-weight: 900; border: 1px solid #fde047;">${etiquetaCRE}</span>
                        ${badgeDueno}
                        <span style="background: #fef2f2; color: #ef4444; font-size: 11px; padding: 4px 8px; border-radius: 6px; font-weight: 900; border: 1px dashed #ef4444;">🚫 ANULADO</span>
                        <span style="margin-left: auto; font-size: 18px;" title="Caja origen: ${cre.forma_entrega || 'Efectivo'}">💸</span>
                    </div>

                    <h3 style="margin: 0 0 5px 0; font-size: 16px; color: #0f172a; font-weight: 900;">👤 ${nombreCliente}</h3>
                    <p style="margin: 0 0 10px 0; font-size: 12px; color: #64748b;">🆔 Cédula: ${cli.cedula || 'N/A'}</p>

                    <div style="background: #f8fafc; padding: 12px; border-radius: 8px; border: 1px dashed #94a3b8; margin-bottom: 10px;">
                        <div style="display: flex; justify-content: space-between; flex-wrap: wrap; gap: 10px; margin-bottom: 8px;">
                            <span style="font-size: 13px; color: #334155;"><strong>Capital:</strong> $${capital.toFixed(2)}</span>
                            <span style="font-size: 13px; color: #334155;"><strong>Interés:</strong> ${interesPorcentaje}%</span>
                            <span style="font-size: 13px; color: #334155;"><strong>Cuota:</strong> $${cuota.toFixed(2)}</span>
                            <span style="font-size: 14px; color: #b91c1c; font-weight: 900;">💰 Total a Pagar: $${total.toFixed(2)}</span>
                        </div>
                        <div style="display: flex; flex-direction: column; gap: 4px; border-top: 1px solid #e2e8f0; padding-top: 8px;">
                            <span style="font-size: 12px; color: #475569;">🔄 <strong>Frecuencia de Pago:</strong> ${cre.frecuencia_pago || 'No especificada'}</span>
                            <span style="font-size: 12px; color: #475569;">🔢 <strong>N° de Cuotas:</strong> ${cre.num_cuotas || '0'}</span>
                        </div>
                    </div>

                    <div style="background: #fef2f2; padding: 12px; border-radius: 6px; display: flex; flex-direction: column; gap: 8px; border-left: 3px solid #ef4444; margin-bottom: 15px;">
                        <div style="display: flex; align-items: center; gap: 5px;">
                            <span style="font-size: 14px;">🗓️</span>
                            <p style="margin: 0; font-size: 12px; color: #7f1d1d; font-weight: 600;">Fecha de emisión original: <span style="color: #991b1b; font-weight: bold;">${fechaEmisionTxt}</span></p>
                        </div>
                    </div>

                    <div style="display: flex; gap: 8px;">
                        <button onclick="reactivarCreditoDesdePapelera(${cre.id}, ${capital}, '${formaSafe}', '${nombreCliente.replace(/'/g, "\\'")}')" style="flex: 1; padding: 10px; background: #0284c7; color: white; border: none; border-radius: 6px; font-weight: bold; cursor: pointer; transition: 0.3s; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.1);">♻️ Restaurar Crédito</button>
                        <button onclick="forzarEliminacionCredito(${cre.id}, ${idVisible})" style="padding: 10px 15px; background: #ef4444; color: white; border: none; border-radius: 6px; cursor: pointer; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.1);" title="Destruir Registro">💥</button>
                    </div>

                </div>`;
            }).join('');
        } catch (error) { contenedor.innerHTML = `<p style="color:red; font-size:13px;">Error: ${error.message}</p>`; }
    }
    // =====================================================================
    // 🛡️ SECCIÓN C: BÓVEDA DE PAGOS ELIMINADOS
    // =====================================================================
    else if (categoria === 'pagos_eliminados') {
        contenedor.innerHTML = '<p style="color:#64748b; font-size:13px;">Abriendo bóveda y cruzando datos de clientes...</p>';
        try {
            const { data: pagosBorradosTodos, error } = await db
                .from('auditoria_pagos_eliminados')
                .select('*')
                .order('fecha_eliminacion', { ascending: false });

            if (error) throw error;

            const idsCreditos = [...new Set((pagosBorradosTodos || []).map(p => p.id_credito).filter(Boolean))];
            let diccionarioCreditos = {};
            if (idsCreditos.length > 0) {
                const { data: creditosData } = await db
                    .from('creditos')
                    .select('id, cobrador_id, numero_credito_ruta, clientes(nombres, apellidos, cedula)')
                    .in('id', idsCreditos);
                if (creditosData) {
                    creditosData.forEach(c => { diccionarioCreditos[c.id] = c; });
                }
            }

            const pagosBorrados = prepararFiltroCarteraPapelera(
                contenedor,
                pagosBorradosTodos || [],
                pago => {
                    const infoCred = diccionarioCreditos[pago.id_credito];
                    return infoCred ? infoCred.cobrador_id : (pago.cobrador_id ?? null);
                },
                listaCobradores,
                mapCobradores
            );

            if (pagosBorrados.length === 0) {
                contenedor.innerHTML = `<p style="color: #f59e0b; font-weight: bold;">✨ La bóveda está limpia en esta cartera. No hay abonos anulados.</p>`;
                return;
            }

            contenedor.innerHTML = pagosBorrados.map(pago => {
                const fechaEliminacionTxt = formatearFechaDepAlpha(pago.fecha_eliminacion, false);
                let fechaOriginalTxt = 'Fecha original no registrada';
                if (pago.fecha_pago_original) {
                    fechaOriginalTxt = `📅 ${formatearFechaDepAlpha(pago.fecha_pago_original, false)}`;
                }

                const metodoPago = pago.forma_pago ? pago.forma_pago.toUpperCase() : 'EFECTIVO';
                const creCifrado = pago.codigo_cre || 'CRE #?';

                const infoCred = diccionarioCreditos[pago.id_credito] || {};
                const cli = infoCred.clientes || {};
                const cobId = infoCred.cobrador_id ?? pago.cobrador_id ?? null;
                const esCob = cobId !== null && cobId !== undefined && cobId !== '';
                const idCredVisible = (esCob && infoCred.numero_credito_ruta) ? infoCred.numero_credito_ruta : pago.id_credito;
                const badgeDueno = crearBadgeDuenoPapelera(cobId, mapCobradores);
                const cobNombre = esCob ? (mapCobradores[cobId] || '') : 'gerencia';

                const nombreCliente = cli.nombres ? `${cli.nombres} ${cli.apellidos || ''}`.trim().toUpperCase() : 'CLIENTE DESCONOCIDO';
                const iN = (cli.nombres || 'X').trim().charAt(0).toUpperCase();
                const iA = (cli.apellidos || 'X').trim().charAt(0).toUpperCase();
                const refFinal = `REF: ${iN}${iA}-${(cli.cedula || '0000').trim().slice(-4)}`;

                const textoBusqueda = `${nombreCliente} ${cli.cedula || ''} ${refFinal} ${idCredVisible} ${pago.id_credito} ${creCifrado} ${metodoPago} ${cobNombre}`.toLowerCase();

                return `
                <div class="item-papelera-global" data-busqueda="${textoBusqueda}" style="background: #fff; border: 1px solid #cbd5e1; border-left: 6px solid #ef4444; border-radius: 10px; padding: 15px; margin-bottom: 12px; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.1);">
                    <div style="display: flex; gap: 8px; align-items: center; margin-bottom: 10px; flex-wrap: wrap;">
                        <span style="background: #f1f5f9; color: #334155; font-size: 11px; padding: 4px 8px; border-radius: 6px; font-weight: 900; border: 1px solid #cbd5e1;">${refFinal}</span>
                        <span style="background: #e0f2fe; color: #0369a1; font-size: 11px; padding: 4px 8px; border-radius: 6px; font-weight: 900; border: 1px solid #bae6fd;">${creCifrado}</span>
                        <span style="background: #fef3c7; color: #b45309; font-size: 11px; padding: 4px 8px; border-radius: 6px; font-weight: 900; border: 1px solid #fde68a;">CRÉDITO #${idCredVisible}</span>
                        <span style="background: #fee2e2; color: #b91c1c; font-size: 11px; padding: 4px 8px; border-radius: 6px; font-weight: 900; border: 1px solid #fecaca;">PAGO #${pago.numero_pago}</span>
                        <span style="background: #dcfce7; color: #15803d; font-size: 11px; padding: 4px 8px; border-radius: 6px; font-weight: 900; border: 1px solid #bbf7d0;">${metodoPago}</span>
                        ${badgeDueno}
                        <span style="margin-left: auto; font-size: 18px;">🔒</span>
                    </div>

                    <h3 style="margin: 0 0 5px 0; font-size: 16px; color: #0f172a; font-weight: 900;">👤 ${nombreCliente}</h3>
                    <p style="margin: 0 0 10px 0; font-size: 13px; color: #64748b; font-weight: 600;">Pago original: <span style="color: #334155; font-weight: bold;">${fechaOriginalTxt}</span></p>

                    <div style="background: #f8fafc; padding: 12px; border-radius: 8px; border: 1px dashed #94a3b8; display: flex; justify-content: space-between; align-items: center;">
                        <div>
                            <p style="margin: 0; font-size: 12px; color: #475569; font-weight: bold;">Monto Reversado:</p>
                            <p style="margin: 0; font-size: 22px; color: #ef4444; font-weight: 900;">$${parseFloat(pago.abono_total || 0).toFixed(2)}</p>
                        </div>
                        <div style="text-align: right;">
                            <p style="margin: 0 0 5px 0; font-size: 11px; color: #64748b; font-weight: 600;">🗑️ Anulado: <span style="color: #991b1b; font-weight: bold;">${fechaEliminacionTxt}</span></p>
                            <p style="margin: 0; font-size: 11px; color: #475569; background: #e2e8f0; padding: 4px 8px; border-radius: 4px; display: inline-block; font-weight: bold;">📝 ${pago.motivo_eliminacion || 'Auditoría Interna'}</p>
                        </div>
                    </div>
                </div>`;
            }).join('');
        } catch (error) { contenedor.innerHTML = `<p style="color:red; font-size:13px;">Error de Bóveda: ${error.message}</p>`; }
    }
    // =====================================================================
    // 🏆 SECCIÓN D: CRÉDITOS FINALIZADOS
    // =====================================================================
    else if (categoria === 'finalizados') {
        contenedor.innerHTML = '<p style="color:#64748b; font-size:13px;">Abriendo bóveda histórica y calculando últimos pagos...</p>';
        try {
            const { data: finalizadosTodos, error } = await db
                .from('creditos')
                .select(`id, cobrador_id, numero_credito_ruta, monto_capital, total_pagar, monto_mora, fecha_emision, frecuencia_pago, num_cuotas, valor_cuota, cliente_id, clientes!inner(nombres, apellidos, cedula)`)
                .eq('estado', 'finalizado');

            if (error) throw error;

            const finalizados = prepararFiltroCarteraPapelera(
                contenedor,
                finalizadosTodos || [],
                cre => cre.cobrador_id,
                listaCobradores,
                mapCobradores
            );

            if (finalizados.length === 0) {
                contenedor.innerHTML = `<p style="color: #8b5cf6; font-weight: bold;">✨ Aún no hay créditos finalizados en esta cartera.</p>`;
                return;
            }

            const { data: todosLosCreditos } = await db
                .from('creditos')
                .select('id, cliente_id, cobrador_id')
                .order('id', { ascending: true });

            let mapaNumeroCredito = {};
            if (todosLosCreditos) {
                let conteos = {};
                todosLosCreditos.forEach(c => {
                    const clave = `${c.cobrador_id || 'G'}_${c.cliente_id}`;
                    conteos[clave] = (conteos[clave] || 0) + 1;
                    mapaNumeroCredito[c.id] = conteos[clave];
                });
            }

            const idsCreditos = finalizados.map(c => c.id);
            let ultimosPagos = {};
            if (idsCreditos.length > 0) {
                const { data: pagos } = await db
                    .from('historial_pagos')
                    .select('id_credito, fecha_pago')
                    .in('id_credito', idsCreditos)
                    .order('fecha_pago', { ascending: false });

                if (pagos) {
                    pagos.forEach(p => {
                        if (!ultimosPagos[p.id_credito]) ultimosPagos[p.id_credito] = p.fecha_pago;
                    });
                }
            }

            finalizados.sort((a, b) => {
                const tiempoA = ultimosPagos[a.id] ? new Date(ultimosPagos[a.id]).getTime() : 0;
                const tiempoB = ultimosPagos[b.id] ? new Date(ultimosPagos[b.id]).getTime() : 0;
                return tiempoB - tiempoA;
            });

            contenedor.innerHTML = finalizados.map(cre => {
                const cli = cre.clientes || {};
                const nombreCliente = `${cli.nombres || ''} ${cli.apellidos || ''}`.trim().toUpperCase();
                const iN = (cli.nombres || 'X').trim().charAt(0).toUpperCase();
                const iA = (cli.apellidos || 'X').trim().charAt(0).toUpperCase();
                const u4 = (cli.cedula || '0000').trim().slice(-4);
                const refFinal = `REF: ${iN}${iA}-${u4}`;

                const esCob = cre.cobrador_id !== null && cre.cobrador_id !== undefined && cre.cobrador_id !== '';
                const idVisible = (esCob && cre.numero_credito_ruta) ? cre.numero_credito_ruta : cre.id;
                const badgeDueno = crearBadgeDuenoPapelera(cre.cobrador_id, mapCobradores);
                const cobNombre = esCob ? (mapCobradores[cre.cobrador_id] || '') : 'gerencia';

                let numeroCredito = mapaNumeroCredito[cre.id] || '?';
                let creCifrado = typeof cifrarNumeroCredito === 'function' ? cifrarNumeroCredito(numeroCredito).toUpperCase() : '?';
                let etiquetaCRE = `CRE #${numeroCredito} [${creCifrado}]`;

                const capital = parseFloat(cre.monto_capital) || 1;
                const total = parseFloat(cre.total_pagar) || 1;
                const calcInteresPorcentaje = Math.round(((total - capital) / capital) * 100);

                const moraExtra = parseFloat(cre.monto_mora) || 0;
                let visualTotalAPagar = `<span style="font-size: 14px; color: #166534; font-weight: 900;">💰 Total a Pagar: $${total.toFixed(2)}</span>`;

                if (moraExtra > 0) {
                    const totalCancelado = total + moraExtra;
                    visualTotalAPagar += ` <span style="background: #fee2e2; color: #ef4444; font-size: 11px; padding: 2px 6px; border-radius: 4px; font-weight: bold; margin-left: 5px;">+ Mora $${moraExtra.toFixed(2)}</span>`;
                    visualTotalAPagar += ` <span style="background: #f8fafc; border: 1px dashed #cbd5e1; color: #334155; font-size: 12px; padding: 2px 6px; border-radius: 4px; font-weight: bold; margin-left: 5px;">👉 Cancelado: $${totalCancelado.toFixed(2)}</span>`;
                }

                let fechaEmisionTxt = formatearFechaDepAlpha(cre.fecha_emision, false);
                let fechaUltimoPagoTxt = ultimosPagos[cre.id] ? formatearFechaDepAlpha(ultimosPagos[cre.id], false) : 'Sin pagos registrados';

                const textoBusqueda = `${nombreCliente} ${cli.cedula || ''} ${refFinal} ${idVisible} ${cre.id} ${cobNombre}`.toLowerCase();

                return `
                <div class="item-papelera-global" data-busqueda="${textoBusqueda}" style="background: #fff; border: 1px solid #cbd5e1; border-left: 6px solid #8b5cf6; border-radius: 10px; padding: 15px; margin-bottom: 12px; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.1);">

                    <div style="display: flex; gap: 8px; align-items: center; margin-bottom: 10px; flex-wrap: wrap; border-bottom: 1px solid #e2e8f0; padding-bottom: 10px;">
                        <span style="background: #f1f5f9; color: #334155; font-size: 11px; padding: 4px 8px; border-radius: 6px; font-weight: 900; border: 1px solid #cbd5e1;">${refFinal}</span>
                        <span style="background: #ede9fe; color: #5b21b6; font-size: 11px; padding: 4px 8px; border-radius: 6px; font-weight: 900; border: 1px solid #ddd6fe;">CRÉDITO #${idVisible}</span>
                        <span style="background: #fef08a; color: #854d0e; font-size: 11px; padding: 4px 8px; border-radius: 6px; font-weight: 900; border: 1px solid #fde047;">${etiquetaCRE}</span>
                        ${badgeDueno}
                        <span style="background: #dcfce7; color: #166534; font-size: 11px; padding: 4px 8px; border-radius: 6px; font-weight: 900; border: 1px solid #bbf7d0;">✅ PAGADO AL 100%</span>
                        <span style="margin-left: auto; font-size: 18px;">🏆</span>
                    </div>

                    <h3 style="margin: 0 0 5px 0; font-size: 16px; color: #0f172a; font-weight: 900;">👤 ${nombreCliente}</h3>
                    <p style="margin: 0 0 10px 0; font-size: 12px; color: #64748b;">🆔 Cédula: ${cli.cedula || 'N/A'}</p>

                    <div style="background: #f8fafc; padding: 12px; border-radius: 8px; border: 1px dashed #94a3b8; margin-bottom: 10px;">
                        <div style="display: flex; justify-content: space-between; flex-wrap: wrap; gap: 10px; margin-bottom: 8px;">
                            <span style="font-size: 13px; color: #334155;"><strong>Capital:</strong> $${capital.toFixed(2)}</span>
                            <span style="font-size: 13px; color: #334155;"><strong>Interés:</strong> ${calcInteresPorcentaje}%</span>
                            <span style="font-size: 13px; color: #334155;"><strong>Cuota:</strong> $${parseFloat(cre.valor_cuota || 0).toFixed(2)}</span>
                            ${visualTotalAPagar}
                        </div>
                        <div style="display: flex; flex-direction: column; gap: 4px; border-top: 1px solid #e2e8f0; padding-top: 8px;">
                            <span style="font-size: 12px; color: #475569;">🔄 <strong>Frecuencia de Pago:</strong> ${cre.frecuencia_pago || 'Cobro Diario'}</span>
                            <span style="font-size: 12px; color: #475569;">🔢 <strong>N° de Cuotas:</strong> ${cre.num_cuotas || '0'}</span>
                        </div>
                    </div>

                    <div style="background: #f1f5f9; padding: 12px; border-radius: 6px; display: flex; flex-direction: column; gap: 8px;">
                        <div style="display: flex; align-items: center; gap: 5px;">
                            <span style="font-size: 14px;">🗓️</span>
                            <p style="margin: 0; font-size: 12px; color: #64748b; font-weight: 600;">Inicio de crédito: <span style="color: #0f172a; font-weight: bold;">${fechaEmisionTxt}</span></p>
                        </div>
                        <div style="display: flex; align-items: center; gap: 5px;">
                            <span style="font-size: 14px;">🏆</span>
                            <p style="margin: 0; font-size: 12px; color: #166534; font-weight: 900;">Último pago (Cancelación): <span style="color: #166534;">${fechaUltimoPagoTxt}</span></p>
                        </div>
                    </div>

                    <div style="margin-top: 15px;">
                        <button onclick="verHistorialPagosFinalizado(${cre.id}, '${nombreCliente.replace(/'/g, "\\'")}', '${etiquetaCRE}', ${idVisible})" style="width: 100%; padding: 10px; background: #0f172a; color: white; border: none; border-radius: 6px; font-weight: bold; cursor: pointer; transition: 0.3s; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.1);">📑 Ver Historial de Pagos</button>
                    </div>

                </div>`;
            }).join('');

        } catch (error) {
            contenedor.innerHTML = `<p style="color:red; font-size:13px;">Error histórico: ${error.message}</p>`;
        }
    }
}
window.cargarPapelera = cargarPapelera;

// =========================================================================
// ✏️ MOTOR 1: EDITAR MONTO DE UN ABONO (RUTAS COBRADORES Y GERENCIA)
// =========================================================================
window.editarPagoDesdeDepuracion = async function(idAbono) {
    if (!esGerenteAutorizadoPapelera()) {
        alert('🔒 Acción bloqueada: solo Gerencia puede rectificar abonos.');
        return;
    }
    if (procesandoAccionDepuracionAlpha) return;

    const db = getDbDepuracion();
    procesandoAccionDepuracionAlpha = true;

    try {
        const { data: abonoActual, error: errAb } = await db
            .from('historial_pagos')
            .select('*')
            .eq('id', idAbono)
            .single();
        if (errAb || !abonoActual) throw new Error('No se encontró el abono seleccionado.');

        const { data: creditoAct, error: errCred } = await db
            .from('creditos')
            .select('*, clientes(nombres, apellidos, cedula, whatsapp)')
            .eq('id', abonoActual.id_credito)
            .single();
        if (errCred || !creditoAct) throw new Error('No se encontró el crédito asociado.');

        const cli = creditoAct.clientes || {};
        const nombreCompleto = `${cli.nombres || ''} ${cli.apellidos || ''}`.trim().toUpperCase();
        const esDeCobrador = creditoAct.cobrador_id !== null && creditoAct.cobrador_id !== undefined && creditoAct.cobrador_id !== '';
        const montoAnterior = redondearMonedaDep(abonoActual.abono_total);
        const interesViejo = redondearMonedaDep(abonoActual.monto_interes);
        const capitalViejo = redondearMonedaDep(abonoActual.monto_capital);
        const metodoPago = (abonoActual.forma_pago || 'efectivo').toLowerCase();
        const esTransferencia = metodoPago.includes('transfer') || metodoPago.includes('banco');
        const numPago = abonoActual.numero_pago || '?';

        let nombreCobTxt = 'GERENCIA';
        let cobData = null;
        if (esDeCobrador) {
            const { data: pers, error: errPers } = await db
                .from('personal')
                .select('id, nombres, apellidos, usuario, saldo_caja, saldo_interes')
                .eq('id', creditoAct.cobrador_id)
                .single();
            if (errPers) throw errPers;
            cobData = pers;
            nombreCobTxt = (`${pers.nombres || ''} ${pers.apellidos || ''}`.trim() || pers.usuario || `COBRADOR #${creditoAct.cobrador_id}`).toUpperCase();
        }

        const entrada = prompt(
            `✏️ RECTIFICAR PAGO #${numPago} — ${nombreCompleto}\n` +
            `📂 Cartera: ${esDeCobrador ? `COBRADOR ${nombreCobTxt}` : 'GERENCIA'}\n` +
            `💳 Método: ${metodoPago.toUpperCase()}\n` +
            `💰 Monto actual: $${montoAnterior.toFixed(2)}\n\n` +
            `Escribe el NUEVO monto correcto:`,
            montoAnterior.toFixed(2)
        );
        if (entrada === null) return;

        const nuevoMonto = redondearMonedaDep(entrada);
        if (isNaN(nuevoMonto) || nuevoMonto <= 0) {
            alert('❌ El nuevo monto debe ser un número mayor a cero.');
            return;
        }
        if (nuevoMonto === montoAnterior) {
            alert('ℹ️ El monto ingresado es idéntico al actual. No se hicieron cambios.');
            return;
        }

        // Validación de saldo máximo del crédito
        const { data: otrosPagos } = await db
            .from('historial_pagos')
            .select('abono_total, monto_interes')
            .eq('id_credito', creditoAct.id)
            .neq('id', idAbono);

        const pagadoOtros = (otrosPagos || []).reduce((s, p) => s + parseFloat(p.abono_total || 0), 0);
        const interesPagadoOtros = (otrosPagos || []).reduce((s, p) => s + parseFloat(p.monto_interes || 0), 0);
        const deudaTotalCred = redondearMonedaDep(parseFloat(creditoAct.total_pagar || 0) + parseFloat(creditoAct.monto_mora || 0));
        const maxPermitido = Math.max(0, redondearMonedaDep(deudaTotalCred - pagadoOtros));

        if (nuevoMonto > maxPermitido) {
            alert(`⚠️ El monto ($${nuevoMonto.toFixed(2)}) supera el saldo máximo permitido para este crédito ($${maxPermitido.toFixed(2)}).`);
            return;
        }

        const avisoCaja = esDeCobrador
            ? (esTransferencia
                ? `Pago por TRANSFERENCIA (directo a Banco Gerencia): NO altera la caja en efectivo de ${nombreCobTxt}.`
                : `Ajustará SOLO la caja de ${nombreCobTxt} (NO toca tu Caja Matriz).`)
            : `Ajustará tu Caja Matriz / Bancos de Gerencia.`;

        if (!confirm(`Confirmar rectificación de Pago #${numPago}:\n\n$${montoAnterior.toFixed(2)} ➡️ $${nuevoMonto.toFixed(2)}\n\n🔒 ${avisoCaja}`)) return;

        // Regla de Oro Alpha: Primero Interés + Mora, excedente a Capital
        const moraExtra = parseFloat(creditoAct.monto_mora) || 0;
        const interesPactadoTotal = redondearMonedaDep((parseFloat(creditoAct.total_pagar || 0) - parseFloat(creditoAct.monto_capital || 0)) + moraExtra);
        const interesRestante = Math.max(0, redondearMonedaDep(interesPactadoTotal - interesPagadoOtros));

        let nuevoInteres = 0;
        let nuevoCapital = 0;
        if (nuevoMonto <= interesRestante) {
            nuevoInteres = nuevoMonto;
            nuevoCapital = 0;
        } else {
            nuevoInteres = interesRestante;
            nuevoCapital = redondearMonedaDep(nuevoMonto - interesRestante);
        }

        const cod = await calcularCodigoCreditoDepAlpha(creditoAct, cli);

        // 1. Actualizar historial_pagos
        const { error: errUpdPago } = await db
            .from('historial_pagos')
            .update({
                abono_total: nuevoMonto,
                monto_interes: nuevoInteres,
                monto_capital: nuevoCapital
            })
            .eq('id', idAbono);
        if (errUpdPago) throw errUpdPago;

        // 2. Ajustar la caja correspondiente
        const difCapital = redondearMonedaDep(nuevoCapital - capitalViejo);
        const difInteres = redondearMonedaDep(nuevoInteres - interesViejo);

        if (esDeCobrador) {
            const saldoCajaAnt = redondearMonedaDep(cobData.saldo_caja);
            const saldoIntAnt = redondearMonedaDep(cobData.saldo_interes);
            const saldoCajaNuevo = esTransferencia ? saldoCajaAnt : redondearMonedaDep(saldoCajaAnt + difCapital);
            const saldoIntNuevo = esTransferencia ? saldoIntAnt : redondearMonedaDep(saldoIntAnt + difInteres);

            if (!esTransferencia && (difCapital !== 0 || difInteres !== 0)) {
                const { error: errUpdCob } = await db
                    .from('personal')
                    .update({ saldo_caja: saldoCajaNuevo, saldo_interes: saldoIntNuevo })
                    .eq('id', creditoAct.cobrador_id);
                if (errUpdCob) throw errUpdCob;
            }

            const movs = [];
            const metodoLog = esTransferencia ? 'TRANSFERENCIA' : 'EFECTIVO';
            const notaTransf = esTransferencia ? ' [TRANSF. BANCO GERENCIA — SIN CAMBIO CAJA]' : '';

            if (difCapital !== 0) {
                movs.push({
                    cobrador_id: creditoAct.cobrador_id,
                    boveda: 'CAPITAL',
                    naturaleza: difCapital > 0 ? 'INGRESO' : 'EGRESO',
                    tipo: 'RECTIFICACION_PAGO_CAPITAL',
                    metodo_pago: metodoLog,
                    monto: Math.abs(difCapital),
                    saldo_anterior: saldoCajaAnt,
                    saldo_nuevo: saldoCajaNuevo,
                    origen_gerencia: esTransferencia ? 'BANCO GERENCIA (Rectificación)' : null,
                    referencia_id: idAbono,
                    concepto: `✏️ RECTIFICACIÓN PAGO #${numPago} ($${montoAnterior.toFixed(2)} → $${nuevoMonto.toFixed(2)}) | ${cod.codigoOficial} | ${nombreCompleto}${notaTransf}`,
                    realizado_por: 'GERENCIA'
                });
            }
            if (difInteres !== 0) {
                movs.push({
                    cobrador_id: creditoAct.cobrador_id,
                    boveda: 'INTERES',
                    naturaleza: difInteres > 0 ? 'INGRESO' : 'EGRESO',
                    tipo: 'RECTIFICACION_PAGO_INTERES',
                    metodo_pago: metodoLog,
                    monto: Math.abs(difInteres),
                    saldo_anterior: saldoIntAnt,
                    saldo_nuevo: saldoIntNuevo,
                    origen_gerencia: esTransferencia ? 'BANCO GERENCIA (Rectificación)' : null,
                    referencia_id: idAbono,
                    concepto: `✏️ RECTIFICACIÓN PAGO #${numPago} ($${montoAnterior.toFixed(2)} → $${nuevoMonto.toFixed(2)}) | ${cod.codigoOficial} | ${nombreCompleto}${notaTransf}`,
                    realizado_por: 'GERENCIA'
                });
            }
            if (movs.length > 0) {
                await db.from('historial_caja_cobradores').insert(movs);
            }
        } else if (difCapital !== 0) {
            const tipoCaja = esTransferencia ? 'banco' : 'efectivo';
            const { data: cajasTarget } = await db
                .from('cajas_capital')
                .select('id, saldo_actual')
                .eq('tipo', tipoCaja)
                .order('id', { ascending: true })
                .limit(1);

            if (cajasTarget && cajasTarget.length > 0) {
                const cajaId = cajasTarget[0].id;
                const nuevoSaldoCaja = redondearMonedaDep(parseFloat(cajasTarget[0].saldo_actual || 0) + difCapital);
                await db.from('cajas_capital').update({ saldo_actual: nuevoSaldoCaja }).eq('id', cajaId);
                await db.from('historial_capital').insert([{
                    caja_id: cajaId,
                    monto: difCapital,
                    concepto: `AJUSTE DE EDICIÓN: Abono #${numPago} | ${cod.creCifradoCorto} | ${nombreCompleto} (Cap. $${capitalViejo.toFixed(2)} → $${nuevoCapital.toFixed(2)})`
                }]);
            }
        }

        // 3. Recalcular saldo_pendiente, estado y fecha de vencimiento
        const pagadoTotalNuevo = redondearMonedaDep(pagadoOtros + nuevoMonto);
        const pagadoTotalAntes = redondearMonedaDep(pagadoOtros + montoAnterior);
        const nuevoSaldoBD = Math.max(0, redondearMonedaDep(deudaTotalCred - pagadoTotalNuevo));

        let nuevoEstadoCred = creditoAct.estado;
        if (nuevoSaldoBD <= 0 && creditoAct.estado !== 'finalizado') nuevoEstadoCred = 'finalizado';
        else if (nuevoSaldoBD > 0 && creditoAct.estado === 'finalizado') nuevoEstadoCred = 'activo';

        const updateCred = { saldo_pendiente: nuevoSaldoBD, estado: nuevoEstadoCred };

        if (creditoAct.fecha_vencimiento_actual) {
            let freq = (creditoAct.frecuencia_pago || '').toUpperCase();
            let valorCuota = parseFloat(creditoAct.valor_cuota) || 1;
            if (creditoAct.estado === 'congelado' && creditoAct.acuerdo_pago) {
                const ac = creditoAct.acuerdo_pago.toLowerCase();
                if (ac.includes('mensual')) freq = 'MENSUAL';
                else if (ac.includes('quincenal')) freq = 'QUINCENAL';
                else if (ac.includes('semanal')) freq = 'SEMANAL';
                else if (ac.includes('diario')) freq = 'DIARIO';
                const m = ac.match(/\d+(\.\d+)?/);
                if (m && parseFloat(m[0]) > 0) valorCuota = parseFloat(m[0]);
            }
            const difCuotas = Math.floor(pagadoTotalNuevo / valorCuota) - Math.floor(pagadoTotalAntes / valorCuota);
            if (difCuotas !== 0) {
                const fObj = new Date(creditoAct.fecha_vencimiento_actual + 'T12:00:00');
                if (freq.includes('SEMANAL')) fObj.setDate(fObj.getDate() + (7 * difCuotas));
                else if (freq.includes('QUINCENAL')) fObj.setDate(fObj.getDate() + (15 * difCuotas));
                else if (freq.includes('MENSUAL')) fObj.setMonth(fObj.getMonth() + difCuotas);
                else if (freq.includes('DIARIO')) fObj.setDate(fObj.getDate() + difCuotas);
                updateCred.fecha_vencimiento_actual = fObj.toISOString().split('T')[0];
            }
        }

        await db.from('creditos').update(updateCred).eq('id', creditoAct.id);

        // 4. Notificación opcional por Central Alpha
        if (cli.whatsapp && typeof window.elegirCanalComunicacionAlpha === 'function') {
            const canalElegido = await window.elegirCanalComunicacionAlpha({
                titulo: `Notificar rectificación — Pago #${numPago}`,
                subtitulo: `👤 ${nombreCompleto} • $${montoAnterior.toFixed(2)} ➡️ $${nuevoMonto.toFixed(2)}`,
                conImagen: false
            });

            if (canalElegido !== 'ninguno' && typeof window.enviarComunicacionAlpha === 'function') {
                const fechaHoraTxt = formatearFechaDepAlpha(new Date(), false);
                const cuotasTot = parseInt(creditoAct.num_cuotas) || 1;
                let cuotasPend = Math.ceil(nuevoSaldoBD / (parseFloat(creditoAct.valor_cuota) || 1));
                if (cuotasPend > cuotasTot) cuotasPend = cuotasTot;
                if (cuotasPend < 0) cuotasPend = 0;

                const msjSMS = `=== SISTEMA ALPHA (Actualización) ===\n${fechaHoraTxt}\n\n🆔 Ref: ${cod.codigoSMS}\n👤 Cliente: ${nombreCompleto}\n\nHola, te notificamos un ajuste en tu historial tras nuestra revisión de caja.\n\n🔄 Pago Corregido: #${numPago}\n💰 Monto Exacto: $${nuevoMonto.toFixed(2)}\n📉 Nuevo Saldo: $${nuevoSaldoBD.toFixed(2)}\n🔢 Cuotas Pendientes: ${cuotasPend}/${cuotasTot}\n💳 Método: ${metodoPago.toUpperCase()}\n👑 Autorizado: GERENCIA (Administración)\n\nGracias por tu confianza.\n🚫 NO RESPONDER A ESTE MENSAJE.`;
                const msjWA = `🏛️ *SISTEMA ALPHA — COMPROBANTE DE AJUSTE*\n📅 _${fechaHoraTxt}_\n━━━━━━━━━━━━━━━━━━━━\n🆔 *Ref:* \`${cod.codigoSMS}\`\n👤 *Cliente:* ${nombreCompleto}\n\n✏️ *CORRECCIÓN EN HISTORIAL DE PAGOS*\nEstimado cliente, hemos rectificado los datos de su abono:\n\n🔄 *Pago Corregido:* #${numPago}\n🔸 *Monto Anterior:* ~$${montoAnterior.toFixed(2)}~\n✅ *Monto Exacto:* *$${nuevoMonto.toFixed(2)}*\n📉 *Nuevo Saldo:* *$${nuevoSaldoBD.toFixed(2)}*\n🔢 *Cuotas Pendientes:* ${cuotasPend} de ${cuotasTot}\n👑 *Autorizado por:* GERENCIA (Administración)\n━━━━━━━━━━━━━━━━━━━━\n🚫 _Mensaje automático — Por favor no responder._`;

                await window.enviarComunicacionAlpha({
                    canal: canalElegido,
                    telefono: cli.whatsapp,
                    nombreCliente: nombreCompleto,
                    mensajeSMS: msjSMS,
                    mensajeWA: msjWA,
                    copiaGerenteSMS: true,
                    etiquetaCopiaGerente: `[COPIA RECTIFICACIÓN PAGO - ${esDeCobrador ? nombreCobTxt : 'GERENCIA'}]`
                });
            }
        }

        alert(`✅ Pago #${numPago} rectificado de $${montoAnterior.toFixed(2)} a $${nuevoMonto.toFixed(2)}.\nNuevo saldo del crédito: $${nuevoSaldoBD.toFixed(2)}.`);
        refrescarVistasTrasDepuracion();

    } catch (error) {
        console.error('Error al rectificar pago:', error);
        alert('❌ Error al rectificar el pago: ' + error.message);
    } finally {
        procesandoAccionDepuracionAlpha = false;
    }
};

// =========================================================================
// 🗑️ MOTOR 2: ANULAR UN ABONO Y REVERSAR CAJA (RUTAS COBRADORES Y GERENCIA)
// =========================================================================
window.anularPagoDesdeDepuracion = async function(idAbono) {
    if (!esGerenteAutorizadoPapelera()) {
        alert('🔒 Acción bloqueada: solo Gerencia puede anular abonos.');
        return;
    }
    if (procesandoAccionDepuracionAlpha) return;

    const db = getDbDepuracion();
    procesandoAccionDepuracionAlpha = true;

    try {
        const { data: abonoABorrar, error: errAb } = await db
            .from('historial_pagos')
            .select('*')
            .eq('id', idAbono)
            .single();
        if (errAb || !abonoABorrar) throw new Error('No se encontró el abono.');

        const { data: creditoAct, error: errCred } = await db
            .from('creditos')
            .select('*, clientes(nombres, apellidos, cedula, whatsapp)')
            .eq('id', abonoABorrar.id_credito)
            .single();
        if (errCred || !creditoAct) throw new Error('No se encontró el crédito asociado.');

        const cli = creditoAct.clientes || {};
        const nombreCompleto = `${cli.nombres || ''} ${cli.apellidos || ''}`.trim().toUpperCase();
        const esDeCobrador = creditoAct.cobrador_id !== null && creditoAct.cobrador_id !== undefined && creditoAct.cobrador_id !== '';
        const montoTotal = redondearMonedaDep(abonoABorrar.abono_total);
        const capReversar = redondearMonedaDep(abonoABorrar.monto_capital);
        const intReversar = redondearMonedaDep(abonoABorrar.monto_interes);
        const metodoPago = (abonoABorrar.forma_pago || 'efectivo').toLowerCase();
        const esTransferencia = metodoPago.includes('transfer') || metodoPago.includes('banco');
        const numPago = abonoABorrar.numero_pago || '?';

        let nombreCobTxt = 'GERENCIA';
        let cobData = null;
        if (esDeCobrador) {
            const { data: pers, error: errPers } = await db
                .from('personal')
                .select('id, nombres, apellidos, usuario, saldo_caja, saldo_interes')
                .eq('id', creditoAct.cobrador_id)
                .single();
            if (errPers) throw errPers;
            cobData = pers;
            nombreCobTxt = (`${pers.nombres || ''} ${pers.apellidos || ''}`.trim() || pers.usuario || `COBRADOR #${creditoAct.cobrador_id}`).toUpperCase();
        }

        const avisoCaja = esDeCobrador
            ? (esTransferencia
                ? `Fue TRANSFERENCIA (Banco Gerencia): NO descuenta efectivo de la caja de ${nombreCobTxt}.`
                : `Descontará $${capReversar.toFixed(2)} (Capital) y $${intReversar.toFixed(2)} (Interés) SOLO de la caja de ${nombreCobTxt}. NO toca tu Caja Matriz.`)
            : `Reversará $${capReversar.toFixed(2)} de tu Caja Matriz / Bancos de Gerencia.`;

        if (!confirm(`⚠️ ANULAR PAGO #${numPago} ($${montoTotal.toFixed(2)}) — ${nombreCompleto}\n\n${avisoCaja}\n\nEl respaldo pasará a "Bóveda Pagos". ¿Desea continuar?`)) return;

        const motivo = prompt('📝 Escribe el motivo de la anulación:', esDeCobrador ? `Corrección de ruta (${nombreCobTxt}) por Gerencia` : 'Corrección interna por Gerencia');
        if (motivo === null) return;

        const cod = await calcularCodigoCreditoDepAlpha(creditoAct, cli);

        // 1. Guardar respaldo en auditoria_pagos_eliminados (esquema exacto)
        const { error: errAud } = await db
            .from('auditoria_pagos_eliminados')
            .insert([{
                id_credito: abonoABorrar.id_credito,
                abono_total: abonoABorrar.abono_total,
                numero_pago: abonoABorrar.numero_pago,
                motivo_eliminacion: (motivo || 'Corrección interna por Gerencia').trim(),
                forma_pago: abonoABorrar.forma_pago || 'EFECTIVO',
                fecha_pago_original: abonoABorrar.fecha_pago,
                codigo_cre: cod.creCifradoCorto
            }]);
        if (errAud) throw new Error('No se pudo respaldar en bóveda de auditoría: ' + errAud.message);

        // 2. Eliminar de historial_pagos
        const { error: errDel } = await db.from('historial_pagos').delete().eq('id', idAbono);
        if (errDel) throw errDel;

        // 3. Reversar caja exacta
        if (esDeCobrador) {
            const saldoCajaAnt = redondearMonedaDep(cobData.saldo_caja);
            const saldoIntAnt = redondearMonedaDep(cobData.saldo_interes);
            const saldoCajaNuevo = esTransferencia ? saldoCajaAnt : redondearMonedaDep(saldoCajaAnt - capReversar);
            const saldoIntNuevo = esTransferencia ? saldoIntAnt : redondearMonedaDep(saldoIntAnt - intReversar);

            if (!esTransferencia && (capReversar > 0 || intReversar > 0)) {
                await db
                    .from('personal')
                    .update({ saldo_caja: saldoCajaNuevo, saldo_interes: saldoIntNuevo })
                    .eq('id', creditoAct.cobrador_id);
            }

            const movs = [];
            const metodoLog = esTransferencia ? 'TRANSFERENCIA' : 'EFECTIVO';
            const notaTransf = esTransferencia ? ' [TRANSF. BANCO GERENCIA — SIN CAMBIO CAJA]' : '';

            if (capReversar > 0) {
                movs.push({
                    cobrador_id: creditoAct.cobrador_id,
                    boveda: 'CAPITAL',
                    naturaleza: 'EGRESO',
                    tipo: 'ANULACION_PAGO_CAPITAL',
                    metodo_pago: metodoLog,
                    monto: capReversar,
                    saldo_anterior: saldoCajaAnt,
                    saldo_nuevo: saldoCajaNuevo,
                    origen_gerencia: esTransferencia ? 'BANCO GERENCIA (Anulación)' : null,
                    referencia_id: creditoAct.id,
                    concepto: `🗑️ ANULACIÓN PAGO #${numPago} | ${cod.codigoOficial} | ${nombreCompleto}${notaTransf}`,
                    realizado_por: 'GERENCIA'
                });
            }
            if (intReversar > 0) {
                movs.push({
                    cobrador_id: creditoAct.cobrador_id,
                    boveda: 'INTERES',
                    naturaleza: 'EGRESO',
                    tipo: 'ANULACION_PAGO_INTERES',
                    metodo_pago: metodoLog,
                    monto: intReversar,
                    saldo_anterior: saldoIntAnt,
                    saldo_nuevo: saldoIntNuevo,
                    origen_gerencia: esTransferencia ? 'BANCO GERENCIA (Anulación)' : null,
                    referencia_id: creditoAct.id,
                    concepto: `🗑️ ANULACIÓN PAGO #${numPago} | ${cod.codigoOficial} | ${nombreCompleto}${notaTransf}`,
                    realizado_por: 'GERENCIA'
                });
            }
            if (movs.length > 0) {
                await db.from('historial_caja_cobradores').insert(movs);
            }
        } else if (capReversar > 0) {
            const tipoCaja = esTransferencia ? 'banco' : 'efectivo';
            const { data: cajasTarget } = await db
                .from('cajas_capital')
                .select('id, saldo_actual')
                .eq('tipo', tipoCaja)
                .order('id', { ascending: true })
                .limit(1);

            if (cajasTarget && cajasTarget.length > 0) {
                const cajaId = cajasTarget[0].id;
                const nuevoSaldoCaja = redondearMonedaDep(parseFloat(cajasTarget[0].saldo_actual || 0) - capReversar);
                await db.from('cajas_capital').update({ saldo_actual: nuevoSaldoCaja }).eq('id', cajaId);
                await db.from('historial_capital').insert([{
                    caja_id: cajaId,
                    monto: -capReversar,
                    concepto: `REVERSO DE ANULACIÓN: Abono #${numPago} | ${cod.creCifradoCorto} | ${nombreCompleto} (Eliminado)`
                }]);
            }
        }

        // 4. Recalcular saldo_pendiente, estado y fecha de vencimiento
        const { data: pagosRestantes } = await db
            .from('historial_pagos')
            .select('abono_total')
            .eq('id_credito', creditoAct.id);

        const pagadoRestante = (pagosRestantes || []).reduce((s, p) => s + parseFloat(p.abono_total || 0), 0);
        const pagadoAntes = redondearMonedaDep(pagadoRestante + montoTotal);
        const deudaTotalCred = redondearMonedaDep(parseFloat(creditoAct.total_pagar || 0) + parseFloat(creditoAct.monto_mora || 0));
        const nuevoSaldoBD = Math.max(0, redondearMonedaDep(deudaTotalCred - pagadoRestante));

        const updateCred = { saldo_pendiente: nuevoSaldoBD };
        if (creditoAct.estado === 'finalizado' && nuevoSaldoBD > 0) {
            updateCred.estado = 'activo';
        }

        if (creditoAct.fecha_vencimiento_actual) {
            let freq = (creditoAct.frecuencia_pago || '').toUpperCase();
            let valorCuota = parseFloat(creditoAct.valor_cuota) || 1;
            if (creditoAct.estado === 'congelado' && creditoAct.acuerdo_pago) {
                const ac = creditoAct.acuerdo_pago.toLowerCase();
                if (ac.includes('mensual')) freq = 'MENSUAL';
                else if (ac.includes('quincenal')) freq = 'QUINCENAL';
                else if (ac.includes('semanal')) freq = 'SEMANAL';
                else if (ac.includes('diario')) freq = 'DIARIO';
                const m = ac.match(/\d+(\.\d+)?/);
                if (m && parseFloat(m[0]) > 0) valorCuota = parseFloat(m[0]);
            }
            const difCuotas = Math.floor(pagadoRestante / valorCuota) - Math.floor(pagadoAntes / valorCuota);
            if (difCuotas !== 0) {
                const fObj = new Date(creditoAct.fecha_vencimiento_actual + 'T12:00:00');
                if (freq.includes('SEMANAL')) fObj.setDate(fObj.getDate() + (7 * difCuotas));
                else if (freq.includes('QUINCENAL')) fObj.setDate(fObj.getDate() + (15 * difCuotas));
                else if (freq.includes('MENSUAL')) fObj.setMonth(fObj.getMonth() + difCuotas);
                else if (freq.includes('DIARIO')) fObj.setDate(fObj.getDate() + difCuotas);
                updateCred.fecha_vencimiento_actual = fObj.toISOString().split('T')[0];
            }
        }

        await db.from('creditos').update(updateCred).eq('id', creditoAct.id);

        // 5. Notificación opcional por Central Alpha
        if (cli.whatsapp && typeof window.elegirCanalComunicacionAlpha === 'function') {
            const canalElegido = await window.elegirCanalComunicacionAlpha({
                titulo: 'Notificar anulación oficial de pago',
                subtitulo: `👤 ${nombreCompleto} • Pago #${numPago} ($${montoTotal.toFixed(2)})`,
                conImagen: false
            });

            if (canalElegido !== 'ninguno' && typeof window.enviarComunicacionAlpha === 'function') {
                const fechaHoraTxt = formatearFechaDepAlpha(new Date(), false);
                const cuotasTot = parseInt(creditoAct.num_cuotas) || 1;
                let cuotasPend = Math.ceil(nuevoSaldoBD / (parseFloat(creditoAct.valor_cuota) || 1));
                if (cuotasPend > cuotasTot) cuotasPend = cuotasTot;
                if (cuotasPend < 0) cuotasPend = 0;

                const msjSMS = `=== SISTEMA ALPHA (Anulación Oficial) ===\n${fechaHoraTxt}\n\n🆔 Ref: ${cod.codigoSMS}\n👤 Cliente: ${nombreCompleto}\n\nTe notificamos que el siguiente abono ha sido ANULADO por corrección interna:\n\n❌ Pago Anulado: #${numPago}\n💰 Monto Reversado: $${montoTotal.toFixed(2)}\n📈 Saldo Restablecido: $${nuevoSaldoBD.toFixed(2)}\n🔢 Cuotas Pendientes: ${cuotasPend}/${cuotasTot}\n👑 Autorizado: GERENCIA (Administración)\n\n🚫 NO RESPONDER A ESTE MENSAJE.`;
                const msjWA = `🏛️ *SISTEMA ALPHA — ANULACIÓN OFICIAL*\n📅 _${fechaHoraTxt}_\n━━━━━━━━━━━━━━━━━━━━\n🆔 *Ref:* \`${cod.codigoSMS}\`\n👤 *Cliente:* ${nombreCompleto}\n\n🚫 *COMPROBANTE DE ANULACIÓN DE PAGO*\n❌ *Pago Anulado:* #${numPago}\n💸 *Monto Reversado:* ~$${montoTotal.toFixed(2)}~\n📈 *Saldo Restablecido:* *$${nuevoSaldoBD.toFixed(2)}*\n🔢 *Cuotas Pendientes:* ${cuotasPend} de ${cuotasTot}\n👑 *Autorizado por:* GERENCIA (Administración)\n━━━━━━━━━━━━━━━━━━━━\n🚫 _Mensaje automático — Por favor no responder._`;

                await window.enviarComunicacionAlpha({
                    canal: canalElegido,
                    telefono: cli.whatsapp,
                    nombreCliente: nombreCompleto,
                    mensajeSMS: msjSMS,
                    mensajeWA: msjWA,
                    copiaGerenteSMS: true,
                    etiquetaCopiaGerente: `[COPIA ANULACIÓN PAGO - ${esDeCobrador ? nombreCobTxt : 'GERENCIA'}]`
                });
            }
        }

        alert(`✅ Pago #${numPago} anulado y respaldado en Bóveda Pagos.\nSaldo restablecido del crédito: $${nuevoSaldoBD.toFixed(2)}.`);
        refrescarVistasTrasDepuracion();

    } catch (error) {
        console.error('Error al anular pago:', error);
        alert('❌ Error al anular el pago: ' + error.message);
    } finally {
        procesandoAccionDepuracionAlpha = false;
    }
};

// =========================================================================
// ✏️ MOTOR 3: EDITAR CAPITAL DE UN CRÉDITO ACTIVO (RUTAS Y GERENCIA)
// =========================================================================
window.editarCreditoDesdeDepuracion = async function(idCredito) {
    if (!esGerenteAutorizadoPapelera()) {
        alert('🔒 Acción bloqueada: solo Gerencia puede editar créditos.');
        return;
    }
    if (procesandoAccionDepuracionAlpha) return;

    const db = getDbDepuracion();
    procesandoAccionDepuracionAlpha = true;

    try {
        const { data: credito, error: errCred } = await db
            .from('creditos')
            .select('*, clientes(nombres, apellidos, cedula, whatsapp), historial_pagos(abono_total)')
            .eq('id', idCredito)
            .single();
        if (errCred || !credito) throw new Error('No se encontró el crédito.');

        const pagosCred = credito.historial_pagos || [];
        if (pagosCred.length > 0) {
            alert(`🔒 Este crédito ya tiene ${pagosCred.length} abono(s) registrado(s).\n\nPor seguridad contable, anula primero esos abonos en la pestaña "💵 Pagos / Abonos Registrados" antes de modificar el capital del préstamo.`);
            return;
        }

        const cli = credito.clientes || {};
        const nombreCompleto = `${cli.nombres || ''} ${cli.apellidos || ''}`.trim().toUpperCase();
        const esDeCobrador = credito.cobrador_id !== null && credito.cobrador_id !== undefined && credito.cobrador_id !== '';
        const idVisible = (esDeCobrador && credito.numero_credito_ruta) ? credito.numero_credito_ruta : credito.id;
        const capitalAnterior = redondearMonedaDep(credito.monto_capital);
        const tasa = parseFloat(credito.tasa_interes || 0);
        const numCuotas = parseInt(credito.num_cuotas) || 1;

        let nombreCobTxt = 'GERENCIA';
        let cobData = null;
        if (esDeCobrador) {
            const { data: pers, error: errPers } = await db
                .from('personal')
                .select('id, nombres, apellidos, usuario, saldo_caja')
                .eq('id', credito.cobrador_id)
                .single();
            if (errPers) throw errPers;
            cobData = pers;
            nombreCobTxt = (`${pers.nombres || ''} ${pers.apellidos || ''}`.trim() || pers.usuario || `COBRADOR #${credito.cobrador_id}`).toUpperCase();
        }

        const entrada = prompt(
            `✏️ EDITAR CAPITAL DEL CRÉDITO #${idVisible} — ${nombreCompleto}\n` +
            `📂 Cartera: ${esDeCobrador ? `COBRADOR ${nombreCobTxt}` : 'GERENCIA'}\n` +
            `💰 Capital actual: $${capitalAnterior.toFixed(2)} (Tasa ${tasa}% • ${numCuotas} cuotas)\n\n` +
            `Escribe el NUEVO capital correcto:`,
            capitalAnterior.toFixed(2)
        );
        if (entrada === null) return;

        const nuevoMonto = redondearMonedaDep(entrada);
        if (isNaN(nuevoMonto) || nuevoMonto <= 0) {
            alert('❌ El nuevo capital debe ser mayor a cero.');
            return;
        }
        if (nuevoMonto === capitalAnterior) {
            alert('ℹ️ El capital ingresado es igual al actual.');
            return;
        }

        const nuevoInteres = redondearMonedaDep(nuevoMonto * (tasa / 100));
        const nuevoTotalPagar = redondearMonedaDep(nuevoMonto + nuevoInteres);
        const nuevaCuota = redondearMonedaDep(nuevoTotalPagar / numCuotas);
        const moraAct = parseFloat(credito.monto_mora || 0);
        const nuevoSaldoPend = redondearMonedaDep(nuevoTotalPagar + moraAct);
        const deltaCaja = redondearMonedaDep(capitalAnterior - nuevoMonto); // positivo devuelve a caja, negativo descuenta de caja

        const cod = await calcularCodigoCreditoDepAlpha(credito, cli);

        if (esDeCobrador) {
            const saldoCajaAnt = redondearMonedaDep(cobData.saldo_caja);
            if (deltaCaja < 0 && saldoCajaAnt < Math.abs(deltaCaja)) {
                alert(`❌ Fondos insuficientes en la caja de ${nombreCobTxt}.\nDisponible: $${saldoCajaAnt.toFixed(2)} • Necesita adicional: $${Math.abs(deltaCaja).toFixed(2)}`);
                return;
            }
            if (!confirm(`Confirmar edición del Crédito #${idVisible}:\n\nCapital: $${capitalAnterior.toFixed(2)} ➡️ $${nuevoMonto.toFixed(2)}\nTotal a pagar: $${nuevoTotalPagar.toFixed(2)} • Cuota: $${nuevaCuota.toFixed(2)}\n\n🔒 Ajustará SOLO la caja de ${nombreCobTxt} (NO toca tu Caja Matriz).`)) return;

            const saldoCajaNuevo = redondearMonedaDep(saldoCajaAnt + deltaCaja);
            const { error: errUpdCob } = await db
                .from('personal')
                .update({ saldo_caja: saldoCajaNuevo })
                .eq('id', credito.cobrador_id);
            if (errUpdCob) throw errUpdCob;

            await db.from('historial_caja_cobradores').insert([{
                cobrador_id: credito.cobrador_id,
                boveda: 'CAPITAL',
                naturaleza: deltaCaja > 0 ? 'INGRESO' : 'EGRESO',
                tipo: 'EDICION_CREDITO',
                metodo_pago: 'EFECTIVO',
                monto: Math.abs(deltaCaja),
                saldo_anterior: saldoCajaAnt,
                saldo_nuevo: saldoCajaNuevo,
                origen_gerencia: null,
                referencia_id: credito.id,
                concepto: `✏️ EDICIÓN CRÉDITO #${idVisible} ($${capitalAnterior.toFixed(2)} → $${nuevoMonto.toFixed(2)}) | ${cod.codigoOficial} | ${nombreCompleto}`,
                realizado_por: 'GERENCIA'
            }]);
        } else {
            const textoCaja = (credito.forma_entrega || '').toLowerCase();
            const idCaja = credito.caja_id || (textoCaja.includes('banco') ? 2 : 1);
            const { data: cajaData, error: errCaja } = await db
                .from('cajas_capital')
                .select('nombre_caja, saldo_actual')
                .eq('id', idCaja)
                .single();
            if (errCaja) throw errCaja;

            const saldoDisp = redondearMonedaDep(cajaData.saldo_actual);
            if (deltaCaja < 0 && saldoDisp < Math.abs(deltaCaja)) {
                alert(`❌ Fondos insuficientes en [${cajaData.nombre_caja}]. Disponible: $${saldoDisp.toFixed(2)}`);
                return;
            }
            if (!confirm(`Confirmar edición del Crédito #${idVisible}:\n\nCapital: $${capitalAnterior.toFixed(2)} ➡️ $${nuevoMonto.toFixed(2)}\nTotal a pagar: $${nuevoTotalPagar.toFixed(2)} • Cuota: $${nuevaCuota.toFixed(2)}\n\n🔒 Ajustará [${cajaData.nombre_caja}].`)) return;

            const nuevoSaldoCaja = redondearMonedaDep(saldoDisp + deltaCaja);
            await db.from('cajas_capital').update({ saldo_actual: nuevoSaldoCaja }).eq('id', idCaja);
            await db.from('historial_capital').insert([{
                caja_id: idCaja,
                credito_id: credito.id,
                monto: deltaCaja,
                concepto: `🟡 EDICIÓN CRÉDITO: ${cod.codigoOficial} - ${nombreCompleto} ($${capitalAnterior.toFixed(2)} → $${nuevoMonto.toFixed(2)})`
            }]);
        }

        const { error: errUpdCred } = await db
            .from('creditos')
            .update({
                monto_capital: nuevoMonto,
                total_interes: nuevoInteres,
                total_pagar: nuevoTotalPagar,
                saldo_pendiente: nuevoSaldoPend,
                valor_cuota: nuevaCuota
            })
            .eq('id', credito.id);
        if (errUpdCred) throw errUpdCred;

        if (cli.whatsapp && typeof window.elegirCanalComunicacionAlpha === 'function') {
            const canalElegido = await window.elegirCanalComunicacionAlpha({
                titulo: `Notificar modificación — ${cod.codigoSMS}`,
                subtitulo: `👤 ${nombreCompleto} • $${capitalAnterior.toFixed(2)} ➡️ $${nuevoMonto.toFixed(2)}`,
                conImagen: false
            });
            if (canalElegido !== 'ninguno' && typeof window.enviarComunicacionAlpha === 'function') {
                const fechaHoraTxt = formatearFechaDepAlpha(new Date(), false);
                const modalidad = (credito.frecuencia_pago || 'Fija').replace(/.*Cobro\s+/i, '').replace(/📅/g, '').trim();
                const msjSMS = `=== SISTEMA ALPHA ===\n${fechaHoraTxt}\n\n🆔 Ref: ${cod.codigoSMS}\n👤 Cliente: ${nombreCompleto}\n\nHola, los datos de tu crédito han sido MODIFICADOS con éxito.\n\n💰 Nuevo Monto: $${nuevoMonto.toFixed(2)}\n💵 Nueva Cuota: $${nuevaCuota.toFixed(2)}\n🔄 Modalidad: ${modalidad}\n📊 Total: $${nuevoTotalPagar.toFixed(2)}\n🔢 Cuotas: ${numCuotas}\n👑 Autorizado: GERENCIA (Administración)\n\n🚫 POR FAVOR, NO RESPONDER A ESTE MENSAJE.`;
                const msjWA = `🏛️ *SISTEMA ALPHA — MODIFICACIÓN DE CONTRATO*\n📅 _${fechaHoraTxt}_\n━━━━━━━━━━━━━━━━━━━━\n🆔 *Ref:* \`${cod.codigoSMS}\`\n👤 *Cliente:* ${nombreCompleto}\n\n✏️ *ACTUALIZACIÓN DE CONDICIONES*\n🔸 *Capital Anterior:* ~$${capitalAnterior.toFixed(2)}~\n✅ *Nuevo Capital:* *$${nuevoMonto.toFixed(2)}*\n💵 *Nueva Cuota:* *$${nuevaCuota.toFixed(2)}*\n📊 *Nuevo Total:* *$${nuevoTotalPagar.toFixed(2)}*\n🔢 *Cuotas:* ${numCuotas}\n👑 *Autorizado por:* GERENCIA (Administración)\n━━━━━━━━━━━━━━━━━━━━\n🚫 _Mensaje automático — Por favor no responder._`;

                await window.enviarComunicacionAlpha({
                    canal: canalElegido,
                    telefono: cli.whatsapp,
                    nombreCliente: nombreCompleto,
                    mensajeSMS: msjSMS,
                    mensajeWA: msjWA,
                    copiaGerenteSMS: true,
                    etiquetaCopiaGerente: `[COPIA EDICIÓN CRÉDITO - ${esDeCobrador ? nombreCobTxt : 'GERENCIA'}]`
                });
            }
        }

        alert(`✅ Crédito #${idVisible} rectificado a $${nuevoMonto.toFixed(2)} (Total: $${nuevoTotalPagar.toFixed(2)}).`);
        refrescarVistasTrasDepuracion();

    } catch (error) {
        console.error('Error al editar crédito:', error);
        alert('❌ Error al editar el crédito: ' + error.message);
    } finally {
        procesandoAccionDepuracionAlpha = false;
    }
};

// =========================================================================
// 🚫 MOTOR 4: ANULAR CRÉDITO ACTIVO Y DEVOLVER CAPITAL A LA CAJA CORRECTA
// =========================================================================
window.anularCreditoDesdeDepuracion = async function(idCredito) {
    if (!esGerenteAutorizadoPapelera()) {
        alert('🔒 Acción bloqueada: solo Gerencia puede anular créditos.');
        return;
    }
    if (procesandoAccionDepuracionAlpha) return;

    const db = getDbDepuracion();
    procesandoAccionDepuracionAlpha = true;

    try {
        const { data: credito, error: errCred } = await db
            .from('creditos')
            .select('*, clientes(nombres, apellidos, cedula, whatsapp), historial_pagos(id, abono_total)')
            .eq('id', idCredito)
            .single();
        if (errCred || !credito) throw new Error('No se encontró el crédito.');

        const pagosCred = credito.historial_pagos || [];
        if (pagosCred.length > 0) {
            alert(`🔒 ANULACIÓN BLOQUEADA POR SEGURIDAD CONTABLE\n\nEste crédito ya tiene ${pagosCred.length} abono(s) registrado(s).\n\nPrimero anula esos abonos en la pestaña "💵 Pagos / Abonos Registrados" para cuadrar las cajas y luego podrás anular el crédito limpiamente.`);
            return;
        }

        const cli = credito.clientes || {};
        const nombreCompleto = `${cli.nombres || ''} ${cli.apellidos || ''}`.trim().toUpperCase();
        const esDeCobrador = credito.cobrador_id !== null && credito.cobrador_id !== undefined && credito.cobrador_id !== '';
        const idVisible = (esDeCobrador && credito.numero_credito_ruta) ? credito.numero_credito_ruta : credito.id;
        const capitalPrestado = redondearMonedaDep(credito.monto_capital);

        let nombreCobTxt = 'GERENCIA';
        let cobData = null;
        if (esDeCobrador) {
            const { data: pers, error: errPers } = await db
                .from('personal')
                .select('id, nombres, apellidos, usuario, saldo_caja')
                .eq('id', credito.cobrador_id)
                .single();
            if (errPers) throw errPers;
            cobData = pers;
            nombreCobTxt = (`${pers.nombres || ''} ${pers.apellidos || ''}`.trim() || pers.usuario || `COBRADOR #${credito.cobrador_id}`).toUpperCase();
        }

        const destinoAviso = esDeCobrador
            ? `la CAJA DEL COBRADOR [${nombreCobTxt}] (NO toca tu Caja Matriz)`
            : `tu CAJA MATRIZ / BANCOS de Gerencia`;

        if (!confirm(`⚠️ ANULAR CRÉDITO #${idVisible} — ${nombreCompleto}\n\nSe devolverán $${capitalPrestado.toFixed(2)} a ${destinoAviso} y el crédito pasará a "Créditos Anulados".\n\n¿Desea continuar?`)) return;

        const cod = await calcularCodigoCreditoDepAlpha(credito, cli);

        if (esDeCobrador) {
            const saldoAnteriorCob = redondearMonedaDep(cobData.saldo_caja);
            const nuevoSaldoCob = redondearMonedaDep(saldoAnteriorCob + capitalPrestado);

            const { error: errUpdCob } = await db
                .from('personal')
                .update({ saldo_caja: nuevoSaldoCob })
                .eq('id', credito.cobrador_id);
            if (errUpdCob) throw errUpdCob;

            await db.from('historial_caja_cobradores').insert([{
                cobrador_id: credito.cobrador_id,
                boveda: 'CAPITAL',
                naturaleza: 'INGRESO',
                tipo: 'ANULACION_CREDITO',
                metodo_pago: 'EFECTIVO',
                monto: capitalPrestado,
                saldo_anterior: saldoAnteriorCob,
                saldo_nuevo: nuevoSaldoCob,
                origen_gerencia: null,
                referencia_id: credito.id,
                concepto: `🟢 REVERSIÓN: Anulación Crédito #${idVisible} - ${cod.codigoOficial} - ${nombreCompleto} (Devolución de capital)`,
                realizado_por: 'GERENCIA'
            }]);
        } else {
            const textoCaja = (credito.forma_entrega || '').toLowerCase();
            const idCajaDestino = credito.caja_id || (textoCaja.includes('banco') ? 2 : 1);
            const { data: cajaData, error: errCaja } = await db
                .from('cajas_capital')
                .select('saldo_actual')
                .eq('id', idCajaDestino)
                .single();
            if (errCaja) throw errCaja;

            const nuevoSaldo = redondearMonedaDep(parseFloat(cajaData.saldo_actual || 0) + capitalPrestado);
            await db.from('cajas_capital').update({ saldo_actual: nuevoSaldo }).eq('id', idCajaDestino);
            await db.from('historial_capital').insert([{
                caja_id: idCajaDestino,
                credito_id: credito.id,
                monto: capitalPrestado,
                concepto: `🟢 REVERSIÓN: Anulación - ${cod.codigoOficial} - ${nombreCompleto} (Devolución de capital)`
            }]);
        }

        const { error: errAnular } = await db
            .from('creditos')
            .update({ estado: 'inactivo' })
            .eq('id', credito.id);
        if (errAnular) throw errAnular;

        if (cli.whatsapp && typeof window.elegirCanalComunicacionAlpha === 'function') {
            const canalElegido = await window.elegirCanalComunicacionAlpha({
                titulo: 'Notificar Anulación de Crédito',
                subtitulo: `👤 ${nombreCompleto} • Monto $${capitalPrestado.toFixed(2)}`,
                conImagen: false
            });

            if (canalElegido !== 'ninguno' && typeof window.enviarComunicacionAlpha === 'function') {
                const modalidad = (credito.frecuencia_pago || 'Fija').replace(/.*Cobro\s+/i, '').replace(/📅/g, '').trim();
                const fechaHoraTxt = formatearFechaDepAlpha(new Date(), false);

                const msjSMS = `=== SISTEMA ALPHA ===\n${fechaHoraTxt}\n\n🆔 Ref: ${cod.codigoOficial}\n👤 Cliente: ${nombreCompleto}\n\nHola, tu crédito ha sido ANULADO con éxito.\n\n💰 Monto devuelto: $${capitalPrestado.toFixed(2)}\n🔄 Modalidad: ${modalidad}\n👑 Autorizado: GERENCIA (Administración)\n\nEste es tu soporte oficial. ¡Gracias!\n🚫 POR FAVOR, NO RESPONDER A ESTE MENSAJE.`;
                const msjWA = `🏛️ *SISTEMA ALPHA — ANULACIÓN DE CRÉDITO*\n📅 _${fechaHoraTxt}_\n━━━━━━━━━━━━━━━━━━━━\n🆔 *Ref:* \`${cod.codigoOficial}\`\n👤 *Cliente:* ${nombreCompleto}\n\n🚫 *COMPROBANTE OFICIAL DE ANULACIÓN*\n💸 *Monto Anulado:* ~$${capitalPrestado.toFixed(2)}~\n🔄 *Modalidad:* ${modalidad}\n✅ *Estado Actual:* *ANULADO / SIN SALDO*\n👑 *Autorizado por:* GERENCIA (Administración)\n━━━━━━━━━━━━━━━━━━━━\n🚫 _Mensaje automático — Por favor no responder._`;

                await window.enviarComunicacionAlpha({
                    canal: canalElegido,
                    telefono: cli.whatsapp,
                    nombreCliente: nombreCompleto,
                    mensajeSMS: msjSMS,
                    mensajeWA: msjWA,
                    copiaGerenteSMS: true,
                    etiquetaCopiaGerente: `[ALERTA ANULACIÓN CRÉDITO - ${esDeCobrador ? nombreCobTxt : 'GERENCIA'}]`
                });
            }
        }

        alert(`✅ Crédito #${idVisible} anulado.\nSe devolvieron $${capitalPrestado.toFixed(2)} a ${destinoAviso}.`);
        refrescarVistasTrasDepuracion();

    } catch (error) {
        console.error('Error al anular crédito:', error);
        alert('❌ Error al anular el crédito: ' + error.message);
    } finally {
        procesandoAccionDepuracionAlpha = false;
    }
};

// =========================================================================
// 📄 VISOR FLOTANTE DE HISTORIAL DE PAGOS (CON FECHAS ALPHA Y CRE LOCAL)
// =========================================================================
async function verHistorialPagosFinalizado(idCredito, nombreCliente, etiquetaCREParam = null, idVisibleParam = null) {
    try {
        const { data: pagos, error } = await getDbDepuracion()
            .from('historial_pagos')
            .select('*')
            .eq('id_credito', idCredito)
            .order('numero_pago', { ascending: true });

        if (error) throw error;

        if (!pagos || pagos.length === 0) {
            alert(`⚠️ No se encontraron pagos registrados para el crédito #${idVisibleParam || idCredito}.`);
            return;
        }

        const idMostrar = idVisibleParam || idCredito;
        let etiquetaCRE = etiquetaCREParam;
        if (!etiquetaCRE) {
            let creCifrado = typeof cifrarNumeroCredito === 'function' ? cifrarNumeroCredito(idMostrar).toUpperCase() : '';
            etiquetaCRE = creCifrado ? `CRE #${idMostrar} [${creCifrado}]` : `CRE #${idMostrar}`;
        }

        let filasHTML = pagos.map(p => `
            <tr style="border-bottom: 1px solid #e2e8f0;">
                <td style="padding: 10px; text-align: center; color: #475569; font-weight: bold;">#${p.numero_pago}</td>
                <td style="padding: 10px; color: #0f172a;">${formatearFechaDepAlpha(p.fecha_pago, false)}</td>
                <td style="padding: 10px; text-align: center;">
                    <span style="background: #e2e8f0; color: #475569; padding: 2px 6px; border-radius: 4px; font-size: 11px; font-weight: bold;">
                        ${(p.forma_pago || 'EFECTIVO').toUpperCase()}
                    </span>
                </td>
                <td style="padding: 10px; text-align: right; color: #166534; font-weight: 900;">$${parseFloat(p.abono_total).toFixed(2)}</td>
            </tr>
        `).join('');

        const totalPagado = pagos.reduce((sum, p) => sum + parseFloat(p.abono_total || 0), 0);
        const modalId = 'modal-historial-pagos-alpha';

        const modalPrevio = document.getElementById(modalId);
        if (modalPrevio) modalPrevio.remove();

        const modalHTML = `
        <div id="${modalId}" style="position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: rgba(15, 23, 42, 0.7); display: flex; justify-content: center; align-items: center; z-index: 9999; padding: 20px; box-sizing: border-box; backdrop-filter: blur(3px);">
            <div style="background: white; border-radius: 12px; width: 100%; max-width: 550px; max-height: 85vh; display: flex; flex-direction: column; box-shadow: 0 25px 50px -12px rgba(0,0,0,0.25);">

                <div style="background: #0f172a; padding: 15px 20px; border-radius: 12px 12px 0 0; display: flex; justify-content: space-between; align-items: center;">
                    <div>
                        <h3 style="margin: 0; color: white; font-size: 16px;">📑 Auditoría de Pagos</h3>
                        <p style="margin: 4px 0 0 0; color: #94a3b8; font-size: 12px; display: flex; align-items: center;">
                            <span style="background: #334155; padding: 2px 6px; border-radius: 4px; color: #e2e8f0; font-weight: bold; margin-right: 6px;">${etiquetaCRE}</span>
                            CRÉDITO #${idMostrar} - ${nombreCliente}
                        </p>
                    </div>
                    <button onclick="document.getElementById('${modalId}').remove()" style="background: #ef4444; color: white; border: none; border-radius: 50%; width: 30px; height: 30px; cursor: pointer; font-weight: bold; display: flex; align-items: center; justify-content: center;">X</button>
                </div>

                <div style="padding: 20px; overflow-y: auto;">
                    <table style="width: 100%; border-collapse: collapse; font-size: 13px;">
                        <thead>
                            <tr style="background: #f8fafc; color: #64748b; text-align: left; border-bottom: 2px solid #e2e8f0;">
                                <th style="padding: 10px; text-align: center;">N°</th>
                                <th style="padding: 10px;">Fecha y Hora</th>
                                <th style="padding: 10px; text-align: center;">Método</th>
                                <th style="padding: 10px; text-align: right;">Monto</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${filasHTML}
                        </tbody>
                    </table>
                </div>

                <div style="padding: 15px 20px; background: #f8fafc; border-top: 2px solid #e2e8f0; border-radius: 0 0 12px 12px; display: flex; justify-content: space-between; align-items: center;">
                    <button onclick="document.getElementById('${modalId}').remove()" style="padding: 8px 16px; border: 1px solid #cbd5e1; background: white; border-radius: 6px; cursor: pointer; font-weight: bold; color: #475569;">Cerrar Vista</button>
                    <div style="text-align: right;">
                        <span style="font-size: 12px; color: #64748b; font-weight: bold;">TOTAL RECAUDADO</span><br>
                        <span style="font-size: 18px; color: #166534; font-weight: 900;">$${totalPagado.toFixed(2)}</span>
                    </div>
                </div>

            </div>
        </div>`;

        document.body.insertAdjacentHTML('beforeend', modalHTML);

    } catch (err) {
        alert("❌ Error crítico al cargar el historial: " + err.message);
    }
}
window.verHistorialPagosFinalizado = verHistorialPagosFinalizado;

// =========================================================================
// 🔍 MOTOR UNIVERSAL DE BÚSQUEDA PARA LA DEPURACIÓN
// =========================================================================
function filtrarPapeleraGlobal() {
    const input = document.getElementById('input-buscador-global-papelera');
    if (!input) return;
    const textoInput = input.value.toLowerCase();
    const tarjetas = document.querySelectorAll('.item-papelera-global');

    tarjetas.forEach(tarjeta => {
        const datosTarjeta = tarjeta.getAttribute('data-busqueda') || '';
        tarjeta.style.display = datosTarjeta.includes(textoInput) ? 'block' : 'none';
    });
}
window.filtrarPapeleraGlobal = filtrarPapeleraGlobal;

// =========================================================================
// ♻️ RESTAURAR / ELIMINAR CLIENTES Y CRÉDITOS (EXCLUSIVO GERENCIA)
// =========================================================================
async function reactivarClienteDesdePapelera(id, nombre) {
    if (!esGerenteAutorizadoPapelera()) {
        alert("🔒 Acción bloqueada: solo Gerencia puede restaurar clientes.");
        return;
    }

    if (confirm(`♻️ ¿Estás seguro de que deseas RESTAURAR al cliente [${nombre}]?\n\nVolverá a aparecer en su cartera con todo su historial intacto.`)) {
        try {
            const { error } = await getDbDepuracion()
                .from('clientes')
                .update({ estado: 'activo' })
                .eq('id', id);

            if (error) throw error;

            alert(`✅ ¡El cliente ${nombre} ha vuelto a la vida con éxito!`);
            cargarPapelera('clientes');
            if (typeof cargarClientes === 'function') cargarClientes();

        } catch (error) {
            alert("❌ Error al restaurar: " + error.message);
        }
    }
}
window.reactivarClienteDesdePapelera = reactivarClienteDesdePapelera;

async function forzarEliminacionCliente(id, nombre) {
    if (!esGerenteAutorizadoPapelera()) {
        alert("🔒 Acción bloqueada: solo Gerencia puede eliminar registros.");
        return;
    }

    let confirmacionNivel1 = confirm(`⚠️ ALERTA CRÍTICA ⚠️\n\nEstás a punto de DESTRUIR permanentemente el registro de [${nombre}].\n\nSi este cliente tiene créditos asociados, causará un descuadre irremediable en tu base de datos.\n\n¿Deseas continuar bajo tu propio riesgo?`);

    if (confirmacionNivel1) {
        let confirmacionNivel2 = prompt(`Escribe la palabra ELIMINAR para confirmar la destrucción de ${nombre}:`);

        if (confirmacionNivel2 === 'ELIMINAR') {
            try {
                const { error } = await getDbDepuracion().from('clientes').delete().eq('id', id);
                if (error) throw error;

                alert(`💥 Registro destruido permanentemente.`);
                cargarPapelera('clientes');

            } catch (error) {
                alert("❌ Fallo en la destrucción: " + error.message);
            }
        } else {
            alert("Operación de destrucción cancelada. La palabra clave no coincide.");
        }
    }
}
window.forzarEliminacionCliente = forzarEliminacionCliente;

async function reactivarCreditoDesdePapelera(idCredito, capital, formaEntrega, nombreCliente) {
    if (!esGerenteAutorizadoPapelera()) {
        alert("🔒 Acción bloqueada: solo Gerencia puede restaurar créditos.");
        return;
    }

    const db = getDbDepuracion();

    try {
        const { data: credito, error: errCred } = await db
            .from('creditos')
            .select('*')
            .eq('id', idCredito)
            .single();

        if (errCred) throw errCred;

        const esDeCobrador = credito.cobrador_id !== null && credito.cobrador_id !== undefined && credito.cobrador_id !== '';
        const idVisible = (esDeCobrador && credito.numero_credito_ruta) ? credito.numero_credito_ruta : idCredito;
        const montoCapital = redondearMonedaDep(credito.monto_capital || capital || 0);

        let nombreCobradorTxt = '';
        let cobData = null;
        if (esDeCobrador) {
            const { data: pers, error: errPers } = await db
                .from('personal')
                .select('id, nombres, apellidos, usuario, saldo_caja')
                .eq('id', credito.cobrador_id)
                .single();
            if (errPers) throw errPers;
            cobData = pers;
            nombreCobradorTxt = (`${pers.nombres || ''} ${pers.apellidos || ''}`.trim() || pers.usuario || `COBRADOR #${credito.cobrador_id}`).toUpperCase();
        }

        const origenCajaAviso = esDeCobrador
            ? `la CAJA DEL COBRADOR [${nombreCobradorTxt}] (NO toca tu Caja Matriz)`
            : `tu CAJA MATRIZ / BANCOS de Gerencia`;

        if (!confirm(`♻️ ¿Deseas RE-ACTIVAR el crédito #${idVisible} de [${nombreCliente}]?\n\nAl hacerlo, se volverá a descontar $${montoCapital.toFixed(2)} de ${origenCajaAviso}.`)) return;

        const { data: cliente, error: errCli } = await db
            .from('clientes')
            .select('nombres, apellidos, cedula, whatsapp')
            .eq('id', credito.cliente_id)
            .single();

        if (errCli) throw errCli;

        const cod = await calcularCodigoCreditoDepAlpha(credito, cliente);
        const nombreLimpio = `${(cliente.nombres || '').toUpperCase()} ${(cliente.apellidos || '').toUpperCase()}`.trim();
        const textoCaja = (formaEntrega || credito.forma_entrega || '').toLowerCase();

        if (esDeCobrador) {
            const saldoAnteriorCob = redondearMonedaDep(cobData.saldo_caja);
            if (saldoAnteriorCob < montoCapital) {
                alert(`❌ Fondos insuficientes en la caja de ${nombreCobradorTxt} para restaurar este crédito.\nSaldo disponible del cobrador: $${saldoAnteriorCob.toFixed(2)}`);
                return;
            }

            const nuevoSaldoCob = redondearMonedaDep(saldoAnteriorCob - montoCapital);
            const { error: errUpdCob } = await db
                .from('personal')
                .update({ saldo_caja: nuevoSaldoCob })
                .eq('id', credito.cobrador_id);
            if (errUpdCob) throw errUpdCob;

            await db.from('historial_caja_cobradores').insert([{
                cobrador_id: credito.cobrador_id,
                boveda: 'CAPITAL',
                naturaleza: 'EGRESO',
                tipo: 'RESTAURACION_CREDITO',
                metodo_pago: 'EFECTIVO',
                monto: montoCapital,
                saldo_anterior: saldoAnteriorCob,
                saldo_nuevo: nuevoSaldoCob,
                origen_gerencia: null,
                referencia_id: credito.id,
                concepto: `🔴 RESTAURACIÓN: Re-activación - ${cod.codigoOficial} - ${nombreLimpio} (Re-desembolso)`,
                realizado_por: 'GERENCIA'
            }]);
        } else {
            let idCaja = credito.caja_id || (textoCaja.includes('banco') ? 2 : 1);

            const { data: caja, error: errCaja } = await db
                .from('cajas_capital')
                .select('saldo_actual')
                .eq('id', idCaja)
                .single();

            if (errCaja) throw errCaja;

            if (parseFloat(caja.saldo_actual) < montoCapital) {
                alert(`❌ Fondos insuficientes en la caja para restaurar este crédito. Saldo disponible: $${caja.saldo_actual}`);
                return;
            }

            const nuevoSaldo = redondearMonedaDep(parseFloat(caja.saldo_actual) - montoCapital);
            await db.from('cajas_capital').update({ saldo_actual: nuevoSaldo }).eq('id', idCaja);

            await db.from('historial_capital').insert([{
                caja_id: idCaja,
                credito_id: credito.id,
                monto: -montoCapital,
                concepto: `🔴 RESTAURACIÓN: Re-activación - ${cod.codigoOficial} - ${nombreLimpio} (Re-desembolso)`
            }]);
        }

        await db.from('creditos').update({ estado: 'activo' }).eq('id', idCredito);

        const capitalStr = montoCapital.toFixed(2);
        const cuotaStr = parseFloat(credito.valor_cuota || 0).toFixed(2);
        const totalStr = parseFloat(credito.total_pagar || 0).toFixed(2);

        const canalElegido = typeof window.elegirCanalComunicacionAlpha === 'function'
            ? await window.elegirCanalComunicacionAlpha({
                titulo: `Crédito Restaurado — ${cod.codigoSMS}`,
                subtitulo: `👤 ${nombreLimpio} • Capital $${capitalStr}`,
                conImagen: false
            })
            : 'sms';

        if (canalElegido !== 'ninguno') {
            if (cliente.whatsapp) {
                const modalidadNombre = (credito.frecuencia_pago || "Fija").replace(/.*Cobro\s+/i, "").replace(/📅/g, "").trim();
                const fechaHoraTxt = formatearFechaDepAlpha(new Date(), false);

                const msjReactivacionSMS = `=== SISTEMA ALPHA ===\n${fechaHoraTxt}\n\n🆔 Ref: ${cod.codigoSMS}\n👤 Cliente: ${nombreLimpio}\n\nHola, te informamos que tu credito ha sido RESTAURADO exitosamente y se encuentra ACTIVO en nuestro sistema.\n\n💰 Monto: $${capitalStr}\n💵 Cuota: $${cuotaStr}\n🔄 Modalidad: ${modalidadNombre}\n📊 Total: $${totalStr}\n🔢 Cuotas: ${credito.num_cuotas}\n\nEste es tu soporte oficial. ¡Gracias!\n🚫 POR FAVOR, NO RESPONDER A ESTE MENSAJE.`;
                const msjReactivacionWA = `🏛️ *SISTEMA ALPHA — CRÉDITO RESTAURADO*\n📅 _${fechaHoraTxt}_\n━━━━━━━━━━━━━━━━━━━━\n🆔 *Ref:* \`${cod.codigoSMS}\`\n👤 *Cliente:* ${nombreLimpio}\n\n♻️ *REACTIVACIÓN OFICIAL DE CONTRATO*\nEstimado cliente, le informamos que su crédito ha sido *RESTAURADO* exitosamente y vuelve a encontrarse *ACTIVO* bajo sus condiciones oficiales:\n\n💰 *Capital:* *$${capitalStr}*\n💵 *Valor de Cuota:* *$${cuotaStr}*\n🔄 *Modalidad:* ${modalidadNombre}\n📊 *Total Contrato:* *$${totalStr}*\n🔢 *N° de Cuotas:* ${credito.num_cuotas}\n━━━━━━━━━━━━━━━━━━━━\n📌 _Este es su respaldo oficial de reactivación._\n🙏 ¡Gracias por su confianza!\n\n🚫 _Mensaje automático — Por favor no responder._`;

                if (typeof window.enviarComunicacionAlpha === 'function') {
                    await window.enviarComunicacionAlpha({
                        canal: canalElegido,
                        telefono: cliente.whatsapp,
                        nombreCliente: nombreLimpio,
                        mensajeSMS: msjReactivacionSMS,
                        mensajeWA: msjReactivacionWA,
                        copiaGerenteSMS: true,
                        etiquetaCopiaGerente: '[ALERTA DE RESTAURACIÓN DE CRÉDITO]'
                    });
                } else if (typeof enviarSMSAutomatico === 'function') {
                    await enviarSMSAutomatico(cliente.whatsapp, msjReactivacionSMS);
                }
            } else {
                alert(`✅ Crédito ${cod.codigoOficial} reactivado.\n\n⚠️ No se envió notificación porque este cliente no tiene teléfono registrado.`);
            }
        } else if (typeof window.mostrarToastAlpha === 'function') {
            window.mostrarToastAlpha(`✅ Crédito ${cod.codigoOficial} reactivado en cartera activa.`, 'ok');
        } else {
            alert("✅ Crédito reactivado exitosamente. Volvió a la cartera activa.");
        }

        refrescarVistasTrasDepuracion();

    } catch (error) {
        console.error("Error al restaurar crédito:", error);
        alert("❌ Error al restaurar crédito: " + error.message);
    }
}
window.reactivarCreditoDesdePapelera = reactivarCreditoDesdePapelera;

async function forzarEliminacionCredito(idCredito, idVisibleParam = null) {
    if (!esGerenteAutorizadoPapelera()) {
        alert("🔒 Acción bloqueada: solo Gerencia puede destruir registros.");
        return;
    }

    const idMostrar = idVisibleParam || idCredito;
    if (!confirm(`⚠️ ALERTA DE AUDITORÍA ⚠️\n\n¿Estás seguro de destruir el registro histórico del crédito #${idMostrar}?\n\nEsta acción borrará el comprobante anulado de la base de datos permanentemente.`)) return;

    let token = prompt("🔒 Ingrese la palabra ELIMINAR para purgar el registro:");
    if (token !== 'ELIMINAR') {
        alert("Operación cancelada.");
        return;
    }

    try {
        await getDbDepuracion().from('creditos').delete().eq('id', idCredito);
        alert("💥 Registro de auditoría eliminado para siempre.");
        cargarPapelera('creditos');
    } catch (error) {
        alert("❌ Error al eliminar registro: " + error.message);
    }
}
window.forzarEliminacionCredito = forzarEliminacionCredito;