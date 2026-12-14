
// =========================================================================
// ⚖️ MÓDULO MAESTRO DE GESTIÓN DE MORA Y CONVENIOS (VERSIÓN DEFINITIVA)
// =========================================================================

window.cargarTablaGestionMora = async function() {
    const contenedor = document.getElementById('contenedor-tabla-mora');
    const selectorBuscador = document.getElementById('buscador-gestion-mora');
    if (!contenedor) return;
    
    // 1. CAPTURAMOS EL CLIENTE ELEGIDO EN EL SELECTOR
    const clienteSeleccionado = selectorBuscador ? selectorBuscador.value : '';

    contenedor.innerHTML = '<p style="color:#64748b; font-size:14px; text-align:center;">⏳ Escaneando cartera y calculando saldos reales...</p>';
    
    try {
        // 🔥 TRAEMOS LOS DATOS: ACTIVOS Y CONGELADOS
        const { data: creditosActivos, error } = await supabaseClient
            .from('creditos')
            .select(`id, monto_capital, total_pagar, monto_mora, saldo_pendiente, fecha_emision, tasa_interes, estado, clientes!inner(id, nombres, apellidos, cedula), historial_pagos(abono_total)`)
            .in('estado', ['activo', 'congelado'])
            .order('fecha_emision', { ascending: true });

        if (error) throw error;

        // 🌟 MAGIA NUEVA: Traemos el historial para calcular el "N° de Crédito del Cliente"
        const { data: historialTodos } = await supabaseClient
            .from('creditos')
            .select('id, cliente_id')
            .order('id', { ascending: true });

        const mapNumCreditoLocal = {};
        if (historialTodos) {
            const conteoPorCliente = {};
            historialTodos.forEach(c => {
                conteoPorCliente[c.cliente_id] = (conteoPorCliente[c.cliente_id] || 0) + 1;
                mapNumCreditoLocal[c.id] = conteoPorCliente[c.cliente_id];
            });
        }

        if (!creditosActivos || creditosActivos.length === 0) {
            contenedor.innerHTML = `<p style="color: #10b981; font-weight: bold; text-align:center;">✨ Toda tu cartera está limpia. No hay créditos pendientes.</p>`;
            if (selectorBuscador) selectorBuscador.innerHTML = '<option value="">🌍 TODOS LOS CLIENTES ACTIVOS</option>';
            return;
        }

        // 2. LLENAR EL SELECTOR CON LOS CLIENTES (SIN REPETIR)
        if (selectorBuscador) {
            const mapClientes = new Map();
            const clientesUnicos = [];
            
            creditosActivos.forEach(cre => {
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
            if (clienteSeleccionado) {
                selectorBuscador.value = clienteSeleccionado;
            }
        }

        // 3. FILTRAMOS LOS RESULTADOS SI ELEGISTE ALGO EN EL SELECTOR
        let creditosFiltrados = creditosActivos || [];
        const valorFiltro = selectorBuscador ? selectorBuscador.value : '';

        if (valorFiltro !== '') {
            creditosFiltrados = creditosFiltrados.filter(cre => cre.clientes && cre.clientes.id.toString() === valorFiltro);
        }

        if (creditosFiltrados.length === 0) {
             contenedor.innerHTML = `<p style="color: #ef4444; font-weight: bold; text-align:center;">🔍 Este cliente no tiene créditos pendientes en este momento.</p>`;
             return;
        }

        // 4. DIBUJAMOS LA TABLA CON LOS DATOS FILTRADOS Y MATEMÁTICAS EXACTAS
        let filasHTML = creditosFiltrados.map(cre => {
            const cli = cre.clientes || {};
            const nombreCliente = `${cli.nombres} ${cli.apellidos}`.toUpperCase();
            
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
            
            // 1. Total a Pagar Real: Préstamo original + todas las moras acumuladas
            const deudaTotalReal = prestamoOriginal + moraExtra;

            // 2. Sumamos todo el dinero que el cliente ya abonó
            const pagos = cre.historial_pagos || [];
            const totalAbonado = pagos.reduce((sum, pago) => sum + (parseFloat(pago.abono_total) || 0), 0);
            
            // 3. Saldo Neto Actual = La deuda real menos lo que ya pagó
            let saldoReal = deudaTotalReal - totalAbonado;
            if (saldoReal < 0) saldoReal = 0; 

            const tasaOriginal = parseFloat(cre.tasa_interes) || 20;

            return `
            <tr style="border-bottom: 1px solid #e2e8f0; transition: background 0.2s; ${esCongelado ? 'background: #f8fafc; border-left: 4px solid #0284c7;' : ''}" onmouseover="this.style.background='#f1f5f9'" onmouseout="this.style.background='${esCongelado ? '#f8fafc' : 'transparent'}'">
                <td style="padding: 12px; font-size: 12px;">
                    <div style="color: #64748b; font-weight: bold; font-size: 10px; margin-bottom: 4px; letter-spacing: 0.5px;">ID: ${cre.id} | ${refBancaria}</div>
                    <span style="background: #e0f2fe; color: #0369a1; padding: 3px 6px; border-radius: 4px; font-weight: bold;">${etiquetaCRE}</span>
                </td>
                <td style="padding: 12px; font-weight: bold; font-size: 13px;">${nombreCliente} ${badgeCongelado}</td>
                <td style="padding: 12px; font-size: 12px; color: #475569;">${fechaTxt}</td>
                <td style="padding: 12px; text-align: center; font-weight: bold;">$${parseFloat(cre.monto_capital).toFixed(2)}</td>
                <td style="padding: 12px; text-align: center; color: #ca8a04; font-weight: bold;">$${deudaTotalReal.toFixed(2)}</td>
                
                <!-- 🔥 AQUÍ INYECTAMOS LA NUEVA COLUMNA DE ABONOS -->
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
                    <th style="padding: 12px; font-size: 12px;">N° CRÉDITO</th>
                    <th style="padding: 12px; font-size: 12px;">CLIENTE</th>
                    <th style="padding: 12px; font-size: 12px;">EMISIÓN</th>
                    <th style="padding: 12px; font-size: 12px; text-align: center;">CAPITAL INTACTO</th>
                    <th style="padding: 12px; font-size: 12px; text-align: center;">TOTAL A PAGAR</th>
                    <!-- 🔥 CABECERA DE LA NUEVA COLUMNA -->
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
// ⚙️ PANEL VISUAL DE SANCIONES Y CONEXIÓN A BASE DE DATOS
// =========================================================================
// =========================================================================
// ⚙️ PANEL VISUAL DE SANCIONES Y CONEXIÓN A BASE DE DATOS
// =========================================================================
// =========================================================================
// ⚙️ PANEL VISUAL DE SANCIONES Y CONEXIÓN A BASE DE DATOS
// =========================================================================
window.abrirPanelSancion = function(idCredito, nombreCliente, capital, total, saldo, tasaOriginal, estadoActual, etiquetaCRE, refBancaria) {
    const capitalNum = parseFloat(capital) || 1;
    const saldoNum = parseFloat(saldo) || 0; 
    const interesPorcentaje = parseFloat(tasaOriginal) || 20;
    const esCongelado = estadoActual === 'congelado';
    
    const multaSobreCapital = capitalNum * (interesPorcentaje / 100);
    const multaSobreSaldo = saldoNum * (interesPorcentaje / 100);

    const modalId = 'modal-sancion-alpha';
    const modalPrevio = document.getElementById(modalId);
    if (modalPrevio) modalPrevio.remove();

    // 📲 EL NUEVO BOTÓN DE AVISO DE GRACIA (SMS INTERNACIONAL) - CORREGIDO
    const btnAvisoGraciaHTML = esCongelado
        ? `<button disabled style="padding: 12px; background: #fef08a; color: #a16207; border: none; border-radius: 8px; font-weight: bold; cursor: not-allowed; display: flex; justify-content: space-between; align-items: center;"><span>📱 Enviar Aviso SMS (BLOQUEADO)</span></button>`
        : `<button onclick="enviarAvisoGraciaSMS(${idCredito}, '${nombreCliente.replace(/'/g, "\\'")}', ${saldoNum}, '${etiquetaCRE}', '${refBancaria}')" style="padding: 12px; background: #eab308; color: #422006; border: none; border-radius: 8px; font-weight: bold; cursor: pointer; display: flex; justify-content: space-between; align-items: center; box-shadow: 0 4px 6px rgba(234, 179, 8, 0.2); transition: 0.2s;" onmouseover="this.style.background='#ca8a04'" onmouseout="this.style.background='#eab308'"><span>📱 Enviar Aviso SMS</span><span style="background: rgba(255,255,255,0.4); padding: 3px 8px; border-radius: 4px; font-size: 11px;">Periodo de Gracia</span></button>`;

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
                <p style="margin: 8px 0 2px 0; color: #94a3b8; font-size: 11px; font-weight: bold; letter-spacing: 0.5px;">ID: ${idCredito} | ${refBancaria || 'REF: NO-DATA'}</p>
                <p style="margin: 0 0 5px 0; color: #ca8a04; font-weight: bold; font-size: 16px;">${etiquetaCRE || 'CRE #'}</p>
                <p style="margin: 5px 0 0 0; color: #f8fafc; font-size: 14px; text-transform: uppercase;">${nombreCliente}</p>
                ${esCongelado ? '<div style="margin-top: 10px; display: inline-block; background: #e0f2fe; color: #0284c7; padding: 4px 10px; border-radius: 20px; font-size: 11px; font-weight: bold;">🧊 CUENTA CONGELADA Y PROTEGIDA</div>' : ''}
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
// 🔌 MOTORES DE RESOLUCIÓN INDIVIDUAL (CONECTADOS A SUPABASE Y MACRODROID)
// =========================================================================

// =========================================================================
// 🔌 MOTORES DE RESOLUCIÓN INDIVIDUAL (CONECTADOS A SUPABASE Y MACRODROID)
// =========================================================================

// 1. EL BOTÓN ROJO: MORA S/ CAPITAL (MOTOR DE REFINANCIAMIENTO EXACTO V6)
window.aplicarMoraSobreCapital = async function(idCredito, cantidadASumar, saldoActual, etiquetaCRE) { 
    if (!confirm(`🚨 ¿Está seguro de sumar $${parseFloat(cantidadASumar).toFixed(2)} por MORA SOBRE CAPITAL?`)) return; 

    try { 
        const { data: credito, error: errBusq } = await supabaseClient.from('creditos').select('monto_mora, saldo_pendiente, fecha_emision, num_cuotas, frecuencia_pago, fecha_vencimiento_actual, clientes(nombres, apellidos, cedula, whatsapp)').eq('id', idCredito).single(); 
        if (errBusq) throw errBusq; 
        
        const moraAnterior = parseFloat(credito.monto_mora) || 0; 
        const saldoAnterior = parseFloat(saldoActual) || parseFloat(credito.saldo_pendiente); 
        
        const nuevaMora = moraAnterior + parseFloat(cantidadASumar); 
        const nuevoSaldo = saldoAnterior + parseFloat(cantidadASumar); 

        // ====================================================================
        // 🔥 NUEVO INTERRUPTOR MAESTRO DE FECHAS (CEREBRO ALPHA V6) 🔥
        // ====================================================================
        const numeroCuotas = parseInt(credito.num_cuotas) || 1;
        const frecuencia = (credito.frecuencia_pago || '').toLowerCase();
        
        // REGLA DE ORO DEL GERENTE: ¡NUNCA TOCAR LA FECHA DE EMISIÓN!
        
        const esDiario = frecuencia.includes('diario') || frecuencia.includes('diaria');
        const esMensualUnico = frecuencia.includes('mensual') && numeroCuotas === 1;

        let diasExtension = 1;
        
        if (esDiario || esMensualUnico) {
            // REGLA A: Diarios y de 1 Mes -> Saltan el ciclo completo (Ej: +60, +40, +30 días)
            diasExtension = numeroCuotas;
            if (frecuencia.includes('mensual')) diasExtension = 30; 
        } else {
            // REGLA B: Semanales, Quincenales, Mensuales Largos -> SOLO SALTAN 1 CUOTA
            // El cliente tiene que dar la cara en el próximo pago de su ciclo
            if (frecuencia.includes('semanal')) diasExtension = 7;
            else if (frecuencia.includes('quincenal')) diasExtension = 15;
            else if (frecuencia.includes('mensual')) diasExtension = 30;
        }
        
   // 🛡️ Tomamos la fecha de vencimiento real del contrato (no la de hoy)
        const fechaEmi = new Date(credito.fecha_emision);
        fechaEmi.setHours(0, 0, 0, 0);

        let fechaBase;
        if (credito.fecha_vencimiento_actual) {
            const partes = credito.fecha_vencimiento_actual.split('-');
            fechaBase = new Date(partes[0], partes[1] - 1, partes[2]);
            fechaBase.setHours(0, 0, 0, 0);
        }

        // Si no tiene fecha de vencimiento guardada o está dañada (anterior a la emisión), la calculamos desde la emisión
        if (!fechaBase || isNaN(fechaBase.getTime()) || fechaBase <= fechaEmi) {
            fechaBase = new Date(fechaEmi);
            if (frecuencia.includes('mensual')) fechaBase.setMonth(fechaBase.getMonth() + numeroCuotas);
            else if (frecuencia.includes('quincenal')) fechaBase.setDate(fechaBase.getDate() + (numeroCuotas * 15));
            else if (frecuencia.includes('semanal')) fechaBase.setDate(fechaBase.getDate() + (numeroCuotas * 7));
            else fechaBase.setDate(fechaBase.getDate() + numeroCuotas);
        }

        // Sumamos el nuevo periodo desde ese vencimiento original
        if (frecuencia.includes('mensual')) {
            fechaBase.setMonth(fechaBase.getMonth() + 1);
        } else {
            fechaBase.setDate(fechaBase.getDate() + diasExtension);
        }
        const año = fechaBase.getFullYear(); 
        const mes = String(fechaBase.getMonth() + 1).padStart(2, '0'); 
        const dia = String(fechaBase.getDate()).padStart(2, '0'); 
        const nuevaFechaVencimiento = `${año}-${mes}-${dia}`; 
        // ====================================================================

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

        let enviarSMS = confirm(`💰 MORA APLICADA CON ÉXITO\n\n¿Deseas enviar la notificación por SMS a este cliente notificando la mora sobre el capital?\n\n🟢 ACEPTAR = Enviar SMS\n🔴 CANCELAR = Guardar en silencio`); 

        if (enviarSMS && typeof window.notificarResolucionManualSMS === 'function') { 
            // 1. Envía el mensaje original al cliente
            await window.notificarResolucionManualSMS(credito.clientes, etiquetaCRE, 'mora_capital', cantidadASumar, nuevoSaldo); 
            
            // 2. Envía la copia exacta al teléfono del Gerente
            let datosGerente = {
                nombres: credito.clientes.nombres,
                apellidos: credito.clientes.apellidos,
                cedula: credito.clientes.cedula,
                whatsapp: "0939836191" // 👈 BÓRRELO Y PONGA SU NÚMERO PERSONAL AQUÍ
            };
            await window.notificarResolucionManualSMS(datosGerente, etiquetaCRE, 'mora_capital', cantidadASumar, nuevoSaldo); 
        }

        alert(`✅ Proceso completado.\nEl cliente ha sido renovado por ${diasExtension} días y sale de la ruta y alertas.`); 
        
        if(document.getElementById('modal-sancion-alpha')) document.getElementById('modal-sancion-alpha').remove(); 
        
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
// =========================================================================
// 2. EL BOTÓN NARANJA: MORA S/ SALDO (MOTOR DE REFINANCIAMIENTO EXACTO)
// =========================================================================
// 2. EL BOTÓN AMARILLO: MORA S/ SALDO (MOTOR DE REFINANCIAMIENTO EXACTO V6)
window.aplicarMoraSobreSaldo = async function(idCredito, cantidadASumar, saldoActual, etiquetaCRE) { 
    if (!confirm(`⚡ ¿Está seguro de sumar $${parseFloat(cantidadASumar).toFixed(2)} por MORA SOBRE SALDO?`)) return; 

    try { 
        const { data: credito, error: errBusq } = await supabaseClient.from('creditos').select('monto_mora, saldo_pendiente, fecha_emision, num_cuotas, frecuencia_pago, fecha_vencimiento_actual, clientes(nombres, apellidos, cedula, whatsapp)').eq('id', idCredito).single(); 
        if (errBusq) throw errBusq; 
        
        const moraAnterior = parseFloat(credito.monto_mora) || 0; 
        const saldoAnterior = parseFloat(saldoActual) || parseFloat(credito.saldo_pendiente); 
        
        const nuevaMora = moraAnterior + parseFloat(cantidadASumar); 
        const nuevoSaldo = saldoAnterior + parseFloat(cantidadASumar); 

        // ====================================================================
        // 🔥 NUEVO INTERRUPTOR MAESTRO DE FECHAS (CEREBRO ALPHA V6) 🔥
        // ====================================================================
        const numeroCuotas = parseInt(credito.num_cuotas) || 1;
        const frecuencia = (credito.frecuencia_pago || '').toLowerCase();
        
        // REGLA DE ORO DEL GERENTE: ¡NUNCA TOCAR LA FECHA DE EMISIÓN!
        
        const esDiario = frecuencia.includes('diario') || frecuencia.includes('diaria');
        const esMensualUnico = frecuencia.includes('mensual') && numeroCuotas === 1;

        let diasExtension = 1;
        
        if (esDiario || esMensualUnico) {
            // REGLA A: Diarios y de 1 Mes -> Saltan el ciclo completo (Ej: +60, +40, +30 días)
            diasExtension = numeroCuotas;
            if (frecuencia.includes('mensual')) diasExtension = 30; 
        } else {
            // REGLA B: Semanales, Quincenales, Mensuales Largos -> SOLO SALTAN 1 CUOTA
            // El cliente tiene que dar la cara en el próximo pago de su ciclo
            if (frecuencia.includes('semanal')) diasExtension = 7;
            else if (frecuencia.includes('quincenal')) diasExtension = 15;
            else if (frecuencia.includes('mensual')) diasExtension = 30;
        }
        
        // Tomamos el día de HOY como punto de partida para el castigo
        let fechaBase = new Date(); 
        fechaBase.setHours(0,0,0,0);
        
        // Disparamos la nueva fecha hacia el futuro según la regla
        fechaBase.setDate(fechaBase.getDate() + diasExtension);

        const año = fechaBase.getFullYear(); 
        const mes = String(fechaBase.getMonth() + 1).padStart(2, '0'); 
        const dia = String(fechaBase.getDate()).padStart(2, '0'); 
        const nuevaFechaVencimiento = `${año}-${mes}-${dia}`; 
        // ====================================================================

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

       let enviarSMS = confirm(`💰 MORA APLICADA CON ÉXITO\n\n¿Deseas enviar la notificación por SMS a este cliente notificando la mora sobre su saldo?\n\n🟢 ACEPTAR = Enviar SMS\n🔴 CANCELAR = Guardar en silencio`); 

        if (enviarSMS && typeof window.notificarResolucionManualSMS === 'function') { 
            // 1. Envía el mensaje original al cliente
            await window.notificarResolucionManualSMS(credito.clientes, etiquetaCRE, 'mora_saldo', cantidadASumar, nuevoSaldo); 
            
            // 2. Envía la copia exacta al teléfono del Gerente
            let datosGerente = {
                nombres: credito.clientes.nombres,
                apellidos: credito.clientes.apellidos,
                cedula: credito.clientes.cedula,
                whatsapp: "0939836191" // 👈 PONGA SU NÚMERO PERSONAL AQUÍ
            };
            await window.notificarResolucionManualSMS(datosGerente, etiquetaCRE, 'mora_saldo', cantidadASumar, nuevoSaldo); 
        }

        alert(`✅ Proceso completado.\nEl cliente ha sido renovado por ${diasExtension} días y sale de la ruta y alertas.`); 
        
        if(document.getElementById('modal-sancion-alpha')) document.getElementById('modal-sancion-alpha').remove(); 
        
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
// =========================================================================
// 3. EL BOTÓN VERDE: PERDONAR ESTE MES (MOTOR DE REFINANCIAMIENTO EXACTO - MODO PAZ)
// =========================================================================
// 3. EL BOTÓN VERDE: PERDONAR ESTE MES (MOTOR DE REFINANCIAMIENTO EXACTO V6)
window.perdonarMoraEsteMes = async function(idCredito, etiquetaCRE) { 
    if (!confirm("🛡️ ¿Desea PERDONAR LA MORA y patear la fecha para el próximo ciclo sin multas?")) return; 

    try { 
        const { data: credito, error: errBusq } = await supabaseClient.from('creditos').select('total_pagar, monto_mora, fecha_emision, num_cuotas, frecuencia_pago, fecha_vencimiento_actual, saldo_pendiente, clientes(nombres, apellidos, cedula, whatsapp), historial_pagos(abono_total)').eq('id', idCredito).single(); 
        if (errBusq) throw errBusq; 
        
        const pagos = credito.historial_pagos || [];
        const totalAbonado = pagos.reduce((sum, pago) => sum + (parseFloat(pago.abono_total) || 0), 0);
        const moraActual = parseFloat(credito.monto_mora) || 0;
        const deudaTotalOriginal = parseFloat(credito.total_pagar) || 0;
        
        let saldoMatematicoReal = (deudaTotalOriginal + moraActual) - totalAbonado;
        if (saldoMatematicoReal < 0) saldoMatematicoReal = 0;

        const numeroCuotas = parseInt(credito.num_cuotas) || 1; 
        const frecuencia = (credito.frecuencia_pago || '').toLowerCase(); 

        // ====================================================================
        // 🔥 CEREBRO INTELIGENTE ALPHA V6 (DETECTA MESES, QUINCENAS, DÍAS) 🔥
        // ====================================================================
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
            diasExtension = numeroCuotas; // Diarios
            textoInteligente = `${numeroCuotas} días`;
        }
        
        let fechaBase = new Date(); 
        fechaBase.setHours(0,0,0,0);
        fechaBase.setDate(fechaBase.getDate() + diasExtension);

        const año = fechaBase.getFullYear(); 
        const mes = String(fechaBase.getMonth() + 1).padStart(2, '0'); 
        const dia = String(fechaBase.getDate()).padStart(2, '0'); 
        const nuevaFechaVencimiento = `${año}-${mes}-${dia}`; 
        // ====================================================================

        // 🛡️ ACTUALIZACIÓN EN MODO PAZ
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

        let enviarSMS = confirm(`🛡️ PERDÓN APLICADO CON ÉXITO\n\n¿Deseas enviar un SMS de aviso al cliente informándole de su nuevo plazo sin recargos?\n\n🟢 ACEPTAR = Enviar SMS\n🔴 CANCELAR = Guardar en silencio`); 

        if (enviarSMS && typeof window.notificarResolucionManualSMS === 'function') { 
            // 1. Envía el mensaje original al cliente con la frase inteligente
            await window.notificarResolucionManualSMS(credito.clientes, etiquetaCRE, 'perdonar', textoInteligente, saldoMatematicoReal); 
            
            // 2. Envía la copia exacta al teléfono del Gerente
            let datosGerente = {
                nombres: credito.clientes.nombres,
                apellidos: credito.clientes.apellidos,
                cedula: credito.clientes.cedula,
                whatsapp: "0939836191" // Su número personal
            };
            await window.notificarResolucionManualSMS(datosGerente, etiquetaCRE, 'perdonar', textoInteligente, saldoMatematicoReal); 
        } 

        alert(`✅ Cliente perdonado.\nEl plazo ha sido extendido por ${textoInteligente} y el historial ha sido actualizado.`); 
        
        if(document.getElementById('modal-sancion-alpha')) document.getElementById('modal-sancion-alpha').remove(); 
        
        setTimeout(() => { 
            if (typeof window.despertarRobotDashboard === 'function') window.despertarRobotDashboard(); 
            if (typeof cargarTablaGestionMora === 'function') cargarTablaGestionMora(); 
        }, 500); 

    } catch (error) { 
        console.error("Error al Perdonar:", error); 
        alert("❌ Error al procesar: " + error.message); 
    } 
};

// =========================================================================
// 🔄 EL BOTÓN MORADO: RENOVAR PLAZO (ROLLOVER) - SILICON VALLEY V2
// =========================================================================
// =========================================================================
// 🔄 EL BOTÓN MORADO: REFINANCIAMIENTO EXACTO (ROLLOVER V4)
// =========================================================================
// =========================================================================
// 🔄 EL BOTÓN MORADO: REFINANCIAMIENTO DE WALL STREET (SUBROGACIÓN V5)
// =========================================================================
// 4. EL BOTÓN MORADO: RENOVAR PLAZO (SOLO PAGO INTERÉS)
// =========================================================================
// 4. EL BOTÓN MORADO: RENOVAR PLAZO (MOTOR INTELIGENTE CON CÁLCULO DE INTERÉS)
// =========================================================================
// 4. EL BOTÓN AZUL: RENOVAR PLAZO (MOTOR DE REFINANCIAMIENTO EXACTO V6)
window.renovarPlazoCredito = async function(idCredito, etiquetaCRE) {
    if (!confirm(`🔄 RENOVACIÓN DE PLAZO INTELIGENTE\n\nEl sistema mantendrá este mismo crédito y su historial de pagos intacto.\n\nGenerará el nuevo interés sobre el saldo restante y empujará la fecha de vencimiento.\n\n¿Está seguro de proceder?`)) return;

    try {
        // 1. Obtenemos la radiografía (Aseguramos traer valor_cuota para no dañarla)
        const { data: credito, error: errBusq } = await supabaseClient
            .from('creditos')
            .select('monto_capital, monto_mora, total_interes, total_pagar, saldo_pendiente, tasa_interes, fecha_emision, num_cuotas, frecuencia_pago, fecha_vencimiento_actual, valor_cuota, clientes(nombres, apellidos, cedula, whatsapp), historial_pagos(abono_total)')
            .eq('id', idCredito).single();
        
        if (errBusq) throw errBusq;

        // 2. MATEMÁTICA EXACTA: Saldo Real * Porcentaje (Ej: 110 * 20%)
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
        
        // El interés generado sobre el dinero vivo (Ej: 100 * 20% = 20)
        const nuevoInteresGenerado = saldoMatematicoReal * (tasa / 100);
        
        let nuevoSaldoPendiente = saldoMatematicoReal + nuevoInteresGenerado;

        // 🔥 LA CURA DE LA CUOTA REDONDA: Mantenemos la original intacta (ej: 4.00)
        const cuotaOriginal = parseFloat(credito.valor_cuota) || 0;

        // ====================================================================
        // 🔥 CEREBRO INTELIGENTE ALPHA V6 (DETECTA MESES, QUINCENAS, DÍAS) 🔥
        // ====================================================================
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
            diasExtension = numeroCuotas; // Diarios
            textoInteligente = `${numeroCuotas} días`;
        }
        
        // Tomamos el día de hoy como punto de partida para el nuevo ciclo
        let fechaBase = new Date(); 
        fechaBase.setHours(0,0,0,0);
        
        // Disparamos la fecha hacia el futuro sumando los días exactos calculados
        fechaBase.setDate(fechaBase.getDate() + diasExtension);

        const año = fechaBase.getFullYear(); 
        const mes = String(fechaBase.getMonth() + 1).padStart(2, '0'); 
        const dia = String(fechaBase.getDate()).padStart(2, '0'); 
        const nuevaFechaVencimiento = `${año}-${mes}-${dia}`; 
        // ====================================================================

        // 6. INYECTAMOS EN BASE DE DATOS
        // Para que el saldo neto quede exactamente en los 120 nuevos sin que el abono viejo de 68 lo reduzca a 52:
        const nuevoTotalPagar = totalAbonado + nuevoSaldoPendiente;

        const { error } = await supabaseClient.from('creditos').update({ 
            total_pagar: Number(nuevoTotalPagar.toFixed(2)), // Sube el total histórico a 188 para absorber el abono previo
            saldo_pendiente: Number(nuevoSaldoPendiente.toFixed(2)), // Saldo vivo: 120
            monto_mora: 0, // Mora limpia a 0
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

        let enviarSMS = confirm(`✅ CONTRATO REFINANCIADO CON ÉXITO\n\nSaldo Base: $${saldoMatematicoReal.toFixed(2)}\nNuevo Interés (${tasa}%): $${nuevoInteresGenerado.toFixed(2)}\nNUEVO SALDO TOTAL: $${nuevoSaldoPendiente.toFixed(2)}\nExtensión: ${textoInteligente}\nVence el ${dia}/${mes}/${año}.\n\n¿Desea enviar un SMS al cliente avisándole de su nuevo saldo y fecha?\n\n🟢 ACEPTAR = Enviar SMS\n🔴 CANCELAR = Guardar silencioso`);

        if (enviarSMS && typeof window.notificarResolucionManualSMS === 'function') {
            // 1. Envía mensaje original al cliente
            await window.notificarResolucionManualSMS(credito.clientes, etiquetaCRE, 'mora_saldo', nuevoInteresGenerado, nuevoSaldoPendiente);
            
            // 2. Envía copia al Gerente
            let datosGerente = {
                nombres: credito.clientes.nombres,
                apellidos: credito.clientes.apellidos,
                cedula: credito.clientes.cedula,
                whatsapp: "0939836191" // Su número personal
            };
            await window.notificarResolucionManualSMS(datosGerente, etiquetaCRE, 'mora_saldo', nuevoInteresGenerado, nuevoSaldoPendiente);
        }

        alert("✅ Refinanciamiento completado en el mismo crédito.");
        
        if(document.getElementById('modal-sancion-alpha')) document.getElementById('modal-sancion-alpha').remove();
        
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
        // 🔥 AQUÍ NACE EL NUEVO PANEL ESTRUCTURADO 🔥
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
            
            // =========================================================
            // 🔥 CEREBRO ALPHA V6 (ADAPTADO PARA CONVENIOS DE PAGO) 🔥
            // =========================================================
            let diasSumar = 30; 
            if (resultadoAcuerdo.frec === 'quincenal') diasSumar = 15;
            else if (resultadoAcuerdo.frec === 'semanal') diasSumar = 7;
            else if (resultadoAcuerdo.frec === 'diario') diasSumar = 1;

            let fechaBase = new Date();
            fechaBase.setHours(0,0,0,0); // Blindaje contra zonas horarias
            fechaBase.setDate(fechaBase.getDate() + diasSumar);
            
            const añoFormato = fechaBase.getFullYear();
            const mesFormato = String(fechaBase.getMonth() + 1).padStart(2, '0');
            const diaFormato = String(fechaBase.getDate()).padStart(2, '0');
            
            nuevaFechaVencimiento = `${añoFormato}-${mesFormato}-${diaFormato}`;
            // =========================================================
        } else {
            notaAcuerdo = "";
            nuevaFechaVencimiento = null;
        }
    }

    try {
        const { data: credito, error: errBusq } = await supabaseClient.from('creditos').select('monto_capital, valor_cuota, frecuencia_pago, total_pagar, num_cuotas, clientes(nombres, apellidos, cedula, whatsapp)').eq('id', idCredito).single();
        if (errBusq) throw errBusq;

        let datosGuardar = { 
            estado: nuevoEstado,
            acuerdo_pago: notaAcuerdo 
        };

        if (nuevoEstado === 'congelado' && nuevaFechaVencimiento !== undefined) {
            datosGuardar.fecha_vencimiento_actual = nuevaFechaVencimiento;
        } else if (nuevoEstado === 'activo') {
            datosGuardar.acuerdo_pago = ""; 
            
            // 🛠️ CORRECCIÓN DE AUDITORÍA ALPHA V6 (Descongelar)
            let hoy = new Date();
            hoy.setHours(0,0,0,0);
            const año = hoy.getFullYear();
            const mes = String(hoy.getMonth() + 1).padStart(2, '0');
            const dia = String(hoy.getDate()).padStart(2, '0');
            datosGuardar.fecha_vencimiento_actual = `${año}-${mes}-${dia}`; 
        }

        const { error } = await supabaseClient.from('creditos').update(datosGuardar).eq('id', idCredito);

        if (error) throw error;

       let msjExito = nuevoEstado === 'congelado' 
            ? "🧊 Cuenta CONGELADA exitosamente." + (notaAcuerdo ? `\n\nPróxima fecha calculada para: ${nuevaFechaVencimiento}\nAcuerdo: ${notaAcuerdo}` : "\n\nCongelada sin acuerdo (No aparecerá en rutas).")
            : "🔥 Cuenta DESCONGELADA. El cliente vuelve al radar normal.";
            
        if (nuevoEstado === 'congelado') {
            let enviarSMS = confirm(`❄️ CUENTA CONGELADA\n\n¿Deseas enviar un SMS al cliente avisándole que su cuenta está en pausa y adjuntando el convenio de pago?\n\n🟢 ACEPTAR = Enviar SMS\n🔴 CANCELAR = Guardar en silencio`);
            if (enviarSMS && typeof window.notificarResolucionManualSMS === 'function') {
                // 1. Envía al cliente
                await window.notificarResolucionManualSMS(credito.clientes, etiquetaCRE, 'congelar', 0, saldoAmarilloReal, notaAcuerdo, null);
                
                // 2. Envía copia al Gerente
                let datosGerente = {
                    nombres: credito.clientes.nombres,
                    apellidos: credito.clientes.apellidos,
                    cedula: credito.clientes.cedula,
                    whatsapp: "0939836191" 
                };
                await window.notificarResolucionManualSMS(datosGerente, etiquetaCRE, 'congelar', 0, saldoAmarilloReal, notaAcuerdo, null);
            }
        } else if (nuevoEstado === 'activo') {
            let enviarSMS = confirm(`🔥 CUENTA DESCONGELADA\n\n¿Deseas enviar un SMS al cliente avisándole que su crédito fue RESTAURADO y vuelve a estar ACTIVO?\n\n🟢 ACEPTAR = Enviar SMS\n🔴 CANCELAR = Guardar en silencio`);
            if (enviarSMS && typeof window.notificarResolucionManualSMS === 'function') {
                // 1. Envía al cliente
                await window.notificarResolucionManualSMS(credito.clientes, etiquetaCRE, 'descongelar', 0, saldoAmarilloReal, "", credito);
                
                // 2. Envía copia al Gerente
                let datosGerente = {
                    nombres: credito.clientes.nombres,
                    apellidos: credito.clientes.apellidos,
                    cedula: credito.clientes.cedula,
                    whatsapp: "0939836191" 
                };
                await window.notificarResolucionManualSMS(datosGerente, etiquetaCRE, 'descongelar', 0, saldoAmarilloReal, "", credito);
            }
        }

        alert(msjExito);
        
        if(document.getElementById('modal-sancion-alpha')) document.getElementById('modal-sancion-alpha').remove();
        if (typeof window.despertarRobotDashboard === 'function') window.despertarRobotDashboard();
        if (typeof cargarTablaGestionMora === 'function') cargarTablaGestionMora();

    } catch (error) {
        console.error("Error al cambiar estado:", error);
        alert("❌ Error al procesar: " + error.message);
    }
};
// =========================================================================
// 🛠️ LÓGICA DE SMS PARA EL PANEL DE RESOLUCIÓN MANUAL (4 BOTONES)
// =========================================================================
// =========================================================================
// 🛠️ LÓGICA DE SMS PARA EL PANEL DE RESOLUCIÓN MANUAL (4 BOTONES)
// =========================================================================
// =========================================================================
// 🛠️ LÓGICA DE SMS PARA EL PANEL DE RESOLUCIÓN MANUAL (4 BOTONES)
// =========================================================================
// =========================================================================
// 🛠️ LÓGICA DE SMS PARA EL PANEL DE RESOLUCIÓN MANUAL (4 BOTONES)
// =========================================================================
// 🔥 Agregamos el parámetro "creditoExtra" al final para recibir los datos de la base de datos
// =========================================================================
// 🛠️ LÓGICA DE SMS PARA EL PANEL DE RESOLUCIÓN MANUAL (4 BOTONES)
// =========================================================================
window.notificarResolucionManualSMS = async function(clienteObj, etiquetaCRE, tipoAccion, montoMulta, saldoActual, notaAcuerdo = "", creditoExtra = null) {
    if (!clienteObj || !clienteObj.whatsapp) {
        alert("⚠️ SMS Cancelado: El cliente no tiene número de WhatsApp registrado.");
        return;
    }
    
    if (typeof enviarSMSAutomatico !== 'function') {
        alert("⚠️ Error Interno: No se encuentra el motor 'enviarSMSAutomatico'.");
        return;
    }

    try {
        const nombre = `${clienteObj.nombres} ${clienteObj.apellidos}`.toUpperCase();
        const iN = (clienteObj.nombres || '').trim().charAt(0);
        const iA = (clienteObj.apellidos || '').trim().charAt(0);
        const u4 = (clienteObj.cedula || '').trim().slice(-4);
        const refFinal = `${iN}${iA}-${u4}`.toUpperCase();

        // 🔥 EL SABUESO DE SEGURIDAD (Protección de Inteligencia de Negocio)
        // Extraemos solo la letra cifrada para ocultar el número total de créditos
        let creCifradoLimpio = "CRE # ?";
        if (etiquetaCRE) {
            const matchLetra = etiquetaCRE.match(/\[(.*?)\]/); // Busca lo que está entre corchetes
            if (matchLetra && matchLetra[1]) {
                creCifradoLimpio = `CRE #${matchLetra[1]}`; // Deja solo CRE #H
            } else {
                creCifradoLimpio = etiquetaCRE; // Respaldo por si acaso
            }
        }

        // 🔥 LA FÓRMULA ALPHA SMS COMPACTA (El Reloj)
        const ahora = new Date();
        const dias = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
        const meses = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
        
        const diaSemana = dias[ahora.getDay()];
        const diaNum = String(ahora.getDate()).padStart(2, '0');
        const mesNombre = meses[ahora.getMonth()];
        const anio = ahora.getFullYear(); // Año completo 2026
        
        let horas = ahora.getHours();
        let minutos = String(ahora.getMinutes()).padStart(2, '0');
        const ampm = horas >= 12 ? 'p.m.' : 'a.m.'; // Sin espacios
        horas = horas % 12; horas = horas ? horas : 12;
        const horaFormateada = `${String(horas).padStart(2, '0')}:${minutos} ${ampm}`;

        const fechaHoraSMS = `${diaSemana} ${diaNum}/${mesNombre}/${anio} | ${horaFormateada}`;

        const encabezado = `=== SISTEMA ALPHA ===\n${fechaHoraSMS}\n\n🆔 Ref: ${refFinal} | ${creCifradoLimpio}\n👤 Cliente: ${nombre}\n\n`;
        const pie = `\n\nPor favor, comunícate con nosotros para cualquier duda.\n🚫 POR FAVOR, NO RESPONDER A ESTE MENSAJE.`;
        
        let msjSalida = "";

        if (tipoAccion === 'mora_capital') {
            msjSalida = `${encabezado}Hola, te notificamos que se ha aplicado un recargo por atraso en tu cuenta.\n\n⚠️ Motivo: Mora sobre Capital\n💰 Multa Aplicada: $${parseFloat(montoMulta).toFixed(2)}\n📉 Nuevo Saldo: $${parseFloat(saldoActual).toFixed(2)}${pie}`;
        
        } else if (tipoAccion === 'mora_saldo') {
            msjSalida = `${encabezado}Hola, te notificamos que se ha aplicado un recargo por atraso en tu cuenta.\n\n⚠️ Motivo: Mora sobre Saldo\n💰 Multa Aplicada: $${parseFloat(montoMulta).toFixed(2)}\n📉 Nuevo Saldo: $${parseFloat(saldoActual).toFixed(2)}${pie}`;
        
        } else if (tipoAccion === 'congelar') {
            let textoConvenio = notaAcuerdo && notaAcuerdo.trim() !== "" ? `\n🤝 Convenio de Pago: ${notaAcuerdo}` : "";
            msjSalida = `${encabezado}Hola, te informamos que tu crédito ha sido CONGELADO temporalmente.\n\n❄️ Motivo: Congelamiento Preventivo\n📉 Saldo Actual: $${parseFloat(saldoActual).toFixed(2)}${textoConvenio}\n\nTu cuenta ha sido pausada y blindada para no generar nuevos recargos automáticos.${pie}`;
        
       } else if (tipoAccion === 'perdonar') {
            let tiempoAdicional = montoMulta || "30 días"; 
            msjSalida = `${encabezado}Hola, te traemos buenas noticias. Se ha aplicado una extensión a tu crédito.\n\n🛡️ Motivo: Perdón de Mora\n📉 Saldo Actual: $${parseFloat(saldoActual).toFixed(2)}\n\nTe hemos otorgado ${tiempoAdicional} adicionales para regularizar tus pagos sin sufrir recargos.${pie}`;
        } else if (tipoAccion === 'descongelar') {
            let cap = creditoExtra && creditoExtra.monto_capital ? parseFloat(creditoExtra.monto_capital).toFixed(2) : "0.00";
            let cuota = creditoExtra && creditoExtra.valor_cuota ? parseFloat(creditoExtra.valor_cuota).toFixed(2) : "0.00";
            let freq = creditoExtra && creditoExtra.frecuencia_pago ? creditoExtra.frecuencia_pago : "No definida";
            let tot = creditoExtra && creditoExtra.total_pagar ? parseFloat(creditoExtra.total_pagar).toFixed(2) : "0.00";
            let numC = creditoExtra && creditoExtra.num_cuotas ? creditoExtra.num_cuotas : "0";

            msjSalida = `${encabezado}Hola, te informamos que tu crédito ha sido DESCONGELADO exitosamente y vuelve a estar ACTIVO en nuestro sistema.\n\n📉 Saldo Pendiente Actual: $${parseFloat(saldoActual).toFixed(2)}\n💰 Monto Original: $${cap}\n💵 Cuota: $${cuota}\n🔄 Modalidad: ${freq}\n📊 Total Contrato: $${tot}\n🔢 Cuotas: ${numC}\n\n⚡ Importante: Los recargos automáticos por mora han sido reactivados.\n\nEste es tu soporte oficial. ¡Gracias!${pie}`;
        }

        await enviarSMSAutomatico(clienteObj.whatsapp.toString(), msjSalida);
        console.log("✅ SMS Manual enviado con éxito al número: " + clienteObj.whatsapp);

    } catch (errorSMS) {
        console.error(`❌ Falló el SMS manual: ${errorSMS.message}`);
        alert(`❌ Falló el envío de SMS: ${errorSMS.message}`);
    }
};

// =========================================================================
// ⚡ LA BARREDORA AUTOMÁTICA DE MORAS (NUEVAS REGLAS: 15 PAGOS + HISTORIAL)
// =========================================================================
// =========================================================================
// ⚡ LA BARREDORA AUTOMÁTICA DE MORAS (REGLAS DE ORO: DÍA 11+ Y 15 PAGOS)
// =========================================================================
// =========================================================================
// ⚡ LA BARREDORA AUTOMÁTICA DE MORAS (REGLA DE ORO PERFECTA: SALDO REAL)
// =========================================================================
// =========================================================================
// ⚡ LA BARREDORA AUTOMÁTICA DE MORAS (REGLA DE ORO + DISPARO DE SMS)
// =========================================================================
// =========================================================================
// ⚡ LA BARREDORA AUTOMÁTICA DE MORAS (REGLA DE ORO + DISPARO DE SMS)
// =========================================================================
// =========================================================================
// ⚡ LA BARREDORA AUTOMÁTICA DE MORAS (REGLA DE ORO + SMS CON PAUSA ANTI-SPAM)
// =========================================================================
// =========================================================================
// ⚡ LA BARREDORA AUTOMÁTICA DE MORAS (PRIVACIDAD DE CRE ACTIVADA)
// =========================================================================
// =========================================================================
// ⚡ LA BARREDORA AUTOMÁTICA DE MORAS (CON CONFIRMACIÓN MANUAL DE SMS)
// =========================================================================
window.ejecutarMorasConClave = async function() {
    // 1. Cerradura de Seguridad
    let claveIngresada = prompt("🔒 ACCESO RESTRINGIDO GERENCIAL:\nPor favor, ingrese la clave de autorización para ejecutar los castigos de cartera:");
    if (claveIngresada === null) return; 

    if (claveIngresada !== "Mora") {
        alert("❌ CLAVE INCORRECTA.\nAcceso denegado. Usted no tiene permisos.");
        return;
    }

    alert("✅ CLAVE ACEPTADA.\nIniciando el escaneo de cartera. Por favor presione 'Aceptar' y NO cierre esta ventana hasta que termine el proceso.");

    try {
        const { data: creditos, error: errCreditos } = await supabaseClient
            .from('creditos')
            .select('id, monto_capital, total_pagar, tasa_interes, saldo_pendiente, monto_mora, valor_cuota, fecha_emision, num_cuotas, fecha_vencimiento_actual, estado, clientes_id:cliente_id, clientes(nombres, apellidos, cedula, whatsapp, perfil_cobro), historial_pagos(abono_total)')
            .eq('estado', 'activo');

        if (errCreditos) throw errCreditos;
        if (!creditos || creditos.length === 0) {
            alert("No hay créditos activos para analizar.");
            return;
        }

        // 🌟 MAGIA: Traemos todos para saber el cifrado
        const { data: historialTodos } = await supabaseClient
            .from('creditos')
            .select('id, cliente_id')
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
        
        // 📋 LISTA DE ESPERA PARA LOS SMS
        let listaParaSMS = [];

        for (const c of creditos) {
            // 🛡️ DOBLE SEGURIDAD: Si es congelado, se salta.
            if (c.estado === 'congelado') continue;

            const perfilCliente = c.clientes?.perfil_cobro || 'Normal';
            
            // Calculamos fecha de vencimiento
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
                
                // 🛡️ REGLA PERFIL SOCIAL: Solo los contamos y los saltamos
                if (perfilCliente.toUpperCase().includes('SOCIAL')) {
                    perfilesSocialesOmitidos++;
                    continue; 
                }

                // --- MATEMÁTICA PURA Y DURA ALPHA ---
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

                // ⚖️ LA REGLA DE ORO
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

                // 📅 Pateamos la fecha 30 días para adelante
                let fechaBase = c.fecha_vencimiento_actual ? new Date(c.fecha_vencimiento_actual) : new Date(new Date(c.fecha_emision).getTime() + ((parseInt(c.num_cuotas)||30) * 24 * 60 * 60 * 1000));
                fechaBase.setDate(fechaBase.getDate() + 30);
                const nuevaFechaVencimiento = fechaBase.toISOString().split('T')[0];

                // 💾 Actualizamos Supabase
                await supabaseClient.from('creditos').update({ 
                    saldo_pendiente: Number(nuevoSaldoDB.toFixed(2)),
                    monto_mora: Number(nuevaMora.toFixed(2)),
                    fecha_vencimiento_actual: nuevaFechaVencimiento 
                }).eq('id', c.id);

                // 🧾 Historial de Moras
                await supabaseClient.from('historial_moras').insert({
                    credito_id: c.id,
                    tipo_accion: tipoAccionGuardar,
                    monto_castigo: Number(multaAplicar.toFixed(2)),
                    detalle: `Multa automática (${Math.abs(diferenciaDias)} días atraso). Equivale a ${cuotasPagadas.toFixed(1)} cuotas pagadas. Multa de $${multaAplicar.toFixed(2)}`
                });

                // 📥 ANOTAMOS AL CLIENTE EN LA LISTA DE ESPERA PARA EL SMS
                if (typeof window.notificarMoraSMS === 'function') {
                    const numLocal = mapNumCreditoLocal[c.id] || 1;
                    let creCifrado = typeof cifrarNumeroCredito === 'function' ? cifrarNumeroCredito(numLocal).toUpperCase() : '';
                    let etiquetaCRE = creCifrado ? `CRE # [${creCifrado}]` : `CRE #`;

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

        // 🛑 LA PREGUNTA DEL MILLÓN (FASE 2)
        if (listaParaSMS.length > 0) {
            let enviarMensajes = confirm(`⚠️ Se aplicó la mora exitosamente a ${castigosAplicados} clientes.\n\n¿Desea enviar ahora mismo la notificación por SMS a estos clientes?\n\n- Pulse "Aceptar" para enviar.\n- Pulse "Cancelar" para omitir los SMS.`);
            
            if (enviarMensajes) {
                // Si dijo que sí, disparamos los mensajes de la lista de espera con el freno de 3 segundos
                for (let i = 0; i < listaParaSMS.length; i++) {
                    let datos = listaParaSMS[i];
                    await window.notificarMoraSMS(datos.cliente, datos.etiqueta, datos.multa, datos.saldo, datos.dias);
                    mensajesEnviados++;
                    await new Promise(resolve => setTimeout(resolve, 3000));
                }
            }
        }

        alert(`🚀 ¡PROCESO COMPLETADO CON ÉXITO!\n\n- Se aplicó mora a: ${castigosAplicados} clientes.\n- Se enviaron ${mensajesEnviados} SMS de notificación.\n- Se mantuvieron en Alertas a ${perfilesSocialesOmitidos} clientes con perfil SOCIAL para su revisión manual.\n\nEl panel se actualizará ahora.`);
        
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
        // Buscamos las moras de este crédito en la bóveda, ordenadas por fecha (las más nuevas primero)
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
            // Construimos las filas de la tabla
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

        // Creamos la ventanita visual flotante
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
// ⚙️ PANEL VISUAL DE SANCIONES (BLINDADO CON TASA ORIGINAL DESDE SUPABASE)
// =========================================================================
window.abrirPanelSancion = async function(idCredito, nombreCliente, capital, total, saldo, tasaOriginal, estadoActual, etiquetaCRE, refBancaria) {
    const capitalNum = parseFloat(capital) || 1;
    const saldoNum = parseFloat(saldo) || 0; 
    let interesPorcentaje = parseFloat(tasaOriginal) || 20;

    // 🛡️ BLINDAJE: Consultamos siempre la tasa real del contrato directo en Supabase
    try {
        const { data: credReal } = await supabaseClient
            .from('creditos')
            .select('tasa_interes')
            .eq('id', idCredito)
            .single();

        if (credReal && credReal.tasa_interes !== null && credReal.tasa_interes !== undefined) {
            interesPorcentaje = parseFloat(credReal.tasa_interes);
        }
    } catch (err) {
        console.warn("⚠️ No se pudo verificar tasa_interes en BD, usando respaldo:", err);
    }

    const esCongelado = estadoActual === 'congelado';
    
    const multaSobreCapital = capitalNum * (interesPorcentaje / 100);
    const multaSobreSaldo = saldoNum * (interesPorcentaje / 100);

    const modalId = 'modal-sancion-alpha';
    const modalPrevio = document.getElementById(modalId);
    if (modalPrevio) modalPrevio.remove();

    const btnAvisoGraciaHTML = esCongelado
        ? `<button disabled style="padding: 12px; background: #fef08a; color: #a16207; border: none; border-radius: 8px; font-weight: bold; cursor: not-allowed; display: flex; justify-content: space-between; align-items: center;"><span>📱 Enviar Aviso SMS (BLOQUEADO)</span></button>`
        : `<button onclick="enviarAvisoGraciaSMS(${idCredito}, '${nombreCliente.replace(/'/g, "\\'")}', ${saldoNum}, '${etiquetaCRE}', '${refBancaria}')" style="padding: 12px; background: #eab308; color: #422006; border: none; border-radius: 8px; font-weight: bold; cursor: pointer; display: flex; justify-content: space-between; align-items: center; box-shadow: 0 4px 6px rgba(234, 179, 8, 0.2); transition: 0.2s;" onmouseover="this.style.background='#ca8a04'" onmouseout="this.style.background='#eab308'"><span>📱 Enviar Aviso SMS</span><span style="background: rgba(255,255,255,0.4); padding: 3px 8px; border-radius: 4px; font-size: 11px;">Periodo de Gracia</span></button>`;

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
                <p style="margin: 8px 0 2px 0; color: #94a3b8; font-size: 11px; font-weight: bold; letter-spacing: 0.5px;">ID: ${idCredito} | ${refBancaria || 'REF: NO-DATA'}</p>
                <p style="margin: 0 0 5px 0; color: #ca8a04; font-weight: bold; font-size: 16px;">${etiquetaCRE || 'CRE #'}</p>
                <p style="margin: 5px 0 0 0; color: #f8fafc; font-size: 14px; text-transform: uppercase;">${nombreCliente}</p>
                ${esCongelado ? '<div style="margin-top: 10px; display: inline-block; background: #e0f2fe; color: #0284c7; padding: 4px 10px; border-radius: 20px; font-size: 11px; font-weight: bold;">🧊 CUENTA CONGELADA Y PROTEGIDA</div>' : ''}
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
// este codigo de aqui a bajo es para enviar mensajes cuando al cliente se le aplica mora 
// =========================================================================
// 🚨 LÓGICA INTELIGENTE DE ENVÍO DE SMS (NOTIFICACIÓN DE MORA)
// =========================================================================
// =========================================================================
// 🚨 LÓGICA INTELIGENTE DE ENVÍO DE SMS (NOTIFICACIÓN DE MORA)
// =========================================================================
// =========================================================================
// 🚨 LÓGICA INTELIGENTE DE ENVÍO DE SMS (NOTIFICACIÓN DE MORA)
// =========================================================================
// =========================================================================
// 🚨 LÓGICA INTELIGENTE DE ENVÍO DE SMS (NOTIFICACIÓN DE MORA CON FECHA EXACTA)
// =========================================================================
window.notificarMoraSMS = async function(clienteObj, etiquetaCRE, multaAplicada, nuevoSaldo, diasAtraso) {
    // 1. Validaciones de seguridad
    if (!clienteObj || !clienteObj.whatsapp) {
        console.log("⚠️ SMS Mora cancelado: El cliente no tiene un número registrado.");
        return;
    }
    
    if (typeof enviarSMSAutomatico !== 'function') {
        console.log("⚠️ SMS Mora cancelado: El sistema no detecta la función 'enviarSMSAutomatico'.");
        return;
    }

    try {
        // 2. Construcción de la Referencia Bancaria (Estilo Alpha)
        const nombre = `${clienteObj.nombres} ${clienteObj.apellidos}`.toUpperCase();
        const iN = (clienteObj.nombres || '').trim().charAt(0);
        const iA = (clienteObj.apellidos || '').trim().charAt(0);
        const u4 = (clienteObj.cedula || '').trim().slice(-4);
        const refFinal = `${iN}${iA}-${u4}`.toUpperCase();

        // 3. Formateo de Fecha y Hora (El Mes en Letras como pidió el Gerente)
        const ahora = new Date();
        const dias = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
        const meses = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
        
        const diaSemana = dias[ahora.getDay()];
        const diaNum = String(ahora.getDate()).padStart(2, '0');
        const mesNombre = meses[ahora.getMonth()];
        const anioCorto = String(ahora.getFullYear()).slice(-2);
        
        let horas = ahora.getHours();
        let minutos = String(ahora.getMinutes()).padStart(2, '0');
        const ampm = horas >= 12 ? 'p. m.' : 'a. m.';
        horas = horas % 12; 
        horas = horas ? horas : 12;
        const horaFormateada = `${String(horas).padStart(2, '0')}:${minutos} ${ampm}`;

        const fechaHoraSMS = `${diaSemana} ${diaNum}/${mesNombre}/${anioCorto} | ${horaFormateada}`;

        // 4. Armado de la Plantilla de Texto Exacta
        const msjSalida = `=== SISTEMA ALPHA ===\n${fechaHoraSMS}\n\n🆔 Ref: ${refFinal} | ${etiquetaCRE}\n👤 Cliente: ${nombre}\n\nHola, te notificamos que se ha aplicado un recargo por atraso en tu cuenta.\n\n⚠️ Motivo: Mora Automática\n💰 Multa Aplicada: $${parseFloat(multaAplicada).toFixed(2)}\n📉 Nuevo Saldo: $${parseFloat(nuevoSaldo).toFixed(2)}\n⏳ Días de Atraso: ${diasAtraso} días\n\nPor favor, regulariza tu pago lo antes posible.\n🚫 POR FAVOR, NO RESPONDER A ESTE MENSAJE.`;

       // 5. Disparo silencioso a través de su app MacroDroid
        // -> PRIMERO: Envía el mensaje original al cliente
        await enviarSMSAutomatico(clienteObj.whatsapp.toString(), msjSalida);
        
        // -> SEGUNDO: Envía la copia exacta a su teléfono personal
        await enviarSMSAutomatico("0939836191", msjSalida);
        
        console.log("✅ SMS enviado al cliente y copia de seguridad enviada al Gerente.");

    } catch (errorSMS) {
        console.error(`❌ Falló el armado o envío del SMS de Mora: ${errorSMS.message}`);
    }
};
// =========================================================================
// 📲 MOTOR DE AVISO DE GRACIA (SMS INTERNACIONAL) - CALENDARIO EXACTO V4
// =========================================================================
window.enviarAvisoGraciaSMS = async function(idCredito, nombreCliente, saldoActual, etiquetaCRE, refBancaria) {
    if (!confirm(`📲 ¿Desea enviar el Aviso de Periodo de Gracia por SMS a ${nombreCliente}?\n\nSe calcularán los días exactos de retraso.`)) return;

    try {
        const { data: credito, error: errBusq } = await supabaseClient
            .from('creditos')
            .select('fecha_vencimiento_actual, fecha_emision, frecuencia_pago, num_cuotas, clientes(whatsapp)')
            .eq('id', idCredito).single();

        if (errBusq) throw errBusq;

        const cli = credito.clientes || {};
        if (!cli.whatsapp) {
            alert("❌ Imposible enviar SMS: Este cliente no tiene número de WhatsApp registrado.");
            return;
        }

        // 🔥 MISMA FÓRMULA EXACTA DEL DASHBOARD (SIN DESFASE DE ZONA HORARIA) 🔥
        const hoyParaSMS = new Date();
        const hoyLimpiado = new Date(hoyParaSMS.getFullYear(), hoyParaSMS.getMonth(), hoyParaSMS.getDate());

        const fechaEmision = credito.fecha_emision ? new Date(credito.fecha_emision) : new Date();
        const numeroCuotas = parseInt(credito.num_cuotas) || 30;
        const frecuencia = (credito.frecuencia_pago || '').toLowerCase();

        let multiplicador = 1; // Por defecto diario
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

        // EXTRAEMOS LA FECHA DE CREACIÓN EXACTA
        const opcionesFecha = { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' };
        let fechaEmisionTxt = fechaEmision.toLocaleDateString('es-ES', opcionesFecha);
        fechaEmisionTxt = fechaEmisionTxt.charAt(0).toUpperCase() + fechaEmisionTxt.slice(1);

        const dias = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
        const meses = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];

        let horas = hoyParaSMS.getHours();
        let minutos = String(hoyParaSMS.getMinutes()).padStart(2, '0');
        const ampm = horas >= 12 ? 'p. m.' : 'a. m.';
        horas = horas % 12; horas = horas ? horas : 12;

        const fechaHoraSMS = `${dias[hoyParaSMS.getDay()]} ${String(hoyParaSMS.getDate()).padStart(2, '0')}/${meses[hoyParaSMS.getMonth()]}/${String(hoyParaSMS.getFullYear()).slice(-2)} | ${String(horas).padStart(2, '0')}:${minutos} ${ampm}`;

        let refLimpia = refBancaria.replace(/^REF:\s*/i, '');
        refLimpia = refLimpia.split('|')[0].trim();

        let cifradoFinal = "";
        const matchCod = etiquetaCRE.match(/\[(.*?)\]/);
        if (matchCod && matchCod[1]) {
            cifradoFinal = ` | CRE #${matchCod[1]}`;
        }

        const saldoFormateado = parseFloat(saldoActual || 0).toFixed(2);

        const msjAviso = `=== SISTEMA ALPHA (Aviso) ===\n${fechaHoraSMS}\n\n🆔 Ref: ${refLimpia}${cifradoFinal}\n👤 Cliente: ${nombreCliente}\n\nHola, este es un recordatorio automático. Le informamos que su crédito por el saldo de $${saldoFormateado}, emitido el pasado ${fechaEmisionTxt}, ha superado su fecha límite de pago hace ${diasVencidos} días.\n\n🛡️ Estado actual: PERIODO DE GRACIA.\n\nPara evitar que el sistema le aplique multas y recargos financieros, le invitamos a regularizar su cuenta. ¡Agradecemos su puntualidad!\n\n🚫 NO RESPONDER A ESTE MENSAJE AUTOMÁTICO.`;

        if (typeof enviarSMSAutomatico === 'function') {
            await enviarSMSAutomatico(cli.whatsapp.toString(), msjAviso);
            await enviarSMSAutomatico("0939836191", msjAviso);
            alert(`✅ Aviso enviado exitosamente a ${nombreCliente} (Registra ${diasVencidos} días de atraso).`);
            if (document.getElementById('modal-sancion-alpha')) document.getElementById('modal-sancion-alpha').remove();
        } else {
            alert("❌ La conexión con MacroDroid no se encontró.");
        }

    } catch (error) {
        console.error("Error al enviar Aviso de Gracia:", error);
        alert("❌ Error interno al procesar el SMS: " + error.message);
    }
};