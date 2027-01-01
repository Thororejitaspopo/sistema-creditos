// =========================================================================
// ⚖️ MÓDULO MAESTRO DE GESTIÓN DE MORA Y CONVENIOS (CENTRAL ALPHA V8 — AISLADO)
// =========================================================================

window.carteraActivaGestionMora = 'gerencia';
window.mapCobradoresGestionMora = {};

window.cambiarCarteraGestionMora = function(valor) {
    window.carteraActivaGestionMora = valor || 'gerencia';
    const selectorBuscador = document.getElementById('buscador-gestion-mora');
    if (selectorBuscador) selectorBuscador.value = '';
    if (typeof window.cargarTablaGestionMora === 'function') {
        window.cargarTablaGestionMora();
    }
};

window.cargarTablaGestionMora = async function() {
    const contenedor = document.getElementById('contenedor-tabla-mora');
    const selectorBuscador = document.getElementById('buscador-gestion-mora');
    if (!contenedor) return;

    const rolActual = window.sesionAlpha?.rol || 'gerente';
    const idUsuarioActual = window.sesionAlpha?.id || null;

    if (rolActual === 'cobrador') {
        contenedor.innerHTML = `<p style="color:#ef4444; font-weight:bold; text-align:center;">🔒 Acceso restringido: Gestión y Mora es exclusivo de Gerencia y Supervisión.</p>`;
        return;
    }

    // Si es supervisor y el filtro estaba en 'gerencia', lo movemos a su equipo
    if (rolActual === 'supervisor' && (!window.carteraActivaGestionMora || window.carteraActivaGestionMora === 'gerencia' || window.carteraActivaGestionMora === 'todos')) {
        window.carteraActivaGestionMora = 'rutas';
    }

    // 1. CAPTURAMOS EL CLIENTE ELEGIDO EN EL SELECTOR
    const clienteSeleccionado = selectorBuscador ? selectorBuscador.value : '';

    contenedor.innerHTML = '<p style="color:#64748b; font-size:14px; text-align:center;">⏳ Escaneando cartera y calculando saldos reales...</p>';

    try {
        // 1A. MAPA DE COBRADORES (PARA ETIQUETAS Y FILTRO DE 30+ RUTAS)
        let queryPersonal = supabaseClient
            .from('personal')
            .select('id, nombres, apellidos, usuario, rol, supervisor_id, estado')
            .eq('rol', 'cobrador');

        if (rolActual === 'supervisor' && idUsuarioActual) {
            queryPersonal = queryPersonal.eq('supervisor_id', idUsuarioActual);
        }

        const { data: listaCobradores } = await queryPersonal;
        const cobradoresDisponibles = listaCobradores || [];
        const idsCobsPermitidos = cobradoresDisponibles.map(p => p.id);

        const mapCobradores = {};
        cobradoresDisponibles.forEach(p => {
            const nom = `${p.nombres || ''} ${p.apellidos || ''}`.trim() || p.usuario || `COBRADOR #${p.id}`;
            mapCobradores[p.id] = nom.toUpperCase();
        });
        window.mapCobradoresGestionMora = mapCobradores;

        // 1B. TRAEMOS CRÉDITOS ACTIVOS Y CONGELADOS (RESTRINGIDO SI ES SUPERVISOR)
        let creditosTodos = [];
        if (rolActual === 'supervisor' && idsCobsPermitidos.length === 0) {
            creditosTodos = [];
        } else {
            let queryCred = supabaseClient
                .from('creditos')
                .select(`id, numero_credito_ruta, cobrador_id, monto_capital, total_pagar, monto_mora, saldo_pendiente, fecha_emision, tasa_interes, estado, clientes!inner(id, nombres, apellidos, cedula), historial_pagos(abono_total)`)
                .in('estado', ['activo', 'congelado'])
                .order('fecha_emision', { ascending: true });

            if (rolActual === 'supervisor') {
                queryCred = queryCred.in('cobrador_id', idsCobsPermitidos);
            }

            const { data: creditosActivos, error } = await queryCred;
            if (error) throw error;
            creditosTodos = creditosActivos || [];
        }

        // 1C. CONTEOS POR GAVETA PARA EL SELECTOR SUPERIOR
        let totalGerencia = 0;
        let totalRutas = 0;
        const conteoPorCobrador = {};

        creditosTodos.forEach(cre => {
            const esCob = cre.cobrador_id !== null && cre.cobrador_id !== undefined && cre.cobrador_id !== '';
            if (esCob) {
                totalRutas++;
                conteoPorCobrador[cre.cobrador_id] = (conteoPorCobrador[cre.cobrador_id] || 0) + 1;
            } else {
                totalGerencia++;
            }
        });

        // 1D. INYECTAMOS EL SELECTOR DE CARTERA ARRIBA DE LA TABLA (SIN TOCAR index.html)
        let barraCartera = document.getElementById('barra-filtro-cartera-mora');
        if (!barraCartera) {
            barraCartera = document.createElement('div');
            barraCartera.id = 'barra-filtro-cartera-mora';
            barraCartera.style.cssText = 'display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 10px; margin-bottom: 14px; padding: 12px 14px; background: #f8fafc; border: 1px solid #cbd5e1; border-left: 5px solid #0f172a; border-radius: 8px;';
            contenedor.parentNode.insertBefore(barraCartera, contenedor);
        }

        const cobradoresOrdenados = [...cobradoresDisponibles].sort((a, b) => {
            const cA = conteoPorCobrador[a.id] || 0;
            const cB = conteoPorCobrador[b.id] || 0;
            if (cB !== cA) return cB - cA;
            return (mapCobradores[a.id] || '').localeCompare(mapCobradores[b.id] || '');
        });

        const opcionesCobradoresHTML = cobradoresOrdenados.map(p => {
            const cnt = conteoPorCobrador[p.id] || 0;
            return `<option value="cob_${p.id}">🏍️ ${mapCobradores[p.id]} (${cnt})</option>`;
        }).join('');

        let opcionesCarteraHTML = '';
        if (rolActual === 'gerente') {
            opcionesCarteraHTML = `
                <option value="gerencia">👑 Solo Gerencia — Cartera Privada (${totalGerencia})</option>
                <option value="rutas">🏍️ Solo Rutas de Cobradores (${totalRutas})</option>
                <option value="todos">🌐 Empresa Completa — Todos (${creditosTodos.length})</option>
                ${opcionesCobradoresHTML ? `<optgroup label="— Filtrar por Cobrador Específico —">${opcionesCobradoresHTML}</optgroup>` : ''}
            `;
        } else {
            opcionesCarteraHTML = `
                <option value="rutas">🌐 Todos mis Cobradores Asignados (${totalRutas})</option>
                ${opcionesCobradoresHTML}
            `;
        }

        barraCartera.innerHTML = `
            <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">
                <span style="font-size: 12px; font-weight: 900; color: #0f172a; text-transform: uppercase;">📂 Cartera / Gaveta:</span>
                <select id="filtro-cartera-gestion-mora" onchange="cambiarCarteraGestionMora(this.value)" style="padding: 8px 12px; border: 1px solid #94a3b8; border-radius: 6px; font-size: 13px; font-weight: 800; color: #0f172a; background: #ffffff; cursor: pointer; min-width: 260px;">
                    ${opcionesCarteraHTML}
                </select>
            </div>
            <div style="font-size: 11px; color: #475569; font-weight: bold;">
                🔒 Las moras y congelamientos en rutas solo se aplican manualmente desde aquí.
            </div>
        `;

        const selectCartera = document.getElementById('filtro-cartera-gestion-mora');
        if (selectCartera) {
            const existeValor = Array.from(selectCartera.options).some(o => o.value === window.carteraActivaGestionMora);
            if (!existeValor) {
                window.carteraActivaGestionMora = rolActual === 'gerente' ? 'gerencia' : 'rutas';
            }
            selectCartera.value = window.carteraActivaGestionMora;
        }

        // 1E. FILTRAMOS POR LA CARTERA SELECCIONADA
        const carteraElegida = window.carteraActivaGestionMora;
        let creditosDeCartera = creditosTodos.filter(cre => {
            const esCob = cre.cobrador_id !== null && cre.cobrador_id !== undefined && cre.cobrador_id !== '';
            if (carteraElegida === 'gerencia') return !esCob;
            if (carteraElegida === 'rutas') return esCob;
            if (carteraElegida === 'todos') return true;
            if (carteraElegida.startsWith('cob_')) {
                const idBuscado = carteraElegida.replace('cob_', '');
                return esCob && String(cre.cobrador_id) === idBuscado;
            }
            return !esCob;
        });

        // 🌟 HISTORIAL PARA CALCULAR EL "N° DE CRÉDITO DEL CLIENTE" AISLADO POR GAVETA
        const { data: historialTodos } = await supabaseClient
            .from('creditos')
            .select('id, cliente_id, cobrador_id')
            .order('id', { ascending: true });

        const mapNumCreditoLocal = {};
        if (historialTodos) {
            const conteoPorCliente = {};
            historialTodos.forEach(c => {
                const clave = `${c.cobrador_id || 'G'}_${c.cliente_id}`;
                conteoPorCliente[clave] = (conteoPorCliente[clave] || 0) + 1;
                mapNumCreditoLocal[c.id] = conteoPorCliente[clave];
            });
        }

        if (creditosDeCartera.length === 0) {
            contenedor.innerHTML = `<p style="color: #10b981; font-weight: bold; text-align:center; padding: 20px;">✨ Esta cartera está limpia. No hay créditos activos o congelados aquí.</p>`;
            if (selectorBuscador) selectorBuscador.innerHTML = '<option value="">🌍 TODOS LOS CLIENTES ACTIVOS</option>';
            return;
        }

        // 2. LLENAR EL SELECTOR CON LOS CLIENTES DE ESTA CARTERA (SIN REPETIR)
        if (selectorBuscador) {
            const mapClientes = new Map();
            const clientesUnicos = [];

            creditosDeCartera.forEach(cre => {
                const cli = cre.clientes;
                if (cli && cli.id && !mapClientes.has(cli.id)) {
                    mapClientes.set(cli.id, true);
                    clientesUnicos.push(cli);
                }
            });

            clientesUnicos.sort((a, b) => a.nombres.localeCompare(b.nombres));

            let opcionesHTML = '<option value="">🌍 TODOS LOS CLIENTES ACTIVOS</option>';
            clientesUnicos.forEach(cli => {
                const nombreCompleto = `${cli.nombres} ${cli.apellidos}`.toUpperCase();
                opcionesHTML += `<option value="${cli.id}">${nombreCompleto} (${cli.cedula})</option>`;
            });

            selectorBuscador.innerHTML = opcionesHTML;
            if (clienteSeleccionado && mapClientes.has(Number(clienteSeleccionado))) {
                selectorBuscador.value = clienteSeleccionado;
            } else if (clienteSeleccionado && Array.from(selectorBuscador.options).some(o => o.value === clienteSeleccionado)) {
                selectorBuscador.value = clienteSeleccionado;
            } else {
                selectorBuscador.value = '';
            }
        }

        // 3. FILTRAMOS LOS RESULTADOS SI ELEGISTE UN CLIENTE EN EL SELECTOR
        let creditosFiltrados = creditosDeCartera;
        const valorFiltro = selectorBuscador ? selectorBuscador.value : '';

        if (valorFiltro !== '') {
            creditosFiltrados = creditosFiltrados.filter(cre => cre.clientes && cre.clientes.id.toString() === valorFiltro);
        }

        if (creditosFiltrados.length === 0) {
            contenedor.innerHTML = `<p style="color: #ef4444; font-weight: bold; text-align:center;">🔍 Este cliente no tiene créditos pendientes en esta cartera.</p>`;
            return;
        }

        // 4. DIBUJAMOS LA TABLA CON LOS DATOS FILTRADOS Y MATEMÁTICAS EXACTAS
        let filasHTML = creditosFiltrados.map(cre => {
            const cli = cre.clientes || {};
            const nombreCliente = `${cli.nombres} ${cli.apellidos}`.toUpperCase();
            const esDeCobrador = cre.cobrador_id !== null && cre.cobrador_id !== undefined && cre.cobrador_id !== '';
            const idVisible = (esDeCobrador && cre.numero_credito_ruta) ? cre.numero_credito_ruta : cre.id;
            const nombreCob = esDeCobrador ? (mapCobradores[cre.cobrador_id] || `COBRADOR #${cre.cobrador_id}`) : '';

            const badgeDueno = esDeCobrador
                ? `<span style="background: #fef3c7; color: #92400e; border: 1px solid #fde68a; padding: 2px 6px; border-radius: 4px; font-size: 10px; font-weight: 900; display: inline-block; margin-top: 4px;">🏍️ ${nombreCob}</span>`
                : `<span style="background: #f1f5f9; color: #334155; border: 1px solid #cbd5e1; padding: 2px 6px; border-radius: 4px; font-size: 10px; font-weight: 800; display: inline-block; margin-top: 4px;">👑 GERENCIA</span>`;

            // ==========================================================
            // 🛡️ REFERENCIA BANCARIA Y NÚMERO DE CRÉDITO DEL CLIENTE
            // ==========================================================
            const inicialN = cli.nombres ? cli.nombres.charAt(0).toUpperCase() : '';
            const inicialA = cli.apellidos ? cli.apellidos.charAt(0).toUpperCase() : '';
            const ultimos4 = cli.cedula ? cli.cedula.slice(-4) : '0000';
            const refBancaria = `REF: ${inicialN}${inicialA}-${ultimos4}`;

            const esCongelado = cre.estado === 'congelado';
            const badgeCongelado = esCongelado ? `<span style="background: #e0f2fe; color: #0284c7; padding: 2px 6px; border-radius: 4px; font-size: 10px; margin-left: 8px;">🧊 CONGELADO</span>` : '';

            const numLocal = mapNumCreditoLocal[cre.id] || 1;
            let creCifrado = typeof cifrarNumeroCredito === 'function' ? cifrarNumeroCredito(numLocal).toUpperCase() : '';
            let etiquetaCRE = creCifrado ? `CRE #${numLocal} [${creCifrado}]` : `CRE #${numLocal}`;

            const fEmi = new Date(cre.fecha_emision);
            const dias = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
            const meses = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
            const nombreDia = dias[fEmi.getDay()];
            const diaCap = nombreDia.charAt(0).toUpperCase() + nombreDia.slice(1);
            const fechaTxt = `${diaCap} ${fEmi.getDate()}/${meses[fEmi.getMonth()]}/${fEmi.getFullYear()}`;

            // 🔥 MATEMÁTICA PURA Y DURA ALPHA
            const moraExtra = parseFloat(cre.monto_mora) || 0;
            const prestamoOriginal = parseFloat(cre.total_pagar) || 0;
            const deudaTotalReal = prestamoOriginal + moraExtra;

            const pagos = cre.historial_pagos || [];
            const totalAbonado = pagos.reduce((sum, pago) => sum + (parseFloat(pago.abono_total) || 0), 0);

            let saldoReal = deudaTotalReal - totalAbonado;
            if (saldoReal < 0) saldoReal = 0;

            const tasaOriginal = parseFloat(cre.tasa_interes) || 20;

            return `
            <tr style="border-bottom: 1px solid #e2e8f0; transition: background 0.2s; ${esCongelado ? 'background: #f8fafc; border-left: 4px solid #0284c7;' : ''}" onmouseover="this.style.background='#f1f5f9'" onmouseout="this.style.background='${esCongelado ? '#f8fafc' : 'transparent'}'">
                <td style="padding: 12px; font-size: 12px;">
                    <div style="color: #64748b; font-weight: bold; font-size: 10px; margin-bottom: 4px; letter-spacing: 0.5px;">ID: ${idVisible} | ${refBancaria}</div>
                    <span style="background: #e0f2fe; color: #0369a1; padding: 3px 6px; border-radius: 4px; font-weight: bold;">${etiquetaCRE}</span>
                    <div>${badgeDueno}</div>
                </td>
                <td style="padding: 12px; font-weight: bold; font-size: 13px;">${nombreCliente} ${badgeCongelado}</td>
                <td style="padding: 12px; font-size: 12px; color: #475569;">${fechaTxt}</td>
                <td style="padding: 12px; text-align: center; font-weight: bold;">$${parseFloat(cre.monto_capital).toFixed(2)}</td>
                <td style="padding: 12px; text-align: center; color: #ca8a04; font-weight: bold;">$${deudaTotalReal.toFixed(2)}</td>
                <td style="padding: 12px; text-align: center; color: #16a34a; font-weight: bold;">$${totalAbonado.toFixed(2)}</td>
                <td style="padding: 12px; text-align: center; color: #ef4444; font-weight: 900;">$${saldoReal.toFixed(2)}</td>
                <td style="padding: 12px; text-align: center;">
                    <button onclick="abrirPanelSancion(${cre.id}, '${nombreCliente.replace(/'/g, "\\'")}', ${cre.monto_capital}, ${deudaTotalReal}, ${saldoReal}, ${tasaOriginal}, '${cre.estado}', '${etiquetaCRE}', '${refBancaria}')" style="background: #0f172a; color: white; border: none; padding: 6px 12px; border-radius: 5px; font-weight: bold; cursor: pointer; box-shadow: 0 2px 4px rgba(0,0,0,0.1);">
                        ⚙️ GESTIONAR
                    </button>
                </td>
            </tr>`;
        }).join('');

        contenedor.innerHTML = `
        <table style="width: 100%; border-collapse: collapse; min-width: 800px;">
            <thead>
                <tr style="background: #f1f5f9; text-align: left; border-bottom: 2px solid #cbd5e1;">
                    <th style="padding: 12px; font-size: 12px;">N° CRÉDITO / CARTERA</th>
                    <th style="padding: 12px; font-size: 12px;">CLIENTE</th>
                    <th style="padding: 12px; font-size: 12px;">EMISIÓN</th>
                    <th style="padding: 12px; font-size: 12px; text-align: center;">CAPITAL INTACTO</th>
                    <th style="padding: 12px; font-size: 12px; text-align: center;">TOTAL A PAGAR</th>
                    <th style="padding: 12px; font-size: 12px; text-align: center;">ABONOS</th>
                    <th style="padding: 12px; font-size: 12px; text-align: center;">SALDO ACTUAL</th>
                    <th style="padding: 12px; font-size: 12px; text-align: center;">ACCIÓN</th>
                </tr>
            </thead>
            <tbody>${filasHTML}</tbody>
        </table>`;
    } catch (error) {
        contenedor.innerHTML = `<p style="color:red; text-align:center;">❌ Error: ${error.message}</p>`;
    }
};

// =========================================================================
// ⚙️ PANEL VISUAL DE SANCIONES (BLINDADO CON TASA ORIGINAL + DUEÑO DE RUTA)
// =========================================================================
window.abrirPanelSancion = async function(idCredito, nombreCliente, capital, total, saldo, tasaOriginal, estadoActual, etiquetaCRE, refBancaria) {
    if (window.sesionAlpha && window.sesionAlpha.rol === 'cobrador') {
        alert('🔒 Acceso restringido: solo Gerencia puede gestionar moras o convenios.');
        return;
    }

    const capitalNum = parseFloat(capital) || 1;
    const saldoNum = parseFloat(saldo) || 0;
    let interesPorcentaje = parseFloat(tasaOriginal) || 20;
    let idVisibleModal = idCredito;
    let badgeCarteraModal = `<div style="margin-top: 8px; display: inline-block; background: rgba(255,255,255,0.12); color: #e2e8f0; padding: 3px 10px; border-radius: 20px; font-size: 10px; font-weight: 800;">👑 CARTERA PRIVADA GERENCIA</div>`;

    // 🛡️ BLINDAJE: Consultamos tasa real + dueño del crédito directo en Supabase
    try {
        const { data: credReal } = await supabaseClient
            .from('creditos')
            .select('tasa_interes, cobrador_id, numero_credito_ruta')
            .eq('id', idCredito)
            .single();

        if (credReal) {
            if (credReal.tasa_interes !== null && credReal.tasa_interes !== undefined) {
                interesPorcentaje = parseFloat(credReal.tasa_interes);
            }
            if (credReal.cobrador_id !== null && credReal.cobrador_id !== undefined && credReal.cobrador_id !== '') {
                idVisibleModal = credReal.numero_credito_ruta || idCredito;
                let nombreCobModal = window.mapCobradoresGestionMora?.[credReal.cobrador_id] || '';
                if (!nombreCobModal) {
                    const { data: cobData } = await supabaseClient
                        .from('personal')
                        .select('nombres, apellidos, usuario')
                        .eq('id', credReal.cobrador_id)
                        .maybeSingle();
                    if (cobData) {
                        nombreCobModal = (`${cobData.nombres || ''} ${cobData.apellidos || ''}`.trim() || cobData.usuario || `COBRADOR #${credReal.cobrador_id}`).toUpperCase();
                    }
                }
                badgeCarteraModal = `<div style="margin-top: 8px; display: inline-block; background: #fef3c7; color: #92400e; padding: 4px 10px; border-radius: 20px; font-size: 11px; font-weight: 900;">🏍️ RUTA: ${nombreCobModal || `COBRADOR #${credReal.cobrador_id}`}</div>`;
            }
        }
    } catch (err) {
        console.warn("⚠️ No se pudo verificar datos del crédito en BD, usando respaldo:", err);
    }

    const esCongelado = estadoActual === 'congelado';

    const multaSobreCapital = capitalNum * (interesPorcentaje / 100);
    const multaSobreSaldo = saldoNum * (interesPorcentaje / 100);

    const modalId = 'modal-sancion-alpha';
    const modalPrevio = document.getElementById(modalId);
    if (modalPrevio) modalPrevio.remove();

    const btnAvisoGraciaHTML = esCongelado
        ? `<button disabled style="padding: 12px; background: #fef08a; color: #a16207; border: none; border-radius: 8px; font-weight: bold; cursor: not-allowed; display: flex; justify-content: space-between; align-items: center;"><span>📲 Aviso Periodo de Gracia (BLOQUEADO)</span></button>`
        : `<button onclick="enviarAvisoGraciaSMS(${idCredito}, '${nombreCliente.replace(/'/g, "\\'")}', ${saldoNum}, '${etiquetaCRE}', '${refBancaria}')" style="padding: 12px; background: #eab308; color: #422006; border: none; border-radius: 8px; font-weight: bold; cursor: pointer; display: flex; justify-content: space-between; align-items: center; box-shadow: 0 4px 6px rgba(234, 179, 8, 0.2); transition: 0.2s;" onmouseover="this.style.background='#ca8a04'" onmouseout="this.style.background='#eab308'"><span>📲 Enviar Aviso de Gracia</span><span style="background: rgba(255,255,255,0.4); padding: 3px 8px; border-radius: 4px; font-size: 11px;">Periodo de Gracia</span></button>`;

    const btnCapitalHTML = esCongelado
        ? `<button disabled style="padding: 12px; background: #fca5a5; color: white; border: none; border-radius: 8px; font-weight: bold; cursor: not-allowed; display: flex; justify-content: space-between; align-items: center;"><span>🚨 Mora s/ Capital (BLOQUEADO)</span></button>`
        : `<button onclick="aplicarMoraSobreCapital(${idCredito}, ${multaSobreCapital}, ${saldoNum}, '${etiquetaCRE}')" style="padding: 12px; background: #dc2626; color: white; border: none; border-radius: 8px; font-weight: bold; cursor: pointer; display: flex; justify-content: space-between; align-items: center; box-shadow: 0 4px 6px rgba(220, 38, 38, 0.2);"><span>🚨 Mora s/ Capital</span><span style="background: rgba(255,255,255,0.2); padding: 3px 8px; border-radius: 4px;">Sumar $${multaSobreCapital.toFixed(2)}</span></button>`;

    const btnSaldoHTML = esCongelado
        ? `<button disabled style="padding: 12px; background: #fdba74; color: white; border: none; border-radius: 8px; font-weight: bold; cursor: not-allowed; display: flex; justify-content: space-between; align-items: center;"><span>⚡ Mora s/ Saldo (BLOQUEADO)</span></button>`
        : `<button onclick="aplicarMoraSobreSaldo(${idCredito}, ${multaSobreSaldo}, ${saldoNum}, '${etiquetaCRE}')" style="padding: 12px; background: #ea580c; color: white; border: none; border-radius: 8px; font-weight: bold; cursor: pointer; display: flex; justify-content: space-between; align-items: center; box-shadow: 0 4px 6px rgba(234, 88, 12, 0.2);"><span>⚡ Mora s/ Saldo</span><span style="background: rgba(255,255,255,0.2); padding: 3px 8px; border-radius: 4px;">Sumar $${multaSobreSaldo.toFixed(2)}</span></button>`;

    const btnCongelarHTML = esCongelado
        ? `<button onclick="alternarCongelamiento(${idCredito}, 'activo', '${etiquetaCRE}', ${saldoNum})" style="padding: 12px; background: #f59e0b; color: white; border: none; border-radius: 8px; font-weight: bold; cursor: pointer; display: flex; justify-content: space-between; align-items: center; box-shadow: 0 4px 6px rgba(245, 158, 11, 0.2);"><span>🔥 Descongelar Cuenta</span><span style="background: rgba(255,255,255,0.2); padding: 3px 8px; border-radius: 4px;">Reactivar recargos</span></button>`
        : `<button onclick="alternarCongelamiento(${idCredito}, 'congelado', '${etiquetaCRE}', ${saldoNum})" style="padding: 12px; background: #0284c7; color: white; border: none; border-radius: 8px; font-weight: bold; cursor: pointer; display: flex; justify-content: space-between; align-items: center; box-shadow: 0 4px 6px rgba(2, 132, 199, 0.2);"><span>🧊 Congelar Cuenta</span><span style="background: rgba(255,255,255,0.2); padding: 3px 8px; border-radius: 4px;">Pausar recargos</span></button>`;

    const btnPerdonarHTML = esCongelado
        ? `<button disabled style="padding: 12px; background: #86efac; color: white; border: none; border-radius: 8px; font-weight: bold; cursor: not-allowed; display: flex; justify-content: space-between; align-items: center;"><span>🛡️ Perdonar este mes (BLOQUEADO)</span></button>`
        : `<button onclick="perdonarMoraEsteMes(${idCredito}, '${etiquetaCRE}')" style="padding: 12px; background: #10b981; color: white; border: none; border-radius: 8px; font-weight: bold; cursor: pointer; display: flex; justify-content: space-between; align-items: center; box-shadow: 0 4px 6px rgba(16, 185, 129, 0.2);"><span>🛡️ Perdonar este mes</span><span style="background: rgba(255,255,255,0.2); padding: 3px 8px; border-radius: 4px;">Pausar 30 días</span></button>`;

    const btnRolloverHTML = esCongelado
        ? `<button disabled style="padding: 12px; background: #d8b4fe; color: white; border: none; border-radius: 8px; font-weight: bold; cursor: not-allowed; display: flex; justify-content: space-between; align-items: center;"><span>🔄 Renovar Plazo (BLOQUEADO)</span></button>`
        : `<button onclick="renovarPlazoCredito(${idCredito}, '${etiquetaCRE}')" style="padding: 12px; background: #8b5cf6; color: white; border: none; border-radius: 8px; font-weight: bold; cursor: pointer; display: flex; justify-content: space-between; align-items: center; box-shadow: 0 4px 6px rgba(139, 92, 246, 0.2); transition: 0.2s;" onmouseover="this.style.background='#7c3aed'" onmouseout="this.style.background='#8b5cf6'"><span>🔄 Renovar Plazo (Solo pagó Interés)</span><span style="background: rgba(255,255,255,0.2); padding: 3px 8px; border-radius: 4px;">Recalcular</span></button>`;

    const btnHistorialHTML = `<button onclick="verHistorialMoras(${idCredito}, '${nombreCliente.replace(/'/g, "\\'")}')" style="margin-top: 5px; padding: 10px; background: #f8fafc; color: #334155; border: 1px dashed #94a3b8; border-radius: 8px; font-weight: bold; cursor: pointer; display: flex; justify-content: center; align-items: center; gap: 8px; transition: all 0.2s;" onmouseover="this.style.background='#f1f5f9'" onmouseout="this.style.background='#f8fafc'"><span>📜 Ver Historial de Moras y Perdones</span></button>`;

    const modalHTML = `
    <div id="${modalId}" style="position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: rgba(15, 23, 42, 0.8); display: flex; justify-content: center; align-items: center; z-index: 9999; padding: 20px; backdrop-filter: blur(4px);">
        <div style="background: white; border-radius: 12px; width: 100%; max-width: 450px; box-shadow: 0 25px 50px -12px rgba(0,0,0,0.5); overflow: hidden;">
            <div style="background: #0f172a; padding: 20px; text-align: center;">
                <h3 style="margin: 0; color: white; font-size: 18px;">⚖️ Panel de Resolución de Cartera</h3>
                <p style="margin: 8px 0 2px 0; color: #94a3b8; font-size: 11px; font-weight: bold; letter-spacing: 0.5px;">ID: ${idVisibleModal} | ${refBancaria || 'REF: NO-DATA'}</p>
                <p style="margin: 0 0 5px 0; color: #ca8a04; font-weight: bold; font-size: 16px;">${etiquetaCRE || 'CRE #'}</p>
                <p style="margin: 5px 0 0 0; color: #f8fafc; font-size: 14px; text-transform: uppercase;">${nombreCliente}</p>
                ${badgeCarteraModal}
                ${esCongelado ? '<div style="margin-top: 8px; display: inline-block; background: #e0f2fe; color: #0284c7; padding: 4px 10px; border-radius: 20px; font-size: 11px; font-weight: bold;">🧊 CUENTA CONGELADA Y PROTEGIDA</div>' : ''}
            </div>
            <div style="padding: 20px; background: #f8fafc; border-bottom: 1px solid #e2e8f0;">
                <div style="display: flex; justify-content: space-between; margin-bottom: 10px;">
                    <span style="color: #64748b; font-size: 13px; font-weight: bold;">Capital Protegido:</span>
                    <span style="color: #0f172a; font-weight: 900; font-size: 13px;">$${capitalNum.toFixed(2)}</span>
                </div>
                <div style="display: flex; justify-content: space-between; margin-bottom: 10px;">
                    <span style="color: #64748b; font-size: 13px; font-weight: bold;">Interés del Contrato Original:</span>
                    <span style="color: #0f172a; font-weight: 900; font-size: 13px;">${interesPorcentaje}%</span>
                </div>
                <div style="display: flex; justify-content: space-between; padding-top: 12px; border-top: 2px dashed #cbd5e1;">
                    <span style="color: #ef4444; font-weight: bold; font-size: 15px;">Saldo Pendiente Actual:</span>
                    <span style="color: #ef4444; font-weight: 900; font-size: 20px;">$${saldoNum.toFixed(2)}</span>
                </div>
            </div>
            <div style="padding: 20px; display: flex; flex-direction: column; gap: 12px;">
                ${btnAvisoGraciaHTML}
                ${btnCapitalHTML}
                ${btnSaldoHTML}
                ${btnCongelarHTML}
                ${btnPerdonarHTML}
                ${btnRolloverHTML}
                ${btnHistorialHTML}
            </div>
            <div style="padding: 15px 20px; background: #f1f5f9; text-align: center;">
                <button onclick="document.getElementById('${modalId}').remove()" style="padding: 10px 25px; background: white; color: #64748b; border: 1px solid #cbd5e1; border-radius: 8px; font-weight: bold; cursor: pointer; box-shadow: 0 2px 4px rgba(0,0,0,0.05);">Cancelar y Cerrar</button>
            </div>
        </div>
    </div>`;
    document.body.insertAdjacentHTML('beforeend', modalHTML);
};

// =========================================================================
// 🔌 MOTORES DE RESOLUCIÓN INDIVIDUAL (CONECTADOS A SUPABASE Y CENTRAL ALPHA)
// =========================================================================

// 1. EL BOTÓN ROJO: MORA S/ CAPITAL
window.aplicarMoraSobreCapital = async function(idCredito, cantidadASumar, saldoActual, etiquetaCRE) {
    if (!confirm(`🚨 ¿Está seguro de sumar $${parseFloat(cantidadASumar).toFixed(2)} por MORA SOBRE CAPITAL?`)) return;

    try {
        const { data: credito, error: errBusq } = await supabaseClient
            .from('creditos')
            .select('monto_mora, saldo_pendiente, fecha_emision, num_cuotas, frecuencia_pago, fecha_vencimiento_actual, clientes(nombres, apellidos, cedula, whatsapp)')
            .eq('id', idCredito).single();
        if (errBusq) throw errBusq;

        const moraAnterior = parseFloat(credito.monto_mora) || 0;
        const saldoAnterior = parseFloat(saldoActual) || parseFloat(credito.saldo_pendiente);

        const nuevaMora = moraAnterior + parseFloat(cantidadASumar);
        const nuevoSaldo = saldoAnterior + parseFloat(cantidadASumar);

        const numeroCuotas = parseInt(credito.num_cuotas) || 1;
        const frecuencia = (credito.frecuencia_pago || '').toLowerCase();

        const esDiario = frecuencia.includes('diario') || frecuencia.includes('diaria');
        const esMensualUnico = frecuencia.includes('mensual') && numeroCuotas === 1;

        let diasExtension = 1;
        if (esDiario || esMensualUnico) {
            diasExtension = numeroCuotas;
            if (frecuencia.includes('mensual')) diasExtension = 30;
        } else {
            if (frecuencia.includes('semanal')) diasExtension = 7;
            else if (frecuencia.includes('quincenal')) diasExtension = 15;
            else if (frecuencia.includes('mensual')) diasExtension = 30;
        }

        const fechaEmi = new Date(credito.fecha_emision);
        fechaEmi.setHours(0, 0, 0, 0);

        let fechaBase;
        if (credito.fecha_vencimiento_actual) {
            const partes = credito.fecha_vencimiento_actual.split('-');
            fechaBase = new Date(partes[0], partes[1] - 1, partes[2]);
            fechaBase.setHours(0, 0, 0, 0);
        }

        if (!fechaBase || isNaN(fechaBase.getTime()) || fechaBase <= fechaEmi) {
            fechaBase = new Date(fechaEmi);
            if (frecuencia.includes('mensual')) fechaBase.setMonth(fechaBase.getMonth() + numeroCuotas);
            else if (frecuencia.includes('quincenal')) fechaBase.setDate(fechaBase.getDate() + (numeroCuotas * 15));
            else if (frecuencia.includes('semanal')) fechaBase.setDate(fechaBase.getDate() + (numeroCuotas * 7));
            else fechaBase.setDate(fechaBase.getDate() + numeroCuotas);
        }

        if (frecuencia.includes('mensual')) {
            fechaBase.setMonth(fechaBase.getMonth() + 1);
        } else {
            fechaBase.setDate(fechaBase.getDate() + diasExtension);
        }
        const año = fechaBase.getFullYear();
        const mes = String(fechaBase.getMonth() + 1).padStart(2, '0');
        const dia = String(fechaBase.getDate()).padStart(2, '0');
        const nuevaFechaVencimiento = `${año}-${mes}-${dia}`;

        const { error } = await supabaseClient.from('creditos').update({
            saldo_pendiente: Number(nuevoSaldo.toFixed(2)),
            monto_mora: Number(nuevaMora.toFixed(2)),
            fecha_vencimiento_actual: nuevaFechaVencimiento
        }).eq('id', idCredito);

        if (error) throw error;

        await supabaseClient.from('historial_moras').insert({
            credito_id: idCredito,
            tipo_accion: 'Mora s/ Capital',
            monto_castigo: Number(cantidadASumar.toFixed(2)),
            detalle: `Mora aplicada. Nuevo ciclo extendido por ${diasExtension} días. Próximo vencimiento: ${dia}/${mes}/${año}.`
        });

        const nombreModal = `${credito.clientes?.nombres || ''} ${credito.clientes?.apellidos || ''}`.trim().toUpperCase();
        const canalElegido = typeof window.elegirCanalComunicacionAlpha === 'function'
            ? await window.elegirCanalComunicacionAlpha({
                titulo: 'Notificar Mora sobre Capital',
                subtitulo: `👤 ${nombreModal} • Multa $${parseFloat(cantidadASumar).toFixed(2)}`,
                conImagen: false
            })
            : 'ninguno';

        if (canalElegido !== 'ninguno' && typeof window.notificarResolucionManualSMS === 'function') {
            await window.notificarResolucionManualSMS(credito.clientes, etiquetaCRE, 'mora_capital', cantidadASumar, nuevoSaldo, "", null, canalElegido);
        }

        alert(`✅ Proceso completado.\nEl cliente ha sido renovado por ${diasExtension} días y sale de la ruta y alertas.`);

        if (document.getElementById('modal-sancion-alpha')) document.getElementById('modal-sancion-alpha').remove();

        setTimeout(() => {
            if (typeof window.despertarRobotDashboard === 'function') window.despertarRobotDashboard();
            if (typeof cargarTablaGestionMora === 'function') cargarTablaGestionMora();
        }, 500);

    } catch (error) {
        console.error("Error en Mora Capital:", error);
        alert("❌ Error al procesar: " + error.message);
    }
};

// 2. EL BOTÓN NARANJA: MORA S/ SALDO
window.aplicarMoraSobreSaldo = async function(idCredito, cantidadASumar, saldoActual, etiquetaCRE) {
    if (!confirm(`⚡ ¿Está seguro de sumar $${parseFloat(cantidadASumar).toFixed(2)} por MORA SOBRE SALDO?`)) return;

    try {
        const { data: credito, error: errBusq } = await supabaseClient
            .from('creditos')
            .select('monto_mora, saldo_pendiente, fecha_emision, num_cuotas, frecuencia_pago, fecha_vencimiento_actual, clientes(nombres, apellidos, cedula, whatsapp)')
            .eq('id', idCredito).single();
        if (errBusq) throw errBusq;

        const moraAnterior = parseFloat(credito.monto_mora) || 0;
        const saldoAnterior = parseFloat(saldoActual) || parseFloat(credito.saldo_pendiente);

        const nuevaMora = moraAnterior + parseFloat(cantidadASumar);
        const nuevoSaldo = saldoAnterior + parseFloat(cantidadASumar);

        const numeroCuotas = parseInt(credito.num_cuotas) || 1;
        const frecuencia = (credito.frecuencia_pago || '').toLowerCase();

        const esDiario = frecuencia.includes('diario') || frecuencia.includes('diaria');
        const esMensualUnico = frecuencia.includes('mensual') && numeroCuotas === 1;

        let diasExtension = 1;
        if (esDiario || esMensualUnico) {
            diasExtension = numeroCuotas;
            if (frecuencia.includes('mensual')) diasExtension = 30;
        } else {
            if (frecuencia.includes('semanal')) diasExtension = 7;
            else if (frecuencia.includes('quincenal')) diasExtension = 15;
            else if (frecuencia.includes('mensual')) diasExtension = 30;
        }

        let fechaBase = new Date();
        fechaBase.setHours(0, 0, 0, 0);
        fechaBase.setDate(fechaBase.getDate() + diasExtension);

        const año = fechaBase.getFullYear();
        const mes = String(fechaBase.getMonth() + 1).padStart(2, '0');
        const dia = String(fechaBase.getDate()).padStart(2, '0');
        const nuevaFechaVencimiento = `${año}-${mes}-${dia}`;

        const { error } = await supabaseClient.from('creditos').update({
            saldo_pendiente: Number(nuevoSaldo.toFixed(2)),
            monto_mora: Number(nuevaMora.toFixed(2)),
            fecha_vencimiento_actual: nuevaFechaVencimiento
        }).eq('id', idCredito);

        if (error) throw error;

        await supabaseClient.from('historial_moras').insert({
            credito_id: idCredito,
            tipo_accion: 'Mora s/ Saldo',
            monto_castigo: Number(cantidadASumar.toFixed(2)),
            detalle: `Mora aplicada manualmente. Nuevo ciclo extendido por ${diasExtension} días. Próximo vencimiento: ${dia}/${mes}/${año}.`
        });

        const nombreModal = `${credito.clientes?.nombres || ''} ${credito.clientes?.apellidos || ''}`.trim().toUpperCase();
        const canalElegido = typeof window.elegirCanalComunicacionAlpha === 'function'
            ? await window.elegirCanalComunicacionAlpha({
                titulo: 'Notificar Mora sobre Saldo',
                subtitulo: `👤 ${nombreModal} • Multa $${parseFloat(cantidadASumar).toFixed(2)}`,
                conImagen: false
            })
            : 'ninguno';

        if (canalElegido !== 'ninguno' && typeof window.notificarResolucionManualSMS === 'function') {
            await window.notificarResolucionManualSMS(credito.clientes, etiquetaCRE, 'mora_saldo', cantidadASumar, nuevoSaldo, "", null, canalElegido);
        }

        alert(`✅ Proceso completado.\nEl cliente ha sido renovado por ${diasExtension} días y sale de la ruta y alertas.`);

        if (document.getElementById('modal-sancion-alpha')) document.getElementById('modal-sancion-alpha').remove();

        setTimeout(() => {
            if (typeof window.despertarRobotDashboard === 'function') window.despertarRobotDashboard();
            if (typeof cargarTablaGestionMora === 'function') cargarTablaGestionMora();
        }, 500);

    } catch (error) {
        console.error("Error en Mora Saldo:", error);
        alert("❌ Error al procesar: " + error.message);
    }
};

// 3. EL BOTÓN VERDE: PERDONAR ESTE MES
window.perdonarMoraEsteMes = async function(idCredito, etiquetaCRE) {
    if (!confirm("🛡️ ¿Desea PERDONAR LA MORA y patear la fecha para el próximo ciclo sin multas?")) return;

    try {
        const { data: credito, error: errBusq } = await supabaseClient
            .from('creditos')
            .select('total_pagar, monto_mora, fecha_emision, num_cuotas, frecuencia_pago, fecha_vencimiento_actual, saldo_pendiente, clientes(nombres, apellidos, cedula, whatsapp), historial_pagos(abono_total)')
            .eq('id', idCredito).single();
        if (errBusq) throw errBusq;

        const pagos = credito.historial_pagos || [];
        const totalAbonado = pagos.reduce((sum, pago) => sum + (parseFloat(pago.abono_total) || 0), 0);
        const moraActual = parseFloat(credito.monto_mora) || 0;
        const deudaTotalOriginal = parseFloat(credito.total_pagar) || 0;

        let saldoMatematicoReal = (deudaTotalOriginal + moraActual) - totalAbonado;
        if (saldoMatematicoReal < 0) saldoMatematicoReal = 0;

        const numeroCuotas = parseInt(credito.num_cuotas) || 1;
        const frecuencia = (credito.frecuencia_pago || '').toLowerCase();

        let diasExtension = 1;
        let textoInteligente = "";

        if (frecuencia.includes('mensual')) {
            diasExtension = numeroCuotas * 30;
            textoInteligente = numeroCuotas === 1 ? "1 mes" : `${numeroCuotas} meses`;
        } else if (frecuencia.includes('quincenal')) {
            diasExtension = numeroCuotas * 15;
            textoInteligente = numeroCuotas === 1 ? "1 quincena" : `${numeroCuotas} quincenas`;
        } else if (frecuencia.includes('semanal')) {
            diasExtension = numeroCuotas * 7;
            textoInteligente = numeroCuotas === 1 ? "1 semana" : `${numeroCuotas} semanas`;
        } else {
            diasExtension = numeroCuotas;
            textoInteligente = `${numeroCuotas} días`;
        }

        let fechaBase = new Date();
        fechaBase.setHours(0, 0, 0, 0);
        fechaBase.setDate(fechaBase.getDate() + diasExtension);

        const año = fechaBase.getFullYear();
        const mes = String(fechaBase.getMonth() + 1).padStart(2, '0');
        const dia = String(fechaBase.getDate()).padStart(2, '0');
        const nuevaFechaVencimiento = `${año}-${mes}-${dia}`;

        const { error } = await supabaseClient.from('creditos').update({
            fecha_vencimiento_actual: nuevaFechaVencimiento
        }).eq('id', idCredito);

        if (error) throw error;

        await supabaseClient.from('historial_moras').insert({
            credito_id: idCredito,
            tipo_accion: 'Perdón de Mora (Social)',
            monto_castigo: 0.00,
            detalle: `Perdón manual aplicado. Nuevo ciclo extendido por ${textoInteligente} sin recargo. Próximo vencimiento: ${dia}/${mes}/${año}.`
        });

        const nombreModal = `${credito.clientes?.nombres || ''} ${credito.clientes?.apellidos || ''}`.trim().toUpperCase();
        const canalElegido = typeof window.elegirCanalComunicacionAlpha === 'function'
            ? await window.elegirCanalComunicacionAlpha({
                titulo: 'Notificar Perdón de Mora',
                subtitulo: `👤 ${nombreModal} • Extensión: ${textoInteligente}`,
                conImagen: false
            })
            : 'ninguno';

        if (canalElegido !== 'ninguno' && typeof window.notificarResolucionManualSMS === 'function') {
            await window.notificarResolucionManualSMS(credito.clientes, etiquetaCRE, 'perdonar', textoInteligente, saldoMatematicoReal, "", null, canalElegido);
        }

        alert(`✅ Cliente perdonado.\nEl plazo ha sido extendido por ${textoInteligente} y el historial ha sido actualizado.`);

        if (document.getElementById('modal-sancion-alpha')) document.getElementById('modal-sancion-alpha').remove();

        setTimeout(() => {
            if (typeof window.despertarRobotDashboard === 'function') window.despertarRobotDashboard();
            if (typeof cargarTablaGestionMora === 'function') cargarTablaGestionMora();
        }, 500);

    } catch (error) {
        console.error("Error al Perdonar:", error);
        alert("❌ Error al procesar: " + error.message);
    }
};

// 4. EL BOTÓN MORADO: RENOVAR PLAZO (REFINANCIAMIENTO)
window.renovarPlazoCredito = async function(idCredito, etiquetaCRE) {
    if (!confirm(`🔄 RENOVACIÓN DE PLAZO INTELIGENTE\n\nEl sistema mantendrá este mismo crédito y su historial de pagos intacto.\n\nGenerará el nuevo interés sobre el saldo restante y empujará la fecha de vencimiento.\n\n¿Está seguro de proceder?`)) return;

    try {
        const { data: credito, error: errBusq } = await supabaseClient
            .from('creditos')
            .select('monto_capital, monto_mora, total_interes, total_pagar, saldo_pendiente, tasa_interes, fecha_emision, num_cuotas, frecuencia_pago, fecha_vencimiento_actual, valor_cuota, clientes(nombres, apellidos, cedula, whatsapp), historial_pagos(abono_total)')
            .eq('id', idCredito).single();

        if (errBusq) throw errBusq;

        const pagos = credito.historial_pagos || [];
        const totalAbonado = pagos.reduce((sum, p) => sum + (parseFloat(p.abono_total) || 0), 0);

        const moraAnterior = parseFloat(credito.monto_mora) || 0;
        const totalHistorico = parseFloat(credito.total_pagar) || 0;

        let saldoMatematicoReal = (totalHistorico + moraAnterior) - totalAbonado;

        if (saldoMatematicoReal <= 0) {
            alert("✅ El cliente ya no tiene deuda. El crédito está liquidado.");
            return;
        }

        const tasa = parseFloat(credito.tasa_interes) || 20;
        const nuevoInteresGenerado = saldoMatematicoReal * (tasa / 100);
        const nuevoSaldoPendiente = saldoMatematicoReal + nuevoInteresGenerado;
        const cuotaOriginal = parseFloat(credito.valor_cuota) || 0;

        const numeroCuotas = parseInt(credito.num_cuotas) || 1;
        const frecuencia = (credito.frecuencia_pago || '').toLowerCase();

        let diasExtension = 1;
        let textoInteligente = "";

        if (frecuencia.includes('mensual')) {
            diasExtension = numeroCuotas * 30;
            textoInteligente = numeroCuotas === 1 ? "1 mes" : `${numeroCuotas} meses`;
        } else if (frecuencia.includes('quincenal')) {
            diasExtension = numeroCuotas * 15;
            textoInteligente = numeroCuotas === 1 ? "1 quincena" : `${numeroCuotas} quincenas`;
        } else if (frecuencia.includes('semanal')) {
            diasExtension = numeroCuotas * 7;
            textoInteligente = numeroCuotas === 1 ? "1 semana" : `${numeroCuotas} semanas`;
        } else {
            diasExtension = numeroCuotas;
            textoInteligente = `${numeroCuotas} días`;
        }

        let fechaBase = new Date();
        fechaBase.setHours(0, 0, 0, 0);
        fechaBase.setDate(fechaBase.getDate() + diasExtension);

        const año = fechaBase.getFullYear();
        const mes = String(fechaBase.getMonth() + 1).padStart(2, '0');
        const dia = String(fechaBase.getDate()).padStart(2, '0');
        const nuevaFechaVencimiento = `${año}-${mes}-${dia}`;

        const nuevoTotalPagar = totalAbonado + nuevoSaldoPendiente;

        const { error } = await supabaseClient.from('creditos').update({
            total_pagar: Number(nuevoTotalPagar.toFixed(2)),
            saldo_pendiente: Number(nuevoSaldoPendiente.toFixed(2)),
            monto_mora: 0,
            valor_cuota: Number(cuotaOriginal.toFixed(2)),
            fecha_vencimiento_actual: nuevaFechaVencimiento
        }).eq('id', idCredito);

        if (error) throw error;

        await supabaseClient.from('historial_moras').insert({
            credito_id: idCredito,
            tipo_accion: 'Refinanciamiento de Plazo',
            monto_castigo: Number(nuevoInteresGenerado.toFixed(2)),
            detalle: `Renovación sobre Saldo Real de $${saldoMatematicoReal.toFixed(2)}. Interés cobrado: $${nuevoInteresGenerado.toFixed(2)}. Nuevo ciclo de ${textoInteligente}. Vence: ${dia}/${mes}/${año}.`
        });

        const nombreModal = `${credito.clientes?.nombres || ''} ${credito.clientes?.apellidos || ''}`.trim().toUpperCase();
        const canalElegido = typeof window.elegirCanalComunicacionAlpha === 'function'
            ? await window.elegirCanalComunicacionAlpha({
                titulo: 'Notificar Renovación de Plazo',
                subtitulo: `👤 ${nombreModal} • Nuevo Saldo: $${nuevoSaldoPendiente.toFixed(2)}`,
                conImagen: false
            })
            : 'ninguno';

        if (canalElegido !== 'ninguno' && typeof window.notificarResolucionManualSMS === 'function') {
            await window.notificarResolucionManualSMS(
                credito.clientes,
                etiquetaCRE,
                'renovar',
                nuevoInteresGenerado,
                nuevoSaldoPendiente,
                `${textoInteligente}|${dia}/${mes}/${año}`,
                null,
                canalElegido
            );
        }

        alert(`✅ Refinanciamiento completado en el mismo crédito.\nNuevo saldo: $${nuevoSaldoPendiente.toFixed(2)} • Vence el ${dia}/${mes}/${año}.`);

        if (document.getElementById('modal-sancion-alpha')) document.getElementById('modal-sancion-alpha').remove();

        setTimeout(() => {
            if (typeof window.despertarRobotDashboard === 'function') window.despertarRobotDashboard();
            if (typeof cargarTablaGestionMora === 'function') cargarTablaGestionMora();
        }, 500);

    } catch (error) {
        console.error("Error en Rollover:", error);
        alert("❌ Error al procesar: " + error.message);
    }
};

// =========================================================================
// 🧊 MOTOR PARA CONGELAR/DESCONGELAR CUENTAS (CEREBRO MATEMÁTICO INCLUIDO)
// =========================================================================
window.alternarCongelamiento = async function(idCredito, nuevoEstado, etiquetaCRE, saldoAmarilloReal) {
    let mensajeConfirmacion = nuevoEstado === 'congelado'
        ? "¿Está seguro de CONGELAR esta cuenta? Se detendrán los recargos automáticos."
        : "¿Está seguro de DESCONGELAR esta cuenta? Volverá a estar activa en el radar.";

    if (!confirm(mensajeConfirmacion)) return;

    let notaAcuerdo = '';
    let nuevaFechaVencimiento = undefined;

    if (nuevoEstado === 'congelado') {
        const resultadoAcuerdo = await new Promise((resolve) => {
            const divModal = document.createElement('div');
            divModal.innerHTML = `
            <div style="position:fixed; top:0; left:0; width:100%; height:100%; background:rgba(0,0,0,0.7); z-index:999999; display:flex; justify-content:center; align-items:center;">
                <div style="background:white; padding:30px; border-radius:12px; width:90%; max-width:400px; box-shadow: 0 10px 25px rgba(0,0,0,0.2); font-family: sans-serif;">
                    <h3 style="margin-top:0; color: #1e293b; display: flex; align-items: center; gap: 10px; font-size: 18px;">🧊 CONVENIO DE PAGO</h3>
                    <p style="color: #64748b; font-size: 13px; margin-bottom: 20px; line-height: 1.4;">Ingrese el monto y la frecuencia. El sistema calculará la próxima fecha de cobro <b>automáticamente</b>.</p>

                    <label style="display:block; font-weight:bold; margin-bottom:5px; color: #334155; font-size: 13px;">Monto a Cobrar ($): <span style="font-weight:normal; color:#94a3b8;">(Opcional)</span></label>
                    <input type="number" id="input-acuerdo-monto" placeholder="Ej: 25" style="width:100%; padding:12px; border:2px solid #0284c7; border-radius:8px; box-sizing:border-box; margin-bottom:15px; font-size:16px; font-weight:bold; outline: none; color: #0f172a;">

                    <label style="display:block; font-weight:bold; margin-bottom:5px; color: #334155; font-size: 13px;">Frecuencia del Convenio:</label>
                    <select id="select-acuerdo-frec" style="width:100%; padding:12px; border:1px solid #cbd5e1; border-radius:8px; box-sizing:border-box; margin-bottom:25px; font-size:14px; background: #f8fafc; outline: none; color: #0f172a; font-weight: bold; cursor: pointer;">
                        <option value="mensual">📊 Mensual (+30 días)</option>
                        <option value="quincenal">🌓 Quincenal (+15 días)</option>
                        <option value="semanal">🗓️ Semanal (+7 días)</option>
                        <option value="diario">📆 Diario (+1 día)</option>
                    </select>

                    <div style="display:flex; gap:10px;">
                        <button id="btn-guardar-acuerdo" style="flex:1; background:#0284c7; color:white; border:none; padding:12px; border-radius:8px; font-weight:bold; cursor:pointer; font-size: 14px; transition: 0.2s; box-shadow: 0 2px 4px rgba(2, 132, 199, 0.2);">Aceptar</button>
                        <button id="btn-cancelar-acuerdo" style="flex:1; background:#ef4444; color:white; border:none; padding:12px; border-radius:8px; font-weight:bold; cursor:pointer; font-size: 14px; transition: 0.2s; box-shadow: 0 2px 4px rgba(239, 68, 68, 0.2);">Cancelar</button>
                    </div>
                </div>
            </div>
            `;
            document.body.appendChild(divModal);

            setTimeout(() => document.getElementById('input-acuerdo-monto').focus(), 100);

            document.getElementById('btn-guardar-acuerdo').onclick = () => {
                const monto = document.getElementById('input-acuerdo-monto').value;
                const frec = document.getElementById('select-acuerdo-frec').value;
                document.body.removeChild(divModal);
                resolve({ cancelado: false, monto: monto, frec: frec });
            };

            document.getElementById('btn-cancelar-acuerdo').onclick = () => {
                document.body.removeChild(divModal);
                resolve({ cancelado: true });
            };
        });

        if (resultadoAcuerdo.cancelado) return;

        if (resultadoAcuerdo.monto) {
            notaAcuerdo = `${resultadoAcuerdo.monto} ${resultadoAcuerdo.frec}`;

            let diasSumar = 30;
            if (resultadoAcuerdo.frec === 'quincenal') diasSumar = 15;
            else if (resultadoAcuerdo.frec === 'semanal') diasSumar = 7;
            else if (resultadoAcuerdo.frec === 'diario') diasSumar = 1;

            let fechaBase = new Date();
            fechaBase.setHours(0, 0, 0, 0);
            fechaBase.setDate(fechaBase.getDate() + diasSumar);

            const añoFormato = fechaBase.getFullYear();
            const mesFormato = String(fechaBase.getMonth() + 1).padStart(2, '0');
            const diaFormato = String(fechaBase.getDate()).padStart(2, '0');

            nuevaFechaVencimiento = `${añoFormato}-${mesFormato}-${diaFormato}`;
        } else {
            notaAcuerdo = "";
            nuevaFechaVencimiento = null;
        }
    }

    try {
        const { data: credito, error: errBusq } = await supabaseClient
            .from('creditos')
            .select('monto_capital, valor_cuota, frecuencia_pago, total_pagar, num_cuotas, clientes(nombres, apellidos, cedula, whatsapp)')
            .eq('id', idCredito).single();
        if (errBusq) throw errBusq;

        let datosGuardar = {
            estado: nuevoEstado,
            acuerdo_pago: notaAcuerdo
        };

        if (nuevoEstado === 'congelado' && nuevaFechaVencimiento !== undefined) {
            datosGuardar.fecha_vencimiento_actual = nuevaFechaVencimiento;
        } else if (nuevoEstado === 'activo') {
            datosGuardar.acuerdo_pago = "";

            let hoy = new Date();
            hoy.setHours(0, 0, 0, 0);
            const año = hoy.getFullYear();
            const mes = String(hoy.getMonth() + 1).padStart(2, '0');
            const dia = String(hoy.getDate()).padStart(2, '0');
            datosGuardar.fecha_vencimiento_actual = `${año}-${mes}-${dia}`;
        }

        const { error } = await supabaseClient.from('creditos').update(datosGuardar).eq('id', idCredito);
        if (error) throw error;

        const nombreModal = `${credito.clientes?.nombres || ''} ${credito.clientes?.apellidos || ''}`.trim().toUpperCase();

        if (nuevoEstado === 'congelado') {
            const canalElegido = typeof window.elegirCanalComunicacionAlpha === 'function'
                ? await window.elegirCanalComunicacionAlpha({
                    titulo: 'Notificar Cuenta Congelada',
                    subtitulo: `👤 ${nombreModal}${notaAcuerdo ? ` • Convenio: ${notaAcuerdo}` : ''}`,
                    conImagen: false
                })
                : 'ninguno';

            if (canalElegido !== 'ninguno' && typeof window.notificarResolucionManualSMS === 'function') {
                await window.notificarResolucionManualSMS(credito.clientes, etiquetaCRE, 'congelar', 0, saldoAmarilloReal, notaAcuerdo, null, canalElegido);
            }
        } else if (nuevoEstado === 'activo') {
            const canalElegido = typeof window.elegirCanalComunicacionAlpha === 'function'
                ? await window.elegirCanalComunicacionAlpha({
                    titulo: 'Notificar Reactivación de Cuenta',
                    subtitulo: `👤 ${nombreModal}`,
                    conImagen: false
                })
                : 'ninguno';

            if (canalElegido !== 'ninguno' && typeof window.notificarResolucionManualSMS === 'function') {
                await window.notificarResolucionManualSMS(credito.clientes, etiquetaCRE, 'descongelar', 0, saldoAmarilloReal, "", credito, canalElegido);
            }
        }

        let msjExito = nuevoEstado === 'congelado'
            ? "🧊 Cuenta CONGELADA exitosamente." + (notaAcuerdo ? `\n\nPróxima fecha calculada para: ${nuevaFechaVencimiento}\nAcuerdo: ${notaAcuerdo}` : "\n\nCongelada sin acuerdo (No aparecerá en rutas).")
            : "🔥 Cuenta DESCONGELADA. El cliente vuelve al radar normal.";

        alert(msjExito);

        if (document.getElementById('modal-sancion-alpha')) document.getElementById('modal-sancion-alpha').remove();
        if (typeof window.despertarRobotDashboard === 'function') window.despertarRobotDashboard();
        if (typeof cargarTablaGestionMora === 'function') cargarTablaGestionMora();

    } catch (error) {
        console.error("Error al cambiar estado:", error);
        alert("❌ Error al procesar: " + error.message);
    }
};

// =========================================================================
// 🛠️ NOTIFICADOR UNIFICADO PARA EL PANEL DE RESOLUCIÓN MANUAL (WHATSAPP / SMS)
// =========================================================================
window.notificarResolucionManualSMS = async function(clienteObj, etiquetaCRE, tipoAccion, montoMulta, saldoActual, notaAcuerdo = "", creditoExtra = null, canalForzado = null) {
    if (!clienteObj || !clienteObj.whatsapp) {
        alert("⚠️ Notificación cancelada: El cliente no tiene número registrado.");
        return;
    }

    try {
        const nombre = `${clienteObj.nombres} ${clienteObj.apellidos}`.toUpperCase();
        const iN = (clienteObj.nombres || '').trim().charAt(0);
        const iA = (clienteObj.apellidos || '').trim().charAt(0);
        const u4 = (clienteObj.cedula || '').trim().slice(-4);
        const refFinal = `${iN}${iA}-${u4}`.toUpperCase();

        let creCifradoLimpio = "CRE # ?";
        if (etiquetaCRE) {
            const matchLetra = etiquetaCRE.match(/\[(.*?)\]/);
            if (matchLetra && matchLetra[1]) {
                creCifradoLimpio = `CRE #${matchLetra[1]}`;
            } else {
                creCifradoLimpio = etiquetaCRE;
            }
        }

        const ahora = new Date();
        const dias = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
        const meses = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

        const diaSemana = dias[ahora.getDay()];
        const diaNum = String(ahora.getDate()).padStart(2, '0');
        const mesNombre = meses[ahora.getMonth()];
        const anio = ahora.getFullYear();

        let horas = ahora.getHours();
        const minutos = String(ahora.getMinutes()).padStart(2, '0');
        const ampm = horas >= 12 ? 'p.m.' : 'a.m.';
        horas = horas % 12 || 12;
        const horaFormateada = `${String(horas).padStart(2, '0')}:${minutos} ${ampm}`;

        const fechaHoraTxt = `${diaSemana} ${diaNum}/${mesNombre}/${anio} | ${horaFormateada}`;

        const encabezadoSMS = `=== SISTEMA ALPHA ===\n${fechaHoraTxt}\n\n🆔 Ref: ${refFinal} | ${creCifradoLimpio}\n👤 Cliente: ${nombre}\n\n`;
        const pieSMS = `\n\nPor favor, comunícate con nosotros para cualquier duda.\n🚫 POR FAVOR, NO RESPONDER A ESTE MENSAJE.`;

        const encabezadoWA = `🏛️ *SISTEMA ALPHA — GESTIÓN DE CARTERA*\n📅 _${fechaHoraTxt}_\n━━━━━━━━━━━━━━━━━━━━\n🆔 *Ref:* \`${refFinal} | ${creCifradoLimpio}\`\n👤 *Cliente:* ${nombre}\n\n`;
        const pieWA = `\n━━━━━━━━━━━━━━━━━━━━\n📞 _Para cualquier consulta, comuníquese con nosotros._\n🚫 _Mensaje automático — Por favor no responder._`;

        let msjSMS = "";
        let msjWA = "";
        let etiquetaGerente = "[COPIA GESTIÓN MORA]";

        if (tipoAccion === 'mora_capital') {
            const multaStr = parseFloat(montoMulta).toFixed(2);
            const saldoStr = parseFloat(saldoActual).toFixed(2);
            msjSMS = `${encabezadoSMS}Hola, te notificamos que se ha aplicado un recargo por atraso en tu cuenta.\n\n⚠️ Motivo: Mora sobre Capital\n💰 Multa Aplicada: $${multaStr}\n📉 Nuevo Saldo: $${saldoStr}${pieSMS}`;
            msjWA = `${encabezadoWA}🚨 *NOTIFICACIÓN DE RECARGO POR MORA*\nEstimado cliente, le informamos que se ha aplicado un recargo por atraso en su crédito:\n\n⚠️ *Motivo:* Mora sobre Capital\n💰 *Multa Aplicada:* *$${multaStr}*\n📉 *Nuevo Saldo:* *$${saldoStr}*${pieWA}`;
            etiquetaGerente = "[COPIA MORA S/ CAPITAL]";

        } else if (tipoAccion === 'mora_saldo') {
            const multaStr = parseFloat(montoMulta).toFixed(2);
            const saldoStr = parseFloat(saldoActual).toFixed(2);
            msjSMS = `${encabezadoSMS}Hola, te notificamos que se ha aplicado un recargo por atraso en tu cuenta.\n\n⚠️ Motivo: Mora sobre Saldo\n💰 Multa Aplicada: $${multaStr}\n📉 Nuevo Saldo: $${saldoStr}${pieSMS}`;
            msjWA = `${encabezadoWA}⚡ *NOTIFICACIÓN DE RECARGO POR MORA*\nEstimado cliente, le informamos que se ha aplicado un recargo por atraso en su crédito:\n\n⚠️ *Motivo:* Mora sobre Saldo\n💰 *Multa Aplicada:* *$${multaStr}*\n📉 *Nuevo Saldo:* *$${saldoStr}*${pieWA}`;
            etiquetaGerente = "[COPIA MORA S/ SALDO]";

        } else if (tipoAccion === 'renovar') {
            const intStr = parseFloat(montoMulta).toFixed(2);
            const saldoStr = parseFloat(saldoActual).toFixed(2);
            const partesNota = (notaAcuerdo || '').split('|');
            const extTxt = partesNota[0] || 'un nuevo ciclo';
            const venceTxt = partesNota[1] || '';

            msjSMS = `${encabezadoSMS}Hola, te notificamos que tu crédito ha sido RENOVADO por ${extTxt}.\n\n🔄 Motivo: Renovación de Plazo\n💰 Interés Nuevo Ciclo: $${intStr}\n📉 Nuevo Saldo Total: $${saldoStr}${venceTxt ? `\n📅 Próximo Vencimiento: ${venceTxt}` : ''}${pieSMS}`;
            msjWA = `${encabezadoWA}🔄 *RENOVACIÓN DE PLAZO (REFINANCIAMIENTO)*\nEstimado cliente, le informamos que su crédito ha sido renovado por *${extTxt}*:\n\n💰 *Interés Nuevo Ciclo:* $${intStr}\n📉 *Nuevo Saldo Total:* *$${saldoStr}*${venceTxt ? `\n📅 *Próximo Vencimiento:* ${venceTxt}` : ''}${pieWA}`;
            etiquetaGerente = "[COPIA RENOVACIÓN PLAZO]";

        } else if (tipoAccion === 'congelar') {
            const saldoStr = parseFloat(saldoActual).toFixed(2);
            const textoConvenioSMS = notaAcuerdo && notaAcuerdo.trim() !== "" ? `\n🤝 Convenio de Pago: ${notaAcuerdo}` : "";
            const textoConvenioWA = notaAcuerdo && notaAcuerdo.trim() !== "" ? `\n🤝 *Convenio de Pago:* ${notaAcuerdo}` : "";

            msjSMS = `${encabezadoSMS}Hola, te informamos que tu crédito ha sido CONGELADO temporalmente.\n\n❄️ Motivo: Congelamiento Preventivo\n📉 Saldo Actual: $${saldoStr}${textoConvenioSMS}\n\nTu cuenta ha sido pausada y blindada para no generar nuevos recargos automáticos.${pieSMS}`;
            msjWA = `${encabezadoWA}🧊 *CUENTA CONGELADA Y PROTEGIDA*\nEstimado cliente, le informamos que su crédito ha sido pausado temporalmente:\n\n❄️ *Estado:* Congelamiento Preventivo\n📉 *Saldo Actual:* *$${saldoStr}*${textoConvenioWA}\n\n🛡️ _Su cuenta está blindada y no generará nuevos recargos automáticos mientras cumpla el acuerdo._${pieWA}`;
            etiquetaGerente = "[COPIA CONGELAMIENTO]";

        } else if (tipoAccion === 'perdonar') {
            const tiempoAdicional = montoMulta || "30 días";
            const saldoStr = parseFloat(saldoActual).toFixed(2);

            msjSMS = `${encabezadoSMS}Hola, te traemos buenas noticias. Se ha aplicado una extensión a tu crédito.\n\n🛡️ Motivo: Perdón de Mora\n📉 Saldo Actual: $${saldoStr}\n\nTe hemos otorgado ${tiempoAdicional} adicionales para regularizar tus pagos sin sufrir recargos.${pieSMS}`;
            msjWA = `${encabezadoWA}🛡️ *EXTENSIÓN Y PERDÓN DE MORA*\n¡Buenas noticias! Hemos otorgado una extensión especial a su cuenta sin recargos:\n\n🎁 *Beneficio:* Perdón de Mora\n⏳ *Plazo Adicional:* *${tiempoAdicional}*\n📉 *Saldo Actual:* *$${saldoStr}*\n\n✨ _Aproveche este beneficio para regularizar su cuenta sin multas._${pieWA}`;
            etiquetaGerente = "[COPIA PERDÓN MORA]";

        } else if (tipoAccion === 'descongelar') {
            const cap = creditoExtra && creditoExtra.monto_capital ? parseFloat(creditoExtra.monto_capital).toFixed(2) : "0.00";
            const cuota = creditoExtra && creditoExtra.valor_cuota ? parseFloat(creditoExtra.valor_cuota).toFixed(2) : "0.00";
            const freq = creditoExtra && creditoExtra.frecuencia_pago ? creditoExtra.frecuencia_pago : "No definida";
            const tot = creditoExtra && creditoExtra.total_pagar ? parseFloat(creditoExtra.total_pagar).toFixed(2) : "0.00";
            const numC = creditoExtra && creditoExtra.num_cuotas ? creditoExtra.num_cuotas : "0";
            const saldoStr = parseFloat(saldoActual).toFixed(2);

            msjSMS = `${encabezadoSMS}Hola, te informamos que tu crédito ha sido DESCONGELADO exitosamente y vuelve a estar ACTIVO en nuestro sistema.\n\n📉 Saldo Pendiente Actual: $${saldoStr}\n💰 Monto Original: $${cap}\n💵 Cuota: $${cuota}\n🔄 Modalidad: ${freq}\n📊 Total Contrato: $${tot}\n🔢 Cuotas: ${numC}\n\n⚡ Importante: Los recargos automáticos por mora han sido reactivados.\n\nEste es tu soporte oficial. ¡Gracias!${pieSMS}`;
            msjWA = `${encabezadoWA}🔥 *CUENTA REACTIVADA (DESCONGELADA)*\nEstimado cliente, su crédito vuelve a estar *ACTIVO* bajo sus condiciones originales:\n\n📉 *Saldo Pendiente:* *$${saldoStr}*\n💰 *Monto Original:* $${cap}\n💵 *Cuota:* $${cuota} _(${freq})_\n📊 *Total Contrato:* $${tot} _(${numC} cuotas)_\n\n⚡ *Importante:* _Los recargos automáticos por mora han sido reactivados._${pieWA}`;
            etiquetaGerente = "[COPIA DESCONGELAMIENTO]";
        }

        if (typeof window.enviarComunicacionAlpha === 'function') {
            await window.enviarComunicacionAlpha({
                canal: canalForzado,
                telefono: clienteObj.whatsapp.toString(),
                nombreCliente: nombre,
                mensajeSMS: msjSMS,
                mensajeWA: msjWA,
                copiaGerenteSMS: true,
                etiquetaCopiaGerente: etiquetaGerente
            });
        } else if (typeof enviarSMSAutomatico === 'function') {
            await enviarSMSAutomatico(clienteObj.whatsapp.toString(), msjSMS);
        }

    } catch (errorSMS) {
        console.error(`❌ Falló la notificación manual: ${errorSMS.message}`);
        alert(`❌ Falló el envío de notificación: ${errorSMS.message}`);
    }
};

// =========================================================================
// ⚡ LA BARREDORA AUTOMÁTICA DE MORAS (EXCLUSIVA CARTERA PRIVADA GERENCIA)
// =========================================================================
window.ejecutarMorasConClave = async function() {
    if (window.sesionAlpha && window.sesionAlpha.rol !== 'gerente') {
        alert("🔒 Acceso denegado: Solo Gerencia puede ejecutar el barrido masivo de moras.");
        return;
    }

    let claveIngresada = prompt("🔒 ACCESO RESTRINGIDO GERENCIAL:\nEste barrido analiza SOLO tu CARTERA PRIVADA DE GERENCIA (las rutas de cobradores NO se multan automáticamente).\n\nIngrese la clave de autorización:");
    if (claveIngresada === null) return;

    if (claveIngresada !== "Mora") {
        alert("❌ CLAVE INCORRECTA.\nAcceso denegado. Usted no tiene permisos.");
        return;
    }

    alert("✅ CLAVE ACEPTADA.\nIniciando el escaneo de tu cartera privada de Gerencia. Presione 'Aceptar' y NO cierre esta ventana hasta que termine.");

    try {
        // 🔒 BLINDAJE: SOLO CRÉDITOS DE GERENCIA (cobrador_id IS NULL)
        const { data: creditos, error: errCreditos } = await supabaseClient
            .from('creditos')
            .select('id, monto_capital, total_pagar, tasa_interes, saldo_pendiente, monto_mora, valor_cuota, fecha_emision, num_cuotas, fecha_vencimiento_actual, estado, clientes_id:cliente_id, clientes(nombres, apellidos, cedula, whatsapp, perfil_cobro), historial_pagos(abono_total)')
            .eq('estado', 'activo')
            .is('cobrador_id', null);

        if (errCreditos) throw errCreditos;
        if (!creditos || creditos.length === 0) {
            alert("No hay créditos activos en tu cartera privada para analizar.");
            return;
        }

        const { data: historialTodos } = await supabaseClient
            .from('creditos')
            .select('id, cliente_id')
            .is('cobrador_id', null)
            .order('id', { ascending: true });

        const mapNumCreditoLocal = {};
        if (historialTodos) {
            const conteoPorCliente = {};
            historialTodos.forEach(c => {
                conteoPorCliente[c.cliente_id] = (conteoPorCliente[c.cliente_id] || 0) + 1;
                mapNumCreditoLocal[c.id] = conteoPorCliente[c.cliente_id];
            });
        }

        const fechaHoy = new Date();
        const hoyLimpiado = new Date(fechaHoy.getFullYear(), fechaHoy.getMonth(), fechaHoy.getDate());

        let castigosAplicados = 0;
        let perfilesSocialesOmitidos = 0;
        let mensajesEnviados = 0;
        let listaParaSMS = [];

        for (const c of creditos) {
            if (c.estado === 'congelado') continue;

            const perfilCliente = c.clientes?.perfil_cobro || 'Normal';

            let fechaVence;
            if (c.fecha_vencimiento_actual) {
                const partes = c.fecha_vencimiento_actual.split('-');
                fechaVence = new Date(partes[0], partes[1] - 1, partes[2]);
            } else {
                const fechaE = new Date(c.fecha_emision);
                fechaVence = new Date(fechaE.getFullYear(), fechaE.getMonth(), fechaE.getDate());
                fechaVence.setDate(fechaVence.getDate() + (parseInt(c.num_cuotas) || 30));
            }

            const venceLimpiado = new Date(fechaVence.getFullYear(), fechaVence.getMonth(), fechaVence.getDate());
            const diferenciaTiempo = venceLimpiado.getTime() - hoyLimpiado.getTime();
            const diferenciaDias = Math.round(diferenciaTiempo / (1000 * 3600 * 24));

            // 🚨 REGLA MAESTRA: 10 días de gracia. Atacar a partir del DÍA 11 de atraso.
            if (diferenciaDias <= -11) {
                if (perfilCliente.toUpperCase().includes('SOCIAL')) {
                    perfilesSocialesOmitidos++;
                    continue;
                }

                const totalPagar = parseFloat(c.total_pagar) || 0;
                const moraAnterior = parseFloat(c.monto_mora) || 0;
                const capital = parseFloat(c.monto_capital) || 0;

                const pagos = c.historial_pagos || [];
                const totalAbonado = pagos.reduce((sum, pago) => sum + (parseFloat(pago.abono_total) || 0), 0);

                const cuotaDiaria = parseFloat(c.valor_cuota) || 1;
                const cuotasPagadas = totalAbonado / cuotaDiaria;

                let saldoNetoRealAnterior = (totalPagar + moraAnterior) - totalAbonado;
                if (saldoNetoRealAnterior < 0) saldoNetoRealAnterior = 0;

                const tasaInteres = parseFloat(c.tasa_interes) ? (parseFloat(c.tasa_interes) / 100) : 0.20;

                let multaAplicar = 0;
                let tipoAccionGuardar = '';

                if (cuotasPagadas <= 15) {
                    multaAplicar = capital * tasaInteres;
                    tipoAccionGuardar = 'Mora Automática (s/ Capital)';
                } else {
                    multaAplicar = saldoNetoRealAnterior * tasaInteres;
                    tipoAccionGuardar = 'Mora Automática (s/ Saldo)';
                }

                const nuevaMora = moraAnterior + multaAplicar;

                let nuevoSaldoDB = (totalPagar + nuevaMora) - totalAbonado;
                if (nuevoSaldoDB < 0) nuevoSaldoDB = 0;

                let fechaBase = c.fecha_vencimiento_actual ? new Date(c.fecha_vencimiento_actual) : new Date(new Date(c.fecha_emision).getTime() + ((parseInt(c.num_cuotas) || 30) * 24 * 60 * 60 * 1000));
                fechaBase.setDate(fechaBase.getDate() + 30);
                const nuevaFechaVencimiento = fechaBase.toISOString().split('T')[0];

                await supabaseClient.from('creditos').update({
                    saldo_pendiente: Number(nuevoSaldoDB.toFixed(2)),
                    monto_mora: Number(nuevaMora.toFixed(2)),
                    fecha_vencimiento_actual: nuevaFechaVencimiento
                }).eq('id', c.id);

                await supabaseClient.from('historial_moras').insert({
                    credito_id: c.id,
                    tipo_accion: tipoAccionGuardar,
                    monto_castigo: Number(multaAplicar.toFixed(2)),
                    detalle: `Multa automática (${Math.abs(diferenciaDias)} días atraso). Equivale a ${cuotasPagadas.toFixed(1)} cuotas pagadas. Multa de $${multaAplicar.toFixed(2)}`
                });

                if (typeof window.notificarMoraSMS === 'function') {
                    const numLocal = mapNumCreditoLocal[c.id] || 1;
                    let creCifrado = typeof cifrarNumeroCredito === 'function' ? cifrarNumeroCredito(numLocal).toUpperCase() : '';
                    let etiquetaCRE = creCifrado ? `CRE #${creCifrado}` : `CRE #`;

                    listaParaSMS.push({
                        cliente: c.clientes,
                        etiqueta: etiquetaCRE,
                        multa: multaAplicar,
                        saldo: nuevoSaldoDB,
                        dias: Math.abs(diferenciaDias)
                    });
                }

                castigosAplicados++;
            }
        }

        if (listaParaSMS.length > 0) {
            const canalBatch = typeof window.elegirCanalComunicacionAlpha === 'function'
                ? await window.elegirCanalComunicacionAlpha({
                    titulo: `Notificar mora a ${castigosAplicados} cliente(s)`,
                    subtitulo: 'Seleccione el canal para enviar los avisos automáticos',
                    conImagen: false
                })
                : 'ninguno';

            if (canalBatch !== 'ninguno') {
                for (let i = 0; i < listaParaSMS.length; i++) {
                    let datos = listaParaSMS[i];
                    await window.notificarMoraSMS(datos.cliente, datos.etiqueta, datos.multa, datos.saldo, datos.dias, canalBatch);
                    mensajesEnviados++;
                    await new Promise(resolve => setTimeout(resolve, 2500));
                }
            }
        }

        alert(`🚀 ¡PROCESO COMPLETADO CON ÉXITO (CARTERA PRIVADA GERENCIA)!\n\n- Se aplicó mora a: ${castigosAplicados} clientes.\n- Se enviaron ${mensajesEnviados} notificaciones.\n- Se mantuvieron en Alertas a ${perfilesSocialesOmitidos} clientes con perfil SOCIAL para su revisión manual.\n\nEl panel se actualizará ahora.`);

        if (typeof window.despertarRobotDashboard === 'function') window.despertarRobotDashboard();

    } catch (error) {
        console.error("Error en barrido automático:", error);
        alert("❌ Ocurrió un error al procesar las moras automáticas: " + error.message);
    }
};

// =========================================================================
// 📜 VISOR DEL HISTORIAL DE MORAS POR CRÉDITO
// =========================================================================
window.verHistorialMoras = async function(idCredito, nombreCliente) {
    try {
        const { data: historial, error } = await supabaseClient
            .from('historial_moras')
            .select('*')
            .eq('credito_id', idCredito)
            .order('fecha_registro', { ascending: false });

        if (error) throw error;

        let tablaHTML = '';

        if (!historial || historial.length === 0) {
            tablaHTML = `<div style="text-align:center; padding: 20px; color: #64748b; font-weight: bold;">✅ Este crédito es impecable. No tiene moras registradas.</div>`;
        } else {
            const filas = historial.map(h => {
                const fecha = new Date(h.fecha_registro).toLocaleDateString('es-ES', { year: 'numeric', month: 'short', day: 'numeric' });
                return `
                <tr style="border-bottom: 1px solid #e2e8f0; font-size: 12px;">
                    <td style="padding: 10px; color: #475569;">${fecha}</td>
                    <td style="padding: 10px; font-weight: bold; color: #0f172a;">${h.tipo_accion}</td>
                    <td style="padding: 10px; color: #ef4444; font-weight: bold;">$${parseFloat(h.monto_castigo).toFixed(2)}</td>
                </tr>`;
            }).join('');

            tablaHTML = `
            <table style="width: 100%; border-collapse: collapse; text-align: left;">
                <thead>
                    <tr style="background: #f1f5f9; color: #334155; font-size: 11px; text-transform: uppercase;">
                        <th style="padding: 10px; border-bottom: 2px solid #cbd5e1;">Fecha</th>
                        <th style="padding: 10px; border-bottom: 2px solid #cbd5e1;">Tipo de Sanción</th>
                        <th style="padding: 10px; border-bottom: 2px solid #cbd5e1;">Monto</th>
                    </tr>
                </thead>
                <tbody>
                    ${filas}
                </tbody>
            </table>`;
        }

        const modalHistorialId = 'modal-visor-moras';
        if (document.getElementById(modalHistorialId)) document.getElementById(modalHistorialId).remove();

        const modalVisor = `
        <div id="${modalHistorialId}" style="position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: rgba(15, 23, 42, 0.85); display: flex; justify-content: center; align-items: center; z-index: 10000; padding: 20px; backdrop-filter: blur(4px);">
            <div style="background: white; border-radius: 12px; width: 100%; max-width: 500px; box-shadow: 0 25px 50px -12px rgba(0,0,0,0.5); overflow: hidden;">
                <div style="background: #1e293b; padding: 15px 20px; display: flex; justify-content: space-between; align-items: center;">
                    <h3 style="margin: 0; color: white; font-size: 16px;">📜 Historial de Castigos</h3>
                    <button onclick="document.getElementById('${modalHistorialId}').remove()" style="background: transparent; border: none; color: #94a3b8; font-size: 20px; cursor: pointer;">&times;</button>
                </div>
                <div style="padding: 15px 20px; background: #f8fafc; border-bottom: 1px solid #e2e8f0;">
                    <strong style="color: #0f172a; text-transform: uppercase;">${nombreCliente}</strong>
                    <div style="color: #64748b; font-size: 12px; margin-top: 4px;">Revisión de auditoría de multas</div>
                </div>
                <div style="max-height: 300px; overflow-y: auto; padding: 10px 20px;">
                    ${tablaHTML}
                </div>
                <div style="padding: 15px 20px; background: #f1f5f9; text-align: center; border-top: 1px solid #e2e8f0;">
                    <button onclick="document.getElementById('${modalHistorialId}').remove()" style="padding: 8px 25px; background: white; color: #475569; border: 1px solid #cbd5e1; border-radius: 6px; font-weight: bold; cursor: pointer; box-shadow: 0 2px 4px rgba(0,0,0,0.05);">Cerrar Historial</button>
                </div>
            </div>
        </div>`;

        document.body.insertAdjacentHTML('beforeend', modalVisor);

    } catch (error) {
        console.error("Error al cargar historial:", error);
        alert("Ocurrió un error al cargar el historial de moras.");
    }
};

// =========================================================================
// 🚨 NOTIFICACIÓN DE MORA AUTOMÁTICA (WHATSAPP + SMS - CENTRAL ALPHA)
// =========================================================================
window.notificarMoraSMS = async function(clienteObj, etiquetaCRE, multaAplicada, nuevoSaldo, diasAtraso, canalForzado = 'sms') {
    if (!clienteObj || !clienteObj.whatsapp) {
        console.log("⚠️ Notificación Mora cancelada: El cliente no tiene un número registrado.");
        return;
    }

    try {
        const nombre = `${clienteObj.nombres} ${clienteObj.apellidos}`.toUpperCase();
        const iN = (clienteObj.nombres || '').trim().charAt(0);
        const iA = (clienteObj.apellidos || '').trim().charAt(0);
        const u4 = (clienteObj.cedula || '').trim().slice(-4);
        const refFinal = `${iN}${iA}-${u4}`.toUpperCase();

        const ahora = new Date();
        const dias = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
        const meses = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];

        const diaSemana = dias[ahora.getDay()];
        const diaNum = String(ahora.getDate()).padStart(2, '0');
        const mesNombre = meses[ahora.getMonth()];
        const anioCorto = String(ahora.getFullYear()).slice(-2);

        let horas = ahora.getHours();
        const minutos = String(ahora.getMinutes()).padStart(2, '0');
        const ampm = horas >= 12 ? 'p. m.' : 'a. m.';
        horas = horas % 12 || 12;
        const horaFormateada = `${String(horas).padStart(2, '0')}:${minutos} ${ampm}`;

        const fechaHoraTxt = `${diaSemana} ${diaNum}/${mesNombre}/${anioCorto} | ${horaFormateada}`;
        const multaStr = parseFloat(multaAplicada).toFixed(2);
        const saldoStr = parseFloat(nuevoSaldo).toFixed(2);

        const msjSalidaSMS = `=== SISTEMA ALPHA ===\n${fechaHoraTxt}\n\n🆔 Ref: ${refFinal} | ${etiquetaCRE}\n👤 Cliente: ${nombre}\n\nHola, te notificamos que se ha aplicado un recargo por atraso en tu cuenta.\n\n⚠️ Motivo: Mora Automática\n💰 Multa Aplicada: $${multaStr}\n📉 Nuevo Saldo: $${saldoStr}\n⏳ Días de Atraso: ${diasAtraso} días\n\nPor favor, regulariza tu pago lo antes posible.\n🚫 POR FAVOR, NO RESPONDER A ESTE MENSAJE.`;

        const msjSalidaWA = `🏛️ *SISTEMA ALPHA — MORA AUTOMÁTICA*\n📅 _${fechaHoraTxt}_\n━━━━━━━━━━━━━━━━━━━━\n🆔 *Ref:* \`${refFinal} | ${etiquetaCRE}\`\n👤 *Cliente:* ${nombre}\n\n🚨 *RECARGO POR ATRASO EN SU CUENTA*\nEstimado cliente, el sistema ha aplicado una multa automática por vencimiento:\n\n⚠️ *Motivo:* Mora Automática\n💰 *Multa Aplicada:* *$${multaStr}*\n📉 *Nuevo Saldo:* *$${saldoStr}*\n⏳ *Días de Atraso:* ${diasAtraso} días\n━━━━━━━━━━━━━━━━━━━━\n📌 _Por favor, regularice su pago lo antes posible._\n🚫 _Mensaje automático — Por favor no responder._`;

        if (typeof window.enviarComunicacionAlpha === 'function') {
            await window.enviarComunicacionAlpha({
                canal: canalForzado,
                telefono: clienteObj.whatsapp.toString(),
                nombreCliente: nombre,
                mensajeSMS: msjSalidaSMS,
                mensajeWA: msjSalidaWA,
                copiaGerenteSMS: true,
                etiquetaCopiaGerente: '[COPIA MORA AUTOMÁTICA]'
            });
        } else if (typeof enviarSMSAutomatico === 'function') {
            await enviarSMSAutomatico(clienteObj.whatsapp.toString(), msjSalidaSMS);
        }

    } catch (errorSMS) {
        console.error(`❌ Falló el armado o envío de notificación de Mora: ${errorSMS.message}`);
    }
};

// =========================================================================
// 📲 MOTOR DE AVISO DE GRACIA (WHATSAPP + SMS - CALENDARIO EXACTO V4)
// =========================================================================
window.enviarAvisoGraciaSMS = async function(idCredito, nombreCliente, saldoActual, etiquetaCRE, refBancaria) {
    try {
        const { data: credito, error: errBusq } = await supabaseClient
            .from('creditos')
            .select('fecha_vencimiento_actual, fecha_emision, frecuencia_pago, num_cuotas, clientes(whatsapp)')
            .eq('id', idCredito).single();

        if (errBusq) throw errBusq;

        const cli = credito.clientes || {};
        if (!cli.whatsapp) {
            alert("❌ Imposible enviar aviso: Este cliente no tiene número registrado.");
            return;
        }

        const hoyParaSMS = new Date();
        const hoyLimpiado = new Date(hoyParaSMS.getFullYear(), hoyParaSMS.getMonth(), hoyParaSMS.getDate());

        const fechaEmision = credito.fecha_emision ? new Date(credito.fecha_emision) : new Date();
        const numeroCuotas = parseInt(credito.num_cuotas) || 30;
        const frecuencia = (credito.frecuencia_pago || '').toLowerCase();

        let multiplicador = 1;
        if (frecuencia.includes('semanal')) multiplicador = 7;
        else if (frecuencia.includes('quincenal')) multiplicador = 15;
        else if (frecuencia.includes('mensual')) multiplicador = 30;

        const diasTotalesCredito = numeroCuotas * multiplicador;
        const fechaVencimientoAbsoluto = new Date(fechaEmision.getFullYear(), fechaEmision.getMonth(), fechaEmision.getDate());
        fechaVencimientoAbsoluto.setDate(fechaVencimientoAbsoluto.getDate() + diasTotalesCredito);

        const parsearFechaLocal = (fechaStr) => {
            const partes = fechaStr.split('T')[0].split('-');
            return new Date(Number(partes[0]), Number(partes[1]) - 1, Number(partes[2]));
        };

        let fechaLimite;
        const esDiario = frecuencia.includes('diario') || frecuencia.includes('diaria');
        const esMensualUnico = frecuencia.includes('mensual') && numeroCuotas === 1;

        if (esDiario || esMensualUnico) {
            fechaLimite = credito.fecha_vencimiento_actual
                ? parsearFechaLocal(credito.fecha_vencimiento_actual)
                : fechaVencimientoAbsoluto;
        } else {
            fechaLimite = fechaVencimientoAbsoluto;
            if (credito.fecha_vencimiento_actual) {
                const fActual = parsearFechaLocal(credito.fecha_vencimiento_actual);
                if (fActual > fechaVencimientoAbsoluto) {
                    fechaLimite = fActual;
                }
            }
        }

        const limiteLimpiado = new Date(fechaLimite.getFullYear(), fechaLimite.getMonth(), fechaLimite.getDate());
        const diferenciaMilisegundos = hoyLimpiado.getTime() - limiteLimpiado.getTime();
        let diasVencidos = Math.round(diferenciaMilisegundos / (1000 * 60 * 60 * 24));
        if (diasVencidos < 1) diasVencidos = 1;

        const saldoFormateado = parseFloat(saldoActual || 0).toFixed(2);

        const canalElegido = typeof window.elegirCanalComunicacionAlpha === 'function'
            ? await window.elegirCanalComunicacionAlpha({
                titulo: 'Enviar Aviso de Periodo de Gracia',
                subtitulo: `👤 ${nombreCliente} • Saldo $${saldoFormateado} (${diasVencidos} días atraso)`,
                conImagen: false
            })
            : 'ninguno';

        if (canalElegido === 'ninguno') return;

        const opcionesFecha = { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' };
        let fechaEmisionTxt = fechaEmision.toLocaleDateString('es-ES', opcionesFecha);
        fechaEmisionTxt = fechaEmisionTxt.charAt(0).toUpperCase() + fechaEmisionTxt.slice(1);

        const dias = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
        const meses = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];

        let horas = hoyParaSMS.getHours();
        const minutos = String(hoyParaSMS.getMinutes()).padStart(2, '0');
        const ampm = horas >= 12 ? 'p. m.' : 'a. m.';
        horas = horas % 12 || 12;

        const fechaHoraTxt = `${dias[hoyParaSMS.getDay()]} ${String(hoyParaSMS.getDate()).padStart(2, '0')}/${meses[hoyParaSMS.getMonth()]}/${String(hoyParaSMS.getFullYear()).slice(-2)} | ${String(horas).padStart(2, '0')}:${minutos} ${ampm}`;

        let refLimpia = refBancaria.replace(/^REF:\s*/i, '');
        refLimpia = refLimpia.split('|')[0].trim();

        let cifradoFinal = "";
        const matchCod = etiquetaCRE.match(/\[(.*?)\]/);
        if (matchCod && matchCod[1]) {
            cifradoFinal = ` | CRE #${matchCod[1]}`;
        }

        const msjAvisoSMS = `=== SISTEMA ALPHA (Aviso) ===\n${fechaHoraTxt}\n\n🆔 Ref: ${refLimpia}${cifradoFinal}\n👤 Cliente: ${nombreCliente}\n\nHola, este es un recordatorio automático. Le informamos que su crédito por el saldo de $${saldoFormateado}, emitido el pasado ${fechaEmisionTxt}, ha superado su fecha límite de pago hace ${diasVencidos} días.\n\n🛡️ Estado actual: PERIODO DE GRACIA.\n\nPara evitar que el sistema le aplique multas y recargos financieros, le invitamos a regularizar su cuenta. ¡Agradecemos su puntualidad!\n\n🚫 NO RESPONDER A ESTE MENSAJE AUTOMÁTICO.`;

        const msjAvisoWA = `🏛️ *SISTEMA ALPHA — RECORDATORIO DE PAGO*\n📅 _${fechaHoraTxt}_\n━━━━━━━━━━━━━━━━━━━━\n🆔 *Ref:* \`${refLimpia}${cifradoFinal}\`\n👤 *Cliente:* ${nombreCliente}\n\n⏳ *AVISO DE PERIODO DE GRACIA*\nEstimado cliente, le recordamos de manera preventiva que su crédito emitido el *${fechaEmisionTxt}* presenta un retraso de *${diasVencidos} día(s)*:\n\n💰 *Saldo Pendiente:* *$${saldoFormateado}*\n🛡️ *Estado Actual:* *PERIODO DE GRACIA*\n\n✨ _Le invitamos a regularizar su cuenta cuanto antes para evitar que el sistema aplique multas y recargos financieros._\n━━━━━━━━━━━━━━━━━━━━\n🙏 ¡Agradecemos su puntualidad y confianza!\n🚫 _Mensaje automático — Por favor no responder._`;

        if (typeof window.enviarComunicacionAlpha === 'function') {
            await window.enviarComunicacionAlpha({
                canal: canalElegido,
                telefono: cli.whatsapp.toString(),
                nombreCliente: nombreCliente,
                mensajeSMS: msjAvisoSMS,
                mensajeWA: msjAvisoWA,
                copiaGerenteSMS: true,
                etiquetaCopiaGerente: '[COPIA AVISO GRACIA]'
            });
            if (document.getElementById('modal-sancion-alpha')) document.getElementById('modal-sancion-alpha').remove();
        } else if (typeof enviarSMSAutomatico === 'function') {
            await enviarSMSAutomatico(cli.whatsapp.toString(), msjAvisoSMS);
            alert(`✅ Aviso enviado exitosamente a ${nombreCliente} (Registra ${diasVencidos} días de atraso).`);
            if (document.getElementById('modal-sancion-alpha')) document.getElementById('modal-sancion-alpha').remove();
        } else {
            alert("❌ La conexión con la central de envíos no se encontró.");
        }

    } catch (error) {
        console.error("Error al enviar Aviso de Gracia:", error);
        alert("❌ Error interno al procesar el aviso: " + error.message);
    }
};