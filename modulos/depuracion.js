/* ==========================================================================
   MÓDULO DE DEPURACIÓN (PAPELERA GLOBAL — AISLADO POR CARTERA Y CAJAS)
   ========================================================================== */

window.categoriaActivaPapelera = 'clientes';
window.carteraActivaPapelera = 'gerencia';
window.mapCobradoresPapelera = {};

function esGerenteAutorizadoPapelera() {
    return !(window.sesionAlpha && window.sesionAlpha.rol !== 'gerente');
}

window.cambiarCarteraPapelera = function(valor) {
    window.carteraActivaPapelera = valor || 'gerencia';
    cargarPapelera(window.categoriaActivaPapelera || 'clientes');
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
                🔒 Restauraciones de cobradores ajustan la caja del cobrador (nunca Caja Matriz).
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

async function cargarPapelera(categoria) {
    const contenedor = document.getElementById('contenedor-papelera');
    if (!contenedor) return;

    if (!esGerenteAutorizadoPapelera()) {
        contenedor.innerHTML = `<p style="color:#ef4444; font-weight:bold; text-align:center;">🔒 Acceso denegado: el módulo Depurar / Eliminar es 100% exclusivo de Gerencia.</p>`;
        return;
    }

    window.categoriaActivaPapelera = categoria;

    // 🧹 Limpiamos el buscador global cada vez que cambias de pestaña
    const buscadorGlobal = document.getElementById('input-buscador-global-papelera');
    if (buscadorGlobal) buscadorGlobal.value = '';

    // Cargamos mapa de cobradores para etiquetar y filtrar entre los 30+
    let listaCobradores = [];
    const mapCobradores = {};
    try {
        const { data: cobs } = await supabaseClient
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
    // SECCIÓN A: CLIENTES ARCHIVADOS
    // =====================================================================
    if (categoria === 'clientes') {
        contenedor.innerHTML = '<p style="color:#64748b; font-size:13px;">Buscando clientes en el archivo...</p>';
        try {
            const { data: archivadosTodos, error } = await supabaseClient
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
    // 🌟 SECCIÓN B: CRÉDITOS ANULADOS (CON CAJA Y GAVETA IDENTIFICADAS)
    // =====================================================================
    else if (categoria === 'creditos') {
        contenedor.innerHTML = '<p style="color:#64748b; font-size:13px;">Abriendo bóveda de auditoría de créditos anulados...</p>';
        try {
            const { data: anuladosTodos, error } = await supabaseClient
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

            // Historial aislado por gaveta para calcular el número exacto del crédito
            const { data: todosLosCreditos } = await supabaseClient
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
                const fechaEmisionTxt = formatearFechaAlpha(cre.fecha_emision);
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
    // 🛡️ SECCIÓN C: BÓVEDA DE PAGOS ELIMINADOS (AUDITORÍA COMPLETA VIP)
    // =====================================================================
    else if (categoria === 'pagos_eliminados') {
        contenedor.innerHTML = '<p style="color:#64748b; font-size:13px;">Abriendo bóveda y cruzando datos de clientes...</p>';
        try {
            const { data: pagosBorradosTodos, error } = await supabaseClient
                .from('auditoria_pagos_eliminados')
                .select('*')
                .order('fecha_eliminacion', { ascending: false });

            if (error) throw error;

            const idsCreditos = [...new Set((pagosBorradosTodos || []).map(p => p.id_credito).filter(Boolean))];
            let diccionarioCreditos = {};
            if (idsCreditos.length > 0) {
                const { data: creditosData } = await supabaseClient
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

            const formatearFechaAlphaPagos = (fechaISO) => {
                if (!fechaISO) return 'N/A';
                const f = new Date(fechaISO);
                if (isNaN(f.getTime())) return 'Fecha inválida';
                const dias = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
                const meses = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
                let hora = f.getHours();
                const ampm = hora >= 12 ? 'p.m.' : 'a.m.';
                hora = hora % 12 || 12;
                const min = String(f.getMinutes()).padStart(2, '0');
                const numDia = String(f.getDate()).padStart(2, '0');
                return `${dias[f.getDay()]} ${numDia}/${meses[f.getMonth()]}/${f.getFullYear()} | ${String(hora).padStart(2, '0')}:${min} ${ampm}`;
            };

            contenedor.innerHTML = pagosBorrados.map(pago => {
                const fechaEliminacionTxt = formatearFechaAlphaPagos(pago.fecha_eliminacion);
                let fechaOriginalTxt = 'Fecha original no registrada';
                if (pago.fecha_pago_original) {
                    fechaOriginalTxt = `📅 ${formatearFechaAlphaPagos(pago.fecha_pago_original)}`;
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
    // 🏆 SECCIÓN D: CRÉDITOS FINALIZADOS (CON BOTÓN DE HISTORIAL)
    // =====================================================================
    else if (categoria === 'finalizados') {
        contenedor.innerHTML = '<p style="color:#64748b; font-size:13px;">Abriendo bóveda histórica y calculando últimos pagos...</p>';
        try {
            const { data: finalizadosTodos, error } = await supabaseClient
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

            const { data: todosLosCreditos } = await supabaseClient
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
                const { data: pagos } = await supabaseClient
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

            const formatearFechaAlpha = (fechaISO) => {
                if (!fechaISO) return 'N/A';
                const f = new Date(fechaISO);
                const dias = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
                const meses = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
                let hora = f.getHours();
                const ampm = hora >= 12 ? 'pm' : 'am';
                hora = hora % 12 || 12;
                const min = f.getMinutes().toString().padStart(2, '0');
                return `${dias[f.getDay()]} ${f.getDate()}/${meses[f.getMonth()]}/${f.getFullYear()} | h ${hora}:${min} ${ampm}`;
            };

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

                let fechaEmisionTxt = formatearFechaAlpha(cre.fecha_emision);
                let fechaUltimoPagoTxt = ultimosPagos[cre.id] ? formatearFechaAlpha(ultimosPagos[cre.id]) : 'Sin pagos registrados';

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
// 📄 VISOR FLOTANTE DE HISTORIAL DE PAGOS (CON FECHAS ALPHA Y CRE LOCAL)
// =========================================================================
async function verHistorialPagosFinalizado(idCredito, nombreCliente, etiquetaCREParam = null, idVisibleParam = null) {
    try {
        const { data: pagos, error } = await supabaseClient
            .from('historial_pagos')
            .select('*')
            .eq('id_credito', idCredito)
            .order('numero_pago', { ascending: true });

        if (error) throw error;

        if (!pagos || pagos.length === 0) {
            alert(`⚠️ No se encontraron pagos registrados para el crédito #${idVisibleParam || idCredito}.`);
            return;
        }

        const formatearFechaTabla = (fechaISO) => {
            if (!fechaISO) return 'N/A';
            const f = new Date(fechaISO);
            const dias = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
            const meses = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
            let hora = f.getHours();
            const ampm = hora >= 12 ? 'p. m.' : 'a. m.';
            hora = hora % 12 || 12;
            const min = f.getMinutes().toString().padStart(2, '0');
            return `${dias[f.getDay()]} ${f.getDate()}/${meses[f.getMonth()]}/${f.getFullYear()} - ${hora}:${min} ${ampm}`;
        };

        const idMostrar = idVisibleParam || idCredito;
        let etiquetaCRE = etiquetaCREParam;
        if (!etiquetaCRE) {
            let creCifrado = typeof cifrarNumeroCredito === 'function' ? cifrarNumeroCredito(idMostrar).toUpperCase() : '';
            etiquetaCRE = creCifrado ? `CRE #${idMostrar} [${creCifrado}]` : `CRE #${idMostrar}`;
        }

        let filasHTML = pagos.map(p => `
            <tr style="border-bottom: 1px solid #e2e8f0;">
                <td style="padding: 10px; text-align: center; color: #475569; font-weight: bold;">#${p.numero_pago}</td>
                <td style="padding: 10px; color: #0f172a;">${formatearFechaTabla(p.fecha_pago)}</td>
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

/**
 * Función para revivir a un cliente archivado (EXCLUSIVO GERENCIA)
 */
async function reactivarClienteDesdePapelera(id, nombre) {
    if (!esGerenteAutorizadoPapelera()) {
        alert("🔒 Acción bloqueada: solo Gerencia puede restaurar clientes.");
        return;
    }

    if (confirm(`♻️ ¿Estás seguro de que deseas RESTAURAR al cliente [${nombre}]?\n\nVolverá a aparecer en su cartera con todo su historial intacto.`)) {
        try {
            const { error } = await supabaseClient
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

/**
 * Función PELIGROSA: Nuke total (EXCLUSIVO GERENCIA)
 */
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
                const { error } = await supabaseClient.from('clientes').delete().eq('id', id);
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

/**
 * RE-ACTIVACIÓN FINANCIERA AISLADA POR CAJA:
 * - Si es de GERENCIA: descuenta de cajas_capital + historial_capital.
 * - Si es de COBRADOR: descuenta de personal.saldo_caja + historial_caja_cobradores (NUNCA toca Caja Matriz).
 */
async function reactivarCreditoDesdePapelera(idCredito, capital, formaEntrega, nombreCliente) {
    if (!esGerenteAutorizadoPapelera()) {
        alert("🔒 Acción bloqueada: solo Gerencia puede restaurar créditos.");
        return;
    }

    try {
        // --- 1. TRAER DATOS COMPLETOS DEL CRÉDITO Y CLIENTE ---
        const { data: credito, error: errCred } = await supabaseClient
            .from('creditos')
            .select('*')
            .eq('id', idCredito)
            .single();

        if (errCred) throw errCred;

        const esDeCobrador = credito.cobrador_id !== null && credito.cobrador_id !== undefined && credito.cobrador_id !== '';
        const idVisible = (esDeCobrador && credito.numero_credito_ruta) ? credito.numero_credito_ruta : idCredito;
        const montoCapital = parseFloat(credito.monto_capital || capital || 0);

        let nombreCobradorTxt = '';
        let cobData = null;
        if (esDeCobrador) {
            const { data: pers, error: errPers } = await supabaseClient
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

        const { data: cliente, error: errCli } = await supabaseClient
            .from('clientes')
            .select('nombres, apellidos, cedula, whatsapp')
            .eq('id', credito.cliente_id)
            .single();

        if (errCli) throw errCli;

        // --- 2. MAGIA CRIPTOGRÁFICA Y CÓDIGO BANCARIO AISLADO POR GAVETA ---
        const inicialN = (cliente.nombres || 'X').charAt(0).toUpperCase();
        const inicialA = (cliente.apellidos || 'X').charAt(0).toUpperCase();
        const ultimos4 = (cliente.cedula || '0000').slice(-4);
        const codigoClienteBancario = `${inicialN}${inicialA}-${ultimos4}`;

        let queryHistCred = supabaseClient
            .from('creditos')
            .select('id')
            .eq('cliente_id', credito.cliente_id)
            .order('id', { ascending: true });

        queryHistCred = esDeCobrador
            ? queryHistCred.eq('cobrador_id', credito.cobrador_id)
            : queryHistCred.is('cobrador_id', null);

        const { data: todosCreditos } = await queryHistCred;

        let numeroCredito = 1;
        if (todosCreditos) {
            const index = todosCreditos.findIndex(c => c.id === idCredito);
            if (index !== -1) numeroCredito = index + 1;
        }

        const codigoCifrado = typeof cifrarNumeroCredito === 'function' ? cifrarNumeroCredito(numeroCredito).toUpperCase() : '?';
        const codigoCreditoOficial = `${codigoClienteBancario} | CRE #${numeroCredito} [${codigoCifrado}]`;
        const codigoCreditoSMS = `${codigoClienteBancario} | CRE #${codigoCifrado}`;
        const nombreLimpio = `${(cliente.nombres || '').toUpperCase()} ${(cliente.apellidos || '').toUpperCase()}`.trim();

        // --- 3. DESCUENTO EN LA CAJA CORRECTA (COBRADOR VS GERENCIA) ---
        const textoCaja = (formaEntrega || credito.forma_entrega || '').toLowerCase();

        if (esDeCobrador) {
            const saldoAnteriorCob = parseFloat(cobData.saldo_caja || 0);
            if (saldoAnteriorCob < montoCapital) {
                alert(`❌ Fondos insuficientes en la caja de ${nombreCobradorTxt} para restaurar este crédito.\nSaldo disponible del cobrador: $${saldoAnteriorCob.toFixed(2)}`);
                return;
            }

            const nuevoSaldoCob = Number((saldoAnteriorCob - montoCapital).toFixed(2));
            const { error: errUpdCob } = await supabaseClient
                .from('personal')
                .update({ saldo_caja: nuevoSaldoCob })
                .eq('id', credito.cobrador_id);
            if (errUpdCob) throw errUpdCob;

            const metodoLog = (textoCaja.includes('banco') || textoCaja.includes('transfer')) ? 'TRANSFERENCIA' : 'EFECTIVO';
            const { error: errHistCob } = await supabaseClient
                .from('historial_caja_cobradores')
                .insert([{
                    cobrador_id: credito.cobrador_id,
                    naturaleza: 'EGRESO',
                    boveda: 'CAPITAL',
                    metodo_pago: metodoLog,
                    tipo: 'RESTAURACIÓN CRÉDITO',
                    concepto: `🔴 RESTAURACIÓN: Re-activación - ${codigoCreditoOficial} - ${nombreLimpio} (Re-desembolso)`,
                    monto: montoCapital,
                    saldo_anterior: saldoAnteriorCob,
                    saldo_nuevo: nuevoSaldoCob,
                    realizado_por: 'GERENCIA'
                }]);
            if (errHistCob) console.warn('Aviso al registrar bitácora del cobrador:', errHistCob.message);

        } else {
            let idCaja = textoCaja.includes('banco') ? 2 : 1;

            const { data: caja, error: errCaja } = await supabaseClient
                .from('cajas_capital')
                .select('saldo_actual')
                .eq('id', idCaja)
                .single();

            if (errCaja) throw errCaja;

            if (parseFloat(caja.saldo_actual) < montoCapital) {
                alert(`❌ Fondos insuficientes en la caja para restaurar este crédito. Saldo disponible: $${caja.saldo_actual}`);
                return;
            }

            const nuevoSaldo = Number((parseFloat(caja.saldo_actual) - montoCapital).toFixed(2));
            await supabaseClient.from('cajas_capital').update({ saldo_actual: nuevoSaldo }).eq('id', idCaja);

            await supabaseClient.from('historial_capital').insert([{
                caja_id: idCaja,
                monto: -montoCapital,
                concepto: `🔴 RESTAURACIÓN: Re-activación - ${codigoCreditoOficial} - ${nombreLimpio} (Re-desembolso)`
            }]);
        }

        // --- 4. ACTIVAR EL CRÉDITO EN LA NUBE ---
        await supabaseClient.from('creditos').update({ estado: 'activo' }).eq('id', idCredito);

        // --- 5. 📡 NOTIFICACIÓN UNIFICADA DE REACTIVACIÓN (WHATSAPP / SMS / AMBOS) ---
        const capitalStr = montoCapital.toFixed(2);
        const cuotaStr = parseFloat(credito.valor_cuota || 0).toFixed(2);
        const totalStr = parseFloat(credito.total_pagar || 0).toFixed(2);

        const canalElegido = typeof window.elegirCanalComunicacionAlpha === 'function'
            ? await window.elegirCanalComunicacionAlpha({
                titulo: `Crédito Restaurado — ${codigoCreditoSMS}`,
                subtitulo: `👤 ${nombreLimpio} • Capital $${capitalStr}`,
                conImagen: false
            })
            : 'sms';

        if (canalElegido !== 'ninguno') {
            if (cliente.whatsapp) {
                const modalidadNombre = (credito.frecuencia_pago || "Fija").replace(/.*Cobro\s+/i, "").replace(/📅/g, "").trim();

                const dias = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
                const meses = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

                const ahora = new Date();
                let horasA = ahora.getHours();
                const minutosA = String(ahora.getMinutes()).padStart(2, '0');
                const ampmA = horasA >= 12 ? 'p.m.' : 'a.m.';
                horasA = horasA % 12 || 12;

                const fechaHoraTxt = `${dias[ahora.getDay()]} ${String(ahora.getDate()).padStart(2, '0')}/${meses[ahora.getMonth()]}/${ahora.getFullYear()} | ${String(horasA).padStart(2, '0')}:${minutosA} ${ampmA}`;

                const msjReactivacionSMS = `=== SISTEMA ALPHA ===\n${fechaHoraTxt}\n\n🆔 Ref: ${codigoCreditoSMS}\n👤 Cliente: ${nombreLimpio}\n\nHola, te informamos que tu credito ha sido RESTAURADO exitosamente y se encuentra ACTIVO en nuestro sistema.\n\n💰 Monto: $${capitalStr}\n💵 Cuota: $${cuotaStr}\n🔄 Modalidad: ${modalidadNombre}\n📊 Total: $${totalStr}\n🔢 Cuotas: ${credito.num_cuotas}\n\nEste es tu soporte oficial. ¡Gracias!\n🚫 POR FAVOR, NO RESPONDER A ESTE MENSAJE.`;

                const msjReactivacionWA = `🏛️ *SISTEMA ALPHA — CRÉDITO RESTAURADO*\n📅 _${fechaHoraTxt}_\n━━━━━━━━━━━━━━━━━━━━\n🆔 *Ref:* \`${codigoCreditoSMS}\`\n👤 *Cliente:* ${nombreLimpio}\n\n♻️ *REACTIVACIÓN OFICIAL DE CONTRATO*\nEstimado cliente, le informamos que su crédito ha sido *RESTAURADO* exitosamente y vuelve a encontrarse *ACTIVO* bajo sus condiciones oficiales:\n\n💰 *Capital:* *$${capitalStr}*\n💵 *Valor de Cuota:* *$${cuotaStr}*\n🔄 *Modalidad:* ${modalidadNombre}\n📊 *Total Contrato:* *$${totalStr}*\n🔢 *N° de Cuotas:* ${credito.num_cuotas}\n━━━━━━━━━━━━━━━━━━━━\n📌 _Este es su respaldo oficial de reactivación._\n🙏 ¡Gracias por su confianza!\n\n🚫 _Mensaje automático — Por favor no responder._`;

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
                    await new Promise(resolve => setTimeout(resolve, 2000));
                    const numeroGerente = "0939836191";
                    if (cliente.whatsapp !== numeroGerente) {
                        await enviarSMSAutomatico(numeroGerente, `[ALERTA DE RESTAURACIÓN DE CRÉDITO]\n\n${msjReactivacionSMS}`);
                    }
                }
            } else {
                alert(`✅ Crédito ${codigoCreditoOficial} reactivado.\n\n⚠️ No se envió notificación porque este cliente no tiene teléfono registrado.`);
            }
        } else if (typeof window.mostrarToastAlpha === 'function') {
            window.mostrarToastAlpha(`✅ Crédito ${codigoCreditoOficial} reactivado en cartera activa.`, 'ok');
        } else {
            alert("✅ Crédito reactivado exitosamente. Volvió a la cartera activa.");
        }

        // --- 6. ACTUALIZACIÓN EN VIVO DE LAS PANTALLAS ---
        if (typeof cargarPapelera === 'function') cargarPapelera('creditos');
        if (typeof cargarHistorialCreditos === 'function') cargarHistorialCreditos();
        if (typeof cargarDatosCapital === 'function') cargarDatosCapital();
        if (typeof cargarHistorialCapital === 'function') cargarHistorialCapital();
        if (typeof cargarSaldosEnSelectorCredito === 'function') cargarSaldosEnSelectorCredito();

    } catch (error) {
        console.error("Error al restaurar crédito:", error);
        alert("❌ Error al restaurar crédito: " + error.message);
    }
}
window.reactivarCreditoDesdePapelera = reactivarCreditoDesdePapelera;

/**
 * ELIMINACIÓN DE REGISTRO DE AUDITORÍA (EXCLUSIVO GERENCIA)
 */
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
        await supabaseClient.from('creditos').delete().eq('id', idCredito);
        alert("💥 Registro de auditoría eliminado para siempre.");
        cargarPapelera('creditos');
    } catch (error) {
        alert("❌ Error al eliminar registro: " + error.message);
    }
}
window.forzarEliminacionCredito = forzarEliminacionCredito;