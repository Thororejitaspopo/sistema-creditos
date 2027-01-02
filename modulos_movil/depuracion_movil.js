// =========================================================================
// 🗑️ CENTRO DE DEPURACIÓN Y RESTAURACIÓN (MÓVIL V9 — AISLADO POR GAVETA)
// Archivo: modulos_movil/depuracion_movil.js
// =========================================================================

window.carteraActivaDepuracionMovil = 'gerencia';
window.categoriaActivaDepuracionMovil = 'creditos';
window.mapCobradoresDepuracionMovil = {};
window.listaCobradoresDepuracionMovil = [];

function obtenerRolDepuracionMovil() {
    try {
        const s = window.sesionAlpha || JSON.parse(sessionStorage.getItem('alpha_sesion_activa') || 'null');
        const rol = String(s?.rol || 'gerente').trim().toLowerCase();
        if (rol === 'cobrador') return 'cobrador';
        if (rol === 'supervisor') return 'supervisor';
        return 'gerente';
    } catch (e) {
        return 'gerente';
    }
}

function escHtmlDepMovil(txt) {
    return String(txt ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

function esRegistroDeCobradorDepMovil(cobradorId) {
    return cobradorId !== null && cobradorId !== undefined && cobradorId !== '';
}

function perteneceACarteraDepMovil(cobradorId) {
    const modo = window.carteraActivaDepuracionMovil || 'gerencia';
    const esCob = esRegistroDeCobradorDepMovil(cobradorId);
    if (modo === 'gerencia') return !esCob;
    if (modo === 'rutas') return esCob;
    if (modo === 'todos') return true;
    if (modo.startsWith('cob_')) {
        return esCob && String(cobradorId) === modo.replace('cob_', '');
    }
    return !esCob;
}

function badgeDuenoDepMovil(cobradorId) {
    if (!esRegistroDeCobradorDepMovil(cobradorId)) {
        return `<span style="background:#f1f5f9; color:#334155; border:1px solid #cbd5e1; font-size:10px; padding:2px 6px; border-radius:4px; font-weight:800;">👑 GERENCIA</span>`;
    }
    const nom = window.mapCobradoresDepuracionMovil?.[cobradorId] || `COBRADOR #${cobradorId}`;
    return `<span style="background:#fef3c7; color:#92400e; border:1px solid #fde68a; font-size:10px; padding:2px 6px; border-radius:4px; font-weight:900;">🏍️ ${escHtmlDepMovil(nom)}</span>`;
}

async function enviarSMSDepuracionMovil(numero, mensaje) {
    if (typeof invocarSMSDesdeMovil === 'function') {
        return await invocarSMSDesdeMovil(numero, mensaje);
    }
    try {
        const numLimpio = String(numero).replace(/\D/g, '');
        const url = `https://trigger.macrodroid.com/554f217c-000a-4581-896c-551d96459fb2/sms_credito?numero=${numLimpio}&mensaje=${encodeURIComponent(mensaje)}`;
        await fetch(url, { method: 'GET', mode: 'no-cors' });
        return true;
    } catch (e) {
        console.error('Error SMS Depuración Móvil:', e);
        return false;
    }
}

async function asegurarCobradoresDepuracionMovil() {
    const supa = window.supabaseClient;
    if (!supa) return [];
    try {
        const { data } = await supa
            .from('personal')
            .select('id, nombres, apellidos, usuario, estado')
            .eq('rol', 'cobrador')
            .order('nombres', { ascending: true });

        const lista = data || [];
        const mapa = {};
        lista.forEach(p => {
            const nom = `${p.nombres || ''} ${p.apellidos || ''}`.trim() || p.usuario || `COBRADOR #${p.id}`;
            mapa[p.id] = nom.toUpperCase();
        });
        window.listaCobradoresDepuracionMovil = lista;
        window.mapCobradoresDepuracionMovil = mapa;
        return lista;
    } catch (e) {
        console.warn('No se pudieron cargar cobradores en Depuración Móvil:', e);
        return [];
    }
}

// =========================================================================
// 🧩 AUTO-INYECCIÓN DE BOTÓN "EDITAR / ANULAR ACTIVOS" + SELECTOR GAVETA
// =========================================================================
function inyectarControlesDepuracionMovil(conteos = null) {
    const contenedor = document.getElementById('contenedor-papelera-movil');
    if (!contenedor || !contenedor.parentNode) return;

    // 1. Inyectar botón rojo "Editar / Anular Activos" si no existe en movil.html
    if (!document.getElementById('btn-tab-activos-depuracion-movil')) {
        const btnActivos = document.createElement('button');
        btnActivos.id = 'btn-tab-activos-depuracion-movil';
        btnActivos.className = 'btn-tab-papelera-movil';
        btnActivos.dataset.cat = 'activos';
        btnActivos.type = 'button';
        btnActivos.onclick = () => window.cargarPapeleraMovil('activos');
        btnActivos.style.cssText = 'width:100%; margin:0 0 12px 0; padding:12px 14px; background:linear-gradient(135deg,#dc2626,#991b1b); color:#ffffff; border:none; border-radius:10px; font-weight:900; font-size:13px; cursor:pointer; box-shadow:0 3px 8px rgba(220,38,38,0.28); display:flex; align-items:center; justify-content:center; gap:8px; transition:0.2s;';
        btnActivos.innerHTML = '🛠️ Editar / Anular Activos';

        const barraExistente = document.getElementById('barra-filtro-cartera-depuracion-movil');
        contenedor.parentNode.insertBefore(btnActivos, barraExistente || contenedor);
    }

    // 2. Inyectar o actualizar barra selectora de Cartera / Gaveta
    let barra = document.getElementById('barra-filtro-cartera-depuracion-movil');
    if (!barra) {
        barra = document.createElement('div');
        barra.id = 'barra-filtro-cartera-depuracion-movil';
        barra.style.cssText = 'background:#ffffff; border:1px solid #cbd5e1; border-left:5px solid #dc2626; border-radius:10px; padding:11px 12px; margin-bottom:12px; box-shadow:0 2px 6px rgba(15,23,42,0.05);';
        contenedor.parentNode.insertBefore(barra, contenedor);
    }

    const listaCobs = window.listaCobradoresDepuracionMovil || [];
    const mapCobs = window.mapCobradoresDepuracionMovil || {};
    const cGer = conteos ? ` (${conteos.gerencia})` : '';
    const cRut = conteos ? ` (${conteos.rutas})` : '';
    const cTod = conteos ? ` (${conteos.todos})` : '';

    const opcionesCobs = listaCobs.map(p => {
        const cnt = conteos ? ` (${conteos.porCobrador[p.id] || 0})` : '';
        const tagInact = p.estado === 'inactivo' ? ' [INACTIVO]' : '';
        return `<option value="cob_${p.id}">🏍️ ${escHtmlDepMovil(mapCobs[p.id])}${tagInact}${cnt}</option>`;
    }).join('');

    barra.innerHTML = `
        <div style="font-size:10px; font-weight:900; color:#0f172a; text-transform:uppercase; margin-bottom:6px; letter-spacing:0.3px;">
            📂 Cartera / Gaveta:
        </div>
        <select id="select-cartera-depuracion-movil" onchange="cambiarCarteraDepuracionMovil(this.value)" style="width:100%; padding:10px 12px; border:1px solid #94a3b8; border-radius:8px; font-size:13px; font-weight:800; color:#0f172a; background:#f8fafc; box-sizing:border-box;">
            <option value="gerencia">👑 Solo Gerencia — Cartera Privada${cGer}</option>
            <option value="rutas">🏍️ Solo Rutas de Cobradores${cRut}</option>
            <option value="todos">🌐 Empresa Completa — Todos${cTod}</option>
            ${opcionesCobs ? `<optgroup label="— Filtrar por Cobrador Específico —">${opcionesCobs}</optgroup>` : ''}
        </select>
        <div style="font-size:10px; color:#64748b; font-weight:700; margin-top:7px; line-height:1.35;">
            🔒 Ediciones, anulaciones y restauraciones de cobradores ajustan la caja del cobrador (nunca Caja Matriz).
        </div>
    `;

    const sel = document.getElementById('select-cartera-depuracion-movil');
    if (sel) {
        const existe = Array.from(sel.options).some(o => o.value === window.carteraActivaDepuracionMovil);
        if (!existe) window.carteraActivaDepuracionMovil = 'gerencia';
        sel.value = window.carteraActivaDepuracionMovil;
    }

    // Actualizar resaltado de pestañas
    document.querySelectorAll('.btn-tab-papelera-movil').forEach(btn => {
        const esActiva = btn.dataset.cat === window.categoriaActivaDepuracionMovil;
        btn.style.opacity = esActiva ? '1' : '0.62';
        btn.style.transform = esActiva ? 'scale(1.02)' : 'scale(1)';
    });
}

function calcularConteosGavetaDepMovil(items, getCobradorId) {
    const res = { gerencia: 0, rutas: 0, todos: (items || []).length, porCobrador: {} };
    (items || []).forEach(it => {
        const cid = getCobradorId(it);
        if (esRegistroDeCobradorDepMovil(cid)) {
            res.rutas++;
            res.porCobrador[cid] = (res.porCobrador[cid] || 0) + 1;
        } else {
            res.gerencia++;
        }
    });
    return res;
}

window.cambiarCarteraDepuracionMovil = function(valor) {
    window.carteraActivaDepuracionMovil = valor || 'gerencia';
    window.cargarPapeleraMovil(window.categoriaActivaDepuracionMovil || 'creditos');
};

// Auto-observador para mostrar el botón rojo y selector en cuanto abras Depuración en móvil
function iniciarObservadorDepuracionMovil() {
    if (window.__obsDepuracionMovilActivo) return;
    window.__obsDepuracionMovilActivo = true;

    const revisar = () => {
        const cont = document.getElementById('contenedor-papelera-movil');
        const yaExiste = document.getElementById('barra-filtro-cartera-depuracion-movil');
        if (cont && !yaExiste && obtenerRolDepuracionMovil() === 'gerente') {
            inyectarControlesDepuracionMovil(null);
            asegurarCobradoresDepuracionMovil().then(() => {
                if (document.getElementById('contenedor-papelera-movil')) {
                    inyectarControlesDepuracionMovil(null);
                }
            });
        }
    };

    const obs = new MutationObserver(revisar);
    obs.observe(document.body, { childList: true, subtree: true });
    setTimeout(revisar, 400);
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', iniciarObservadorDepuracionMovil);
} else {
    iniciarObservadorDepuracionMovil();
}

// =========================================================================
// 🗂️ MOTOR PRINCIPAL DE CARGA POR PESTAÑA Y CARTERA
// =========================================================================
window.cargarPapeleraMovil = async function(categoria) {
    const contenedor = document.getElementById('contenedor-papelera-movil');
    if (!contenedor) return;

    if (obtenerRolDepuracionMovil() !== 'gerente') {
        contenedor.innerHTML = `<div style="background:#fef2f2; border:1px solid #fca5a5; border-radius:10px; padding:18px; text-align:center; color:#b91c1c; font-weight:800; font-size:13px;">🔒 Acceso restringido: El Centro de Depuración y Restauración es exclusivo de Gerencia.</div>`;
        return;
    }

    window.categoriaActivaDepuracionMovil = categoria || window.categoriaActivaDepuracionMovil || 'creditos';

    const buscadorGlobal = document.getElementById('input-buscador-global-papelera-movil');
    if (buscadorGlobal) buscadorGlobal.value = '';

    await asegurarCobradoresDepuracionMovil();
    inyectarControlesDepuracionMovil(null);

    const supa = window.supabaseClient;
    if (!supa) {
        contenedor.innerHTML = '<p style="color:#ef4444; text-align:center;">❌ Base de datos no conectada.</p>';
        return;
    }

    const formatearFechaAlpha = (fechaISO) => {
        if (!fechaISO) return 'N/A';
        const f = new Date(fechaISO);
        if (isNaN(f.getTime())) return 'Fecha inválida';
        const dias = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
        const meses = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
        let hora = f.getHours();
        const ampm = hora >= 12 ? 'pm' : 'am';
        hora = hora % 12 || 12;
        const min = f.getMinutes().toString().padStart(2, '0');
        return `${dias[f.getDay()]} ${f.getDate()}/${meses[f.getMonth()]}/${f.getFullYear()} | h ${hora}:${min} ${ampm}`;
    };

    // Helper para mapear número de crédito aislado por gaveta
    const obtenerMapaNumCredito = async () => {
        const { data: todos } = await supa.from('creditos').select('id, cliente_id, cobrador_id').order('id', { ascending: true });
        const mapaNum = {};
        if (todos) {
            const conteos = {};
            todos.forEach(c => {
                const clave = `${c.cobrador_id || 'G'}_${c.cliente_id}`;
                conteos[clave] = (conteos[clave] || 0) + 1;
                mapaNum[c.id] = conteos[clave];
            });
        }
        return mapaNum;
    };

    // =====================================================================
    // SECCIÓN A: CLIENTES ARCHIVADOS
    // =====================================================================
    if (categoria === 'clientes') {
        contenedor.innerHTML = '<p style="color:#64748b; font-size:13px; text-align:center;">⏳ Buscando clientes en el archivo...</p>';
        try {
            const { data: archivadosTodos, error } = await supa
                .from('clientes')
                .select('*')
                .eq('estado', 'inactivo')
                .order('id', { ascending: false });

            if (error) throw error;
            const todosArr = archivadosTodos || [];
            inyectarControlesDepuracionMovil(calcularConteosGavetaDepMovil(todosArr, c => c.cobrador_id));

            const archivados = todosArr.filter(c => perteneceACarteraDepMovil(c.cobrador_id));
            if (archivados.length === 0) {
                contenedor.innerHTML = `<div style="text-align:center; padding:20px; color:#10b981; font-weight:bold;">✨ No hay clientes archivados en esta cartera.</div>`;
                return;
            }

            contenedor.innerHTML = archivados.map(c => {
                const nombreCompleto = `${c.nombres || ''} ${c.apellidos || ''}`.trim().toUpperCase();
                const nomEsc = nombreCompleto.replace(/'/g, "\\'");
                const idVis = (esRegistroDeCobradorDepMovil(c.cobrador_id) && c.numero_cliente_ruta) ? c.numero_cliente_ruta : c.id;
                const textoBusqueda = `${nombreCompleto} ${c.cedula || ''} ${idVis} ${c.id}`.toLowerCase();

                return `
                <div class="item-papelera-global-movil" data-busqueda="${escHtmlDepMovil(textoBusqueda)}" style="background:#fff; border:1px solid #e2e8f0; border-left:5px solid #64748b; border-radius:10px; padding:14px; margin-bottom:12px; box-shadow:0 2px 5px rgba(0,0,0,0.05);">
                    <div style="display:flex; justify-content:space-between; align-items:start; gap:8px;">
                        <div>
                            <div style="display:flex; gap:6px; align-items:center; flex-wrap:wrap;">
                                <span style="background:#f1f5f9; color:#475569; font-size:10px; padding:3px 6px; border-radius:4px; font-weight:bold;">ID CLI: ${idVis}</span>
                                ${badgeDuenoDepMovil(c.cobrador_id)}
                            </div>
                            <h3 style="margin:6px 0 4px 0; font-size:14px; color:#1e293b;">${escHtmlDepMovil(nombreCompleto)}</h3>
                            <p style="margin:0; font-size:12px; color:#64748b;">🆔 Cédula: ${escHtmlDepMovil(c.cedula || 'N/A')}</p>
                        </div>
                        <span style="font-size:20px;">👥</span>
                    </div>
                    <div style="margin-top:12px; display:flex; gap:8px; border-top:1px dashed #cbd5e1; padding-top:10px;">
                        <button onclick="reactivarClienteDesdePapeleraMovil(${c.id}, '${nomEsc}')" style="flex:1; padding:10px; background:#10b981; color:white; border:none; border-radius:6px; font-weight:bold; font-size:12px;">♻️ Restaurar</button>
                        <button onclick="forzarEliminacionClienteMovil(${c.id}, '${nomEsc}')" style="padding:10px 14px; background:#ef4444; color:white; border:none; border-radius:6px;">💥</button>
                    </div>
                </div>`;
            }).join('');
        } catch (e) { contenedor.innerHTML = `<p style="color:#ef4444; text-align:center;">❌ Error: ${escHtmlDepMovil(e.message)}</p>`; }
    }

    // =====================================================================
    // SECCIÓN B: CRÉDITOS ANULADOS
    // =====================================================================
    else if (categoria === 'creditos') {
        contenedor.innerHTML = '<p style="color:#64748b; font-size:13px; text-align:center;">⏳ Abriendo bóveda de créditos anulados...</p>';
        try {
            const { data: anuladosTodos, error } = await supa
                .from('creditos')
                .select(`id, cobrador_id, numero_credito_ruta, monto_capital, tasa_interes, total_pagar, valor_cuota, num_cuotas, frecuencia_pago, forma_entrega, fecha_emision, cliente_id, clientes!inner(nombres, apellidos, cedula)`)
                .eq('estado', 'inactivo')
                .order('id', { ascending: false });

            if (error) throw error;
            const todosArr = anuladosTodos || [];
            inyectarControlesDepuracionMovil(calcularConteosGavetaDepMovil(todosArr, c => c.cobrador_id));

            const anulados = todosArr.filter(c => perteneceACarteraDepMovil(c.cobrador_id));
            if (anulados.length === 0) {
                contenedor.innerHTML = `<div style="text-align:center; padding:20px; color:#0284c7; font-weight:bold;">✨ No hay créditos anulados en esta cartera.</div>`;
                return;
            }

            const mapaNum = await obtenerMapaNumCredito();

            contenedor.innerHTML = anulados.map(cre => {
                const cli = cre.clientes || {};
                const nombreCliente = `${cli.nombres || ''} ${cli.apellidos || ''}`.trim().toUpperCase();
                const nomEsc = nombreCliente.replace(/'/g, "\\'");
                const refFinal = `REF: ${(cli.nombres || 'X').trim().charAt(0).toUpperCase()}${(cli.apellidos || 'X').trim().charAt(0).toUpperCase()}-${(cli.cedula || '0000').trim().slice(-4)}`;
                const numCre = mapaNum[cre.id] || '?';
                const creCif = typeof cifrarNumeroCreditoMovil === 'function' ? cifrarNumeroCreditoMovil(numCre).toUpperCase() : '?';
                const etiquetaCRE = `CRE #${numCre} [${creCif}]`;
                const idVis = (esRegistroDeCobradorDepMovil(cre.cobrador_id) && cre.numero_credito_ruta) ? cre.numero_credito_ruta : cre.id;

                const capital = parseFloat(cre.monto_capital) || 0;
                const total = parseFloat(cre.total_pagar) || 0;
                const interes = cre.tasa_interes || 0;
                const cuota = parseFloat(cre.valor_cuota) || 0;
                const textoBusqueda = `${nombreCliente} ${cli.cedula || ''} ${refFinal} ${idVis} ${cre.id} ${capital}`.toLowerCase();

                return `
                <div class="item-papelera-global-movil" data-busqueda="${escHtmlDepMovil(textoBusqueda)}" style="background:#fff; border:1px solid #cbd5e1; border-left:5px solid #ef4444; border-radius:10px; padding:14px; margin-bottom:12px; box-shadow:0 3px 6px rgba(0,0,0,0.06);">
                    <div style="display:flex; gap:5px; align-items:center; flex-wrap:wrap; border-bottom:1px solid #e2e8f0; padding-bottom:8px; margin-bottom:8px;">
                        <span style="background:#f1f5f9; color:#334155; font-size:10px; padding:3px 6px; border-radius:5px; font-weight:900;">${refFinal}</span>
                        <span style="background:#fee2e2; color:#b91c1c; font-size:10px; padding:3px 6px; border-radius:5px; font-weight:900;">CRÉDITO #${idVis}</span>
                        <span style="background:#fef08a; color:#854d0e; font-size:10px; padding:3px 6px; border-radius:5px; font-weight:900;">${etiquetaCRE}</span>
                        <span style="background:#fef2f2; color:#ef4444; font-size:10px; padding:3px 6px; border-radius:5px; font-weight:900; border:1px dashed #ef4444;">🚫 ANULADO</span>
                        ${badgeDuenoDepMovil(cre.cobrador_id)}
                    </div>

                    <h3 style="margin:0 0 3px 0; font-size:15px; color:#0f172a; font-weight:900;">👤 ${escHtmlDepMovil(nombreCliente)}</h3>
                    <p style="margin:0 0 8px 0; font-size:11px; color:#64748b;">🆔 Cédula: ${escHtmlDepMovil(cli.cedula || 'N/A')}</p>

                    <div style="background:#f8fafc; padding:10px; border-radius:8px; border:1px dashed #94a3b8; margin-bottom:10px; font-size:12px;">
                        <div style="display:grid; grid-template-columns:1fr 1fr; gap:6px; margin-bottom:6px;">
                            <div>Capital: <b>$${capital.toFixed(2)}</b></div>
                            <div>Interés: <b>${interes}%</b></div>
                            <div>Cuota: <b>$${cuota.toFixed(2)}</b></div>
                            <div style="color:#b91c1c; font-weight:900;">💰 Total: $${total.toFixed(2)}</div>
                        </div>
                        <div style="border-top:1px solid #e2e8f0; padding-top:6px; font-size:11px; color:#475569;">
                            <div>🔄 ${escHtmlDepMovil(cre.frecuencia_pago || 'No especificada')}</div>
                            <div style="margin-top:2px;">🔢 N° de Cuotas: <b>${cre.num_cuotas || '0'}</b></div>
                        </div>
                    </div>

                    <div style="background:#fef2f2; padding:8px 10px; border-radius:6px; border-left:3px solid #ef4444; margin-bottom:12px; font-size:11px; color:#7f1d1d;">
                        🗓️ Emisión original: <b>${formatearFechaAlpha(cre.fecha_emision)}</b>
                    </div>

                    <div style="display:flex; gap:8px;">
                        <button onclick="reactivarCreditoDesdePapeleraMovil(${cre.id}, ${capital}, '${(cre.forma_entrega || '').replace(/'/g, "\\'")}', '${nomEsc}')" style="flex:1; padding:10px; background:#0284c7; color:white; border:none; border-radius:6px; font-weight:bold; font-size:12px;">♻️ Restaurar Crédito</button>
                        <button onclick="forzarEliminacionCreditoMovil(${cre.id})" style="padding:10px 14px; background:#ef4444; color:white; border:none; border-radius:6px;">💥</button>
                    </div>
                </div>`;
            }).join('');
        } catch (e) { contenedor.innerHTML = `<p style="color:#ef4444; text-align:center;">❌ Error: ${escHtmlDepMovil(e.message)}</p>`; }
    }

    // =====================================================================
    // SECCIÓN C: BÓVEDA DE PAGOS ELIMINADOS
    // =====================================================================
    else if (categoria === 'pagos_eliminados') {
        contenedor.innerHTML = '<p style="color:#64748b; font-size:13px; text-align:center;">⏳ Abriendo bóveda de pagos...</p>';
        try {
            const { data: pagosTodos, error } = await supa
                .from('auditoria_pagos_eliminados')
                .select('*')
                .order('fecha_eliminacion', { ascending: false });

            if (error) throw error;
            const todosArr = pagosTodos || [];

            const idsCred = [...new Set(todosArr.map(p => p.id_credito).filter(Boolean))];
            const dicCred = {};
            if (idsCred.length > 0) {
                const { data: cData } = await supa
                    .from('creditos')
                    .select('id, cobrador_id, numero_credito_ruta, clientes(nombres, apellidos, cedula)')
                    .in('id', idsCred);
                (cData || []).forEach(c => { dicCred[c.id] = c; });
            }

            const getCobPago = (p) => esRegistroDeCobradorDepMovil(p.cobrador_id) ? p.cobrador_id : (dicCred[p.id_credito]?.cobrador_id ?? null);
            inyectarControlesDepuracionMovil(calcularConteosGavetaDepMovil(todosArr, getCobPago));

            const pagosBorrados = todosArr.filter(p => perteneceACarteraDepMovil(getCobPago(p)));
            if (pagosBorrados.length === 0) {
                contenedor.innerHTML = `<div style="text-align:center; padding:20px; color:#f59e0b; font-weight:bold;">✨ La bóveda está limpia en esta cartera. No hay abonos anulados.</div>`;
                return;
            }

            contenedor.innerHTML = pagosBorrados.map(pago => {
                const credInfo = dicCred[pago.id_credito] || {};
                const cli = credInfo.clientes || {};
                const cobId = getCobPago(pago);
                const nombreCliente = cli.nombres ? `${cli.nombres} ${cli.apellidos || ''}`.trim().toUpperCase() : 'CLIENTE DESCONOCIDO';
                const refFinal = `REF: ${(cli.nombres || 'X').trim().charAt(0).toUpperCase()}${(cli.apellidos || 'X').trim().charAt(0).toUpperCase()}-${(cli.cedula || '0000').trim().slice(-4)}`;
                const metodo = pago.forma_pago ? pago.forma_pago.toUpperCase() : 'EFECTIVO';
                const creCif = pago.codigo_cre || 'CRE #?';
                const textoBusqueda = `${nombreCliente} ${cli.cedula || ''} ${refFinal} ${pago.id_credito} ${creCif} ${metodo}`.toLowerCase();

                return `
                <div class="item-papelera-global-movil" data-busqueda="${escHtmlDepMovil(textoBusqueda)}" style="background:#fff; border:1px solid #cbd5e1; border-left:5px solid #f59e0b; border-radius:10px; padding:14px; margin-bottom:12px;">
                    <div style="display:flex; gap:5px; flex-wrap:wrap; margin-bottom:8px;">
                        <span style="background:#f1f5f9; color:#334155; font-size:10px; padding:3px 6px; border-radius:5px; font-weight:900;">${refFinal}</span>
                        <span style="background:#e0f2fe; color:#0369a1; font-size:10px; padding:3px 6px; border-radius:5px; font-weight:900;">${escHtmlDepMovil(creCif)}</span>
                        <span style="background:#fee2e2; color:#b91c1c; font-size:10px; padding:3px 6px; border-radius:5px; font-weight:900;">PAGO #${pago.numero_pago}</span>
                        <span style="background:#dcfce7; color:#15803d; font-size:10px; padding:3px 6px; border-radius:5px; font-weight:900;">${escHtmlDepMovil(metodo)}</span>
                        ${badgeDuenoDepMovil(cobId)}
                    </div>
                    <h3 style="margin:0 0 4px 0; font-size:14px; color:#0f172a; font-weight:900;">👤 ${escHtmlDepMovil(nombreCliente)}</h3>
                    <div style="font-size:11px; color:#64748b; margin-bottom:8px;">📅 Pago original: <b>${pago.fecha_pago_original ? formatearFechaAlpha(pago.fecha_pago_original) : 'N/A'}</b></div>
                    <div style="background:#f8fafc; padding:10px; border-radius:8px; border:1px dashed #94a3b8; display:flex; justify-content:space-between; align-items:center;">
                        <div>
                            <div style="font-size:10px; color:#475569; font-weight:bold;">Monto Reversado</div>
                            <div style="font-size:20px; color:#ef4444; font-weight:900;">$${parseFloat(pago.abono_total || 0).toFixed(2)}</div>
                        </div>
                        <div style="text-align:right; font-size:10px; color:#64748b;">
                            <div>🗑️ ${formatearFechaAlpha(pago.fecha_eliminacion)}</div>
                            <div style="margin-top:4px; background:#e2e8f0; color:#334155; padding:2px 6px; border-radius:4px; display:inline-block; font-weight:bold;">📝 ${escHtmlDepMovil(pago.motivo_eliminacion || 'Auditoría')}</div>
                        </div>
                    </div>
                </div>`;
            }).join('');
        } catch (e) { contenedor.innerHTML = `<p style="color:#ef4444; text-align:center;">❌ Error: ${escHtmlDepMovil(e.message)}</p>`; }
    }

    // =====================================================================
    // SECCIÓN D: CRÉDITOS FINALIZADOS (PAGADOS)
    // =====================================================================
    else if (categoria === 'finalizados') {
        contenedor.innerHTML = '<p style="color:#64748b; font-size:13px; text-align:center;">⏳ Abriendo bóveda histórica...</p>';
        try {
            const { data: finalizadosTodos, error } = await supa
                .from('creditos')
                .select(`id, cobrador_id, numero_credito_ruta, monto_capital, total_pagar, monto_mora, fecha_emision, frecuencia_pago, num_cuotas, valor_cuota, cliente_id, clientes!inner(nombres, apellidos, cedula)`)
                .eq('estado', 'finalizado');

            if (error) throw error;
            const todosArr = finalizadosTodos || [];
            inyectarControlesDepuracionMovil(calcularConteosGavetaDepMovil(todosArr, c => c.cobrador_id));

            const finalizados = todosArr.filter(c => perteneceACarteraDepMovil(c.cobrador_id));
            if (finalizados.length === 0) {
                contenedor.innerHTML = `<div style="text-align:center; padding:20px; color:#8b5cf6; font-weight:bold;">✨ Aún no hay créditos finalizados en esta cartera.</div>`;
                return;
            }

            const mapaNum = await obtenerMapaNumCredito();
            const idsCred = finalizados.map(c => c.id);
            const ultimosPagos = {};
            const { data: pagos } = await supa.from('historial_pagos').select('id_credito, fecha_pago').in('id_credito', idsCred).order('fecha_pago', { ascending: false });
            (pagos || []).forEach(p => { if (!ultimosPagos[p.id_credito]) ultimosPagos[p.id_credito] = p.fecha_pago; });

            finalizados.sort((a, b) => (ultimosPagos[b.id] ? new Date(ultimosPagos[b.id]).getTime() : 0) - (ultimosPagos[a.id] ? new Date(ultimosPagos[a.id]).getTime() : 0));

            contenedor.innerHTML = finalizados.map(cre => {
                const cli = cre.clientes || {};
                const nombreCliente = `${cli.nombres || ''} ${cli.apellidos || ''}`.trim().toUpperCase();
                const nomEsc = nombreCliente.replace(/'/g, "\\'");
                const refFinal = `REF: ${(cli.nombres || 'X').trim().charAt(0).toUpperCase()}${(cli.apellidos || 'X').trim().charAt(0).toUpperCase()}-${(cli.cedula || '0000').trim().slice(-4)}`;
                const numCre = mapaNum[cre.id] || '?';
                const creCif = typeof cifrarNumeroCreditoMovil === 'function' ? cifrarNumeroCreditoMovil(numCre).toUpperCase() : '?';
                const etiquetaCRE = `CRE #${numCre} [${creCif}]`;
                const idVis = (esRegistroDeCobradorDepMovil(cre.cobrador_id) && cre.numero_credito_ruta) ? cre.numero_credito_ruta : cre.id;

                const capital = parseFloat(cre.monto_capital) || 0;
                const total = parseFloat(cre.total_pagar) || 0;
                const mora = parseFloat(cre.monto_mora) || 0;
                const textoBusqueda = `${nombreCliente} ${cli.cedula || ''} ${refFinal} ${idVis} ${cre.id}`.toLowerCase();

                return `
                <div class="item-papelera-global-movil" data-busqueda="${escHtmlDepMovil(textoBusqueda)}" style="background:#fff; border:1px solid #cbd5e1; border-left:5px solid #8b5cf6; border-radius:10px; padding:14px; margin-bottom:12px;">
                    <div style="display:flex; gap:5px; flex-wrap:wrap; border-bottom:1px solid #e2e8f0; padding-bottom:8px; margin-bottom:8px;">
                        <span style="background:#f1f5f9; color:#334155; font-size:10px; padding:3px 6px; border-radius:5px; font-weight:900;">${refFinal}</span>
                        <span style="background:#ede9fe; color:#5b21b6; font-size:10px; padding:3px 6px; border-radius:5px; font-weight:900;">CRÉDITO #${idVis}</span>
                        <span style="background:#fef08a; color:#854d0e; font-size:10px; padding:3px 6px; border-radius:5px; font-weight:900;">${etiquetaCRE}</span>
                        <span style="background:#dcfce7; color:#166534; font-size:10px; padding:3px 6px; border-radius:5px; font-weight:900;">✅ PAGADO 100%</span>
                        ${badgeDuenoDepMovil(cre.cobrador_id)}
                    </div>

                    <h3 style="margin:0 0 3px 0; font-size:14px; color:#0f172a; font-weight:900;">👤 ${escHtmlDepMovil(nombreCliente)}</h3>
                    <p style="margin:0 0 8px 0; font-size:11px; color:#64748b;">🆔 Cédula: ${escHtmlDepMovil(cli.cedula || 'N/A')}</p>

                    <div style="background:#f8fafc; padding:10px; border-radius:8px; border:1px dashed #94a3b8; margin-bottom:10px; font-size:12px;">
                        <div style="display:grid; grid-template-columns:1fr 1fr; gap:6px;">
                            <div>Capital: <b>$${capital.toFixed(2)}</b></div>
                            <div style="color:#166534; font-weight:900;">💰 Total: $${total.toFixed(2)}</div>
                            ${mora > 0 ? `<div style="grid-column:span 2; color:#ef4444; font-size:11px; font-weight:bold;">+ Mora $${mora.toFixed(2)} 👉 Cancelado: $${(total + mora).toFixed(2)}</div>` : ''}
                        </div>
                    </div>

                    <div style="background:#f1f5f9; padding:8px 10px; border-radius:6px; font-size:11px; margin-bottom:12px;">
                        <div>🗓️ Inicio: <b>${formatearFechaAlpha(cre.fecha_emision)}</b></div>
                        <div style="margin-top:4px; color:#166534; font-weight:bold;">🏆 Cancelación: ${ultimosPagos[cre.id] ? formatearFechaAlpha(ultimosPagos[cre.id]) : 'Sin pagos'}</div>
                    </div>

                    <button onclick="verHistorialPagosFinalizadoMovil(${cre.id}, '${nomEsc}')" style="width:100%; padding:10px; background:#0f172a; color:white; border:none; border-radius:6px; font-weight:bold; font-size:12px;">📑 Ver Historial de Pagos</button>
                </div>`;
            }).join('');
        } catch (e) { contenedor.innerHTML = `<p style="color:#ef4444; text-align:center;">❌ Error: ${escHtmlDepMovil(e.message)}</p>`; }
    }

    // =====================================================================
    // SECCIÓN E: PERSONAL INACTIVO (REAL EN SUPABASE)
    // =====================================================================
    else if (categoria === 'personal') {
        contenedor.innerHTML = '<p style="color:#64748b; font-size:13px; text-align:center;">⏳ Consultando personal inactivo...</p>';
        try {
            const { data: inactivos, error } = await supa
                .from('personal')
                .select('*')
                .eq('estado', 'inactivo')
                .order('id', { ascending: false });

            if (error) throw error;
            if (!inactivos || inactivos.length === 0) {
                contenedor.innerHTML = `
                    <div style="background:white; border:1px dashed #cbd5e1; border-radius:12px; padding:28px 16px; text-align:center;">
                        <div style="font-size:32px; margin-bottom:8px;">👔</div>
                        <div style="font-weight:900; color:#334155; font-size:14px; margin-bottom:4px;">Bóveda de Personal Inactivo</div>
                        <div style="color:#64748b; font-size:12px;">✨ No hay cobradores ni supervisores inactivos registrados aún.</div>
                    </div>`;
                return;
            }

            contenedor.innerHTML = inactivos.map(p => {
                const nombre = `${p.nombres || ''} ${p.apellidos || ''}`.trim().toUpperCase() || (p.usuario || `PERSONAL #${p.id}`);
                const nomEsc = nombre.replace(/'/g, "\\'");
                const esSup = String(p.rol || '').toLowerCase() === 'supervisor';
                const badgeRol = esSup
                    ? `<span style="background:#e0e7ff; color:#3730a3; font-size:10px; padding:3px 7px; border-radius:5px; font-weight:900;">👔 SUPERVISOR</span>`
                    : `<span style="background:#fef3c7; color:#92400e; font-size:10px; padding:3px 7px; border-radius:5px; font-weight:900;">🏍️ COBRADOR</span>`;
                const txtBusq = `${nombre} ${p.usuario || ''} ${p.cedula || ''} ${p.rol || ''}`.toLowerCase();

                return `
                <div class="item-papelera-global-movil" data-busqueda="${escHtmlDepMovil(txtBusq)}" style="background:#fff; border:1px solid #cbd5e1; border-left:5px solid #475569; border-radius:10px; padding:14px; margin-bottom:12px;">
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:8px;">
                        ${badgeRol}
                        <span style="background:#fee2e2; color:#b91c1c; font-size:10px; padding:2px 6px; border-radius:4px; font-weight:900;">INACTIVO</span>
                    </div>
                    <h3 style="margin:0 0 4px 0; font-size:15px; color:#0f172a; font-weight:900;">${escHtmlDepMovil(nombre)}</h3>
                    <div style="font-size:12px; color:#64748b; margin-bottom:8px;">👤 Usuario: <b>${escHtmlDepMovil(p.usuario || 'N/A')}</b></div>
                    ${!esSup ? `
                    <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px; background:#f8fafc; padding:8px 10px; border-radius:8px; margin-bottom:10px; font-size:11px;">
                        <div>Capital Caja: <b style="color:#065f46;">$${parseFloat(p.saldo_caja || 0).toFixed(2)}</b></div>
                        <div>Interés Acum: <b style="color:#b45309;">$${parseFloat(p.saldo_interes || 0).toFixed(2)}</b></div>
                    </div>` : ''}
                    <button onclick="reactivarPersonalDesdePapeleraMovil(${p.id}, '${nomEsc}')" style="width:100%; padding:10px; background:#10b981; color:white; border:none; border-radius:7px; font-weight:900; font-size:12px; cursor:pointer;">♻️ Restaurar Acceso al Sistema</button>
                </div>`;
            }).join('');
        } catch (e) { contenedor.innerHTML = `<p style="color:#ef4444; text-align:center;">❌ Error: ${escHtmlDepMovil(e.message)}</p>`; }
    }

    // =====================================================================
    // SECCIÓN F: 🛠️ EDITAR / ANULAR CRÉDITOS ACTIVOS (NIVELADO CON PC)
    // =====================================================================
    else if (categoria === 'activos') {
        contenedor.innerHTML = '<p style="color:#64748b; font-size:13px; text-align:center;">⏳ Cargando créditos activos para auditoría...</p>';
        try {
            const { data: activosTodos, error } = await supa
                .from('creditos')
                .select(`id, cobrador_id, numero_credito_ruta, monto_capital, tasa_interes, total_pagar, monto_mora, saldo_pendiente, valor_cuota, num_cuotas, frecuencia_pago, forma_entrega, fecha_emision, estado, cliente_id, clientes!inner(nombres, apellidos, cedula), historial_pagos(abono_total)`)
                .in('estado', ['activo', 'congelado'])
                .order('id', { ascending: false });

            if (error) throw error;
            const todosArr = activosTodos || [];
            inyectarControlesDepuracionMovil(calcularConteosGavetaDepMovil(todosArr, c => c.cobrador_id));

            const activos = todosArr.filter(c => perteneceACarteraDepMovil(c.cobrador_id));
            if (activos.length === 0) {
                contenedor.innerHTML = `<div style="text-align:center; padding:20px; color:#0284c7; font-weight:bold;">✨ No hay créditos activos o congelados en esta cartera.</div>`;
                return;
            }

            const mapaNum = await obtenerMapaNumCredito();

            contenedor.innerHTML = activos.map(cre => {
                const cli = cre.clientes || {};
                const nombreCliente = `${cli.nombres || ''} ${cli.apellidos || ''}`.trim().toUpperCase();
                const refFinal = `REF: ${(cli.nombres || 'X').trim().charAt(0).toUpperCase()}${(cli.apellidos || 'X').trim().charAt(0).toUpperCase()}-${(cli.cedula || '0000').trim().slice(-4)}`;
                const numCre = mapaNum[cre.id] || '?';
                const creCif = typeof cifrarNumeroCreditoMovil === 'function' ? cifrarNumeroCreditoMovil(numCre).toUpperCase() : '?';
                const etiquetaCRE = `CRE #${numCre} [${creCif}]`;
                const idVis = (esRegistroDeCobradorDepMovil(cre.cobrador_id) && cre.numero_credito_ruta) ? cre.numero_credito_ruta : cre.id;

                const capital = parseFloat(cre.monto_capital) || 0;
                const total = parseFloat(cre.total_pagar) || 0;
                const mora = parseFloat(cre.monto_mora) || 0;
                const abonado = (cre.historial_pagos || []).reduce((s, p) => s + (parseFloat(p.abono_total) || 0), 0);
                const saldoReal = Math.max(0, (total + mora) - abonado);
                const esCong = cre.estado === 'congelado';
                const textoBusqueda = `${nombreCliente} ${cli.cedula || ''} ${refFinal} ${idVis} ${cre.id} ${capital}`.toLowerCase();

                return `
                <div class="item-papelera-global-movil" data-busqueda="${escHtmlDepMovil(textoBusqueda)}" style="background:#fff; border:1px solid #cbd5e1; border-left:5px solid ${esCong ? '#0284c7' : '#dc2626'}; border-radius:10px; padding:14px; margin-bottom:12px; box-shadow:0 3px 6px rgba(0,0,0,0.06);">
                    <div style="display:flex; gap:5px; align-items:center; flex-wrap:wrap; border-bottom:1px solid #e2e8f0; padding-bottom:8px; margin-bottom:8px;">
                        <span style="background:#f1f5f9; color:#334155; font-size:10px; padding:3px 6px; border-radius:5px; font-weight:900;">${refFinal}</span>
                        <span style="background:#fee2e2; color:#b91c1c; font-size:10px; padding:3px 6px; border-radius:5px; font-weight:900;">CRÉDITO #${idVis}</span>
                        <span style="background:#fef08a; color:#854d0e; font-size:10px; padding:3px 6px; border-radius:5px; font-weight:900;">${etiquetaCRE}</span>
                        ${esCong ? `<span style="background:#e0f2fe; color:#0369a1; font-size:10px; padding:3px 6px; border-radius:5px; font-weight:900;">🧊 CONGELADO</span>` : `<span style="background:#dcfce7; color:#166534; font-size:10px; padding:3px 6px; border-radius:5px; font-weight:900;">🟢 ACTIVO</span>`}
                        ${badgeDuenoDepMovil(cre.cobrador_id)}
                    </div>

                    <h3 style="margin:0 0 3px 0; font-size:15px; color:#0f172a; font-weight:900;">👤 ${escHtmlDepMovil(nombreCliente)}</h3>
                    <p style="margin:0 0 8px 0; font-size:11px; color:#64748b;">🆔 Cédula: ${escHtmlDepMovil(cli.cedula || 'N/A')} • 📅 ${formatearFechaAlpha(cre.fecha_emision)}</p>

                    <div style="background:#f8fafc; padding:10px; border-radius:8px; border:1px dashed #94a3b8; margin-bottom:12px; font-size:12px;">
                        <div style="display:grid; grid-template-columns:1fr 1fr; gap:6px;">
                            <div>Capital: <b>$${capital.toFixed(2)}</b> (${cre.tasa_interes || 0}%)</div>
                            <div>Total: <b>$${total.toFixed(2)}</b></div>
                            <div>Abonado: <b style="color:#16a34a;">$${abonado.toFixed(2)}</b></div>
                            <div>Saldo: <b style="color:#dc2626;">$${saldoReal.toFixed(2)}</b></div>
                        </div>
                        <div style="margin-top:6px; padding-top:6px; border-top:1px solid #e2e8f0; font-size:11px; color:#475569;">
                            💵 Cuota: <b>$${parseFloat(cre.valor_cuota || 0).toFixed(2)}</b> • 🔢 <b>${cre.num_cuotas || 0}</b> cuotas • 🔄 ${escHtmlDepMovil(cre.frecuencia_pago || 'N/A')}
                        </div>
                    </div>

                    <div style="display:flex; gap:8px;">
                        <button onclick="abrirModalEditarCreditoActivoMovil(${cre.id})" style="flex:1; padding:10px; background:#0284c7; color:white; border:none; border-radius:7px; font-weight:900; font-size:12px; cursor:pointer;">✏️ Editar Crédito</button>
                        <button onclick="anularCreditoActivoDesdeDepuracionMovil(${cre.id})" style="flex:1; padding:10px; background:#dc2626; color:white; border:none; border-radius:7px; font-weight:900; font-size:12px; cursor:pointer;">🚫 Anular Crédito</button>
                    </div>
                </div>`;
            }).join('');
        } catch (e) { contenedor.innerHTML = `<p style="color:#ef4444; text-align:center;">❌ Error: ${escHtmlDepMovil(e.message)}</p>`; }
    }
};

// BUSCADOR GLOBAL
window.filtrarPapeleraGlobalMovil = function() {
    const txt = (document.getElementById('input-buscador-global-papelera-movil')?.value || '').toLowerCase();
    document.querySelectorAll('.item-papelera-global-movil').forEach(t => {
        t.style.display = (t.getAttribute('data-busqueda') || '').includes(txt) ? 'block' : 'none';
    });
};

// =========================================================================
// ✏️ MODAL EDITAR CRÉDITO ACTIVO (AJUSTA CAJA COBRADOR O MATRIZ SEGÚN DUEÑO)
// =========================================================================
window.abrirModalEditarCreditoActivoMovil = async function(idCredito) {
    if (obtenerRolDepuracionMovil() !== 'gerente') return;
    try {
        const supa = window.supabaseClient;
        const { data: cre, error } = await supa
            .from('creditos')
            .select('*, clientes(nombres, apellidos, cedula), historial_pagos(abono_total)')
            .eq('id', idCredito)
            .single();
        if (error) throw error;

        const esCob = esRegistroDeCobradorDepMovil(cre.cobrador_id);
        const cli = cre.clientes || {};
        const nomCli = `${cli.nombres || ''} ${cli.apellidos || ''}`.trim().toUpperCase();
        const nomDueno = esCob ? (window.mapCobradoresDepuracionMovil?.[cre.cobrador_id] || `COBRADOR #${cre.cobrador_id}`) : 'GERENCIA (CAJA MATRIZ)';
        const abonado = (cre.historial_pagos || []).reduce((s, p) => s + (parseFloat(p.abono_total) || 0), 0);
        const mora = parseFloat(cre.monto_mora) || 0;

        const modalId = 'modal-editar-credito-activo-movil';
        document.getElementById(modalId)?.remove();

        document.body.insertAdjacentHTML('beforeend', `
        <div id="${modalId}" style="position:fixed; inset:0; background:rgba(15,23,42,0.82); z-index:99999; display:flex; justify-content:center; align-items:center; padding:14px; box-sizing:border-box;">
            <div style="background:#ffffff; border-radius:14px; width:100%; max-width:430px; max-height:90vh; overflow-y:auto; box-shadow:0 20px 45px rgba(0,0,0,0.4);">
                <div style="background:#0f172a; color:white; padding:14px 16px; display:flex; justify-content:space-between; align-items:center;">
                    <div>
                        <div style="font-size:15px; font-weight:900;">✏️ Editar Crédito Activo</div>
                        <div style="font-size:11px; color:#94a3b8; margin-top:2px;">${escHtmlDepMovil(nomCli)} • ${esCob ? '🏍️ ' : '👑 '}${escHtmlDepMovil(nomDueno)}</div>
                    </div>
                    <button onclick="document.getElementById('${modalId}').remove()" style="background:#ef4444; color:white; border:none; border-radius:50%; width:28px; height:28px; font-weight:bold;">✕</button>
                </div>
                <div style="padding:14px 16px; font-size:12px;">
                    <div style="background:${esCob ? '#fffbeb' : '#f0f9ff'}; border:1px solid ${esCob ? '#fde68a' : '#bae6fd'}; border-radius:8px; padding:9px 10px; margin-bottom:12px; color:#334155; font-size:11px;">
                        🔒 Si cambias el capital, la diferencia se ajustará automáticamente en: <b>${esCob ? `CAJA DE ${escHtmlDepMovil(nomDueno)}` : 'CAJA MATRIZ / BANCO GERENCIA'}</b>.
                    </div>

                    <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px; margin-bottom:10px;">
                        <div>
                            <label style="display:block; font-weight:800; color:#334155; margin-bottom:4px;">Capital ($)</label>
                            <input type="number" step="0.01" id="ed-cre-capital" value="${parseFloat(cre.monto_capital || 0).toFixed(2)}" oninput="recalcularPreviewEdicionMovil(${abonado}, ${mora})" style="width:100%; padding:10px; border:1.5px solid #0284c7; border-radius:8px; font-weight:900; box-sizing:border-box;">
                        </div>
                        <div>
                            <label style="display:block; font-weight:800; color:#334155; margin-bottom:4px;">Interés (%)</label>
                            <input type="number" step="0.1" id="ed-cre-tasa" value="${parseFloat(cre.tasa_interes || 20)}" oninput="recalcularPreviewEdicionMovil(${abonado}, ${mora})" style="width:100%; padding:10px; border:1px solid #cbd5e1; border-radius:8px; font-weight:800; box-sizing:border-box;">
                        </div>
                    </div>

                    <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px; margin-bottom:10px;">
                        <div>
                            <label style="display:block; font-weight:800; color:#334155; margin-bottom:4px;">N° Cuotas</label>
                            <input type="number" id="ed-cre-cuotas" value="${parseInt(cre.num_cuotas || 1, 10)}" oninput="recalcularPreviewEdicionMovil(${abonado}, ${mora})" style="width:100%; padding:10px; border:1px solid #cbd5e1; border-radius:8px; font-weight:800; box-sizing:border-box;">
                        </div>
                        <div>
                            <label style="display:block; font-weight:800; color:#334155; margin-bottom:4px;">Frecuencia</label>
                            <input type="text" id="ed-cre-frec" value="${escHtmlDepMovil(cre.frecuencia_pago || 'Diario')}" style="width:100%; padding:10px; border:1px solid #cbd5e1; border-radius:8px; font-weight:700; box-sizing:border-box;">
                        </div>
                    </div>

                    <div style="margin-bottom:12px;">
                        <label style="display:block; font-weight:800; color:#334155; margin-bottom:4px;">Fecha Vencimiento (opcional)</label>
                        <input type="date" id="ed-cre-vence" value="${escHtmlDepMovil((cre.fecha_vencimiento_actual || '').slice(0, 10))}" style="width:100%; padding:10px; border:1px solid #cbd5e1; border-radius:8px; font-weight:700; box-sizing:border-box;">
                    </div>

                    <div id="preview-edicion-cre-movil" style="background:#0f172a; color:white; border-radius:10px; padding:10px 12px; margin-bottom:14px; font-size:12px;"></div>

                    <div style="display:flex; gap:8px;">
                        <button onclick="guardarEdicionCreditoActivoMovil(${cre.id})" style="flex:1; padding:12px; background:#10b981; color:#0f172a; border:none; border-radius:8px; font-weight:900; font-size:13px; cursor:pointer;">💾 Guardar Cambios</button>
                        <button onclick="document.getElementById('${modalId}').remove()" style="padding:12px 16px; background:#e2e8f0; color:#334155; border:none; border-radius:8px; font-weight:800; font-size:12px;">Cancelar</button>
                    </div>
                </div>
            </div>
        </div>`);

        window.recalcularPreviewEdicionMovil(abonado, mora);
    } catch (e) {
        alert('❌ Error al abrir editor: ' + e.message);
    }
};

window.recalcularPreviewEdicionMovil = function(abonado, mora) {
    const cap = parseFloat(document.getElementById('ed-cre-capital')?.value) || 0;
    const tasa = parseFloat(document.getElementById('ed-cre-tasa')?.value) || 0;
    const cuotas = Math.max(1, parseInt(document.getElementById('ed-cre-cuotas')?.value, 10) || 1);
    const total = cap + (cap * (tasa / 100));
    const valCuota = total / cuotas;
    const saldo = Math.max(0, (total + (parseFloat(mora) || 0)) - (parseFloat(abonado) || 0));

    const box = document.getElementById('preview-edicion-cre-movil');
    if (box) {
        box.innerHTML = `
            <div style="display:grid; grid-template-columns:1fr 1fr; gap:6px;">
                <div>Total Nuevo: <b style="color:#38bdf8;">$${total.toFixed(2)}</b></div>
                <div>Cuota Nueva: <b style="color:#4ade80;">$${valCuota.toFixed(2)}</b></div>
                <div>Ya Abonado: <b style="color:#cbd5e1;">$${parseFloat(abonado || 0).toFixed(2)}</b></div>
                <div>Nuevo Saldo: <b style="color:#fbbf24;">$${saldo.toFixed(2)}</b></div>
            </div>
        `;
    }
};

window.guardarEdicionCreditoActivoMovil = async function(idCredito) {
    if (obtenerRolDepuracionMovil() !== 'gerente') return;
    try {
        const supa = window.supabaseClient;
        const nuevoCap = parseFloat(document.getElementById('ed-cre-capital')?.value);
        const nuevaTasa = parseFloat(document.getElementById('ed-cre-tasa')?.value);
        const nuevasCuotas = parseInt(document.getElementById('ed-cre-cuotas')?.value, 10);
        const nuevaFrec = (document.getElementById('ed-cre-frec')?.value || '').trim() || 'Diario';
        const nuevaVence = (document.getElementById('ed-cre-vence')?.value || '').trim() || null;

        if (!nuevoCap || nuevoCap <= 0 || isNaN(nuevaTasa) || nuevaTasa < 0 || !nuevasCuotas || nuevasCuotas < 1) {
            alert('⚠️ Revisa que Capital, Interés y N° de Cuotas sean válidos.');
            return;
        }

        const { data: cre, error } = await supa
            .from('creditos')
            .select('*, clientes(nombres, apellidos), historial_pagos(abono_total)')
            .eq('id', idCredito)
            .single();
        if (error) throw error;

        const capAnterior = parseFloat(cre.monto_capital) || 0;
        const diffCap = Number((nuevoCap - capAnterior).toFixed(2));
        const nuevoInteres = Number((nuevoCap * (nuevaTasa / 100)).toFixed(2));
        const nuevoTotal = Number((nuevoCap + nuevoInteres).toFixed(2));
        const nuevaCuota = Number((nuevoTotal / nuevasCuotas).toFixed(2));
        const abonado = (cre.historial_pagos || []).reduce((s, p) => s + (parseFloat(p.abono_total) || 0), 0);
        const mora = parseFloat(cre.monto_mora) || 0;
        const nuevoSaldo = Number(Math.max(0, (nuevoTotal + mora) - abonado).toFixed(2));

        const esCob = esRegistroDeCobradorDepMovil(cre.cobrador_id);
        const nomCli = `${cre.clientes?.nombres || ''} ${cre.clientes?.apellidos || ''}`.trim().toUpperCase();
        const idVis = (esCob && cre.numero_credito_ruta) ? cre.numero_credito_ruta : cre.id;

        if (Math.abs(diffCap) > 0.009) {
            if (esCob) {
                const { data: cob, error: errCob } = await supa.from('personal').select('saldo_caja, nombres, apellidos').eq('id', cre.cobrador_id).single();
                if (errCob) throw errCob;
                const saldoAct = parseFloat(cob.saldo_caja || 0);
                if (diffCap > 0 && saldoAct < diffCap) {
                    alert(`❌ El cobrador no tiene capital suficiente en su caja para aumentar $${diffCap.toFixed(2)}.\nSaldo disponible: $${saldoAct.toFixed(2)}`);
                    return;
                }
                const nuevoSaldoCaja = Number((saldoAct - diffCap).toFixed(2));
                await supa.from('personal').update({ saldo_caja: nuevoSaldoCaja }).eq('id', cre.cobrador_id);
                await supa.from('historial_caja_cobradores').insert([{
                    cobrador_id: cre.cobrador_id,
                    boveda: 'CAPITAL',
                    naturaleza: diffCap > 0 ? 'EGRESO' : 'INGRESO',
                    tipo: 'AJUSTE_EDICION_CREDITO',
                    monto: Math.abs(diffCap),
                    metodo_pago: 'EFECTIVO',
                    concepto: `EDICIÓN CRÉDITO #${idVis} (${nomCli}): $${capAnterior.toFixed(2)} → $${nuevoCap.toFixed(2)}`
                }]);
            } else {
                const forma = String(cre.forma_entrega || '').toLowerCase();
                const idCaja = (forma.includes('banco') || forma.includes('transf')) ? 2 : 1;
                const { data: caja, error: errCaja } = await supa.from('cajas_capital').select('saldo_actual').eq('id', idCaja).single();
                if (errCaja) throw errCaja;
                const saldoAct = parseFloat(caja.saldo_actual || 0);
                if (diffCap > 0 && saldoAct < diffCap) {
                    alert(`❌ Caja Gerencia no tiene saldo suficiente para aumentar $${diffCap.toFixed(2)}.\nDisponible: $${saldoAct.toFixed(2)}`);
                    return;
                }
                await supa.from('cajas_capital').update({ saldo_actual: Number((saldoAct - diffCap).toFixed(2)) }).eq('id', idCaja);
                await supa.from('historial_capital').insert([{
                    caja_id: idCaja,
                    monto: -diffCap,
                    concepto: `✏️ EDICIÓN CRÉDITO #${cre.id} (${nomCli}): $${capAnterior.toFixed(2)} → $${nuevoCap.toFixed(2)}`
                }]);
            }
        }

        const updateData = {
            monto_capital: nuevoCap,
            tasa_interes: nuevaTasa,
            total_interes: nuevoInteres,
            total_pagar: nuevoTotal,
            num_cuotas: nuevasCuotas,
            valor_cuota: nuevaCuota,
            frecuencia_pago: nuevaFrec,
            saldo_pendiente: nuevoSaldo
        };
        if (nuevaVence) updateData.fecha_vencimiento_actual = nuevaVence;

        const { error: errUpd } = await supa.from('creditos').update(updateData).eq('id', idCredito);
        if (errUpd) throw errUpd;

        document.getElementById('modal-editar-credito-activo-movil')?.remove();
        alert(`✅ Crédito #${idVis} actualizado correctamente.${Math.abs(diffCap) > 0.009 ? `\n💰 Ajuste aplicado en ${esCob ? 'Caja del Cobrador' : 'Caja Gerencia'}: ${diffCap > 0 ? '-' : '+'}$${Math.abs(diffCap).toFixed(2)}` : ''}`);
        window.cargarPapeleraMovil('activos');
        if (typeof window.cargarSaldosEnSelectorCreditoMovil === 'function') window.cargarSaldosEnSelectorCreditoMovil();
    } catch (e) {
        alert('❌ Error al guardar cambios: ' + e.message);
    }
};

// =========================================================================
// 🚫 ANULAR CRÉDITO ACTIVO (DEVUELVE CAPITAL A COBRADOR O MATRIZ SEGÚN DUEÑO)
// =========================================================================
window.anularCreditoActivoDesdeDepuracionMovil = async function(idCredito) {
    if (obtenerRolDepuracionMovil() !== 'gerente') return;
    try {
        const supa = window.supabaseClient;
        const { data: cre, error } = await supa
            .from('creditos')
            .select('*, clientes(nombres, apellidos), historial_pagos(abono_total, monto_capital)')
            .eq('id', idCredito)
            .single();
        if (error) throw error;

        const esCob = esRegistroDeCobradorDepMovil(cre.cobrador_id);
        const nomCli = `${cre.clientes?.nombres || ''} ${cre.clientes?.apellidos || ''}`.trim().toUpperCase();
        const idVis = (esCob && cre.numero_credito_ruta) ? cre.numero_credito_ruta : cre.id;
        const capital = parseFloat(cre.monto_capital) || 0;
        const pagos = cre.historial_pagos || [];
        const capRecuperado = pagos.reduce((s, p) => s + (parseFloat(p.monto_capital) || 0), 0);
        const devolucion = Number(Math.max(0, capital - capRecuperado).toFixed(2));
        const destinoTxt = esCob
            ? `CAJA DEL COBRADOR (${window.mapCobradoresDepuracionMovil?.[cre.cobrador_id] || `#${cre.cobrador_id}`})`
            : 'CAJA GERENCIA (MATRIZ / BANCO)';

        const avisoPagos = pagos.length > 0
            ? `\n⚠️ Este crédito ya tiene ${pagos.length} abono(s) ($${capRecuperado.toFixed(2)} de capital recuperado).\nSolo se devolverá el capital restante ($${devolucion.toFixed(2)}).`
            : `\nSe devolverán $${devolucion.toFixed(2)} completos.`;

        if (!confirm(`🚫 ¿ANULAR el Crédito #${idVis} de [${nomCli}]?${avisoPagos}\n\n💰 Destino de devolución: ${destinoTxt}`)) return;

        const { error: errAnul } = await supa.from('creditos').update({ estado: 'inactivo' }).eq('id', idCredito);
        if (errAnul) throw errAnul;

        if (devolucion > 0.009) {
            if (esCob) {
                const { data: cob } = await supa.from('personal').select('saldo_caja').eq('id', cre.cobrador_id).single();
                const nuevoSaldo = Number((parseFloat(cob?.saldo_caja || 0) + devolucion).toFixed(2));
                await supa.from('personal').update({ saldo_caja: nuevoSaldo }).eq('id', cre.cobrador_id);
                await supa.from('historial_caja_cobradores').insert([{
                    cobrador_id: cre.cobrador_id,
                    boveda: 'CAPITAL',
                    naturaleza: 'INGRESO',
                    tipo: 'ANULACION_CREDITO',
                    monto: devolucion,
                    metodo_pago: 'EFECTIVO',
                    concepto: `ANULACIÓN CRÉDITO #${idVis} (${nomCli}) - Devolución capital`
                }]);
            } else {
                const forma = String(cre.forma_entrega || '').toLowerCase();
                const idCaja = (forma.includes('banco') || forma.includes('transf')) ? 2 : 1;
                const { data: caja } = await supa.from('cajas_capital').select('saldo_actual').eq('id', idCaja).single();
                await supa.from('cajas_capital').update({ saldo_actual: Number((parseFloat(caja?.saldo_actual || 0) + devolucion).toFixed(2)) }).eq('id', idCaja);
                await supa.from('historial_capital').insert([{
                    caja_id: idCaja,
                    monto: devolucion,
                    concepto: `🟢 ANULACIÓN CRÉDITO #${cre.id} (${nomCli}) - Reintegro de capital`
                }]);
            }
        }

        alert(`✅ Crédito #${idVis} anulado y enviado a la papelera.\n💰 Se reintegraron $${devolucion.toFixed(2)} a ${destinoTxt}.`);
        window.cargarPapeleraMovil('activos');
        if (typeof window.cargarSaldosEnSelectorCreditoMovil === 'function') window.cargarSaldosEnSelectorCreditoMovil();
    } catch (e) {
        alert('❌ Error al anular crédito: ' + e.message);
    }
};

// =========================================================================
// ♻️ ACCIONES DE CLIENTES Y PERSONAL
// =========================================================================
window.reactivarClienteDesdePapeleraMovil = async function(id, nombre) {
    if (!confirm(`♻️ ¿Restaurar al cliente [${nombre}]?`)) return;
    try {
        const { error } = await window.supabaseClient.from('clientes').update({ estado: 'activo' }).eq('id', id);
        if (error) throw error;
        if (typeof window.mostrarToastAlpha === 'function') {
            window.mostrarToastAlpha(`✅ Cliente ${nombre} restaurado.`, 'ok');
        } else {
            alert(`✅ Cliente ${nombre} restaurado.`);
        }
        window.cargarPapeleraMovil('clientes');
    } catch (e) { alert('❌ Error: ' + e.message); }
};

window.forzarEliminacionClienteMovil = async function(id, nombre) {
    if (!confirm(`⚠️ ALERTA CRÍTICA ⚠️\n¿Destruir permanentemente a [${nombre}]?`)) return;
    if (prompt('Escribe ELIMINAR para confirmar:') !== 'ELIMINAR') { alert('Cancelado.'); return; }
    try {
        const { error } = await window.supabaseClient.from('clientes').delete().eq('id', id);
        if (error) throw error;
        alert('💥 Registro destruido permanentemente.');
        window.cargarPapeleraMovil('clientes');
    } catch (e) { alert('❌ Error: ' + e.message); }
};

window.reactivarPersonalDesdePapeleraMovil = async function(idPersonal, nombre) {
    if (!confirm(`♻️ ¿Restaurar acceso al sistema para [${nombre}]?`)) return;
    try {
        const { error } = await window.supabaseClient.from('personal').update({ estado: 'activo' }).eq('id', idPersonal);
        if (error) throw error;
        alert(`✅ ${nombre} vuelve a estar ACTIVO en el sistema.`);
        window.cargarPapeleraMovil('personal');
    } catch (e) { alert('❌ Error al restaurar personal: ' + e.message); }
};

// =========================================================================
// ♻️ RESTAURAR CRÉDITO ANULADO (CAJAS 100% AISLADAS: COBRADOR VS GERENCIA)
// =========================================================================
window.reactivarCreditoDesdePapeleraMovil = async function(idCredito, capital, formaEntrega, nombreCliente) {
    try {
        const supa = window.supabaseClient;
        const { data: credito, error: errCred } = await supa.from('creditos').select('*').eq('id', idCredito).single();
        if (errCred) throw errCred;

        const esCob = esRegistroDeCobradorDepMovil(credito.cobrador_id);
        const capNum = parseFloat(credito.monto_capital || capital || 0);
        const idVis = (esCob && credito.numero_credito_ruta) ? credito.numero_credito_ruta : idCredito;
        const nombreCajaOrigen = esCob
            ? `CAJA DEL COBRADOR (${window.mapCobradoresDepuracionMovil?.[credito.cobrador_id] || `#${credito.cobrador_id}`})`
            : 'CAJA GERENCIA (MATRIZ / BANCO)';

        if (!confirm(`♻️ ¿RE-ACTIVAR el crédito #${idVis} de [${nombreCliente}]?\nSe descontarán $${capNum.toFixed(2)} de: ${nombreCajaOrigen}.`)) return;

        const { data: cliente, error: errCli } = await supa.from('clientes').select('nombres, apellidos, cedula, whatsapp').eq('id', credito.cliente_id).single();
        if (errCli) throw errCli;

        const codBanc = `${(cliente.nombres || 'X').charAt(0).toUpperCase()}${(cliente.apellidos || 'X').charAt(0).toUpperCase()}-${(cliente.cedula || '0000').slice(-4)}`;
        const { data: todos } = await supa.from('creditos').select('id').eq('cliente_id', credito.cliente_id).order('id', { ascending: true });
        const numCre = todos ? (todos.findIndex(c => c.id === idCredito) + 1) : 1;
        const codCif = typeof cifrarNumeroCreditoMovil === 'function' ? cifrarNumeroCreditoMovil(numCre).toUpperCase() : '?';
        const codigoOficial = `${codBanc} | CRE #${numCre} [${codCif}]`;
        const codigoSMS = `${codBanc} | CRE #${codCif}`;
        const nomLimpio = `${(cliente.nombres || '').toUpperCase()} ${(cliente.apellidos || '').toUpperCase()}`.trim();

        // 🔒 BLINDAJE DE CAJA: Cobrador descuenta de personal.saldo_caja; Gerencia de cajas_capital
        if (esCob) {
            const { data: cob, error: errCob } = await supa.from('personal').select('saldo_caja').eq('id', credito.cobrador_id).single();
            if (errCob) throw errCob;
            const saldoCob = parseFloat(cob.saldo_caja || 0);
            if (saldoCob < capNum) {
                alert(`❌ Fondos insuficientes en la caja del cobrador.\nDisponible: $${saldoCob.toFixed(2)} | Necesario: $${capNum.toFixed(2)}`);
                return;
            }
            await supa.from('personal').update({ saldo_caja: Number((saldoCob - capNum).toFixed(2)) }).eq('id', credito.cobrador_id);
            await supa.from('historial_caja_cobradores').insert([{
                cobrador_id: credito.cobrador_id,
                boveda: 'CAPITAL',
                naturaleza: 'EGRESO',
                tipo: 'RESTAURACION_CREDITO',
                monto: capNum,
                metodo_pago: 'EFECTIVO',
                concepto: `RESTAURACIÓN CRÉDITO #${idVis} - ${nomLimpio} (Re-desembolso)`
            }]);
        } else {
            const fStr = String(credito.forma_entrega || formaEntrega || '').toLowerCase();
            const idCaja = (fStr.includes('banco') || fStr.includes('transf')) ? 2 : 1;
            const { data: caja, error: errCaja } = await supa.from('cajas_capital').select('saldo_actual').eq('id', idCaja).single();
            if (errCaja) throw errCaja;

            if (parseFloat(caja.saldo_actual || 0) < capNum) {
                alert(`❌ Fondos insuficientes en caja. Disponible: $${parseFloat(caja.saldo_actual || 0).toFixed(2)}`);
                return;
            }

            await supa.from('cajas_capital').update({ saldo_actual: Number((parseFloat(caja.saldo_actual || 0) - capNum).toFixed(2)) }).eq('id', idCaja);
            await supa.from('historial_capital').insert([{
                caja_id: idCaja,
                monto: -capNum,
                concepto: `🔴 RESTAURACIÓN: Re-activación - ${codigoOficial} - ${nomLimpio} (Re-desembolso)`
            }]);
        }

        await supa.from('creditos').update({ estado: 'activo' }).eq('id', idCredito);

        const capitalStr = capNum.toFixed(2);
        const cuotaStr = parseFloat(credito.valor_cuota || 0).toFixed(2);
        const totalStr = parseFloat(credito.total_pagar || 0).toFixed(2);

        const canalElegido = typeof window.elegirCanalComunicacionAlpha === 'function'
            ? await window.elegirCanalComunicacionAlpha({
                titulo: `Crédito Restaurado — ${codigoSMS}`,
                subtitulo: `👤 ${nomLimpio} • Capital $${capitalStr}`,
                conImagen: false
            })
            : 'sms';

        if (canalElegido !== 'ninguno') {
            if (cliente.whatsapp) {
                const modalidadNombre = (credito.frecuencia_pago || 'Fija').replace(/.*Cobro\s+/i, '').replace(/📅/g, '').trim();
                const dias = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
                const meses = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
                const ahora = new Date();
                let horasA = ahora.getHours();
                const minutosA = String(ahora.getMinutes()).padStart(2, '0');
                const ampmA = horasA >= 12 ? 'p.m.' : 'a.m.';
                horasA = horasA % 12 || 12;
                const fechaHoraTxt = `${dias[ahora.getDay()]} ${String(ahora.getDate()).padStart(2, '0')}/${meses[ahora.getMonth()]}/${ahora.getFullYear()} | ${String(horasA).padStart(2, '0')}:${minutosA} ${ampmA}`;

                const msjReactivacionSMS = `=== SISTEMA ALPHA ===\n${fechaHoraTxt}\n\n🆔 Ref: ${codigoSMS}\n👤 Cliente: ${nomLimpio}\n\nHola, te informamos que tu credito ha sido RESTAURADO exitosamente y se encuentra ACTIVO en nuestro sistema.\n\n💰 Monto: $${capitalStr}\n💵 Cuota: $${cuotaStr}\n🔄 Modalidad: ${modalidadNombre}\n📊 Total: $${totalStr}\n🔢 Cuotas: ${credito.num_cuotas}\n\nEste es tu soporte oficial. ¡Gracias!\n🚫 POR FAVOR, NO RESPONDER A ESTE MENSAJE.`;
                const msjReactivacionWA = `🏛️ *SISTEMA ALPHA — CRÉDITO RESTAURADO*\n📅 _${fechaHoraTxt}_\n━━━━━━━━━━━━━━━━━━━━\n🆔 *Ref:* \`${codigoSMS}\`\n👤 *Cliente:* ${nomLimpio}\n\n♻️ *REACTIVACIÓN OFICIAL DE CONTRATO*\nEstimado cliente, le informamos que su crédito ha sido *RESTAURADO* exitosamente y vuelve a encontrarse *ACTIVO* bajo sus condiciones oficiales:\n\n💰 *Capital:* *$${capitalStr}*\n💵 *Valor de Cuota:* *$${cuotaStr}*\n🔄 *Modalidad:* ${modalidadNombre}\n📊 *Total Contrato:* *$${totalStr}*\n🔢 *N° de Cuotas:* ${credito.num_cuotas}\n━━━━━━━━━━━━━━━━━━━━\n📌 _Este es su respaldo oficial de reactivación._\n🙏 ¡Gracias por su confianza!\n\n🚫 _Mensaje automático — Por favor no responder._`;

                if (typeof window.enviarComunicacionAlpha === 'function') {
                    await window.enviarComunicacionAlpha({
                        canal: canalElegido,
                        telefono: cliente.whatsapp,
                        nombreCliente: nomLimpio,
                        mensajeSMS: msjReactivacionSMS,
                        mensajeWA: msjReactivacionWA,
                        copiaGerenteSMS: true,
                        etiquetaCopiaGerente: '[ALERTA DE RESTAURACIÓN DE CRÉDITO]'
                    });
                } else {
                    await enviarSMSDepuracionMovil(cliente.whatsapp, msjReactivacionSMS);
                    await new Promise(r => setTimeout(r, 2000));
                    if (cliente.whatsapp.trim() !== '0939836191') {
                        await enviarSMSDepuracionMovil('0939836191', `[ALERTA DE RESTAURACIÓN DE CRÉDITO]\n\n${msjReactivacionSMS}`);
                    }
                }
            } else {
                alert(`✅ Crédito ${codigoOficial} reactivado.\n\n⚠️ No se envió notificación porque este cliente no tiene teléfono registrado.`);
            }
        } else if (typeof window.mostrarToastAlpha === 'function') {
            window.mostrarToastAlpha(`✅ Crédito ${codigoOficial} reactivado en cartera activa.`, 'ok');
        } else {
            alert('✅ Crédito reactivado exitosamente.');
        }

        window.cargarPapeleraMovil('creditos');
        if (typeof window.cargarSaldosEnSelectorCreditoMovil === 'function') window.cargarSaldosEnSelectorCreditoMovil();
    } catch (e) {
        alert('❌ Error al restaurar: ' + e.message);
    }
};

window.forzarEliminacionCreditoMovil = async function(idCredito) {
    if (!confirm(`⚠️ ¿Destruir permanentemente el crédito anulado #${idCredito}?`)) return;
    if (prompt('🔒 Escribe ELIMINAR para purgar el registro:') !== 'ELIMINAR') { alert('Cancelado.'); return; }
    try {
        await window.supabaseClient.from('creditos').delete().eq('id', idCredito);
        alert('💥 Registro eliminado para siempre.');
        window.cargarPapeleraMovil('creditos');
    } catch (e) { alert('❌ Error: ' + e.message); }
};

// VISOR DE PAGOS FINALIZADOS
window.verHistorialPagosFinalizadoMovil = async function(idCredito, nombreCliente) {
    try {
        const { data: pagos, error } = await window.supabaseClient.from('historial_pagos').select('*').eq('id_credito', idCredito).order('numero_pago', { ascending: true });
        if (error) throw error;
        if (!pagos || pagos.length === 0) { alert(`⚠️ Sin pagos registrados para #${idCredito}.`); return; }

        const totalPagado = pagos.reduce((s, p) => s + parseFloat(p.abono_total || 0), 0);
        const filas = pagos.map(p => {
            const f = new Date(p.fecha_pago).toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: 'numeric' });
            return `<div style="display:flex; justify-content:space-between; padding:8px 0; border-bottom:1px solid #e2e8f0; font-size:12px;">
                <div><b>#${p.numero_pago}</b> • ${f} <span style="background:#e2e8f0; padding:1px 5px; border-radius:4px; font-size:10px;">${(p.forma_pago || 'EFECTIVO').toUpperCase()}</span></div>
                <b style="color:#166534;">$${parseFloat(p.abono_total).toFixed(2)}</b>
            </div>`;
        }).join('');

        const modalId = 'modal-hist-finalizado-movil';
        document.getElementById(modalId)?.remove();
        document.body.insertAdjacentHTML('beforeend', `
        <div id="${modalId}" style="position:fixed; top:0; left:0; width:100%; height:100%; background:rgba(15,23,42,0.8); display:flex; justify-content:center; align-items:center; z-index:9999; padding:15px; box-sizing:border-box;">
            <div style="background:white; border-radius:12px; width:100%; max-width:420px; max-height:85vh; display:flex; flex-direction:column; overflow:hidden;">
                <div style="background:#0f172a; padding:14px 16px; display:flex; justify-content:space-between; align-items:center; color:white;">
                    <div><b style="font-size:15px;">📑 Auditoría de Pagos</b><div style="font-size:11px; color:#94a3b8;">CRÉDITO #${idCredito} - ${escHtmlDepMovil(nombreCliente)}</div></div>
                    <button onclick="document.getElementById('${modalId}').remove()" style="background:#ef4444; color:white; border:none; border-radius:50%; width:28px; height:28px; font-weight:bold;">X</button>
                </div>
                <div style="padding:12px 16px; overflow-y:auto;">${filas}</div>
                <div style="padding:12px 16px; background:#f8fafc; border-top:1px solid #e2e8f0; display:flex; justify-content:space-between; align-items:center;">
                    <span style="font-size:11px; font-weight:bold; color:#64748b;">TOTAL RECAUDADO</span>
                    <b style="font-size:18px; color:#166534;">$${totalPagado.toFixed(2)}</b>
                </div>
            </div>
        </div>`);
    } catch (e) { alert('❌ Error: ' + e.message); }
};