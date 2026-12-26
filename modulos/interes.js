// =========================================================================
// 💎 MÓDULO DE BÓVEDA DE INTERESES Y UTILIDADES (AISLADO POR ROLES + OPCIÓN A)
// =========================================================================

// VARIABLES GLOBALES (MEMORIA Y MÁQUINA DEL TIEMPO)
window.memoriaBovedaAlpha = [];           // Compatibilidad: Bóveda Privada de Gerencia
window.memoriaBovedaCompletaAlpha = [];   // Memoria completa (Gerencia + Rutas para auditoría)
window.mapaCobradoresBoveda = {};         // { cobrador_id: "NOMBRES APELLIDOS" }
window.interesEnCalleCobradores = 0;      // Suma en vivo de personal.saldo_interes

let mesSeleccionadoBoveda = 'diario';     // Arranca por defecto en "HOY"
let carteraSeleccionadaBoveda = 'mi_boveda'; // 'mi_boveda' | 'solo_gerencia' | 'global' | 'cobrador:<id>'
window.diasAtrasBoveda = 0;
window.filtroMemoriaBoveda = "";

function getDbInteres() {
    return window.supabaseClient || supabaseClient;
}

function esGerenteInteresAlpha() {
    return !window.sesionAlpha || window.sesionAlpha.rol === 'gerente';
}

function escaparHtmlInteres(txt) {
    return String(txt || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

function formatearFechaNasa(f) {
    const fecha = f instanceof Date ? f : new Date(f);
    if (isNaN(fecha.getTime())) return 'N/A';
    const dias = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
    const meses = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
    const horas24 = fecha.getHours();
    const minutos = String(fecha.getMinutes()).padStart(2, '0');
    const ampm = horas24 >= 12 ? 'pm' : 'am';
    const horas12 = horas24 % 12 || 12;
    const anio2 = String(fecha.getFullYear()).slice(-2);
    return `${dias[fecha.getDay()]} ${String(fecha.getDate()).padStart(2, '0')}/${meses[fecha.getMonth()]}/${anio2} | ${horas12}:${minutos} ${ampm}`;
}

// =========================================================================
// 🧠 MOTOR DE CARGA UNIFICADO (USADO POR PANTALLA Y REPORTES EXCEL / PDF)
// =========================================================================
async function cargarDatosBovedaInteresAlpha() {
    const db = getDbInteres();

    const [resCreditos, resIngresos, resManuales, resPersonal] = await Promise.all([
        db.from('creditos').select('id, cliente_id, cobrador_id').order('id', { ascending: true }),
        db.from('historial_pagos')
            .select(`id, numero_pago, fecha_pago, monto_interes, abono_total, forma_pago, detalles_banco, id_credito, cobrador_id, creditos (id, cliente_id, cobrador_id, clientes (nombres, apellidos, cedula))`)
            .gt('monto_interes', 0),
        db.from('movimientos_utilidad').select('*'),
        db.from('personal').select('id, nombres, apellidos, rol, estado, saldo_interes')
    ]);

    if (resIngresos.error) throw resIngresos.error;
    if (resManuales.error) throw resManuales.error;

    // 1. Mapa de cobradores y suma real de interés en efectivo en poder de cobradores
    const mapaCobs = {};
    let totalInteresCalle = 0;
    (resPersonal.data || []).forEach(p => {
        const nombreCob = `${p.nombres || ''} ${p.apellidos || ''}`.trim().toUpperCase() || `COBRADOR #${p.id}`;
        mapaCobs[String(p.id)] = {
            id: p.id,
            nombre: nombreCob,
            rol: p.rol,
            estado: p.estado,
            saldoInteres: parseFloat(p.saldo_interes || 0) || 0
        };
        if (p.rol === 'cobrador') {
            totalInteresCalle += (parseFloat(p.saldo_interes || 0) || 0);
        }
    });
    window.mapaCobradoresBoveda = mapaCobs;
    window.interesEnCalleCobradores = Math.round(totalInteresCalle * 100) / 100;

    // 2. Numeración local de créditos por cliente
    const mapNumCreditoLocal = {};
    if (resCreditos.data) {
        const conteoPorCliente = {};
        resCreditos.data.forEach(c => {
            conteoPorCliente[c.cliente_id] = (conteoPorCliente[c.cliente_id] || 0) + 1;
            mapNumCreditoLocal[c.id] = conteoPorCliente[c.cliente_id];
        });
    }

    const listaCompleta = [];

    // 3. Procesar intereses cobrados en historial_pagos
    (resIngresos.data || []).forEach(ing => {
        const f = new Date(ing.fecha_pago);
        const cli = (ing.creditos && ing.creditos.clientes) ? ing.creditos.clientes : {};
        const fechaTxt = formatearFechaNasa(f);
        const nombreCompleto = `${cli.nombres || 'CLIENTE'} ${cli.apellidos || 'DESCONOCIDO'}`.toUpperCase();
        const iN = (cli.nombres || 'X').trim().charAt(0).toUpperCase();
        const iA = (cli.apellidos || 'X').trim().charAt(0).toUpperCase();
        const u4 = (cli.cedula || '0000').trim().slice(-4);

        const numLocal = mapNumCreditoLocal[ing.id_credito] || 1;
        const creCifrado = typeof cifrarNumeroCredito === 'function' ? cifrarNumeroCredito(numLocal).toUpperCase() : '';

        const rawMetodo = (ing.forma_pago || 'EFECTIVO').toUpperCase();
        const metodoOficial = (rawMetodo.includes('TRANSF') || rawMetodo.includes('BANCO') || rawMetodo.includes('DEP')) ? 'BANCO' : 'EFECTIVO';
        const numPagoTxt = ing.numero_pago ? `PAGO #${ing.numero_pago} | ` : '';

        // Determinar responsable (Gerencia vs Cobrador)
        const cobId = ing.cobrador_id ?? ing.creditos?.cobrador_id ?? null;
        const esCobrador = cobId !== null && cobId !== undefined;
        const infoCob = esCobrador ? mapaCobs[String(cobId)] : null;
        const responsableNombre = esCobrador
            ? (infoCob ? infoCob.nombre : `COBRADOR #${cobId}`)
            : 'GERENCIA';

        // Opción A: Efectivo de cobrador queda en caja del cobrador; Transferencia entra al Banco de Gerencia
        const perteneceBovedaGerencia = !esCobrador || (esCobrador && metodoOficial === 'BANCO');

        listaCompleta.push({
            esManual: false,
            id_credito: ing.id_credito,
            cobradorId: esCobrador ? String(cobId) : null,
            esCobrador: esCobrador,
            responsableNombre: responsableNombre,
            perteneceBovedaGerencia: perteneceBovedaGerencia,
            ganancia: parseFloat(ing.monto_interes) || 0,
            mesNum: f.getMonth(),
            anioNum: f.getFullYear(),
            fechaTxt: fechaTxt,
            nombre: nombreCompleto,
            ref: `${numPagoTxt}REF: ${iN}${iA}-${u4}`,
            etiquetaCRE: creCifrado ? `CRE #${numLocal} [${creCifrado}]` : `CRE #${numLocal}`,
            metodo: metodoOficial,
            metodoVisual: rawMetodo,
            detallesBanco: ing.detalles_banco || '',
            fechaRealObj: f
        });
    });

    // 4. Procesar retiros y reingresos manuales de Gerencia
    (resManuales.data || []).forEach(mov => {
        const f = new Date(mov.fecha);
        const fechaTxt = formatearFechaNasa(f);
        const esRetiro = mov.tipo === 'RETIRO';
        const gananciaAjustada = esRetiro ? -Math.abs(mov.monto) : Math.abs(mov.monto);

        let metodoOrigen = 'EFECTIVO';
        if (mov.concepto && mov.concepto.toLowerCase().includes('[banco]')) metodoOrigen = 'BANCO';
        if (mov.origen) metodoOrigen = mov.origen.toUpperCase();

        listaCompleta.push({
            esManual: true,
            cobradorId: null,
            esCobrador: false,
            responsableNombre: 'GERENCIA',
            perteneceBovedaGerencia: true,
            ganancia: gananciaAjustada,
            mesNum: f.getMonth(),
            anioNum: f.getFullYear(),
            fechaTxt: fechaTxt,
            nombre: esRetiro ? '💸 EGRESO / RETIRO DE UTILIDAD' : '📥 REINGRESO / DEVOLUCIÓN',
            ref: 'AJUSTE MANUAL DE GERENCIA',
            etiquetaCRE: (mov.concepto || '').toUpperCase().replace('[BANCO]', '').replace('[EFECTIVO]', '').trim(),
            metodo: metodoOrigen,
            metodoVisual: mov.tipo,
            detallesBanco: '',
            fechaRealObj: f
        });
    });

    listaCompleta.sort((a, b) => b.fechaRealObj - a.fechaRealObj);

    window.memoriaBovedaCompletaAlpha = listaCompleta;
    // Compatibilidad: memoriaBovedaAlpha siempre mantiene la Bóveda Privada de Gerencia limpia
    window.memoriaBovedaAlpha = listaCompleta.filter(item => item.perteneceBovedaGerencia);
}

function obtenerBasePorCarteraBoveda() {
    const completa = window.memoriaBovedaCompletaAlpha || [];

    if (carteraSeleccionadaBoveda === 'mi_boveda') {
        return {
            items: completa.filter(i => i.perteneceBovedaGerencia),
            etiqueta: 'Mi Bóveda (Gerencia)',
            subtitulo: 'Tu cartera privada + transferencias recibidas directo en tu Banco (sin efectivo en calle).'
        };
    }

    if (carteraSeleccionadaBoveda === 'solo_gerencia') {
        return {
            items: completa.filter(i => !i.esCobrador),
            etiqueta: 'Solo Cartera Propia (Gerencia)',
            subtitulo: 'Únicamente intereses de tus créditos directos y movimientos manuales.'
        };
    }

    if (carteraSeleccionadaBoveda === 'global') {
        return {
            items: completa,
            etiqueta: 'Consolidado Global (Gerencia + Rutas)',
            subtitulo: 'Vista general de auditoría: incluye Gerencia y todas las rutas de cobradores.'
        };
    }

    if (carteraSeleccionadaBoveda.startsWith('cobrador:')) {
        const idCob = carteraSeleccionadaBoveda.replace('cobrador:', '');
        const info = window.mapaCobradoresBoveda[idCob];
        const nomCob = info ? info.nombre : `COBRADOR #${idCob}`;
        return {
            items: completa.filter(i => !i.esManual && i.cobradorId === idCob),
            etiqueta: `Ruta de ${nomCob}`,
            subtitulo: `Auditoría exclusiva de intereses cobrados por ${nomCob} (Efectivo en su caja + Transferencias a Banco Gerencia).`
        };
    }

    return {
        items: completa.filter(i => i.perteneceBovedaGerencia),
        etiqueta: 'Mi Bóveda (Gerencia)',
        subtitulo: 'Tu cartera privada + transferencias recibidas directo en tu Banco.'
    };
}

window.cargarModuloInteres = async function() {
    const contenedor = document.getElementById('mod-interes');
    if (!contenedor) return;

    if (!esGerenteInteresAlpha()) {
        contenedor.innerHTML = `<div style="text-align:center; padding:40px; color:#b91c1c; font-weight:900;">🔒 Módulo restringido exclusivamente a Gerencia.</div>`;
        return;
    }

    contenedor.innerHTML = `
        <div style="display: flex; justify-content: center; align-items: center; height: 300px; animation: pulse 2s infinite;">
            <div style="text-align: center; color: #64748b;">
                <span style="font-size: 50px; display: block; margin-bottom: 15px;">🚀</span>
                <p style="font-weight: 900; font-size: 16px; letter-spacing: 1px;">Sincronizando Bóveda Satelital...</p>
                <p style="font-size: 12px; margin-top: 5px;">Calculando flujos de Efectivo y Banco en tiempo real...</p>
            </div>
        </div>`;

    try {
        await cargarDatosBovedaInteresAlpha();
        renderizarBovedaVisual();
    } catch (error) {
        console.error('Error Bóveda:', error);
        contenedor.innerHTML = `<div style="text-align:center; padding:30px; color:red; font-weight:bold;">❌ Error de conexión: ${escaparHtmlInteres(error.message)}</div>`;
    }
};

// =========================================================================
// 🚀 MOTOR VISUAL: EL DASHBOARD CON AISLAMIENTO, RESPONSABLES Y MÁQUINA DEL TIEMPO
// =========================================================================
window.renderizarBovedaVisual = function() {
    const contenedor = document.getElementById('mod-interes');
    if (!contenedor) return;

    const { items: baseCartera, etiqueta: etiquetaCartera, subtitulo: subtituloCartera } = obtenerBasePorCarteraBoveda();

    const mesesNombresLargos = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
    const mesActualJS = new Date().getMonth();
    const anioActualJS = new Date().getFullYear();

    const mesesDisponibles = new Set();
    baseCartera.forEach(item => {
        mesesDisponibles.add(`${item.anioNum}-${item.mesNum}`);
    });

    const historialMeses = Array.from(mesesDisponibles).sort((a, b) => {
        const [anioA, mesA] = a.split('-');
        const [anioB, mesB] = b.split('-');
        if (anioA !== anioB) return anioB - anioA;
        return mesB - mesA;
    });

    // SELECTOR DE CARTERA / RESPONSABLE
    const cobradoresLista = Object.values(window.mapaCobradoresBoveda || {})
        .filter(p => p.rol === 'cobrador')
        .sort((a, b) => a.nombre.localeCompare(b.nombre));

    let opcionesCarteraHTML = `
        <option value="mi_boveda" ${carteraSeleccionadaBoveda === 'mi_boveda' ? 'selected' : ''}>👑 Mi Bóveda Privada (Gerencia)</option>
        <option value="solo_gerencia" ${carteraSeleccionadaBoveda === 'solo_gerencia' ? 'selected' : ''}>🏦 Solo Cartera Propia (Sin Rutas)</option>
    `;
    cobradoresLista.forEach(cob => {
        const val = `cobrador:${cob.id}`;
        opcionesCarteraHTML += `<option value="${val}" ${carteraSeleccionadaBoveda === val ? 'selected' : ''}>🏍️ Cobrador: ${escaparHtmlInteres(cob.nombre)}</option>`;
    });
    opcionesCarteraHTML += `<option value="global" ${carteraSeleccionadaBoveda === 'global' ? 'selected' : ''}>🌐 Consolidado Global (Gerencia + Rutas)</option>`;

    // SELECTOR DE TIEMPO
    let opcionesSelectorHTML = `<option value="diario" ${mesSeleccionadoBoveda === 'diario' ? 'selected' : ''}>📅 Por Día (Máquina del Tiempo)</option>`;
    opcionesSelectorHTML += `<option value="actual" ${mesSeleccionadoBoveda === 'actual' ? 'selected' : ''}>🗓️ Mes Actual (${mesesNombresLargos[mesActualJS]} ${anioActualJS})</option>`;

    historialMeses.forEach(codigoMes => {
        const [anio, mes] = codigoMes.split('-');
        if (parseInt(anio) === anioActualJS && parseInt(mes) === mesActualJS) return;
        opcionesSelectorHTML += `<option value="${codigoMes}" ${mesSeleccionadoBoveda === codigoMes ? 'selected' : ''}>🗓️ ${mesesNombresLargos[mes]} ${anio}</option>`;
    });
    opcionesSelectorHTML += `<option value="todos" ${mesSeleccionadoBoveda === 'todos' ? 'selected' : ''}>🌍 Ver Todo el Historial</option>`;

    // FILTRADO LÓGICO POR TIEMPO SOBRE LA CARTERA SELECCIONADA
    let datosFiltrados = [];
    let tituloFiltro = '';

    if (mesSeleccionadoBoveda === 'diario') {
        const fechaObj = new Date();
        fechaObj.setDate(fechaObj.getDate() - window.diasAtrasBoveda);
        const dStr = fechaObj.getDate();
        const mStr = fechaObj.getMonth();
        const yStr = fechaObj.getFullYear();

        datosFiltrados = baseCartera.filter(item => {
            const f = item.fechaRealObj;
            return f.getDate() === dStr && f.getMonth() === mStr && f.getFullYear() === yStr;
        });

        const dNombres = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
        tituloFiltro = `${dNombres[fechaObj.getDay()].toUpperCase()} ${String(dStr).padStart(2, '0')} DE ${mesesNombresLargos[mStr].toUpperCase()} DEL ${yStr}`;
    } else if (mesSeleccionadoBoveda === 'actual') {
        datosFiltrados = baseCartera.filter(item => item.mesNum === mesActualJS && item.anioNum === anioActualJS);
        tituloFiltro = `Balance generado en ${mesesNombresLargos[mesActualJS]}`;
    } else if (mesSeleccionadoBoveda === 'todos') {
        datosFiltrados = [...baseCartera];
        tituloFiltro = 'Balance histórico total';
    } else {
        const [anioFiltro, mesFiltro] = mesSeleccionadoBoveda.split('-');
        datosFiltrados = baseCartera.filter(item => item.mesNum === parseInt(mesFiltro) && item.anioNum === parseInt(anioFiltro));
        tituloFiltro = `Balance de ${mesesNombresLargos[mesFiltro]} ${anioFiltro}`;
    }

    const utilidadNetaGeneral = baseCartera.reduce((sum, item) => sum + item.ganancia, 0);
    const utilidadFiltradaTotal = datosFiltrados.reduce((sum, item) => sum + item.ganancia, 0);
    const utilidadFiltradaEfectivo = datosFiltrados.filter(i => i.metodo === 'EFECTIVO').reduce((sum, item) => sum + item.ganancia, 0);
    const utilidadFiltradaBanco = datosFiltrados.filter(i => i.metodo === 'BANCO').reduce((sum, item) => sum + item.ganancia, 0);
    const transaccionesReales = datosFiltrados.filter(item => !item.esManual).length;

    const esVistaCobrador = carteraSeleccionadaBoveda.startsWith('cobrador:');
    const avisoCalleHTML = window.interesEnCalleCobradores > 0
        ? `<div style="margin-top: 8px; display: inline-flex; align-items: center; gap: 6px; background: rgba(245,158,11,0.16); color: #fcd34d; border: 1px dashed rgba(245,158,11,0.5); padding: 5px 11px; border-radius: 8px; font-size: 11px; font-weight: 800;">
                🏍️ Efectivo en poder de cobradores (pendiente de rendir): $${window.interesEnCalleCobradores.toFixed(2)}
           </div>`
        : '';

    // GENERACIÓN DE TABLA CON ETIQUETA DE RESPONSABLE
    let filasTablaHTML = '';
    if (datosFiltrados.length > 0) {
        datosFiltrados.forEach(item => {
            if (item.esManual) {
                const esRetiro = item.ganancia < 0;
                const colorFondo = esRetiro ? '#fef2f2' : '#f0fdf4';
                const colorTexto = esRetiro ? '#dc2626' : '#16a34a';
                const icono = esRetiro ? '📉' : '📈';

                filasTablaHTML += `
                    <tr class="movimiento-boveda-item" style="background: ${colorFondo}; border-bottom: 1px solid #f1f5f9;">
                        <td style="padding: 16px 15px;">
                            <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin-bottom: 6px;">
                                <span style="font-weight: 900; color: ${colorTexto}; font-size: 13px;">${icono} ${escaparHtmlInteres(item.nombre)}</span>
                                <span style="background: #fef9c3; color: #854d0e; border: 1px solid #fde047; padding: 2px 7px; border-radius: 6px; font-size: 10px; font-weight: 900;">👑 GERENCIA</span>
                            </div>
                            <div style="font-size: 11px; color: #475569; font-weight: bold;">
                                Detalle: <span style="color: #0f172a;">${escaparHtmlInteres(item.etiquetaCRE)}</span>
                            </div>
                        </td>
                        <td style="padding: 16px 15px; font-size: 12px; color: #475569; font-weight: 600;">${escaparHtmlInteres(item.fechaTxt)}</td>
                        <td style="padding: 16px 15px; font-size: 12px; text-align: center;">
                            <span style="padding: 5px 12px; border-radius: 6px; font-weight: 900; font-size: 10px; background: ${item.metodo === 'BANCO' ? '#dbeafe' : '#f1f5f9'}; color: ${item.metodo === 'BANCO' ? '#0369a1' : '#334155'};">
                                ${item.metodo}
                            </span>
                        </td>
                        <td style="padding: 16px 15px; text-align: right; color: ${colorTexto}; font-weight: 900; font-size: 17px;">
                            ${esRetiro ? '' : '+'}$${item.ganancia.toFixed(2)}
                        </td>
                    </tr>`;
            } else {
                const metodoEstilo = item.metodo === 'BANCO'
                    ? 'background: #ede9fe; color: #6d28d9; border: 1px solid #c4b5fd;'
                    : 'background: #dcfce7; color: #166534; border: 1px solid #bbf7d0;';

                const badgeResponsable = item.esCobrador
                    ? `<span style="background: #fff7ed; color: #c2410c; border: 1px solid #fdba74; padding: 2px 8px; border-radius: 6px; font-size: 10px; font-weight: 900;">🏍️ ${escaparHtmlInteres(item.responsableNombre)}</span>`
                    : `<span style="background: #fef9c3; color: #854d0e; border: 1px solid #fde047; padding: 2px 8px; border-radius: 6px; font-size: 10px; font-weight: 900;">👑 GERENCIA</span>`;

                let subEtiquetaCaja = '';
                if (item.esCobrador && item.metodo === 'BANCO') {
                    subEtiquetaCaja = `<div style="font-size: 9px; font-weight: 900; color: #1d4ed8; margin-top: 4px;">🏦 BANCO GERENCIA${item.detallesBanco ? ' • ' + escaparHtmlInteres(item.detallesBanco) : ''}</div>`;
                } else if (item.esCobrador && item.metodo === 'EFECTIVO') {
                    subEtiquetaCaja = `<div style="font-size: 9px; font-weight: 900; color: #b45309; margin-top: 4px;">📦 CAJA COBRADOR</div>`;
                } else if (item.detallesBanco) {
                    subEtiquetaCaja = `<div style="font-size: 9px; font-weight: 800; color: #64748b; margin-top: 4px;">${escaparHtmlInteres(item.detallesBanco)}</div>`;
                }

                filasTablaHTML += `
                    <tr class="movimiento-boveda-item" style="border-bottom: 1px solid #f1f5f9; transition: background 0.2s;" onmouseover="this.style.background='#f8fafc'" onmouseout="this.style.background='transparent'">
                        <td style="padding: 16px 15px;">
                            <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin-bottom: 6px;">
                                <span style="font-weight: 900; color: #0f172a; font-size: 13px;">${escaparHtmlInteres(item.nombre)}</span>
                                ${badgeResponsable}
                            </div>
                            <div style="font-size: 10px; background: #e0f2fe; color: #0369a1; padding: 4px 8px; border-radius: 6px; display: inline-block; font-weight: bold; border: 1px solid #bae6fd; letter-spacing: 0.5px;">
                                ${escaparHtmlInteres(item.ref)} | CRÉDITO #${item.id_credito} | ${escaparHtmlInteres(item.etiquetaCRE)}
                            </div>
                        </td>
                        <td style="padding: 16px 15px; font-size: 12px; color: #475569; font-weight: 600;">${escaparHtmlInteres(item.fechaTxt)}</td>
                        <td style="padding: 16px 15px; font-size: 12px; text-align: center;">
                            <span style="padding: 5px 12px; border-radius: 6px; font-weight: 900; font-size: 10px; letter-spacing: 0.5px; ${metodoEstilo}">
                                ${escaparHtmlInteres(item.metodoVisual)}
                            </span>
                            ${subEtiquetaCaja}
                        </td>
                        <td style="padding: 16px 15px; text-align: right; color: #10b981; font-weight: 900; font-size: 17px;">+$${item.ganancia.toFixed(2)}</td>
                    </tr>`;
            }
        });
    } else {
        filasTablaHTML = `<tr><td colspan="4" style="text-align: center; padding: 40px; color: #94a3b8; font-weight: 600; font-size: 14px;">No hay registros en esta fecha para <strong>${escaparHtmlInteres(etiquetaCartera)}</strong>.</td></tr>`;
    }

    // BOTONES DE TIEMPO
    let botonesTiempoHTML = '';
    if (mesSeleccionadoBoveda === 'diario') {
        const esHoy = window.diasAtrasBoveda === 0;
        botonesTiempoHTML = `
            <div style="display: flex; justify-content: space-between; align-items: center; padding: 15px 25px; background: #f8fafc; border-top: 1px solid #e2e8f0; flex-wrap: wrap; gap: 10px;">
                <button onclick="cambiarDiaBoveda(1)" style="background: #e2e8f0; color: #334155; border: 1px solid #cbd5e1; padding: 8px 15px; border-radius: 6px; font-weight: bold; cursor: pointer; display: flex; align-items: center; gap: 8px; transition: 0.2s;" onmouseover="this.style.background='#cbd5e1'" onmouseout="this.style.background='#e2e8f0'">
                    ⬅️ Día Anterior
                </button>
                <span style="color: #0369a1; font-weight: 900; font-size: 12px; text-transform: uppercase; letter-spacing: 1px;">
                    📅 MOSTRANDO: ${tituloFiltro}
                </span>
                <button ${esHoy ? 'disabled style="background: #f1f5f9; color: #94a3b8; border: 1px dashed #cbd5e1; padding: 8px 15px; border-radius: 6px; font-weight: bold; cursor: not-allowed; display: flex; align-items: center; gap: 8px;"' : 'onclick="cambiarDiaBoveda(-1)" style="background: #e2e8f0; color: #334155; border: 1px solid #cbd5e1; padding: 8px 15px; border-radius: 6px; font-weight: bold; cursor: pointer; display: flex; align-items: center; gap: 8px; transition: 0.2s;" onmouseover="this.style.background=\'#cbd5e1\'" onmouseout="this.style.background=\'#e2e8f0\'"'}>
                    Día Siguiente ➡️
                </button>
            </div>
        `;
    } else {
        botonesTiempoHTML = `
            <div style="text-align: center; padding: 15px 25px; background: #f8fafc; border-top: 1px solid #e2e8f0;">
                <span style="color: #0369a1; font-weight: 900; font-size: 12px; text-transform: uppercase; letter-spacing: 1px;">
                    📅 MOSTRANDO: ${tituloFiltro}
                </span>
            </div>
        `;
    }

    // INYECCIÓN DEL DOM
    contenedor.innerHTML = `
        <div style="animation: fadeIn 0.4s ease-in-out; padding-bottom: 40px;">

            <div style="background: linear-gradient(135deg, #0f172a 0%, #1e293b 100%); border-radius: 16px; padding: 30px; margin-bottom: 25px; box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.2); color: white; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 20px; border: 1px solid #334155;">
                <div style="display: flex; align-items: center; gap: 15px;">
                    <div style="background: rgba(255,255,255,0.1); padding: 15px; border-radius: 12px; font-size: 28px; border: 1px solid rgba(255,255,255,0.05);">💎</div>
                    <div>
                        <h2 style="margin: 0 0 5px 0; font-size: 26px; font-weight: 900; letter-spacing: 0.5px;">BÓVEDA DE UTILIDADES ALPHA</h2>
                        <p style="margin: 0; color: #94a3b8; font-size: 13px; font-weight: 500;">${escaparHtmlInteres(subtituloCartera)}</p>
                        ${avisoCalleHTML}
                    </div>
                </div>
                <div style="text-align: right; background: rgba(0,0,0,0.2); padding: 15px 25px; border-radius: 12px; border: 1px solid rgba(255,255,255,0.05);">
                    <div style="color: #94a3b8; font-size: 11px; text-transform: uppercase; font-weight: 900; letter-spacing: 1px; margin-bottom: 5px;">Utilidad Neta — ${escaparHtmlInteres(etiquetaCartera)}</div>
                    <div style="font-size: 42px; font-weight: 900; color: #10b981; line-height: 1; text-shadow: 0 0 20px rgba(16, 185, 129, 0.4);">$${utilidadNetaGeneral.toFixed(2)}</div>
                </div>
            </div>

            <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 15px; margin-bottom: 25px;">
                <div style="background: #0f172a; padding: 20px; border-radius: 10px; border-left: 6px solid #10b981; color: white; display: flex; flex-direction: column; justify-content: center;">
                    <span style="font-size: 11px; font-weight: bold; color: #94a3b8; letter-spacing: 1px; margin-bottom: 5px;">${esVistaCobrador ? 'UTILIDAD EN EFECTIVO (CAJA COBRADOR)' : 'UTILIDAD EN EFECTIVO'}</span>
                    <span style="font-size: 28px; font-weight: 900; color: #10b981;">$${utilidadFiltradaEfectivo.toFixed(2)}</span>
                </div>
                <div style="background: #0f172a; padding: 20px; border-radius: 10px; border-left: 6px solid #3b82f6; color: white; display: flex; flex-direction: column; justify-content: center;">
                    <span style="font-size: 11px; font-weight: bold; color: #94a3b8; letter-spacing: 1px; margin-bottom: 5px;">${esVistaCobrador ? 'UTILIDAD TRANSFERIDA A BANCO GERENCIA' : 'UTILIDAD EN BANCOS'}</span>
                    <span style="font-size: 28px; font-weight: 900; color: #3b82f6;">$${utilidadFiltradaBanco.toFixed(2)}</span>
                </div>
                <div style="background: #0f172a; padding: 20px; border-radius: 10px; border-left: 6px solid #f59e0b; color: white; display: flex; flex-direction: column; justify-content: center;">
                    <span style="font-size: 11px; font-weight: bold; color: #94a3b8; letter-spacing: 1px; margin-bottom: 5px;">UTILIDAD PERIODO (TOTAL)</span>
                    <span style="font-size: 28px; font-weight: 900; color: #fcd34d;">$${utilidadFiltradaTotal.toFixed(2)}</span>
                </div>
            </div>

            <div style="background: #0f172a; padding: 25px; border-radius: 12px; margin-bottom: 25px; border: 1px solid #334155; box-shadow: 0 4px 6px rgba(0,0,0,0.1);">
                <h3 style="margin: 0 0 15px 0; color: white; font-size: 16px; border-bottom: 1px dashed #334155; padding-bottom: 10px;">
                    💼 Registrar Gasto o Reingreso de Utilidad (Bóveda Gerencia)
                </h3>
                <div style="display: flex; gap: 15px; flex-wrap: wrap;">
                    <div style="flex: 1; min-width: 180px;">
                        <label style="color: #94a3b8; font-size: 11px; font-weight: bold; text-transform: uppercase;">Afectar Caja de:</label>
                        <select id="input-origen-utilidad" style="width: 100%; padding: 12px; background: #1e293b; border: 1px solid #475569; border-radius: 8px; color: white; margin-top: 5px; font-size: 14px; font-weight: bold; box-sizing: border-box;">
                            <option value="EFECTIVO">💵 EFECTIVO MATRIZ</option>
                            <option value="BANCO">🏦 BANCO PRINCIPAL</option>
                        </select>
                    </div>
                    <div style="flex: 1; min-width: 150px;">
                        <label style="color: #94a3b8; font-size: 11px; font-weight: bold; text-transform: uppercase;">Monto ($)</label>
                        <input type="number" id="input-monto-utilidad" placeholder="0.00" style="width: 100%; padding: 12px; background: #1e293b; border: 1px solid #475569; border-radius: 8px; color: white; margin-top: 5px; font-size: 16px; font-weight: bold; box-sizing: border-box;">
                    </div>
                    <div style="flex: 2; min-width: 250px;">
                        <label style="color: #94a3b8; font-size: 11px; font-weight: bold; text-transform: uppercase;">Concepto / Detalle (Ej: Llantas de Moto)</label>
                        <input type="text" id="input-concepto-utilidad" placeholder="Ej: Compra de repuestos" style="width: 100%; padding: 12px; background: #1e293b; border: 1px solid #475569; border-radius: 8px; color: white; margin-top: 5px; font-size: 14px; box-sizing: border-box;">
                    </div>
                </div>
                <div style="display: flex; justify-content: flex-end; gap: 15px; margin-top: 20px;">
                    <button onclick="procesarMovimientoUtilidad('RETIRO')" style="background: #ef4444; color: white; border: none; padding: 12px 25px; border-radius: 8px; font-weight: bold; font-size: 13px; cursor: pointer; box-shadow: 0 4px 6px rgba(239,68,68,0.2);">
                        💸 RETIRAR (GASTO)
                    </button>
                    <button onclick="procesarMovimientoUtilidad('INGRESO')" style="background: #10b981; color: white; border: none; padding: 12px 25px; border-radius: 8px; font-weight: bold; font-size: 13px; cursor: pointer; box-shadow: 0 4px 6px rgba(16,185,129,0.2);">
                        📥 REINGRESAR
                    </button>
                </div>
            </div>

            <div style="background: white; border: 1px solid #e2e8f0; border-radius: 12px; padding: 15px 25px; margin-bottom: 20px; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 14px; box-shadow: 0 2px 4px rgba(0,0,0,0.02);">
                <div style="display: flex; align-items: center; gap: 14px; flex-wrap: wrap;">
                    <div style="display: flex; align-items: center; gap: 8px;">
                        <span style="font-size: 18px;">🛡️</span>
                        <strong style="color: #334155; font-size: 13px;">Cartera:</strong>
                        <select onchange="cambiarCarteraBoveda(this.value)" style="background: #fffbeb; border: 1px solid #fcd34d; color: #78350f; padding: 8px 14px; border-radius: 8px; font-weight: 900; font-size: 13px; cursor: pointer; outline: none;">
                            ${opcionesCarteraHTML}
                        </select>
                    </div>
                    <div style="display: flex; align-items: center; gap: 8px;">
                        <span style="font-size: 18px;">⏱️</span>
                        <strong style="color: #334155; font-size: 13px;">Tiempo:</strong>
                        <select onchange="cambiarFiltroBoveda(this.value)" style="background: #f8fafc; border: 1px solid #cbd5e1; color: #0f172a; padding: 8px 14px; border-radius: 8px; font-weight: 900; font-size: 13px; cursor: pointer; outline: none;">
                            ${opcionesSelectorHTML}
                        </select>
                    </div>
                </div>
                <div style="display: flex; gap: 10px; align-items: center;">
                    <span id="contador-abonos-boveda" style="background: #f1f5f9; color: #475569; font-weight: bold; font-size: 12px; padding: 8px 15px; border-radius: 8px; border: 1px solid #cbd5e1;">Abonos cobrados: ${transaccionesReales}</span>
                    <button onclick="sincronizarYLimpiarBoveda()" style="background: #0f172a; border: none; color: white; padding: 8px 15px; border-radius: 8px; font-size: 12px; font-weight: 900; cursor: pointer; display: flex; align-items: center; gap: 8px;">
                        <span style="font-size: 14px;">🔄</span> Sincronizar
                    </button>
                </div>
            </div>

            <div style="background: white; border: 1px solid #cbd5e1; border-radius: 16px; box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.05); overflow: hidden;">

                <div style="background: #f8fafc; border-bottom: 1px solid #e2e8f0; padding: 20px 25px; display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 10px;">
                    <div style="display: flex; align-items: center; gap: 10px;">
                        <span style="font-size: 18px;">📊</span>
                        <h3 style="margin: 0; font-size: 16px; color: #0f172a; font-weight: 900;">Auditoría de Entradas y Salidas</h3>
                    </div>
                    <span style="font-size: 11px; font-weight: 900; background: #e0f2fe; color: #0369a1; padding: 4px 10px; border-radius: 12px;">
                        Vista activa: ${escaparHtmlInteres(etiquetaCartera)}
                    </span>
                </div>

                <!-- 🔍 BUSCADOR UNIVERSAL INCRUSTADO -->
                <div style="padding: 15px 25px; border-bottom: 1px solid #e2e8f0; background: #ffffff; display: flex; gap: 10px;">
                    <input type="text" id="input-buscar-interes" onkeyup="filtrarBovedaEnVivo(this.value)" value="${escaparHtmlInteres(window.filtroMemoriaBoveda)}" placeholder="🔍 Buscar cliente, cobrador (Pepe), crédito (CRE #[Y]), efectivo, fecha..." style="padding: 10px 15px; border-radius: 6px; border: 1px solid #cbd5e1; background: #f8fafc; color: #0f172a; width: 100%; max-width: 580px; outline: none; font-size: 13px; font-weight: bold;">
                    <button onclick="filtrarBovedaEnVivo(document.getElementById('input-buscar-interes').value)" style="background: #0ea5e9; color: white; padding: 10px 20px; border: none; border-radius: 6px; cursor: pointer; font-weight: bold; font-size: 13px;">Buscar</button>
                </div>

                <div style="overflow-x: auto; max-height: 600px; overflow-y: auto;">
                    <table style="width: 100%; border-collapse: collapse; min-width: 800px;">
                        <thead style="position: sticky; top: 0; background: #f1f5f9; z-index: 10; box-shadow: 0 2px 4px rgba(0,0,0,0.02);">
                            <tr>
                                <th style="padding: 15px; font-size: 11px; color: #475569; text-transform: uppercase; font-weight: 900; letter-spacing: 1px; border-bottom: 2px solid #e2e8f0; text-align: left;">DESCRIPCIÓN Y RESPONSABLE</th>
                                <th style="padding: 15px; font-size: 11px; color: #475569; text-transform: uppercase; font-weight: 900; letter-spacing: 1px; border-bottom: 2px solid #e2e8f0; text-align: left;">FECHA EXACTA</th>
                                <th style="padding: 15px; font-size: 11px; color: #475569; text-transform: uppercase; font-weight: 900; letter-spacing: 1px; border-bottom: 2px solid #e2e8f0; text-align: center;">CAJA AFECTADA</th>
                                <th style="padding: 15px; font-size: 11px; color: #475569; text-transform: uppercase; font-weight: 900; letter-spacing: 1px; border-bottom: 2px solid #e2e8f0; text-align: right;">VALOR NETO ($)</th>
                            </tr>
                        </thead>
                        <tbody id="tbody-auditoria-boveda">
                            ${filasTablaHTML}
                        </tbody>
                    </table>
                </div>

                <!-- BOTONES DE MÁQUINA DEL TIEMPO -->
                ${botonesTiempoHTML}

            </div>

        </div>
    `;

    if (window.filtroMemoriaBoveda !== '') {
        window.filtrarBovedaEnVivo(window.filtroMemoriaBoveda);
    }
};

// =========================================================================
// CONTROLES DE LA BÓVEDA (CARTERA, BÚSQUEDA Y NAVEGACIÓN)
// =========================================================================

window.cambiarCarteraBoveda = function(valor) {
    carteraSeleccionadaBoveda = valor || 'mi_boveda';
    window.renderizarBovedaVisual();
};

window.cambiarFiltroBoveda = function(valor) {
    mesSeleccionadoBoveda = valor;
    window.diasAtrasBoveda = 0;
    window.renderizarBovedaVisual();
};

window.cambiarDiaBoveda = function(direccion) {
    window.diasAtrasBoveda += direccion;
    if (window.diasAtrasBoveda < 0) window.diasAtrasBoveda = 0;
    window.renderizarBovedaVisual();
};

window.sincronizarYLimpiarBoveda = function() {
    window.filtroMemoriaBoveda = '';
    window.diasAtrasBoveda = 0;
    mesSeleccionadoBoveda = 'diario';
    cargarModuloInteres();
};

window.filtrarBovedaEnVivo = function(termino) {
    window.filtroMemoriaBoveda = termino.trim().toUpperCase();
    const tbody = document.getElementById('tbody-auditoria-boveda');
    if (!tbody) return;

    const filas = tbody.querySelectorAll('.movimiento-boveda-item');
    let visibles = 0;

    filas.forEach(fila => {
        const texto = fila.innerText.toUpperCase();
        if (window.filtroMemoriaBoveda === '' || texto.includes(window.filtroMemoriaBoveda)) {
            fila.style.display = '';
            visibles++;
        } else {
            fila.style.display = 'none';
        }
    });

    const contador = document.getElementById('contador-abonos-boveda');
    if (contador) {
        if (window.filtroMemoriaBoveda !== '') {
            contador.innerText = `Búsqueda: ${visibles} resultados`;
            contador.style.background = '#e0f2fe';
            contador.style.color = '#0369a1';
        } else {
            contador.innerText = `Mostrando: ${visibles} registros`;
            contador.style.background = '#f1f5f9';
            contador.style.color = '#475569';
        }
    }
};

// =========================================================================
// INGRESOS MANUALES Y EXPORTACIÓN (EXCEL / PDF — CON COLUMNA RESPONSABLE)
// =========================================================================

window.procesarMovimientoUtilidad = async function(tipo) {
    if (!esGerenteInteresAlpha()) {
        alert('🔒 Acceso restringido: solo Gerencia puede mover fondos de esta bóveda.');
        return;
    }

    const monto = parseFloat(document.getElementById('input-monto-utilidad').value);
    let concepto = document.getElementById('input-concepto-utilidad').value.trim();
    const origen = document.getElementById('input-origen-utilidad').value;

    if (isNaN(monto) || monto <= 0) {
        alert('⚠️ Por favor ingrese un monto válido mayor a $0.00');
        return;
    }
    if (concepto === '') {
        alert("⚠️ Es obligatorio ingresar un concepto o detalle (Ej: 'Pago llantas moto').");
        return;
    }

    concepto = `${concepto} [${origen}]`;

    const accion = tipo === 'RETIRO' ? 'RETIRAR' : 'INGRESAR';
    const confirmacion = confirm(`¿Está seguro de ${accion} $${monto.toFixed(2)} de su UTILIDAD EN ${origen}?\n\nDetalle: ${concepto}`);
    if (!confirmacion) return;

    try {
        const { error } = await getDbInteres().from('movimientos_utilidad').insert([{
            tipo: tipo,
            monto: monto,
            concepto: concepto,
            fecha: new Date().toISOString()
        }]);

        if (error) throw error;

        alert(`✅ Operación exitosa. ${tipo} de $${monto.toFixed(2)} procesado correctamente en su utilidad de ${origen}.`);
        cargarModuloInteres();

    } catch (error) {
        console.error('Error al guardar movimiento:', error);
        alert('❌ Ocurrió un error en la base de datos: ' + error.message);
    }
};

function enlazarAperturaModuloInteresAlpha() {
    if (typeof window.cambiarModulo !== 'function' || window.cambiarModulo.__interesAisladoAlpha) return;
    const originalCambiarModulo = window.cambiarModulo;

    window.cambiarModulo = function(idModulo) {
        const res = originalCambiarModulo.apply(this, arguments);
        if (idModulo === 'interes' && esGerenteInteresAlpha()) {
            cargarModuloInteres();
        }
        return res;
    };
    window.cambiarModulo.__interesAisladoAlpha = true;
}

document.addEventListener('DOMContentLoaded', () => {
    setTimeout(enlazarAperturaModuloInteresAlpha, 450);
});

window.exportarUtilidadesExcel = async function() {
    alert('⏳ Generando archivo Excel... Por favor, espere.');
    try {
        if (typeof XLSX === 'undefined') throw new Error('La librería Excel no está cargada.');
        if (!window.memoriaBovedaAlpha || window.memoriaBovedaAlpha.length === 0) await cargarModuloInteresEnSegundoPlano();
        if (window.memoriaBovedaAlpha.length === 0) {
            alert('⚠️ No hay movimientos registrados en absoluto.');
            return;
        }

        const filtroElegido = document.getElementById('filtro-mes-reportes') ? document.getElementById('filtro-mes-reportes').value : 'todos';
        let datosAExportar = window.memoriaBovedaAlpha;

        if (filtroElegido === 'actual') {
            const mesHoy = new Date().getMonth();
            const anioHoy = new Date().getFullYear();
            datosAExportar = window.memoriaBovedaAlpha.filter(i => i.mesNum === mesHoy && i.anioNum === anioHoy);
        } else if (filtroElegido !== 'todos') {
            const [anioF, mesF] = filtroElegido.split('-');
            datosAExportar = window.memoriaBovedaAlpha.filter(i => i.mesNum === parseInt(mesF) && i.anioNum === parseInt(anioF));
        }

        if (datosAExportar.length === 0) {
            alert('⚠️ No hay ingresos o gastos en el mes que seleccionó.');
            return;
        }

        const datosExcel = datosAExportar.map(item => ({
            'FECHA EXACTA': item.fechaTxt,
            'RESPONSABLE': item.esCobrador ? `COBRADOR: ${item.responsableNombre}` : 'GERENCIA',
            'TIPO DE OPERACIÓN': item.esManual ? item.metodoVisual : 'COBRO DE INTERÉS',
            'CLIENTE / CONCEPTO': item.nombre,
            'DETALLE (REF / CRE)': item.esManual ? item.etiquetaCRE : `${item.ref.replace(' | ', ' ')} | CRÉDITO #${item.id_credito} | ${item.etiquetaCRE}`,
            'MÉTODO DE PAGO': item.esManual ? 'AJUSTE MANUAL' : item.metodoVisual,
            'CAJA AFECTADA': item.metodo,
            'VALOR NETO ($)': item.ganancia
        }));

        const hoja = XLSX.utils.json_to_sheet(datosExcel);
        const libro = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(libro, hoja, 'Flujo Filtrado');

        hoja['!cols'] = [{ wch: 28 }, { wch: 24 }, { wch: 20 }, { wch: 32 }, { wch: 42 }, { wch: 15 }, { wch: 15 }, { wch: 15 }];

        const fechaDescarga = new Date().toISOString().split('T')[0];
        XLSX.writeFile(libro, `Reporte_Utilidades_${filtroElegido}_${fechaDescarga}.xlsx`);

    } catch (error) {
        console.error('Error al exportar Excel:', error);
        alert('❌ Error: ' + error.message);
    }
};

window.exportarUtilidadesPDF = async function() {
    alert('⏳ Generando reporte PDF corporativo... Por favor, espere.');
    try {
        if (typeof window.jspdf === 'undefined') throw new Error('La librería jsPDF no está cargada.');
        const { jsPDF } = window.jspdf;
        if (!window.memoriaBovedaAlpha || window.memoriaBovedaAlpha.length === 0) await cargarModuloInteresEnSegundoPlano();

        const filtroElegido = document.getElementById('filtro-mes-reportes') ? document.getElementById('filtro-mes-reportes').value : 'todos';
        let datosAExportar = window.memoriaBovedaAlpha;
        let tituloPeriodo = 'TODO EL HISTORIAL ACUMULADO';

        if (filtroElegido === 'actual') {
            const mesHoy = new Date().getMonth();
            const anioHoy = new Date().getFullYear();
            datosAExportar = window.memoriaBovedaAlpha.filter(i => i.mesNum === mesHoy && i.anioNum === anioHoy);
            tituloPeriodo = `MES ACTUAL (${new Date().toLocaleDateString('es-EC', { month: 'long', year: 'numeric' }).toUpperCase()})`;
        } else if (filtroElegido !== 'todos') {
            const [anioF, mesF] = filtroElegido.split('-');
            datosAExportar = window.memoriaBovedaAlpha.filter(i => i.mesNum === parseInt(mesF) && i.anioNum === parseInt(anioF));
            const nombreMesFiltro = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'][parseInt(mesF)];
            tituloPeriodo = `PERIODO: ${nombreMesFiltro.toUpperCase()} ${anioF}`;
        }

        if (datosAExportar.length === 0) {
            alert('⚠️ No hay registros en el mes seleccionado para exportar.');
            return;
        }

        let totalAcumulado = 0;
        let totalEfectivo = 0;
        let totalBancos = 0;
        datosAExportar.forEach(item => {
            totalAcumulado += item.ganancia;
            if (item.metodo === 'EFECTIVO') totalEfectivo += item.ganancia;
            if (item.metodo === 'BANCO') totalBancos += item.ganancia;
        });

        const doc = new jsPDF('landscape');
        doc.setFontSize(22); doc.setTextColor(15, 23, 42); doc.text('SISTEMA ALPHA V5', 14, 20);
        doc.setFontSize(14); doc.setTextColor(16, 185, 129); doc.text(`REPORTE DE FLUJO DE UTILIDADES (BÓVEDA GERENCIA) - ${tituloPeriodo}`, 14, 28);
        doc.setFontSize(10); doc.setTextColor(100, 100, 100);
        doc.text(`Generado el: ${formatearFechaNasa(new Date())}`, 14, 34);

        doc.setDrawColor(200, 200, 200); doc.line(14, 38, 283, 38);

        doc.setFontSize(12); doc.setTextColor(15, 23, 42); doc.setFont(undefined, 'bold');
        doc.text('RESUMEN DE UTILIDAD NETA', 14, 48); doc.setFont(undefined, 'normal');

        doc.setFontSize(10);
        doc.text('Total en Efectivo Matriz:', 14, 55); doc.text(`$${totalEfectivo.toFixed(2)}`, 65, 55);
        doc.text('Total en Banco Principal:', 14, 61); doc.text(`$${totalBancos.toFixed(2)}`, 65, 61);

        doc.setFont(undefined, 'bold'); doc.setTextColor(16, 185, 129);
        doc.text('BALANCE TOTAL GENERAL:', 14, 70); doc.setFontSize(14); doc.text(`$${totalAcumulado.toFixed(2)}`, 65, 70);

        const filasTabla = datosAExportar.map(item => [
            item.fechaTxt,
            item.esCobrador ? `COBRADOR: ${item.responsableNombre}` : 'GERENCIA',
            item.esManual ? item.metodoVisual : 'Cobro Cliente',
            item.nombre,
            item.esManual ? item.etiquetaCRE : `${item.ref.replace(' | ', ' ')} | CRE #${item.id_credito}`,
            item.metodo,
            `$${item.ganancia.toFixed(2)}`
        ]);

        doc.autoTable({
            startY: 80,
            head: [['Fecha Exacta', 'Responsable', 'Operación', 'Cliente / Concepto', 'Referencia / Detalle', 'Caja', 'Valor Neto']],
            body: filasTabla,
            theme: 'striped',
            headStyles: { fillColor: [15, 23, 42] },
            styles: { fontSize: 8, cellPadding: 3 },
            columnStyles: {
                0: { cellWidth: 42 },
                1: { cellWidth: 32 },
                2: { cellWidth: 24 },
                3: { cellWidth: 44 },
                4: { cellWidth: 70 },
                5: { cellWidth: 18 },
                6: { halign: 'right', fontStyle: 'bold', cellWidth: 20 }
            },
            didParseCell: function(data) {
                if (data.section === 'body' && data.column.index === 6) {
                    data.cell.styles.textColor = data.cell.raw.toString().includes('$-') ? [220, 38, 38] : [16, 185, 129];
                }
            }
        });

        doc.setFontSize(9); doc.setTextColor(150, 150, 150);
        doc.text(`Reporte Oficial - Sistema Alpha V5 - Filtro: ${tituloPeriodo}`, 14, (doc.lastAutoTable.finalY || 85) + 15);
        doc.save(`Reporte_Utilidades_${filtroElegido}.pdf`);

    } catch (error) {
        console.error('Error al exportar PDF:', error);
        alert('❌ Error: ' + error.message);
    }
};

async function cargarModuloInteresEnSegundoPlano() {
    try {
        await cargarDatosBovedaInteresAlpha();
    } catch (e) {
        console.error('Error background:', e);
    }
}