// =========================================================================
// 💰 SISTEMA ALPHA — MÓDULO REGISTRAR PAGO (AISLADO POR ROLES Y CAJA PROPIA)
// =========================================================================

// =========================================================================
// 🌟 SISTEMA DE PAGINACIÓN DE ABONOS (VARIABLES GLOBALES)
// =========================================================================
let abonosClienteActual = []; // Memoria temporal para los abonos del cliente
let paginaActualAbonos = 1;
const ABONOS_POR_PAGINA = 4;  // Límite exacto de abonos que pediste

// =========================================================================
// 🌐 RECAUDACIÓN AVANZADA: VARIABLES DE CONTROL GLOBAL
// =========================================================================
let creditoSeleccionadoCobro = null;
let interesYaPagado = 0;
let interesTotalPactado = 0;
let procesandoCobroAlpha = false;

function getDbPagos() {
    return window.supabaseClient || supabaseClient;
}

function esCobradorPagosAlpha() {
    return Boolean(window.sesionAlpha && window.sesionAlpha.rol === 'cobrador' && window.sesionAlpha.id);
}

function esGerentePagosAlpha() {
    return Boolean(window.sesionAlpha && window.sesionAlpha.rol === 'gerente');
}

function obtenerNumeroCreditoVisiblePagoAlpha(credito) {
    if (!credito) return '?';
    return (credito.cobrador_id !== null && credito.cobrador_id !== undefined && credito.numero_credito_ruta)
        ? credito.numero_credito_ruta
        : credito.id;
}
function redondearMonedaPago(val) {
    return Math.round((parseFloat(val) || 0) * 100) / 100;
}

function formatearFechaPagoAlpha(fechaInput, separador = ' | ', incluirSegundos = false) {
    let f = fechaInput ? new Date(fechaInput) : new Date();
    if (isNaN(f.getTime()) && typeof fechaInput === 'string') {
        f = new Date(fechaInput.replace(/-/g, '/').replace('T', ' ').split('.')[0]);
    }
    if (isNaN(f.getTime())) return String(fechaInput || 'N/A');

    const dias = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
    const meses = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

    const diaSem = dias[f.getDay()];
    const diaNum = String(f.getDate()).padStart(2, '0');
    const mesTxt = meses[f.getMonth()];
    const anio2 = String(f.getFullYear()).slice(-2);

    const horas24 = f.getHours();
    const sufijo = horas24 >= 12 ? 'pm' : 'am';
    const hora12 = horas24 % 12 || 12;
    const min = String(f.getMinutes()).padStart(2, '0');
    const seg = String(f.getSeconds()).padStart(2, '0');

    const horaTxt = incluirSegundos ? `${hora12}:${min}:${seg} ${sufijo}` : `${hora12}:${min} ${sufijo}`;
    return `${diaSem} ${diaNum}/${mesTxt}/${anio2}${separador}${horaTxt}`;
}

function obtenerFirmaCobroPagosAlpha() {
    if (esCobradorPagosAlpha()) {
        const nombreCob = `${window.sesionAlpha.nombres || ''} ${window.sesionAlpha.apellidos || ''}`.trim().toUpperCase() || window.sesionAlpha.usuario || 'COBRADOR';
        return {
            esCobrador: true,
            cobradorId: window.sesionAlpha.id,
            nombreCobrador: nombreCob,
            icono: '🏍️',
            etiquetaFirma: `COBRADOR - ${nombreCob}`,
            usuarioRegistro: `COBRADOR: ${nombreCob}`,
            etiquetaCopia: `COBRADOR: ${nombreCob}`
        };
    }
    return {
        esCobrador: false,
        cobradorId: null,
        nombreCobrador: 'GERENCIA',
        icono: '👑',
        etiquetaFirma: 'GERENCIA (Administración)',
        usuarioRegistro: 'GERENCIA (Administración)',
        etiquetaCopia: 'GERENCIA'
    };
}

// =========================================================================
// 📍 MOTOR DE FILTRADO DE CLIENTES POR SECTOR (AISLADO POR GAVETA)
// =========================================================================
async function cargarDropdownClientes() {
    const dropSector = document.getElementById('filtro-sector-recaudacion');
    const dropdown = document.getElementById('selector-cliente-recaudacion');
    if (!dropdown) return;

    if (!window.sesionAlpha) {
        dropdown.innerHTML = '<option value="">-- Seleccione un cliente --</option>';
        return;
    }

    const sectorSeleccionado = dropSector ? dropSector.value : '';
    dropdown.innerHTML = '<option value="">⏳ Buscando clientes en ruta...</option>';

    try {
        const db = getDbPagos();
        let consulta = db
            .from('creditos')
            .select(`id, cobrador_id, clientes (nombres, apellidos, cedula, sector)`)
            .in('estado', ['activo', 'congelado']);

        if (esCobradorPagosAlpha()) {
            consulta = consulta.eq('cobrador_id', window.sesionAlpha.id);
        } else {
            consulta = consulta.is('cobrador_id', null);
        }

        const { data: creditos, error } = await consulta;
        if (error) throw error;

        let clientesUnicos = new Map();

        (creditos || []).forEach(c => {
            const cli = c.clientes || {};
            const sectorCliente = cli.sector || '';

            if (!sectorSeleccionado || sectorCliente.includes(sectorSeleccionado)) {
                const nombreCompleto = `${cli.nombres || ''} ${cli.apellidos || ''}`.trim().toUpperCase();
                const cedula = cli.cedula || 'S/N';

                if (!clientesUnicos.has(cedula)) {
                    clientesUnicos.set(cedula, { nombre: nombreCompleto, cedula: cedula });
                }
            }
        });

        dropdown.innerHTML = '<option value="">-- Seleccione un cliente --</option>';

        if (clientesUnicos.size === 0) {
            dropdown.innerHTML = '<option value="">🚫 No hay clientes activos en este sector</option>';
            return;
        }

        const clientesArray = Array.from(clientesUnicos.values()).sort((a, b) => a.nombre.localeCompare(b.nombre));

        clientesArray.forEach(cli => {
            const option = document.createElement('option');
            option.value = cli.cedula;
            option.text = `${cli.nombre} (${cli.cedula})`;
            dropdown.appendChild(option);
        });

    } catch (err) {
        console.error('Error al cargar clientes:', err);
        dropdown.innerHTML = '<option value="">⚠️ Error al cargar datos</option>';
    }
}

// =========================================================================
// 🔎 BUSCADOR INTELIGENTE POR MENÚ DESPLEGABLE (AISLADO POR GAVETA)
// =========================================================================
let listaCreditosActivosCliente = [];

async function buscarCreditoParaCobro() {
    const busqueda = document.getElementById('selector-cliente-recaudacion').value.trim();

    if (!busqueda) {
        alert('Por favor, selecciona un cliente de la lista.');
        return;
    }

    if (!window.sesionAlpha) {
        alert('🔒 Debe iniciar sesión para consultar créditos.');
        return;
    }

    try {
        const db = getDbPagos();
        let consulta = db
            .from('creditos')
          .select(`id, numero_credito_ruta, cobrador_id, monto_capital, total_pagar, monto_mora, valor_cuota, frecuencia_pago, estado, fecha_emision, fecha_vencimiento_actual, cliente_id, num_cuotas, clientes (nombres, apellidos, cedula)`)
            .in('estado', ['activo', 'congelado']);

        if (esCobradorPagosAlpha()) {
            consulta = consulta.eq('cobrador_id', window.sesionAlpha.id);
        } else {
            consulta = consulta.is('cobrador_id', null);
        }

        const { data: creditos, error } = await consulta;
        if (error) throw error;

        const creditosDelCliente = (creditos || []).filter(c => {
            const cli = c.clientes || {};
            return (cli.cedula || '').trim() === busqueda;
        });

        if (creditosDelCliente.length === 0) {
            alert('🔍 No se encontró ningún crédito ACTIVO o CONGELADO para este cliente en tu cartera.');
            return;
        }

        const idDelCliente = creditosDelCliente[0].cliente_id;
        const { data: todosCreditosCliente } = await db
            .from('creditos')
            .select('id')
            .eq('cliente_id', idDelCliente)
            .order('id', { ascending: true });

        const idsActivos = creditosDelCliente.map(c => c.id);
        const { data: pagosCliente } = await db
            .from('historial_pagos')
            .select('id_credito, abono_total')
            .in('id_credito', idsActivos);

        const { data: morasCliente } = await db
            .from('historial_moras')
            .select('credito_id, tipo_accion')
            .in('credito_id', idsActivos)
            .order('id', { ascending: true });

        listaCreditosActivosCliente = creditosDelCliente;

        if (creditosDelCliente.length === 1) {
            await cargarEstadoCuentaCredito(creditosDelCliente[0].id);
        } else {
            const selectMulti = document.getElementById('selector-multicredito');
            selectMulti.innerHTML = '<option value="">-- Seleccione el crédito --</option>';

            creditosDelCliente.forEach(c => {
                const f = new Date(c.fecha_emision);
                const meses = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

                let numeroCredito = 1;
                if (todosCreditosCliente) {
                    const index = todosCreditosCliente.findIndex(tc => tc.id === c.id);
                    if (index !== -1) numeroCredito = index + 1;
                }
                const codigoCifrado = typeof cifrarNumeroCredito === 'function' ? cifrarNumeroCredito(numeroCredito).toUpperCase() : '?';

                const moraCredito = parseFloat(c.monto_mora) || 0;
                let totalPagadoHastaHoy = 0;

                if (pagosCliente) {
                    pagosCliente.forEach(p => {
                        if (p.id_credito === c.id) {
                            totalPagadoHastaHoy += parseFloat(p.abono_total || 0);
                        }
                    });
                }

                let saldoNeto = (parseFloat(c.total_pagar) || 0) - totalPagadoHastaHoy;
                if (saldoNeto < 0) saldoNeto = 0;

                let deudaTotalConMora = ((parseFloat(c.total_pagar) || 0) + moraCredito) - totalPagadoHastaHoy;
                if (deudaTotalConMora < 0) deudaTotalConMora = 0;

                let textoMoraExtra = '';
                if (moraCredito > 0) {
                    textoMoraExtra = ` | 🚨 Mora $${moraCredito.toFixed(0)} | 👉 Deuda Total: $${deudaTotalConMora.toFixed(2)}`;
                }

                let etiquetaAccion = '';
                if (morasCliente) {
                    const morasEsteCredito = morasCliente.filter(m => m.credito_id === c.id);
                    if (morasEsteCredito.length > 0) {
                        const ultimaAccion = morasEsteCredito[morasEsteCredito.length - 1].tipo_accion || '';
                        if (ultimaAccion.includes('Refinanciamiento') || ultimaAccion.includes('Renovación')) {
                            etiquetaAccion = ' | 🔄 RENOVADO';
                        } else if (ultimaAccion.includes('Perdón')) {
                            etiquetaAccion = ' | 🛡️ PERDONADO';
                        }
                    }
                }

                const alertaCongelado = c.estado === 'congelado' ? ' [🧊 CONGELADO]' : '';
                const fMesCorto = meses[f.getMonth()].substring(0, 3);
                const fechaTxtCorta = `${f.getDate()}/${fMesCorto}/${f.getFullYear()}`;

                const totalOriginal = parseFloat(c.total_pagar || 0).toFixed(2);
                const infoDinero = `Total: $${totalOriginal} ➡️ Saldo: $${saldoNeto.toFixed(2)}`;

                let letraF = '-';
                let fP = (c.frecuencia_pago || '').toUpperCase();
                if (fP.includes('DIARIO')) letraF = 'D';
                else if (fP.includes('SEMANAL')) letraF = 'S';
                else if (fP.includes('QUINCENAL')) letraF = 'Q';
                else if (fP.includes('MENSUAL')) letraF = 'M';

                let valorC = c.valor_cuota ? parseFloat(c.valor_cuota).toFixed(2) : '0.00';
                if (valorC.endsWith('.00')) valorC = parseInt(valorC);

                let cuotasPendientesVisual = Math.ceil(saldoNeto / parseFloat(c.valor_cuota || 1));
                let cuotasOriginalesVisual = parseInt(c.num_cuotas) || 1;
                let pagadasVisual = cuotasOriginalesVisual - cuotasPendientesVisual;
                if (pagadasVisual < 0) pagadasVisual = 0;

                const codigosVisuales = `[${codigoCifrado}][${letraF}][C${valorC}][P${pagadasVisual}]`;
            const textoOpcion = `CRÉDITO #${obtenerNumeroCreditoVisiblePagoAlpha(c)} \vert{} CRE #${numeroCredito} ${codigosVisuales} \vert{} Emitido:${fechaTxtCorta} | ${infoDinero}${textoMoraExtra}${etiquetaAccion}${alertaCongelado}`;
                selectMulti.innerHTML += `<option value="${c.id}">${textoOpcion}</option>`;
            });

            const badgeMulti = document.getElementById('contador-multicredito');
            if (badgeMulti) badgeMulti.innerText = `💳 Créditos Activos: ${creditosDelCliente.length}`;

            document.getElementById('recaudacion-espera-msg').style.display = 'none';
            document.getElementById('panel-recaudacion-activo').style.display = 'none';
            document.getElementById('contenedor-multicredito').style.display = 'block';
        }

    } catch (err) {
        alert('Error al buscar créditos: ' + err.message);
    }
}

// =========================================================================
// 🎯 CARGADOR DE ESTADO DE CUENTA Y GENERADOR DE HISTORIAL (ALPHA V5 - MULTI MESES)
// =========================================================================
async function cargarEstadoCuentaCredito(idCredito) {
    if (!idCredito) return;

    if (listaCreditosActivosCliente && listaCreditosActivosCliente.length > 1) {
        document.getElementById('contenedor-multicredito').style.display = 'block';
    } else {
        document.getElementById('contenedor-multicredito').style.display = 'none';
    }

    const db = getDbPagos();
    let encontrado = listaCreditosActivosCliente.find(c => c.id == idCredito);

    // Respaldo: si se llamó directo por ID desde Inicio/Ruta, lo traemos desde Supabase
    if (!encontrado) {
        const { data: credDirecto } = await db
            .from('creditos')
        .select(`id, numero_credito_ruta, cobrador_id, monto_capital, total_pagar, monto_mora, valor_cuota, frecuencia_pago, estado, fecha_emision, fecha_vencimiento_actual, cliente_id, num_cuotas, clientes (nombres, apellidos, cedula, whatsapp)`)
            .eq('id', idCredito)
            .maybeSingle();
        if (!credDirecto) return;
        encontrado = credDirecto;
    }

    // 🔒 CANDADO DE PERTENENCIA POR GAVETA
    if (esCobradorPagosAlpha() && String(encontrado.cobrador_id) !== String(window.sesionAlpha.id)) {
        alert('🔒 Operación bloqueada: este crédito no pertenece a tu ruta asignada.');
        return;
    }

    creditoSeleccionadoCobro = encontrado;
    let totalPagadoHastaHoy = 0;
    interesYaPagado = 0;

    abonosClienteActual = [];
    paginaActualAbonos = 1;

    let ultimaAccion = '';

    try {
        const { data: pagosPrevios, errorPagos } = await db
            .from('historial_pagos')
            .select('*')
            .eq('id_credito', encontrado.id)
            .order('fecha_pago', { ascending: false });

        if (!errorPagos && pagosPrevios && pagosPrevios.length > 0) {
            pagosPrevios.forEach(p => {
                totalPagadoHastaHoy += parseFloat(p.abono_total || 0);
                interesYaPagado += parseFloat(p.monto_interes || 0);
            });
            abonosClienteActual = pagosPrevios;
        } else {
            abonosClienteActual = [];
        }

        const { data: moras } = await db.from('historial_moras').select('tipo_accion').eq('credito_id', encontrado.id).order('id', { ascending: true });
        if (moras && moras.length > 0) {
            ultimaAccion = moras[moras.length - 1].tipo_accion || '';
        }

    } catch (e) {
        abonosClienteActual = [];
    }

    const cli = encontrado.clientes || {};
    const iN = (cli.nombres || '').trim().charAt(0);
    const iA = (cli.apellidos || '').trim().charAt(0);
    const u4 = (cli.cedula || '').trim().slice(-4);
    const refFinal = `${iN}${iA}-${u4}`.toUpperCase();

    const fechaEmisionStr = encontrado.fecha_emision
        ? formatearFechaPagoAlpha(encontrado.fecha_emision, ' | ', true)
        : 'N/A';

    let numCre = '?';
    let textoAcuerdo = '';
    let nuevaCuotaAcuerdo = null;
    let nuevaFrecuenciaAcuerdo = null;
    let credFull = null;

    try {
        const { data: credBD } = await db.from('creditos').select('*').eq('id', encontrado.id).single();
        credFull = credBD || null;

        if (credFull) {
            textoAcuerdo = credFull.acuerdo_pago || '';

            if (credFull.estado === 'congelado' && textoAcuerdo.trim() !== '') {
                const acuerdoLower = textoAcuerdo.toLowerCase();
                const matchMonto = textoAcuerdo.match(/\$?\s*(\d+(\.\d{1,2})?)/);
                if (matchMonto) nuevaCuotaAcuerdo = parseFloat(matchMonto[1]);

                if (acuerdoLower.includes('diario') || acuerdoLower.includes('al dia')) nuevaFrecuenciaAcuerdo = 'DIARIO';
                else if (acuerdoLower.includes('semanal') || acuerdoLower.includes('por semana')) nuevaFrecuenciaAcuerdo = 'SEMANAL';
                else if (acuerdoLower.includes('quincenal') || acuerdoLower.includes('cada 15')) nuevaFrecuenciaAcuerdo = 'QUINCENAL';
                else if (acuerdoLower.includes('mensual') || acuerdoLower.includes('al mes')) nuevaFrecuenciaAcuerdo = 'MENSUAL';
            }

            if (credFull.numero_credito) {
                numCre = credFull.numero_credito;
            } else if (credFull.cliente_id) {
                const { data: historialCli } = await db.from('creditos').select('id').eq('cliente_id', credFull.cliente_id).order('id', { ascending: true });
                if (historialCli) {
                    const pos = historialCli.findIndex(c => c.id == encontrado.id);
                    if (pos !== -1) numCre = pos + 1;
                }
            }
        }
    } catch (errorCRE) {}

    // ✅ CÁLCULO REAL UNIFICADO (TOTAL ORIGINAL + MORA - TODOS LOS ABONOS)
    const fuenteCred = credFull || encontrado;
    const totalPagarBase = parseFloat(fuenteCred.total_pagar || 0);
    const montoCapitalBase = parseFloat(fuenteCred.monto_capital || 0);
    const moraGuardada = parseFloat(fuenteCred.monto_mora || 0);

    interesTotalPactado = redondearMonedaPago(totalPagarBase - montoCapitalBase);
    const saldoRestanteNeto = Math.max(0, redondearMonedaPago(totalPagarBase - totalPagadoHastaHoy));
    const saldoFinalMora = Math.max(0, redondearMonedaPago((totalPagarBase + moraGuardada) - totalPagadoHastaHoy));

    creditoSeleccionadoCobro.monto_mora = moraGuardada;
    creditoSeleccionadoCobro.saldoNeto = saldoRestanteNeto;
    creditoSeleccionadoCobro.saldoTotalConMora = saldoFinalMora;

    const codigoCifrado = typeof cifrarNumeroCredito === 'function' ? cifrarNumeroCredito(numCre).toUpperCase() : '?';

document.getElementById('lbl-recaudacion-ref').innerHTML = `REF: ${refFinal} | CRÉDITO #${obtenerNumeroCreditoVisiblePagoAlpha(fuenteCred)} | CRE #${numCre} [${codigoCifrado}] &nbsp;&nbsp;|&nbsp;&nbsp; 📅 <span style="background:#fff; padding: 2px 6px; border-radius: 4px; border: 1px dashed #cbd5e1; font-weight: bold; color: #475569; font-size: 10px; display: inline-block; transform: translateY(-1px);">${fechaEmisionStr}</span>`;
    document.getElementById('lbl-recaudacion-cliente').innerText = `${cli.nombres} ${cli.apellidos}`.toUpperCase();
    document.getElementById('lbl-recaudacion-cedula').innerText = `Cédula: ${cli.cedula || 'N/A'}`;

    const contenedorBanderas = document.getElementById('contenedor-banderas-recaudacion');
    if (!contenedorBanderas) {
        const lblRef = document.getElementById('lbl-recaudacion-ref');
        const divBanderas = document.createElement('div');
        divBanderas.id = 'contenedor-banderas-recaudacion';
        divBanderas.style.marginBottom = '15px';
        lblRef.parentNode.insertBefore(divBanderas, lblRef.nextSibling);
    }

    const cajaBanderas = document.getElementById('contenedor-banderas-recaudacion');
    if (fuenteCred.estado === 'congelado' && textoAcuerdo.trim() !== '') {
        cajaBanderas.innerHTML = `<div style="background: linear-gradient(135deg, #fef08a 0%, #fde047 100%); border: 1px solid #eab308; border-left: 6px solid #ca8a04; border-radius: 8px; padding: 12px 15px; margin-top: 10px;"><div style="display: flex; align-items: center; gap: 8px; margin-bottom: 5px;"><span style="font-size: 18px;">🤝</span><span style="color: #854d0e; font-weight: 900; font-size: 14px; text-transform: uppercase;">Acuerdo de Refinanciamiento Activo</span></div><div style="color: #422006; font-size: 14px; font-weight: bold; padding-left: 26px;">"${textoAcuerdo}"</div></div>`;
    } else if (fuenteCred.estado === 'congelado' && textoAcuerdo.trim() === '') {
        cajaBanderas.innerHTML = `<div style="background: #e0f2fe; border: 1px solid #bae6fd; border-left: 6px solid #0284c7; border-radius: 8px; padding: 10px 15px; margin-top: 10px;"><div style="display: flex; align-items: center; gap: 8px;"><span style="font-size: 16px;">🧊</span><span style="color: #0369a1; font-weight: 800; font-size: 13px;">Cuenta Protegida (Sin acuerdo escrito)</span></div></div>`;
    } else {
        cajaBanderas.innerHTML = '';
    }

    const frecuenciaBruta = (fuenteCred.frecuencia_pago || 'DIARIO').toUpperCase();
    const frecuenciaFinal = nuevaFrecuenciaAcuerdo !== null ? nuevaFrecuenciaAcuerdo : frecuenciaBruta.replace('📅', '').trim();

    const numeroCuotasOriginales = parseInt(fuenteCred.num_cuotas) || 1;
    const cuotaPuraCalculada = parseFloat(fuenteCred.valor_cuota) || (totalPagarBase / numeroCuotasOriginales);

    let cuotaFinal = nuevaCuotaAcuerdo !== null ? nuevaCuotaAcuerdo : cuotaPuraCalculada;

    if (frecuenciaFinal.includes('MENSUAL') && numeroCuotasOriginales === 1) {
        cuotaFinal = saldoFinalMora;
    }

    document.getElementById('lbl-recaudacion-cuota').innerText = `$${cuotaFinal.toFixed(2)}`;
    document.getElementById('lbl-recaudacion-frecuencia').innerText = frecuenciaFinal;

    if (nuevaCuotaAcuerdo !== null) {
        document.getElementById('lbl-recaudacion-cuota').innerHTML = `<span style="color: #ca8a04; background: #fef08a; padding: 2px 5px; border-radius: 4px;">$${cuotaFinal.toFixed(2)}</span>`;
        document.getElementById('lbl-recaudacion-frecuencia').innerHTML = `<span style="color: #ca8a04;">${frecuenciaFinal}</span>`;
    }

    const elCuotas = document.getElementById('lbl-recaudacion-num-cuotas');
    if (elCuotas) {
        const valorDeCuota = cuotaFinal || 1;
        let cuotasPendientes = Math.ceil(saldoFinalMora / valorDeCuota);
        if (cuotasPendientes > numeroCuotasOriginales) cuotasPendientes = numeroCuotasOriginales;
        if (cuotasPendientes < 0) cuotasPendientes = 0;

        let cuotasPagadas = numeroCuotasOriginales - cuotasPendientes;
        if (cuotasPagadas < 0) cuotasPagadas = 0;

        const textoCuotasTotales = nuevaCuotaAcuerdo !== null ? '<span title="Modificado por convenio">N/A</span>' : numeroCuotasOriginales;

        elCuotas.innerHTML = `${textoCuotasTotales} &nbsp; ` +
            `<span style="color: #15803d; font-size: 11px; font-weight: bold; background: #dcfce7; padding: 2px 6px; border-radius: 4px; margin-right: 5px;">(✔️ ${cuotasPagadas} Pagadas)</span>` +
            `<span style="color: #ef4444; font-size: 11px; font-weight: bold; background: #fee2e2; padding: 2px 6px; border-radius: 4px;">(${cuotasPendientes} Pendientes)</span>`;
    }

    let htmlSaldoNeto = `<div style="display: flex; flex-direction: column; align-items: flex-end; line-height: 1.2;">
        <span style="font-size: 18px; font-weight: 900; color: #dc2626;">$${saldoFinalMora.toFixed(2)}</span>`;

    if (moraGuardada > 0) {
        const etiquetaMora = saldoFinalMora < moraGuardada
            ? `(Mora aplicada: $${moraGuardada.toFixed(2)})`
            : `(Incluye $${moraGuardada.toFixed(2)} de mora)`;
        htmlSaldoNeto += `<span style="font-size: 11px; font-weight: normal; color: #64748b;">${etiquetaMora}</span>`;
    } else if (ultimaAccion.includes('Refinanciamiento') || ultimaAccion.includes('Renovación')) {
        htmlSaldoNeto += `<span style="font-size: 11px; font-weight: bold; color: #8b5cf6;">(Capital Refinanciado)</span>`;
    }
    htmlSaldoNeto += `</div>`;

    const totalVisual = parseFloat(fuenteCred.valor_cuota) * numeroCuotasOriginales;
    document.getElementById('lbl-recaudacion-total').innerText = `$${totalVisual.toFixed(2)}`;
    document.getElementById('lbl-recaudacion-saldo').innerHTML = htmlSaldoNeto;

    let cajonSugerido = cuotaFinal;
    if (frecuenciaFinal.includes('MENSUAL') && numeroCuotasOriginales === 1) {
        cajonSugerido = saldoFinalMora;
    }
    if (saldoFinalMora < cajonSugerido) {
        cajonSugerido = saldoFinalMora > 0 ? saldoFinalMora : 0;
    }

    document.getElementById('monto-cobro-input').value = cajonSugerido.toFixed(2);

    if (typeof simularEnrutamientoFlujo === 'function') {
        simularEnrutamientoFlujo(cajonSugerido);
    }

    document.getElementById('recaudacion-espera-msg').style.display = 'none';
    document.getElementById('panel-recaudacion-activo').style.display = 'block';

    renderizarAbonosPaginados();
}

window.seleccionarCreditoEspecifico = cargarEstadoCuentaCredito;

// =========================================================================
// 🎨 FUNCIONES AUXILIARES: DIBUJAR LISTA DE ABONOS Y BOTONES (ANTI-SABOTAJE)
// =========================================================================
function renderizarAbonosPaginados() {
    const contenedor = document.getElementById('lista-historial-abonos');
    if (!contenedor) return;

    if (abonosClienteActual.length === 0) {
        contenedor.innerHTML = `
            <div style="text-align: center; color: #94a3b8; padding: 30px 10px; background: #f8fafc; border-radius: 8px; border: 1px dashed #cbd5e1;">
                <span style="font-size: 30px; display: block; margin-bottom: 10px;">📉</span>
                <p style="margin: 0; font-size: 13px;">No hay abonos registrados en este crédito aún.</p>
            </div>`;
        return;
    }

    const esCobrador = esCobradorPagosAlpha();
    const inicio = (paginaActualAbonos - 1) * ABONOS_POR_PAGINA;
    const fin = inicio + ABONOS_POR_PAGINA;
    const abonosPagina = abonosClienteActual.slice(inicio, fin);
    const totalPaginas = Math.ceil(abonosClienteActual.length / ABONOS_POR_PAGINA);
    const totalAbonos = abonosClienteActual.length;

    const cli = creditoSeleccionadoCobro.clientes || {};
    const iN = (cli.nombres || '').trim().charAt(0);
    const iA = (cli.apellidos || '').trim().charAt(0);
    const u4 = (cli.cedula || '').trim().slice(-4);
    const refFinal = `${iN}${iA}-${u4}`.toUpperCase();

    let creText = 'CRE # ?';
    const lblRef = document.getElementById('lbl-recaudacion-ref');
    if (lblRef && lblRef.innerText) {
        const match = lblRef.innerText.match(/CRE\s*#[^|]+/);
        if (match) creText = match[0].trim();
    }

    let htmlHistorial = '';

    abonosPagina.forEach((p, index) => {
        const indiceGlobal = inicio + index;
        const numeroPago = totalAbonos - indiceGlobal;

        const fPago = new Date(p.fecha_pago);
        const ahora = new Date().getTime();

        // 🔒 SOLO GERENCIA PUEDE EDITAR O ELIMINAR ABONOS
        const esEditable = !esCobrador && (ahora - fPago.getTime()) < 86400000;

        const fechaHoraAlpha = formatearFechaPagoAlpha(p.fecha_pago, ' | ', true);
        const metodoTxt = p.forma_pago ? p.forma_pago.toUpperCase() : 'EFECTIVO';

        htmlHistorial += `
            <div style="background: #f8fafc; border: 1px solid #e2e8f0; padding: 15px; border-radius: 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.02); margin-bottom: 10px;">

                <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 12px; border-bottom: 1px dashed #e2e8f0; padding-bottom: 8px;">
                    <div style="display: flex; flex-wrap: wrap; align-items: center; gap: 6px; font-size: 11px; font-weight: bold; color: #475569;">
                        <span style="font-size: 12px; font-weight: 900; color: #1e293b; background: #e2e8f0; padding: 2px 8px; border-radius: 4px;">Pago #${p.numero_pago || numeroPago}</span>
                        <span style="color: #0284c7;">REF: ${refFinal}</span>
                        <span style="color: #cbd5e1;">|</span>
                        <span style="color: #65a30d;">${creText}</span>
                        <span style="color: #cbd5e1;">|</span>
                        <span>📅 ${fechaHoraAlpha}</span>
                    </div>

                    <div style="display: flex; flex-direction: column; align-items: flex-end; gap: 5px; margin-left: 10px;">
                        <span style="font-size: 10px; font-weight: 800; background: #e0f2fe; color: #0284c7; padding: 3px 6px; border-radius: 4px;">${metodoTxt}</span>
                        ${p.detalles_banco ? `<span style="font-size: 11px; font-weight: 800; color: #64748b;">${p.detalles_banco}</span>` : ''}
                    </div>
                </div>

                <div style="display: flex; justify-content: space-between; align-items: center;">
                    <div>
                        <div style="font-size: 20px; font-weight: 900; color: #10b981;">+$${parseFloat(p.abono_total).toFixed(2)}</div>
                        <div style="display: flex; gap: 15px; font-size: 12px; font-weight: 600;">
                            <span style="color: #ca8a04;">Int: $${parseFloat(p.monto_interes || 0).toFixed(2)}</span>
                            <span style="color: #0369a1;">Cap: $${parseFloat(p.monto_capital || 0).toFixed(2)}</span>
                        </div>
                    </div>

                    <div style="display: flex; gap: 10px; align-items: center; border-left: 1px dashed #cbd5e1; padding-left: 10px;">
                        <button onclick="reenviarReciboAbono(${p.id})" title="Reenviar">📩</button>
                        ${esEditable ? `
                            <button onclick="editarAbono(${p.id})" title="Editar">✏️</button>
                            <button onclick="eliminarAbono(${p.id})" title="Eliminar">🚫</button>
                        ` : ''}
                    </div>
                </div>
            </div>
        `;
    });

    if (totalPaginas > 1) {
        htmlHistorial += `
            <div style="display: flex; justify-content: space-between; align-items: center; margin-top: 15px; padding-top: 15px; border-top: 2px dashed #e2e8f0;">
                <button onclick="cambiarPaginaAbonos(${paginaActualAbonos - 1})" ${paginaActualAbonos === 1 ? 'disabled' : ''} style="padding: 6px 12px; font-size: 12px; font-weight: bold; background: #ffffff; color: #0284c7; border: 1px solid #bae6fd; border-radius: 6px; cursor: pointer;">◀ Anterior</button>
                <span style="font-size: 11px; font-weight: 900; color: #334155; background: #e2e8f0; padding: 4px 12px; border-radius: 20px;">PÁG ${paginaActualAbonos} DE ${totalPaginas}</span>
                <button onclick="cambiarPaginaAbonos(${paginaActualAbonos + 1})" ${paginaActualAbonos >= totalPaginas ? 'disabled' : ''} style="padding: 6px 12px; font-size: 12px; font-weight: bold; background: #ffffff; color: #0284c7; border: 1px solid #bae6fd; border-radius: 6px; cursor: pointer;">Siguiente ▶</button>
            </div>
        `;
    }

    contenedor.innerHTML = htmlHistorial;
}

function cambiarPaginaAbonos(nuevaPagina) {
    const totalPaginas = Math.ceil(abonosClienteActual.length / ABONOS_POR_PAGINA);
    if (nuevaPagina >= 1 && nuevaPagina <= totalPaginas) {
        paginaActualAbonos = nuevaPagina;
        renderizarAbonosPaginados();
    }
}

// =========================================================================
// ⚙️ LÓGICA DE AUDITORÍA Y EDICIÓN DE ABONOS (EXCLUSIVO GERENCIA + REGLA 24H)
// =========================================================================
async function validarRegla24HorasAbono(idAbono) {
    const idNum = parseInt(idAbono);
    const { data: abono, error } = await getDbPagos()
        .from('historial_pagos')
        .select('fecha_pago')
        .eq('id', idNum)
        .single();

    if (error || !abono) {
        alert('❌ Error al verificar la fecha del abono en la base de datos.');
        return false;
    }

    const fPago = new Date(abono.fecha_pago).getTime();
    const ahora = new Date().getTime();

    if ((ahora - fPago) >= 86400000) {
        alert('🔒 REGLA DE ORO ALPHA:\nHan pasado más de 24 horas desde este registro. El abono ya está sellado en contabilidad y NO puede ser modificado ni eliminado por seguridad.');
        return false;
    }
    return true;
}

// -------------------------------------------------------------------------
// ✏️ 1. EDITAR ABONO (EXCLUSIVO GERENCIA)
// -------------------------------------------------------------------------
async function editarAbono(idAbono) {
    if (!esGerentePagosAlpha()) {
        alert('🔒 Acceso restringido: solo Gerencia tiene permiso para editar abonos.');
        return;
    }

    const idNum = parseInt(idAbono);
    const esValido = await validarRegla24HorasAbono(idNum);
    if (!esValido) return;

    const db = getDbPagos();

    try {
        const { data: abonoActual, error: errAbono } = await db.from('historial_pagos').select('*').eq('id', idNum).single();
        if (errAbono || !abonoActual) throw new Error('No se pudo obtener la información del abono.');

        const { data: creditoAct, error: errCredito } = await db.from('creditos').select('*').eq('id', abonoActual.id_credito).single();
        if (errCredito || !creditoAct) throw new Error('No se pudo obtener la información del crédito.');

        if (creditoAct.cobrador_id !== null) {
            alert('⚠️ Este abono pertenece a la caja de un cobrador y no puede ajustarse sobre la Bóveda Matriz.');
            return;
        }

        const numPago = abonoActual.numero_pago || '?';
        const montoAnterior = parseFloat(abonoActual.abono_total || 0);
        const capitalViejo = parseFloat(abonoActual.monto_capital || 0);
        const metodoPago = abonoActual.forma_pago || 'efectivo';

        let nuevoMonto = prompt(`✏️ EDICIÓN DE ABONO #${numPago}\n\nMonto actual: $${montoAnterior.toFixed(2)}\n\nEscribe el NUEVO monto total correcto para este pago:`, montoAnterior);

        if (!nuevoMonto || isNaN(nuevoMonto)) return;

        nuevoMonto = redondearMonedaPago(nuevoMonto);
        if (nuevoMonto <= 0) {
            alert('❌ El monto debe ser mayor a cero.');
            return;
        }

        if (!confirm(`¿Confirmas que quieres cambiar este abono de $${montoAnterior.toFixed(2)} a $${nuevoMonto.toFixed(2)}?\n\nEl sistema recalculará automáticamente la distribución de Capital e Interés y ajustará las cajas.`)) return;

        const cliModal = creditoSeleccionadoCobro?.clientes || {};
        const nombreModal = `${cliModal.nombres || ''} ${cliModal.apellidos || ''}`.trim().toUpperCase();
        const canalElegido = typeof window.elegirCanalComunicacionAlpha === 'function'
            ? await window.elegirCanalComunicacionAlpha({
                titulo: `Notificar corrección — Pago #${numPago}`,
                subtitulo: `👤 ${nombreModal} • $${montoAnterior.toFixed(2)} ➡️ $${nuevoMonto.toFixed(2)}`,
                conImagen: false
            })
            : 'ninguno';

        const moraExtra = parseFloat(creditoAct.monto_mora) || 0;
        const interesPactadoTotal = redondearMonedaPago(parseFloat(creditoAct.total_pagar) - parseFloat(creditoAct.monto_capital) + moraExtra);

        const { data: otrosPagos } = await db
            .from('historial_pagos')
            .select('monto_interes')
            .eq('id_credito', abonoActual.id_credito)
            .neq('id', idNum);

        let interesYaPagadoOtros = 0;
        if (otrosPagos) {
            interesYaPagadoOtros = otrosPagos.reduce((sum, p) => sum + parseFloat(p.monto_interes || 0), 0);
        }

        const interesRestante = Math.max(0, redondearMonedaPago(interesPactadoTotal - interesYaPagadoOtros));
        let nuevoInteres = 0;
        let nuevoCapital = 0;

        if (nuevoMonto <= interesRestante) {
            nuevoInteres = nuevoMonto;
            nuevoCapital = 0;
        } else {
            nuevoInteres = interesRestante;
            nuevoCapital = redondearMonedaPago(nuevoMonto - interesRestante);
        }

        const { data: updatedRows, error: errUpdate } = await db
            .from('historial_pagos')
            .update({
                abono_total: nuevoMonto,
                monto_interes: nuevoInteres > 0 ? nuevoInteres : 0,
                monto_capital: nuevoCapital > 0 ? nuevoCapital : 0
            })
            .eq('id', idNum)
            .select();

        if (errUpdate) throw errUpdate;

        if (!updatedRows || updatedRows.length === 0) {
            alert('⚠️ BLOQUEO DE BASE DE DATOS: Supabase no permitió guardar el cambio. Por favor revisa los permisos RLS.');
            return;
        }

        const diferenciaCapital = redondearMonedaPago(nuevoCapital - capitalViejo);

        if (diferenciaCapital !== 0) {
            const tipoCaja = (metodoPago.toLowerCase() === 'transferencia' || metodoPago.toLowerCase() === 'banco') ? 'banco' : 'efectivo';

            const { data: cajasTarget, error: errCajas } = await db
                .from('cajas_capital')
                .select('id, saldo_actual')
                .eq('tipo', tipoCaja)
                .order('id', { ascending: true })
                .limit(1);

            if (!errCajas && cajasTarget && cajasTarget.length > 0) {
                const cajaId = cajasTarget[0].id;
                const saldoActualCaja = parseFloat(cajasTarget[0].saldo_actual || 0);
                const nuevoSaldoCaja = redondearMonedaPago(saldoActualCaja + diferenciaCapital);

                await db.from('cajas_capital').update({ saldo_actual: nuevoSaldoCaja }).eq('id', cajaId);

                let creTextHistorial = 'CRE # ?';
                const lblRefH = document.getElementById('lbl-recaudacion-ref');
                if (lblRefH && lblRefH.innerText) {
                    const matchH = lblRefH.innerText.match(/CRE\s*#[^|]+/);
                    if (matchH) {
                        const textoCrudoH = matchH[0].trim();
                        const matchLetraH = textoCrudoH.match(/\[(.*?)\]/);
                        creTextHistorial = matchLetraH && matchLetraH[1] ? `CRE #${matchLetraH[1]}` : textoCrudoH;
                    }
                }

                const cliInfo = creditoSeleccionadoCobro.clientes || {};
                const nomCliente = `${cliInfo.nombres || ''} ${cliInfo.apellidos || ''}`.toUpperCase().trim();

                await db.from('historial_capital').insert([{
                    caja_id: cajaId,
                    monto: diferenciaCapital,
                    concepto: `AJUSTE DE EDICIÓN: Abono #${numPago} | ${creTextHistorial} | ${nomCliente} (Ajuste cap. de $${capitalViejo.toFixed(2)} a $${nuevoCapital.toFixed(2)})`
                }]);
            }
        }

        // Recalcular saldo_pendiente, estado y fecha de vencimiento (Delta Alpha)
        try {
            const { data: todosPagosActuales } = await db
                .from('historial_pagos')
                .select('abono_total')
                .eq('id_credito', creditoAct.id);

            let pagadoTotalActualizado = 0;
            if (todosPagosActuales) {
                pagadoTotalActualizado = todosPagosActuales.reduce((acc, p) => acc + parseFloat(p.abono_total || 0), 0);
            }

            const saldoConMoraCalc = parseFloat(creditoAct.total_pagar || 0) + parseFloat(creditoAct.monto_mora || 0);
            const nuevoSaldoBD = Math.max(0, redondearMonedaPago(saldoConMoraCalc - pagadoTotalActualizado));

            let nuevoEstadoCred = creditoAct.estado;
            if (nuevoSaldoBD <= 0 && creditoAct.estado !== 'finalizado') {
                nuevoEstadoCred = 'finalizado';
            } else if (nuevoSaldoBD > 0 && creditoAct.estado === 'finalizado') {
                nuevoEstadoCred = 'activo';
            }

            await db.from('creditos').update({
                saldo_pendiente: nuevoSaldoBD,
                estado: nuevoEstadoCred
            }).eq('id', creditoAct.id);

            if (creditoSeleccionadoCobro) {
                creditoSeleccionadoCobro.saldoNeto = nuevoSaldoBD;
                creditoSeleccionadoCobro.saldo_pendiente = nuevoSaldoBD;
                creditoSeleccionadoCobro.estado = nuevoEstadoCred;
            }

            const totalPagadoAntes = pagadoTotalActualizado - nuevoMonto + montoAnterior;

            let freq = (creditoAct.frecuencia_pago || '').toUpperCase();
            let valorDeUnaCuota = parseFloat(creditoAct.valor_cuota) || 1;

            if (creditoAct.estado === 'congelado') {
                const acuerdo = (creditoAct.acuerdo_pago || '').toLowerCase();
                if (acuerdo.includes('mensual')) freq = 'MENSUAL';
                else if (acuerdo.includes('quincenal')) freq = 'QUINCENAL';
                else if (acuerdo.includes('semanal')) freq = 'SEMANAL';
                else if (acuerdo.includes('diario')) freq = 'DIARIO';

                const matchMonto = acuerdo.match(/\d+(\.\d+)?/);
                if (matchMonto && parseFloat(matchMonto[0]) > 0) {
                    valorDeUnaCuota = parseFloat(matchMonto[0]);
                }
            }

            const cuotasAntes = Math.floor(totalPagadoAntes / valorDeUnaCuota);
            const cuotasDespues = Math.floor(pagadoTotalActualizado / valorDeUnaCuota);
            const diferenciaCuotas = cuotasDespues - cuotasAntes;

            if (diferenciaCuotas !== 0 && creditoAct.fecha_vencimiento_actual) {
                let fechaObj = new Date(creditoAct.fecha_vencimiento_actual + 'T12:00:00');

                if (freq.includes('SEMANAL')) {
                    fechaObj.setDate(fechaObj.getDate() + (7 * diferenciaCuotas));
                } else if (freq.includes('QUINCENAL')) {
                    fechaObj.setDate(fechaObj.getDate() + (15 * diferenciaCuotas));
                } else if (freq.includes('MENSUAL')) {
                    fechaObj.setMonth(fechaObj.getMonth() + (1 * diferenciaCuotas));
                } else if (freq.includes('DIARIO')) {
                    fechaObj.setDate(fechaObj.getDate() + (1 * diferenciaCuotas));
                }

                const nuevaFechaCalculada = fechaObj.toISOString().split('T')[0];

                await db
                    .from('creditos')
                    .update({ fecha_vencimiento_actual: nuevaFechaCalculada })
                    .eq('id', creditoAct.id);

                if (creditoSeleccionadoCobro) creditoSeleccionadoCobro.fecha_vencimiento_actual = nuevaFechaCalculada;
            }
        } catch (errorFecha) {
            console.error('Error al recalcular la fecha en edición:', errorFecha);
        }

        if (canalElegido !== 'ninguno') {
            const cli = creditoSeleccionadoCobro.clientes || {};
            let numeroCliente = cli.whatsapp;

            if (!numeroCliente) {
                const idBuscado = creditoAct.cliente_id || cli.id;
                if (idBuscado) {
                    const { data: infoDB } = await db.from('clientes').select('whatsapp').eq('id', idBuscado).single();
                    if (infoDB && infoDB.whatsapp) numeroCliente = infoDB.whatsapp;
                }
            }

            const nombre = `${cli.nombres || ''} ${cli.apellidos || ''}`.trim().toUpperCase();
            const iN = (cli.nombres || '').trim().charAt(0);
            const iA = (cli.apellidos || '').trim().charAt(0);
            const u4 = (cli.cedula || '').trim().slice(-4);
            const refFinal = `${iN}${iA}-${u4}`.toUpperCase();

            let creText = 'CRE # ?';
            const lblRef = document.getElementById('lbl-recaudacion-ref');
            if (lblRef && lblRef.innerText) {
                const match = lblRef.innerText.match(/CRE\s*#[^|]+/);
                if (match) {
                    const textoCrudo = match[0].trim();
                    const matchLetra = textoCrudo.match(/\[(.*?)\]/);
                    creText = (matchLetra && matchLetra[1]) ? `CRE #${matchLetra[1]}` : textoCrudo;
                }
            }

            const fechaHoraTxt = formatearFechaPagoAlpha(new Date(), ' | ', false);

            const { data: todosLosPagos } = await db.from('historial_pagos').select('abono_total').eq('id_credito', abonoActual.id_credito);
            let pagadoTotalActualizado = 0;
            if (todosLosPagos) {
                pagadoTotalActualizado = todosLosPagos.reduce((sum, p) => sum + parseFloat(p.abono_total || 0), 0);
            }

            const saldoConMora = parseFloat(creditoAct.total_pagar || 0) + parseFloat(creditoAct.monto_mora || 0);
            const nuevoSaldoFinal = Math.max(0, redondearMonedaPago(saldoConMora - pagadoTotalActualizado));

            const cuotasTotales = parseInt(creditoAct.num_cuotas) || 1;
            const valorDeCuota = parseFloat(creditoAct.valor_cuota) || 1;
            let cuotasPendientes = Math.ceil(nuevoSaldoFinal / valorDeCuota);
            if (cuotasPendientes > cuotasTotales) cuotasPendientes = cuotasTotales;
            if (cuotasPendientes < 0) cuotasPendientes = 0;

            const metodoMayus = abonoActual.forma_pago ? abonoActual.forma_pago.toUpperCase() : 'EFECTIVO';
            const tieneBanco = abonoActual.forma_pago && abonoActual.forma_pago.toLowerCase() === 'transferencia' && abonoActual.detalles_banco;

            let infoMetodoSMS = `💳 Método: ${metodoMayus}`;
            let infoMetodoWA = `💳 *Método:* ${metodoMayus}`;
            if (tieneBanco) {
                infoMetodoSMS += `\n🏦 Banco: ${abonoActual.detalles_banco}`;
                infoMetodoWA += `\n🏦 *Banco:* ${abonoActual.detalles_banco}`;
            }

            const msjActualizacionSMS = `=== SISTEMA ALPHA (Actualización) ===\n${fechaHoraTxt}\n\n🆔 Ref: ${refFinal} | ${creText}\n👤 Cliente: ${nombre}\n\nHola, te notificamos un ajuste en tu historial tras nuestra revisión de caja.\n\n🔄 Pago Corregido: #${numPago}\n💰 Monto Exacto: $${nuevoMonto.toFixed(2)}\n📉 Nuevo Saldo: $${nuevoSaldoFinal.toFixed(2)}\n🔢 N° de Cuotas: ${cuotasPendientes}/${cuotasTotales}\n${infoMetodoSMS}\n👑 Autorizado: GERENCIA (Administración)\n\nLamentamos las molestias. ¡Gracias!\n🚫 NO RESPONDER A ESTE MENSAJE.`;

            const msjActualizacionWA = `🏛️ *SISTEMA ALPHA — COMPROBANTE DE AJUSTE*\n📅 _${fechaHoraTxt}_\n━━━━━━━━━━━━━━━━━━━━\n🆔 *Ref:* \`${refFinal} | ${creText}\`\n👤 *Cliente:* ${nombre}\n\n✏️ *CORRECCIÓN EN HISTORIAL DE PAGOS*\nEstimado cliente, tras nuestra auditoría de caja hemos actualizado los datos de su pago para mantener su cuenta al día:\n\n🔄 *Pago Corregido:* #${numPago}\n🔸 *Monto Anterior:* ~$${montoAnterior.toFixed(2)}~\n✅ *Monto Corregido:* *$${nuevoMonto.toFixed(2)}*\n📉 *Nuevo Saldo:* *$${nuevoSaldoFinal.toFixed(2)}*\n🔢 *Cuotas Pendientes:* ${cuotasPendientes} de ${cuotasTotales}\n${infoMetodoWA}\n👑 *Autorizado por:* GERENCIA (Administración)\n━━━━━━━━━━━━━━━━━━━━\n🛡️ _Su historial y saldo han sido recalculados automáticamente._\n🙏 Lamentamos las molestias. ¡Gracias por su confianza!\n\n🚫 _Mensaje automático — Por favor no responder._`;

            await window.enviarComunicacionAlpha({
                canal: canalElegido,
                telefono: numeroCliente,
                nombreCliente: nombre,
                mensajeSMS: msjActualizacionSMS,
                mensajeWA: msjActualizacionWA,
                copiaGerenteSMS: true,
                etiquetaCopiaGerente: '[COPIA EDICIÓN ABONO - GERENCIA]'
            });
        }

        alert('✅ Abono editado, saldos, cajas y FECHAS recalculadas exitosamente.');

        if (creditoSeleccionadoCobro) {
            await cargarEstadoCuentaCredito(creditoSeleccionadoCobro.id);
        }

        if (typeof inicializarModuloCapital === 'function') {
            await inicializarModuloCapital();
        }

    } catch (error) {
        alert('❌ Error al editar el abono: ' + error.message);
    }
}

// -------------------------------------------------------------------------
// 🚫 2. ELIMINAR ABONO (EXCLUSIVO GERENCIA)
// -------------------------------------------------------------------------
async function eliminarAbono(idAbono) {
    if (!esGerentePagosAlpha()) {
        alert('🔒 Acceso restringido: solo Gerencia tiene permiso para eliminar abonos.');
        return;
    }

    const idNum = parseInt(idAbono);
    const esValido = await validarRegla24HorasAbono(idNum);
    if (!esValido) return;

    if (!confirm('⚠️ ALERTA DE AUDITORÍA GERENCIAL ⚠️\n\n¿Estás absolutamente seguro de ELIMINAR este abono de la historia?\nEl saldo de la deuda del cliente volverá a subir y las cajas se ajustarán.')) return;

    const cliModal = creditoSeleccionadoCobro?.clientes || {};
    const nombreModal = `${cliModal.nombres || ''} ${cliModal.apellidos || ''}`.trim().toUpperCase();
    const abonoPrev = (abonosClienteActual || []).find(a => a.id == idNum);
    const detalleSub = abonoPrev
        ? `👤 ${nombreModal} • Pago #${abonoPrev.numero_pago || '?'} ($${parseFloat(abonoPrev.abono_total || 0).toFixed(2)})`
        : `👤 ${nombreModal}`;

    const canalElegido = typeof window.elegirCanalComunicacionAlpha === 'function'
        ? await window.elegirCanalComunicacionAlpha({
            titulo: 'Notificar anulación oficial de pago',
            subtitulo: detalleSub,
            conImagen: false
        })
        : 'ninguno';

    const db = getDbPagos();

    try {
        let creText = 'CRE # ?';
        const lblRef = document.getElementById('lbl-recaudacion-ref');
        if (lblRef && lblRef.innerText) {
            const match = lblRef.innerText.match(/CRE\s*#[^|]+/);
            if (match) {
                const textoCrudo = match[0].trim();
                const matchLetra = textoCrudo.match(/\[(.*?)\]/);
                creText = matchLetra && matchLetra[1] ? `CRE #${matchLetra[1]}` : textoCrudo;
            }
        }

        const { data: abonoABorrar, error: errLectura } = await db
            .from('historial_pagos')
            .select('*')
            .eq('id', idNum)
            .single();

        if (errLectura || !abonoABorrar) {
            alert('⚠️ Error: No se pudo leer el abono para su auditoría.');
            return;
        }

        const { data: creditoAct } = await db.from('creditos').select('*').eq('id', abonoABorrar.id_credito).single();

        if (creditoAct && creditoAct.cobrador_id !== null) {
            alert('⚠️ Este abono pertenece a la caja de un cobrador y no puede anularse sobre la Bóveda Matriz.');
            return;
        }

        const { error: errAuditoria } = await db
            .from('auditoria_pagos_eliminados')
            .insert([{
                id_credito: abonoABorrar.id_credito,
                abono_total: abonoABorrar.abono_total,
                numero_pago: abonoABorrar.numero_pago,
                motivo_eliminacion: 'Corrección interna por gerente',
                forma_pago: abonoABorrar.forma_pago || 'EFECTIVO',
                fecha_pago_original: abonoABorrar.fecha_pago,
                codigo_cre: creText
            }]);

        if (errAuditoria) {
            alert('⚠️ Error: No se pudo guardar el respaldo. Anulación cancelada.');
            return;
        }

        const { error: errBorrado } = await db.from('historial_pagos').delete().eq('id', idNum);
        if (errBorrado) throw errBorrado;

        const capitalReversar = parseFloat(abonoABorrar.monto_capital || 0);

        if (capitalReversar > 0) {
            const metodoPago = abonoABorrar.forma_pago || 'efectivo';
            const tipoCaja = (metodoPago.toLowerCase() === 'transferencia' || metodoPago.toLowerCase() === 'banco') ? 'banco' : 'efectivo';

            const { data: cajasTarget, error: errCajas } = await db
                .from('cajas_capital')
                .select('id, saldo_actual')
                .eq('tipo', tipoCaja)
                .order('id', { ascending: true })
                .limit(1);

            if (!errCajas && cajasTarget && cajasTarget.length > 0) {
                const cajaId = cajasTarget[0].id;
                const saldoActualCaja = parseFloat(cajasTarget[0].saldo_actual || 0);
                const nuevoSaldoCaja = redondearMonedaPago(saldoActualCaja - capitalReversar);

                await db.from('cajas_capital').update({ saldo_actual: nuevoSaldoCaja }).eq('id', cajaId);

                const cliInfo = creditoSeleccionadoCobro.clientes || {};
                const nomCliente = `${cliInfo.nombres || ''} ${cliInfo.apellidos || ''}`.toUpperCase().trim();

                await db.from('historial_capital').insert([{
                    caja_id: cajaId,
                    monto: -capitalReversar,
                    concepto: `REVERSO DE ANULACIÓN: Abono #${abonoABorrar.numero_pago} | ${creText} | ${nomCliente} (Eliminado)`
                }]);
            }
        }

        // Guardamos aquí el saldo real con mora para usarlo tanto en BD como en SMS y WhatsApp
        let nuevoSaldoRealCalculado = null;

        if (creditoAct) {
            try {
                const oldMonto = parseFloat(abonoABorrar.abono_total || 0);

                const { data: todosPagosActuales } = await db
                    .from('historial_pagos')
                    .select('abono_total')
                    .eq('id_credito', creditoAct.id);

                let pagadoTotalActualizado = 0;
                if (todosPagosActuales) {
                    pagadoTotalActualizado = todosPagosActuales.reduce((acc, p) => acc + parseFloat(p.abono_total || 0), 0);
                }

                const saldoConMoraCalc = parseFloat(creditoAct.total_pagar || 0) + parseFloat(creditoAct.monto_mora || 0);
                const nuevoSaldoBD = Math.max(0, redondearMonedaPago(saldoConMoraCalc - pagadoTotalActualizado));
                nuevoSaldoRealCalculado = nuevoSaldoBD;

                await db.from('creditos').update({ saldo_pendiente: nuevoSaldoBD }).eq('id', creditoAct.id);

                if (creditoSeleccionadoCobro) {
                    creditoSeleccionadoCobro.saldoNeto = nuevoSaldoBD;
                    creditoSeleccionadoCobro.saldo_pendiente = nuevoSaldoBD;
                }

                const totalPagadoAntes = pagadoTotalActualizado + oldMonto;

                let freq = (creditoAct.frecuencia_pago || '').toUpperCase();
                let valorDeUnaCuota = parseFloat(creditoAct.valor_cuota) || 1;

                if (creditoAct.estado === 'congelado') {
                    const acuerdo = (creditoAct.acuerdo_pago || '').toLowerCase();
                    if (acuerdo.includes('mensual')) freq = 'MENSUAL';
                    else if (acuerdo.includes('quincenal')) freq = 'QUINCENAL';
                    else if (acuerdo.includes('semanal')) freq = 'SEMANAL';
                    else if (acuerdo.includes('diario')) freq = 'DIARIO';

                    const matchMonto = acuerdo.match(/\d+(\.\d+)?/);
                    if (matchMonto && parseFloat(matchMonto[0]) > 0) {
                        valorDeUnaCuota = parseFloat(matchMonto[0]);
                    }
                }

                const cuotasAntes = Math.floor(totalPagadoAntes / valorDeUnaCuota);
                const cuotasDespues = Math.floor(pagadoTotalActualizado / valorDeUnaCuota);
                const diferenciaCuotas = cuotasDespues - cuotasAntes;

                if (diferenciaCuotas !== 0 && creditoAct.fecha_vencimiento_actual) {
                    let fechaObj = new Date(creditoAct.fecha_vencimiento_actual + 'T12:00:00');

                    if (freq.includes('SEMANAL')) {
                        fechaObj.setDate(fechaObj.getDate() + (7 * diferenciaCuotas));
                    } else if (freq.includes('QUINCENAL')) {
                        fechaObj.setDate(fechaObj.getDate() + (15 * diferenciaCuotas));
                    } else if (freq.includes('MENSUAL')) {
                        fechaObj.setMonth(fechaObj.getMonth() + (1 * diferenciaCuotas));
                    } else if (freq.includes('DIARIO')) {
                        fechaObj.setDate(fechaObj.getDate() + (1 * diferenciaCuotas));
                    }

                    const nuevaFechaCalculada = fechaObj.toISOString().split('T')[0];

                    await db
                        .from('creditos')
                        .update({ fecha_vencimiento_actual: nuevaFechaCalculada })
                        .eq('id', creditoAct.id);

                    if (creditoSeleccionadoCobro) creditoSeleccionadoCobro.fecha_vencimiento_actual = nuevaFechaCalculada;
                }
            } catch (errorFecha) {
                console.error('Error al recalcular la fecha en eliminación:', errorFecha);
            }
        }

        if (canalElegido !== 'ninguno' && creditoAct) {
            const cli = creditoSeleccionadoCobro.clientes || {};
            let numeroCliente = cli.whatsapp;

            if (!numeroCliente) {
                const { data: infoDB } = await db.from('clientes').select('whatsapp').eq('id', creditoAct.cliente_id).single();
                if (infoDB && infoDB.whatsapp) numeroCliente = infoDB.whatsapp;
            }

            const nombre = `${cli.nombres || ''} ${cli.apellidos || ''}`.trim().toUpperCase();
            const iN = (cli.nombres || '').trim().charAt(0);
            const iA = (cli.apellidos || '').trim().charAt(0);
            const u4 = (cli.cedula || '').trim().slice(-4);
            const refFinal = `${iN}${iA}-${u4}`.toUpperCase();

            const fechaHoraTxt = formatearFechaPagoAlpha(new Date(), ' | ', false);

            const montoReversado = parseFloat(abonoABorrar.abono_total || 0);
            const nuevoSaldoFinal = (nuevoSaldoRealCalculado !== null && !isNaN(nuevoSaldoRealCalculado))
                ? nuevoSaldoRealCalculado
                : Math.max(0, redondearMonedaPago(
                    (parseFloat(creditoAct.total_pagar || 0) + parseFloat(creditoAct.monto_mora || 0)) -
                    (abonosClienteActual || []).filter(a => a.id != idNum).reduce((acc, p) => acc + parseFloat(p.abono_total || 0), 0)
                ));

            const cuotasTotales = parseInt(creditoAct.num_cuotas) || 1;
            let cuotasPendientes = Math.ceil(nuevoSaldoFinal / (parseFloat(creditoAct.valor_cuota) || 1));
            if (cuotasPendientes > cuotasTotales) cuotasPendientes = cuotasTotales;
            if (cuotasPendientes < 0) cuotasPendientes = 0;

            const metodoMayus = abonoABorrar.forma_pago ? abonoABorrar.forma_pago.toUpperCase() : 'EFECTIVO';
            const tieneBanco = abonoABorrar.forma_pago && abonoABorrar.forma_pago.toLowerCase() === 'transferencia' && abonoABorrar.detalles_banco;

            let infoMetodoSMS = `💳 Método: ${metodoMayus}`;
            let infoMetodoWA = `💳 *Método:* ${metodoMayus}`;
            if (tieneBanco) {
                infoMetodoSMS += `\n🏦 Banco: ${abonoABorrar.detalles_banco}`;
                infoMetodoWA += `\n🏦 *Banco:* ${abonoABorrar.detalles_banco}`;
            }

            const msjAnulacionSMS = `=== SISTEMA ALPHA (Anulación Oficial) ===\n${fechaHoraTxt}\n\n🆔 Ref: ${refFinal} | ${creText}\n👤 Cliente: ${nombre}\n\nPor transparencia y control de auditoría, te notificamos que el siguiente abono ha sido ELIMINADO del sistema por una corrección interna.\n\n❌ Pago Anulado: #${abonoABorrar.numero_pago}\n💰 Monto Reversado: $${montoReversado.toFixed(2)}\n📈 Saldo Restablecido: $${nuevoSaldoFinal.toFixed(2)}\n🔢 Cuotas Pendientes: ${cuotasPendientes}/${cuotasTotales}\n${infoMetodoSMS}\n👑 Autorizado: GERENCIA (Administración)\n\nTu cuenta está protegida. Conserva este msj.\n🚫 NO RESPONDER A ESTE MENSAJE.`;

            const msjAnulacionWA = `🏛️ *SISTEMA ALPHA — ANULACIÓN OFICIAL*\n📅 _${fechaHoraTxt}_\n━━━━━━━━━━━━━━━━━━━━\n🆔 *Ref:* \`${refFinal} | ${creText}\`\n👤 *Cliente:* ${nombre}\n\n🚫 *COMPROBANTE DE ANULACIÓN DE PAGO*\nPor transparencia y control de auditoría, le notificamos que el siguiente abono ha sido *ELIMINADO* del sistema tras una corrección interna:\n\n❌ *Pago Anulado:* #${abonoABorrar.numero_pago}\n💸 *Monto Reversado:* ~$${montoReversado.toFixed(2)}~\n📈 *Saldo Restablecido:* *$${nuevoSaldoFinal.toFixed(2)}*\n🔢 *Cuotas Pendientes:* ${cuotasPendientes} de ${cuotasTotales}\n${infoMetodoWA}\n👑 *Autorizado por:* GERENCIA (Administración)\n━━━━━━━━━━━━━━━━━━━━\n🛡️ _Su cuenta está protegida y su saldo fue restablecido automáticamente._\n📌 Conserve este comprobante para su respaldo.\n\n🚫 _Mensaje automático — Por favor no responder._`;

            await window.enviarComunicacionAlpha({
                canal: canalElegido,
                telefono: numeroCliente,
                nombreCliente: nombre,
                mensajeSMS: msjAnulacionSMS,
                mensajeWA: msjAnulacionWA,
                copiaGerenteSMS: true,
                etiquetaCopiaGerente: '[COPIA ANULACIÓN ABONO - GERENCIA]'
            });
        }

        if (creditoSeleccionadoCobro.estado === 'finalizado') {
            await db.from('creditos').update({ estado: 'activo' }).eq('id', creditoSeleccionadoCobro.id);
        }

        alert('✅ Abono borrado y FECHAS recalculadas. Respaldado en la bóveda de eliminados.');

        if (creditoSeleccionadoCobro) {
            await cargarEstadoCuentaCredito(creditoSeleccionadoCobro.id);
        }

        if (typeof inicializarModuloCapital === 'function') {
            await inicializarModuloCapital();
        }

    } catch (error) {
        alert('❌ Error al procesar la anulación: ' + error.message);
    }
}

// -------------------------------------------------------------------------
// 📩 3. REENVIAR RECIBO DE ABONO (IMAGEN EN WHATSAPP + SMS + FIRMA)
// -------------------------------------------------------------------------
async function reenviarReciboAbono(idAbono) {
    const abono = abonosClienteActual.find(a => a.id == idAbono);
    if (!abono) {
        alert('⚠️ Error: No se encontró la información de este abono en el sistema.');
        return;
    }

    const firma = obtenerFirmaCobroPagosAlpha();
    if (firma.esCobrador && String(creditoSeleccionadoCobro?.cobrador_id) !== String(firma.cobradorId)) {
        alert('🔒 No tienes permiso para reenviar recibos fuera de tu ruta.');
        return;
    }

    const numPago = abono.numero_pago || '?';
    const cli = creditoSeleccionadoCobro.clientes || {};
    const nombre = `${cli.nombres || ''} ${cli.apellidos || ''}`.trim().toUpperCase();

    const canalElegido = typeof window.elegirCanalComunicacionAlpha === 'function'
        ? await window.elegirCanalComunicacionAlpha({
            titulo: `Reenviar comprobante — Pago #${numPago}`,
            subtitulo: `👤 ${nombre} • $${parseFloat(abono.abono_total || 0).toFixed(2)}`,
            conImagen: true
        })
        : 'ninguno';

    if (canalElegido === 'ninguno') return;

    const cobrarCosto = confirm(`¿Deseas incluir el recargo por reenvío del Pago #${numPago}?\n\n• Presione [ACEPTAR] si le va a cobrar los 0.50 ctv al cliente.\n• Presione [CANCELAR] si prefiere enviarlo totalmente GRATIS (Ayuda Social).`);

    const encabezadoSMS = cobrarCosto
        ? `=== SISTEMA ALPHA (Copia)(VAL 0.50 ctv) ===`
        : `=== SISTEMA ALPHA (Copia) ===`;

    try {
        const db = getDbPagos();
        let numeroCliente = cli.whatsapp;

        if (!numeroCliente) {
            const idBuscado = creditoSeleccionadoCobro.cliente_id || cli.id;
            if (idBuscado) {
                const { data: infoClienteDB } = await db
                    .from('clientes')
                    .select('whatsapp')
                    .eq('id', idBuscado)
                    .single();

                if (infoClienteDB && infoClienteDB.whatsapp) {
                    numeroCliente = infoClienteDB.whatsapp;
                }
            }
        }

        if (!numeroCliente) {
            alert("⚠️ No se pudo enviar: El cliente no tiene un número registrado en la columna 'whatsapp'.");
            return;
        }

        const iN = (cli.nombres || '').trim().charAt(0);
        const iA = (cli.apellidos || '').trim().charAt(0);
        const u4 = (cli.cedula || '').trim().slice(-4);
        const refFinal = `${iN}${iA}-${u4}`.toUpperCase();

        let creText = 'CRE # ?';
        const lblRef = document.getElementById('lbl-recaudacion-ref');
        if (lblRef && lblRef.innerText) {
            const match = lblRef.innerText.match(/CRE\s*#[^|]+/);
            if (match) {
                const textoCrudo = match[0].trim();
                const matchLetra = textoCrudo.match(/\[(.*?)\]/);
                creText = (matchLetra && matchLetra[1]) ? `CRE #${matchLetra[1]}` : textoCrudo;
            }
        }

        const fPago = new Date(abono.fecha_pago);
        const fechaHoraSMS = formatearFechaPagoAlpha(abono.fecha_pago, ' | ', false);

        const pagosHastaAqui = abonosClienteActual.filter(a => new Date(a.fecha_pago) <= fPago);
        const totalPagadoHastaAqui = pagosHastaAqui.reduce((sum, a) => sum + parseFloat(a.abono_total || 0), 0);

        const totalPagarBase = parseFloat(creditoSeleccionadoCobro.total_pagar || 0);
        const moraAplicada = parseFloat(creditoSeleccionadoCobro.monto_mora || 0);
        const saldoEnEseMomento = Math.max(0, redondearMonedaPago((totalPagarBase + moraAplicada) - totalPagadoHastaAqui));

        const cuotasTotales = parseInt(creditoSeleccionadoCobro.num_cuotas) || 1;
        const valorDeCuota = parseFloat(creditoSeleccionadoCobro.valor_cuota) || 1;
        let cuotasPendientes = Math.ceil(saldoEnEseMomento / valorDeCuota);
        if (cuotasPendientes > cuotasTotales) cuotasPendientes = cuotasTotales;
        if (cuotasPendientes < 0) cuotasPendientes = 0;

        const metodoPago = abono.forma_pago || 'efectivo';
        const esTransferencia = metodoPago.toLowerCase() === 'transferencia' && abono.detalles_banco;

        let infoMetodo = `💳 Método: ${metodoPago.toUpperCase()}`;
        if (esTransferencia) {
            infoMetodo += `\n🏦 Banco: ${abono.detalles_banco}`;
        }

        const msjAbonoSMS = `${encabezadoSMS}\n${fechaHoraSMS}\n\n🆔 Ref: ${refFinal} | ${creText}\n👤 Cliente: ${nombre}\n\nHola, aquí tienes el respaldo de tu abono.\n\n✅ Pago: #${numPago}\n💰 Monto: $${parseFloat(abono.abono_total).toFixed(2)}\n📊 Saldo: $${saldoEnEseMomento.toFixed(2)}\n🔢 N° de Cuotas: ${cuotasPendientes}/${cuotasTotales}\n${infoMetodo}\n${firma.icono} Atendido: ${firma.etiquetaFirma}\n\nConserva este msj. ¡Gracias!\n🚫 POR FAVOR, NO RESPONDER A ESTE MENSAJE.`;

        let imgBase64 = null;
        let pieFotoWA = '';

        if (canalElegido === 'whatsapp' || canalElegido === 'ambos') {
            imgBase64 = generarImagenComprobanteAlpha({
                numeroPago: numPago,
                refFinal,
                creText,
                fechaHora: fechaHoraSMS,
                cliente: nombre,
                monto: parseFloat(abono.abono_total),
                saldo: saldoEnEseMomento,
                cuotasPendientes,
                cuotasTotales,
                metodo: metodoPago,
                detallesBanco: esTransferencia ? abono.detalles_banco : '',
                esCancelacionTotal: saldoEnEseMomento <= 0,
                firmaEmisor: firma.etiquetaFirma
            });

            const lineaCostoWA = cobrarCosto
                ? `💰 *Recargo por reenvío:* $0.50`
                : `🎁 *Envío de cortesía:* Sin costo`;
            const lineaBancoWA = esTransferencia
                ? `\n🏦 *Banco / Comprobante:* ${abono.detalles_banco}`
                : '';

            pieFotoWA = `📄 *SISTEMA ALPHA — COPIA DE COMPROBANTE*\n━━━━━━━━━━━━━━━━━━━━\nHola *${cli.nombres || nombre}*, aquí tiene el respaldo oficial de su *Pago #${numPago}*.\n\n${lineaCostoWA}${lineaBancoWA}\n${firma.icono} *Atendido por:* ${firma.etiquetaFirma}\n━━━━━━━━━━━━━━━━━━━━\n📌 _Conserve esta imagen para su control._\n🚫 _Mensaje automático — Por favor no responder._`;
        }

        const estadoCobro = cobrarCosto ? 'COBRADO $0.50' : 'GRATIS';
        await window.enviarComunicacionAlpha({
            canal: canalElegido,
            telefono: numeroCliente,
            nombreCliente: nombre,
            mensajeSMS: msjAbonoSMS,
            mensajeWA: pieFotoWA,
            imagenBase64: imgBase64,
            copiaGerenteSMS: true,
            etiquetaCopiaGerente: `[AVISO REENVÍO ABONO ${estadoCobro} - ${firma.etiquetaCopia}]`
        });

    } catch (err) {
        alert('Error al procesar el reenvío de abono: ' + err.message);
    }
}

// =========================================================================
// ⚡ SIMULADOR DE ENRUTAMIENTO EN VIVO (REGLA DE ORO ALPHA PURA)
// =========================================================================
function simularEnrutamientoFlujo(valor) {
    const monto = parseFloat(valor);
    if (isNaN(monto) || monto <= 0 || !creditoSeleccionadoCobro) return;

    const moraExtra = parseFloat(creditoSeleccionadoCobro.monto_mora) || 0;
    const interesFaltantePorAsegurar = redondearMonedaPago((interesTotalPactado + moraExtra) - interesYaPagado);

    let destinoInteres = 0;
    let destinoCapital = 0;

    if (interesFaltantePorAsegurar > 0) {
        if (monto <= interesFaltantePorAsegurar) {
            destinoInteres = monto;
            destinoCapital = 0;
            document.getElementById('sim-leyenda-fase').innerHTML = `👑 FASE 1: Asegurando Utilidades ($${(interesFaltantePorAsegurar - monto).toFixed(2)} restantes)`;
            document.getElementById('sim-leyenda-fase').style.color = '#ca8a04';
        } else {
            destinoInteres = interesFaltantePorAsegurar;
            destinoCapital = monto - interesFaltantePorAsegurar;
            document.getElementById('sim-leyenda-fase').innerHTML = `🚀 FRONTERA CRUZADA! Excedente ($${destinoCapital.toFixed(2)}) repone Capital.`;
            document.getElementById('sim-leyenda-fase').style.color = '#0284c7';
        }
    } else {
        destinoInteres = 0;
        destinoCapital = monto;
        document.getElementById('sim-leyenda-fase').innerText = '🛡️ FASE 2: Interés blindado. Todo repone tu Capital.';
        document.getElementById('sim-leyenda-fase').style.color = '#10b981';
    }

    document.getElementById('sim-boveda-interes').innerText = `$${destinoInteres.toFixed(2)}`;
    document.getElementById('sim-boveda-capital').innerText = `$${destinoCapital.toFixed(2)}`;
}

// =========================================================================
// 🔄 UI: INTERRUPTOR DE EFECTIVO / TRANSFERENCIA
// =========================================================================
function cambiarMetodoPago(metodo) {
    const btnEfectivo = document.getElementById('btn-metodo-efectivo');
    const btnTransf = document.getElementById('btn-metodo-transf');
    const cajaDetalles = document.getElementById('caja-detalles-transferencia');
    const inputMetodo = document.getElementById('metodo-pago-seleccionado');

    if (metodo === 'efectivo') {
        btnEfectivo.style.background = '#4f46e5'; btnEfectivo.style.color = 'white';
        btnTransf.style.background = '#f1f5f9'; btnTransf.style.color = '#64748b';
        cajaDetalles.style.display = 'none'; inputMetodo.value = 'efectivo';
    } else {
        btnTransf.style.background = '#4f46e5'; btnTransf.style.color = 'white';
        btnEfectivo.style.background = '#f1f5f9'; btnEfectivo.style.color = '#64748b';
        cajaDetalles.style.display = 'block'; inputMetodo.value = 'transferencia';
    }
}

// =========================================================================
// 🚀 INYECCIÓN OFICIAL DE COBRO (GERENTE + COBRADOR AISLADO CON DOBLE BÓVEDA)
// =========================================================================
async function procesarCobroOficial() {
    if (procesandoCobroAlpha) return;

    if (!window.sesionAlpha) {
        alert('🔒 Debe iniciar sesión para registrar pagos.');
        return;
    }

    const montoInput = redondearMonedaPago(document.getElementById('monto-cobro-input').value);
    const metodoPago = document.getElementById('metodo-pago-seleccionado').value;
    const detallesBanco = document.getElementById('input-detalles-banco').value.trim();

    if (isNaN(montoInput) || montoInput <= 0 || !creditoSeleccionadoCobro) {
        alert('⚠️ Por favor introduce un monto de abono válido.');
        return;
    }

    const esCobrador = esCobradorPagosAlpha();
    const firma = obtenerFirmaCobroPagosAlpha();

    // 🔒 CANDADO DE GAVETA ANTES DE TOCAR BASE DE DATOS
    if (esCobrador && String(creditoSeleccionadoCobro.cobrador_id) !== String(firma.cobradorId)) {
        alert('🔒 Operación bloqueada: este crédito no pertenece a tu ruta asignada.');
        return;
    }
    if (!esCobrador && creditoSeleccionadoCobro.cobrador_id !== null) {
        alert('⚠️ Este crédito pertenece a la ruta de un cobrador. Si desea cobrarlo desde Gerencia, traspase primero la cartera.');
        return;
    }

    if (metodoPago === 'transferencia' && detallesBanco === '') {
        alert('⚠️ Seleccionaste Transferencia. Por favor ingresa los datos del banco o comprobante.');
        return;
    }

    const moraExtra = parseFloat(creditoSeleccionadoCobro.monto_mora) || 0;
    const saldoRealTotal = (typeof creditoSeleccionadoCobro.saldoTotalConMora === 'number' && !isNaN(creditoSeleccionadoCobro.saldoTotalConMora))
        ? creditoSeleccionadoCobro.saldoTotalConMora
        : Math.max(0, redondearMonedaPago(parseFloat(creditoSeleccionadoCobro.saldoNeto || 0) + moraExtra));

    if (montoInput > saldoRealTotal) {
        alert(`⚠️ Alerta: El abono no puede ser mayor al saldo pendiente actual ($${saldoRealTotal.toFixed(2)}).`);
        return;
    }

    const confirmar = confirm(`¿Estás seguro de registrar un cobro de $${montoInput.toFixed(2)} en ${metodoPago.toUpperCase()}?`);
    if (!confirmar) return;

    const cliModal = creditoSeleccionadoCobro.clientes || {};
    const nombreModal = `${cliModal.nombres || ''} ${cliModal.apellidos || ''}`.trim().toUpperCase();
    const canalElegido = typeof window.elegirCanalComunicacionAlpha === 'function'
        ? await window.elegirCanalComunicacionAlpha({
            titulo: '¿Cómo deseas enviar el comprobante?',
            subtitulo: `👤 ${nombreModal} • Abono $${montoInput.toFixed(2)}`,
            conImagen: true
        })
        : 'ninguno';
    const enviarWhatsApp = (canalElegido === 'whatsapp' || canalElegido === 'ambos');
    const enviarSMS = (canalElegido === 'sms' || canalElegido === 'ambos');

    procesandoCobroAlpha = true;
    const db = getDbPagos();

    try {
        // Lectura fresca desde Supabase para cálculo exacto de saldo, mora e interés
        const [resCredFresco, resPagosPrevios] = await Promise.all([
            db.from('creditos')
                .select('total_pagar, monto_capital, monto_mora, num_cuotas, valor_cuota')
                .eq('id', creditoSeleccionadoCobro.id)
                .single(),
            db.from('historial_pagos')
                .select('abono_total, monto_interes')
                .eq('id_credito', creditoSeleccionadoCobro.id)
        ]);

        const credFresco = resCredFresco.data || creditoSeleccionadoCobro;
        const pagosPrevios = resPagosPrevios.data || [];

        let totalAbonadoPrevio = 0;
        let interesYaPagadoReal = 0;
        pagosPrevios.forEach(p => {
            totalAbonadoPrevio += parseFloat(p.abono_total || 0);
            interesYaPagadoReal += parseFloat(p.monto_interes || 0);
        });
        const numeroNuevoPago = pagosPrevios.length + 1;

        const totalPagarReal = parseFloat(credFresco.total_pagar || 0);
        const montoCapitalReal = parseFloat(credFresco.monto_capital || 0);
        const moraRealBD = parseFloat(credFresco.monto_mora || 0);
        const saldoAntesDelPago = Math.max(0, redondearMonedaPago((totalPagarReal + moraRealBD) - totalAbonadoPrevio));

        if (montoInput > saldoAntesDelPago) {
            alert(`⚠️ Alerta: El abono ($${montoInput.toFixed(2)}) supera el saldo pendiente real actualizado ($${saldoAntesDelPago.toFixed(2)}).`);
            return;
        }

        // 🔥 REGLA DE ORO ALPHA: Primero asegura Interés + Mora, excedente va a Capital
        const interesPactadoReal = redondearMonedaPago(totalPagarReal - montoCapitalReal);
        const interesFaltantePorAsegurar = redondearMonedaPago((interesPactadoReal + moraRealBD) - interesYaPagadoReal);
        let finalInteres = 0;
        let finalCapital = 0;

        if (interesFaltantePorAsegurar > 0) {
            if (montoInput <= interesFaltantePorAsegurar) {
                finalInteres = montoInput;
            } else {
                finalInteres = interesFaltantePorAsegurar;
                finalCapital = redondearMonedaPago(montoInput - interesFaltantePorAsegurar);
            }
        } else {
            finalCapital = montoInput;
        }

        // 1. REGISTRAR EL PAGO EN historial_pagos (CON cobrador_id)
        const { data: pagoInsertado, error: errorHistorial } = await db
            .from('historial_pagos')
            .insert([{
                id_credito: creditoSeleccionadoCobro.id,
                cobrador_id: esCobrador ? firma.cobradorId : null,
                abono_total: montoInput,
                monto_interes: finalInteres,
                monto_capital: finalCapital,
                forma_pago: metodoPago,
                detalles_banco: detallesBanco,
                fecha_pago: new Date().toISOString(),
                numero_pago: numeroNuevoPago
            }])
            .select('id')
            .single();

        if (errorHistorial) throw errorHistorial;

        const cli = creditoSeleccionadoCobro.clientes || {};
        const nombreCliente = `${cli.nombres || ''} ${cli.apellidos || ''}`.toUpperCase().trim();

        let creTextHistorial = 'CRE # ?';
        const lblRefH = document.getElementById('lbl-recaudacion-ref');
        if (lblRefH && lblRefH.innerText) {
            const matchH = lblRefH.innerText.match(/CRE\s*#[^|]+/);
            if (matchH) {
                const textoCrudoH = matchH[0].trim();
                const matchLetraH = textoCrudoH.match(/\[.*?\]/);
                creTextHistorial = matchLetraH ? `CRE #${matchLetraH[0]}` : textoCrudoH;
            }
        }

        // =====================================================================
        // 2. ENRUTAMIENTO DE FONDOS: RUTA A (COBRADOR) vs RUTA B (GERENTE)
        // =====================================================================
        if (esCobrador) {
            // RUTA A (OPCIÓN A): EFECTIVO SUMA A LA CAJA DEL COBRADOR; TRANSFERENCIA VA DIRECTO AL BANCO DE GERENCIA
            const { data: perfilCob, error: errCob } = await db
                .from('personal')
                .select('saldo_caja, saldo_interes')
                .eq('id', firma.cobradorId)
                .single();

            if (errCob) {
                if (pagoInsertado?.id) await db.from('historial_pagos').delete().eq('id', pagoInsertado.id);
                throw errCob;
            }

            const esTransferenciaCob = metodoPago === 'transferencia';
            const saldoCajaAnt = redondearMonedaPago(perfilCob.saldo_caja);
            const saldoIntAnt = redondearMonedaPago(perfilCob.saldo_interes);

            const saldoCajaNuevo = esTransferenciaCob ? saldoCajaAnt : redondearMonedaPago(saldoCajaAnt + finalCapital);
            const saldoIntNuevo = esTransferenciaCob ? saldoIntAnt : redondearMonedaPago(saldoIntAnt + finalInteres);

            if (!esTransferenciaCob) {
                const { error: errUpdCob } = await db
                    .from('personal')
                    .update({
                        saldo_caja: saldoCajaNuevo,
                        saldo_interes: saldoIntNuevo
                    })
                    .eq('id', firma.cobradorId);

                if (errUpdCob) {
                    if (pagoInsertado?.id) await db.from('historial_pagos').delete().eq('id', pagoInsertado.id);
                    throw errUpdCob;
                }
            }

            const metodoUpper = esTransferenciaCob ? 'TRANSFERENCIA' : 'EFECTIVO';
            const sufijoBanco = (esTransferenciaCob && detallesBanco) ? ` (${detallesBanco})` : '';
            const notaDestino = esTransferenciaCob ? ' [DIRECTO A BANCO GERENCIA — NO SUMA CAJA]' : '';
            const movimientosCaja = [];

            if (finalInteres > 0) {
                movimientosCaja.push({
                    cobrador_id: firma.cobradorId,
                    boveda: 'INTERES',
                    naturaleza: 'INGRESO',
                    tipo: esTransferenciaCob ? 'TRANSF_GERENCIA_INTERES' : 'COBRO_INTERES',
                    metodo_pago: metodoUpper,
                    monto: finalInteres,
                    saldo_anterior: saldoIntAnt,
                    saldo_nuevo: saldoIntNuevo,
                    origen_gerencia: esTransferenciaCob ? 'BANCO GERENCIA (Transferencia Cliente)' : null,
                    referencia_id: pagoInsertado?.id || creditoSeleccionadoCobro.id,
                    concepto: `COBRO INTERÉS: Pago #${numeroNuevoPago} | ${creTextHistorial} | ${nombreCliente}${sufijoBanco}${notaDestino}`,
                    realizado_por: firma.usuarioRegistro
                });
            }

            if (finalCapital > 0) {
                movimientosCaja.push({
                    cobrador_id: firma.cobradorId,
                    boveda: 'CAPITAL',
                    naturaleza: 'INGRESO',
                    tipo: esTransferenciaCob ? 'TRANSF_GERENCIA_CAPITAL' : 'COBRO_CAPITAL',
                    metodo_pago: metodoUpper,
                    monto: finalCapital,
                    saldo_anterior: saldoCajaAnt,
                    saldo_nuevo: saldoCajaNuevo,
                    origen_gerencia: esTransferenciaCob ? 'BANCO GERENCIA (Transferencia Cliente)' : null,
                    referencia_id: pagoInsertado?.id || creditoSeleccionadoCobro.id,
                    concepto: `RECUPERACIÓN CAPITAL: Pago #${numeroNuevoPago} | ${creTextHistorial} | ${nombreCliente}${sufijoBanco}${notaDestino}`,
                    realizado_por: firma.usuarioRegistro
                });
            }

            if (movimientosCaja.length > 0) {
                const { error: errMovCob } = await db
                    .from('historial_caja_cobradores')
                    .insert(movimientosCaja);

                if (errMovCob) {
                    if (!esTransferenciaCob) {
                        await db.from('personal').update({ saldo_caja: saldoCajaAnt, saldo_interes: saldoIntAnt }).eq('id', firma.cobradorId);
                    }
                    if (pagoInsertado?.id) await db.from('historial_pagos').delete().eq('id', pagoInsertado.id);
                    throw errMovCob;
                }
            }

        } else {
            // RUTA B: GERENTE — FLUJO ORIGINAL 100% INTACTO SOBRE cajas_capital
            if (finalCapital > 0) {
                const tipoCaja = metodoPago === 'transferencia' ? 'banco' : 'efectivo';

                const { data: cajasTarget, error: errCajas } = await db
                    .from('cajas_capital')
                    .select('id, saldo_actual')
                    .eq('tipo', tipoCaja)
                    .order('id', { ascending: true })
                    .limit(1);

                if (!errCajas && cajasTarget && cajasTarget.length > 0) {
                    const cajaId = cajasTarget[0].id;
                    const saldoActualCaja = parseFloat(cajasTarget[0].saldo_actual || 0);
                    const nuevoSaldoCaja = redondearMonedaPago(saldoActualCaja + finalCapital);

                    await db
                        .from('cajas_capital')
                        .update({ saldo_actual: nuevoSaldoCaja })
                        .eq('id', cajaId);

                    await db
                        .from('historial_capital')
                        .insert([{
                            caja_id: cajaId,
                            monto: finalCapital,
                            concepto: `RECUPERACIÓN: Abono #${numeroNuevoPago} | ${creTextHistorial} | ${nombreCliente}`
                        }]);
                } else {
                    console.warn(`⚠️ No se encontró una caja tipo '${tipoCaja}' para retornar el capital.`);
                }
            }
        }

        // =================================================================
        // 🧮 CÁLCULO DE SALDO RESIDUAL REAL (TOTAL + MORA - TODOS LOS ABONOS)
        // =================================================================
        const nuevoSaldo = Math.max(0, redondearMonedaPago((totalPagarReal + moraRealBD) - (totalAbonadoPrevio + montoInput)));
        const esCancelacionTotal = nuevoSaldo <= 0;
        creditoSeleccionadoCobro.saldoTotalConMora = nuevoSaldo;

        if (esCancelacionTotal) {
            await db
                .from('creditos')
                .update({ estado: 'finalizado', acuerdo_pago: '', saldo_pendiente: 0 })
                .eq('id', creditoSeleccionadoCobro.id);
        } else {
            await db
                .from('creditos')
                .update({ saldo_pendiente: nuevoSaldo })
                .eq('id', creditoSeleccionadoCobro.id);
        }

        // =================================================================
        // 🔥 EXTRACCIÓN DIRECTA DEL WHATSAPP
        // =================================================================
        let numeroCliente = cli.whatsapp;

        if (!numeroCliente) {
            const { data: infoClienteDB } = await db
                .from('clientes')
                .select('whatsapp')
                .eq('id', creditoSeleccionadoCobro.cliente_id)
                .single();

            if (infoClienteDB && infoClienteDB.whatsapp) {
                numeroCliente = infoClienteDB.whatsapp;
            }
        }

        // =================================================================
        // 📡 ENVÍO UNIFICADO DE COMPROBANTE (WHATSAPP IMAGEN / SMS / AMBOS)
        // =================================================================
        if (enviarSMS || enviarWhatsApp) {
            const nombre = `${cli.nombres || ''} ${cli.apellidos || ''}`.trim().toUpperCase();
            const iN = (cli.nombres || '').trim().charAt(0);
            const iA = (cli.apellidos || '').trim().charAt(0);
            const u4 = (cli.cedula || '').trim().slice(-4);
            const refFinal = `${iN}${iA}-${u4}`.toUpperCase();

            let creText = 'CRE # ?';
            const lblRef = document.getElementById('lbl-recaudacion-ref');
            if (lblRef && lblRef.innerText) {
                const match = lblRef.innerText.match(/CRE\s*#[^|]+/);
                if (match) {
                    const textoCrudo = match[0].trim();
                    const matchLetra = textoCrudo.match(/\[.*?\]/);
                    creText = matchLetra ? `CRE #${matchLetra[0]}` : textoCrudo;
                }
            }

            const fechaHoraComprobante = formatearFechaPagoAlpha(new Date(), ' | ', false);

            const cuotasTotales = parseInt(credFresco.num_cuotas || creditoSeleccionadoCobro.num_cuotas) || 1;
            const valorDeCuota = parseFloat(credFresco.valor_cuota || creditoSeleccionadoCobro.valor_cuota) || 1;
            let cuotasPendientes = Math.ceil(nuevoSaldo / valorDeCuota);
            if (cuotasPendientes > cuotasTotales) cuotasPendientes = cuotasTotales;
            if (cuotasPendientes < 0) cuotasPendientes = 0;

            let infoMetodo = `💳 Método: ${metodoPago.toUpperCase()}`;
            if (metodoPago === 'transferencia' && detallesBanco !== '') {
                infoMetodo += `\n🏦 Banco: ${detallesBanco}`;
            }

            const msjSalida = esCancelacionTotal
                ? `=== SISTEMA ALPHA ===\n${fechaHoraComprobante}\n\n🆔 Ref: ${refFinal} | ${creText}\n👤 Cliente: ${nombre}\n\n🎉 ¡CONTRATO CANCELADO AL 100%! 🎉\n\nTe notificamos de manera oficial que tu crédito ha sido liquidado exitosamente en nuestra base de datos.\n\n✅ Pago de Cierre: #${numeroNuevoPago}\n💰 Monto Recibido: $${montoInput.toFixed(2)}\n📉 Saldo Pendiente: $0.00\n${infoMetodo}\n${firma.icono} Atendido: ${firma.etiquetaFirma}\n📊 Récord Crediticio: EXCELENTE / IMPECABLE\n\nQueremos agradecer enormemente tu compromiso y puntualidad. ¡Tienes las puertas totalmente abiertas para tu siguiente solicitud cuando la requieras! 🚀\n\n🚫 POR FAVOR, NO RESPONDER A ESTE MENSAJE.`
                : `=== SISTEMA ALPHA ===\n${fechaHoraComprobante}\n\n🆔 Ref: ${refFinal} | ${creText}\n👤 Cliente: ${nombre}\n\nHola, aquí tienes el respaldo de tu abono.\n\n✅ Pago: #${numeroNuevoPago}\n💰 Monto: $${montoInput.toFixed(2)}\n📉 Saldo: $${nuevoSaldo.toFixed(2)}\n🔢 Cuotas: ${cuotasPendientes}/${cuotasTotales}\n${infoMetodo}\n${firma.icono} Atendido: ${firma.etiquetaFirma}\n\nConserva este msj. ¡Gracias!\n🚫 POR FAVOR, NO RESPONDER A ESTE MENSAJE.`;

            let imgBase64 = null;
            let pieFoto = '';

            if (enviarWhatsApp) {
                imgBase64 = generarImagenComprobanteAlpha({
                    numeroPago: numeroNuevoPago,
                    refFinal,
                    creText,
                    fechaHora: fechaHoraComprobante,
                    cliente: nombre,
                    monto: montoInput,
                    saldo: nuevoSaldo,
                    cuotasPendientes,
                    cuotasTotales,
                    metodo: metodoPago,
                    detallesBanco: metodoPago === 'transferencia' ? detallesBanco : '',
                    esCancelacionTotal,
                    firmaEmisor: firma.etiquetaFirma
                });

                const infoBancoWA = (metodoPago.toLowerCase() === 'transferencia' && detallesBanco)
                    ? `\n🏦 Banco / Comprobante: ${detallesBanco}`
                    : '';

                pieFoto = esCancelacionTotal
                    ? `🎉 ¡Felicidades ${cli.nombres}! Tu crédito ha sido cancelado al 100%.${infoBancoWA}\n${firma.icono} Atendido por: ${firma.etiquetaFirma}`
                    : `✅ Hola ${cli.nombres}, aquí tienes el comprobante de tu Pago #${numeroNuevoPago}.${infoBancoWA}\n${firma.icono} Atendido por: ${firma.etiquetaFirma}`;
            }

            await window.enviarComunicacionAlpha({
                canal: canalElegido,
                telefono: numeroCliente,
                nombreCliente: nombre,
                mensajeSMS: msjSalida,
                mensajeWA: pieFoto,
                imagenBase64: imgBase64,
                copiaGerenteSMS: true,
                etiquetaCopiaGerente: esCancelacionTotal
                    ? `[COPIA LIQUIDACIÓN - ${firma.etiquetaCopia}]`
                    : `[COPIA NUEVO ABONO - ${firma.etiquetaCopia}]`
            });
        }

        // =================================================================
        // 🔥 TICKET DIGITAL DINÁMICO
        // =================================================================
        const ticketDiv = document.createElement('div');

        ticketDiv.style.cssText = esCancelacionTotal
            ? 'position:fixed; top:12%; left:50%; transform:translateX(-50%); width:90%; max-width:460px; background:white; padding:28px; border-radius:15px; box-shadow:0 10px 25px rgba(0,0,0,0.3); z-index:9999; border:3px solid #8b5cf6; text-align:center;'
            : 'position:fixed; top:12%; left:50%; transform:translateX(-50%); width:90%; max-width:460px; background:white; padding:28px; border-radius:15px; box-shadow:0 10px 25px rgba(0,0,0,0.3); z-index:9999; border:2px solid #10b981; text-align:center;';

        const fechaHoraExacta = formatearFechaPagoAlpha(new Date(), ' ', false);

        let btnWhatsApp = '';
        if (numeroCliente) {
            let numeroWA = numeroCliente.toString().trim();
            if (numeroWA.startsWith('0')) numeroWA = numeroWA.substring(1);

            const extraBanco = (metodoPago.toLowerCase() === 'transferencia' && detallesBanco) ? ` (${detallesBanco})` : '';
            const msjWP = esCancelacionTotal
                ? `¡Felicidades ${cli.nombres}! Confirmamos tu pago final de $${montoInput.toFixed(2)}${extraBanco}. Tu crédito ha sido CANCELADO AL 100% con récord impecable. Atendido por: ${firma.etiquetaFirma}. ¡Gracias por tu puntualidad! 🚀`
                : `Hola ${cli.nombres}, confirmamos tu PAGO #${numeroNuevoPago} de $${montoInput.toFixed(2)}${extraBanco}. Atendido por: ${firma.etiquetaFirma}. ¡Gracias por tu puntualidad!`;

            const url = `https://wa.me/593${numeroWA}?text=${encodeURIComponent(msjWP)}`;
            btnWhatsApp = `<a href="${url}" target="_blank" style="padding:10px 20px; background:#25d366; color:white; text-decoration:none; border-radius:6px; font-weight:bold;">Enviar WhatsApp 📲</a>`;
        }

        const cabeceraTicket = esCancelacionTotal
            ? `<h2 style="color:#8b5cf6; margin-bottom:5px;">🏆 ¡CRÉDITO LIQUIDADO! 🏆</h2>
               <p style="font-size:14px; color:#6d28d9; font-weight:900; margin:0 0 10px 0;">Felicite al cliente por su récord impecable</p>`
            : `<h2 style="color:#10b981; margin-bottom:5px;">✅ ¡Cobro Exitoso!</h2>`;

        ticketDiv.innerHTML = `
            ${cabeceraTicket}
            <p style="font-size:18px; font-weight:bold; color:#0f172a; margin:5px 0;">Pago #${numeroNuevoPago} ${esCancelacionTotal ? '(CIERRE)' : ''}</p>
            <p style="font-size:13px; color:#475569; margin-bottom:15px;">📅 ${fechaHoraExacta}</p>
            <div style="text-align:left; font-family:monospace; background:#f8fafc; padding:15px; border-radius:8px;">
                <p><strong>Cliente:</strong> ${cli.nombres} ${cli.apellidos}</p>
                <p><strong>Total Abono:</strong> $${montoInput.toFixed(2)}</p>
                <hr style="border: 1px dashed #cbd5e1;">
                <p style="color:#ca8a04;">💼 Interés: $${finalInteres.toFixed(2)}</p>
                <p style="color:#0284c7;">🏦 Capital: $${finalCapital.toFixed(2)}</p>
                <hr style="border: 1px dashed #cbd5e1;">
                <p><strong>Método:</strong> ${metodoPago.toUpperCase()}</p>
                <p><strong>${firma.icono} Atendido:</strong> ${firma.etiquetaFirma}</p>
                ${esCancelacionTotal
                    ? `<p style="color:#166534; font-weight:900; text-align:center; margin-top:10px; font-size:14px;">🎉 SALDO PENDIENTE: $0.00 🎉</p>`
                    : `<p><strong>Saldo Restante:</strong> $${nuevoSaldo.toFixed(2)}</p>`
                }
            </div>
            <div style="margin-top:20px; display: flex; gap: 10px; justify-content: center; flex-wrap: wrap;">
                <button id="btn-cerrar-ticket" style="padding:10px 20px; background:#0f172a; color:white; border:none; border-radius:6px; cursor:pointer;">Cerrar Ticket</button>
                ${btnWhatsApp}
            </div>
        `;

        document.body.appendChild(ticketDiv);

        const idCreditoActual = creditoSeleccionadoCobro.id;
        document.getElementById('btn-cerrar-ticket').onclick = () => {
            ticketDiv.remove();
            if (window.vinoDesdeRuta) {
                window.vinoDesdeRuta = false;
                if (typeof cambiarModulo === 'function') cambiarModulo('inicio');
                window.scrollTo({ top: 0, behavior: 'smooth' });
            } else if (esCancelacionTotal) {
                window.refrescarModuloPagos();
            } else {
                cargarEstadoCuentaCredito(idCreditoActual);
            }
        };

        document.getElementById('monto-cobro-input').value = '';
        document.getElementById('input-detalles-banco').value = '';

        if (document.getElementById('select-banco')) document.getElementById('select-banco').value = '';
        if (document.getElementById('input-referencia')) document.getElementById('input-referencia').value = '';

        if (typeof cambiarMetodoPago === 'function') cambiarMetodoPago('efectivo');

        if (!esCobrador && typeof cargarDatosCapital === 'function') {
            cargarDatosCapital();
        }

        // =================================================================
        // 🚀 REPROGRAMAR LA FECHA DE COBRO (CEREBRO DE PAGOS PARCIALES)
        // =================================================================
        if (!esCancelacionTotal && creditoSeleccionadoCobro.fecha_vencimiento_actual) {
            try {
                const fVenc = new Date(creditoSeleccionadoCobro.fecha_vencimiento_actual + 'T12:00:00');
                const fHoy = new Date();

                fVenc.setHours(0, 0, 0, 0);
                fHoy.setHours(0, 0, 0, 0);

                const estaEnAlertas = fVenc.getTime() < fHoy.getTime();

                if (estaEnAlertas) {
                    console.log('🔒 Candado Alpha Activo: El cliente está en mora. La fecha de vencimiento ha sido bloqueada.');
                } else {
                    const { data: dbCredito } = await db
                        .from('creditos')
                        .select('estado, acuerdo_pago, valor_cuota, frecuencia_pago')
                        .eq('id', creditoSeleccionadoCobro.id)
                        .single();

                    let freq = (dbCredito.frecuencia_pago || '').toUpperCase();
                    let valorDeUnaCuota = parseFloat(dbCredito.valor_cuota) || 1;

                    if (dbCredito.estado === 'congelado') {
                        const acuerdo = (dbCredito.acuerdo_pago || '').toLowerCase();
                        if (acuerdo.includes('mensual')) freq = 'MENSUAL';
                        else if (acuerdo.includes('quincenal')) freq = 'QUINCENAL';
                        else if (acuerdo.includes('semanal')) freq = 'SEMANAL';
                        else if (acuerdo.includes('diario')) freq = 'DIARIO';

                        const matchMonto = acuerdo.match(/\d+(\.\d+)?/);
                        if (matchMonto && parseFloat(matchMonto[0]) > 0) {
                            valorDeUnaCuota = parseFloat(matchMonto[0]);
                        }
                    }

                    const cuotasPagadasAntes = Math.floor(totalAbonadoPrevio / valorDeUnaCuota);
                    const cuotasPagadasDespues = Math.floor((totalAbonadoPrevio + montoInput) / valorDeUnaCuota);
                    const cuotasAvanzadas = cuotasPagadasDespues - cuotasPagadasAntes;

                    if (cuotasAvanzadas >= 1) {
                        let fechaObj = new Date(creditoSeleccionadoCobro.fecha_vencimiento_actual + 'T12:00:00');

                        if (freq.includes('SEMANAL')) {
                            fechaObj.setDate(fechaObj.getDate() + (7 * cuotasAvanzadas));
                        } else if (freq.includes('QUINCENAL')) {
                            fechaObj.setDate(fechaObj.getDate() + (15 * cuotasAvanzadas));
                        } else if (freq.includes('MENSUAL')) {
                            fechaObj.setMonth(fechaObj.getMonth() + (1 * cuotasAvanzadas));
                        } else if (freq.includes('DIARIO')) {
                            fechaObj.setDate(fechaObj.getDate() + (1 * cuotasAvanzadas));
                        }

                        const nuevaFechaVenc = fechaObj.toISOString().split('T')[0];

                        await db
                            .from('creditos')
                            .update({ fecha_vencimiento_actual: nuevaFechaVenc })
                            .eq('id', creditoSeleccionadoCobro.id);

                        creditoSeleccionadoCobro.fecha_vencimiento_actual = nuevaFechaVenc;
                    }
                }
            } catch (errorFecha) {
                console.error('Error moviendo la fecha:', errorFecha);
            }
        }

    } catch (err) {
        alert('Error crítico al registrar abono: ' + err.message);
    } finally {
        procesandoCobroAlpha = false;
    }
}

// =========================================================================
// 🔄 UNIR BANCO Y REFERENCIA AUTOMÁTICAMENTE (CON SIGNO # VIP)
// =========================================================================
function unirDetallesTransferencia() {
    const banco = document.getElementById('select-banco').value;
    const ref = document.getElementById('input-referencia').value.trim();
    const inputOculto = document.getElementById('input-detalles-banco');

    if (banco && ref) {
        inputOculto.value = `${banco} #${ref}`;
    } else {
        inputOculto.value = '';
    }
}

// =========================================================================
// 📄 GENERADOR DE ESTADO DE CUENTA CORPORATIVO (PDF) BLINDADO V2
// =========================================================================
async function generarEstadoCuentaPDF() {
    if (!creditoSeleccionadoCobro || !abonosClienteActual) {
        alert('⚠️ Por favor, selecciona un cliente y un crédito primero.');
        return;
    }

    try {
        const db = getDbPagos();
        const cli = creditoSeleccionadoCobro.clientes;
        const nombreCompleto = `${cli.nombres} ${cli.apellidos}`.toUpperCase();

        let creText = 'CRE # ?';
        const lblRef = document.getElementById('lbl-recaudacion-ref');
        if (lblRef && lblRef.innerText) {
            const match = lblRef.innerText.match(/CRE\s*#[^|]+/);
            if (match) {
                const textoCrudo = match[0].trim();
                const matchLetra = textoCrudo.match(/\[.*?\]/);
                if (matchLetra) {
                    creText = `CRE #${matchLetra[0]}`;
                } else {
                    creText = textoCrudo;
                }
            }
        }

        let fechaEmisionCredito = 'Fecha no disponible';
        if (creditoSeleccionadoCobro.fecha_emision) {
            fechaEmisionCredito = formatearFechaPagoAlpha(creditoSeleccionadoCobro.fecha_emision, ' ', false);
        }

        const { jsPDF } = window.jspdf;
        const doc = new jsPDF();

        doc.setFontSize(22);
        doc.setTextColor(16, 185, 129);
        doc.text('SISTEMA ALPHA V5', 14, 20);

        doc.setFontSize(12);
        doc.setTextColor(0, 0, 0);
        doc.text('ESTADO DE CUENTA OFICIAL', 14, 28);

        doc.setFontSize(10);
        doc.setTextColor(100, 100, 100);
        const hoy = formatearFechaPagoAlpha(new Date(), ' ', false);
        doc.text(`Impreso: ${hoy}`, 14, 34);

        const panelUI = document.body.innerText;

        const tieneBannerAcuerdo = panelUI.includes('ACUERDO DE REFINANCIAMIENTO ACTIVO');
        const esRefinanciado = panelUI.includes('(Capital Refinanciado)');
        const incluyeMora = panelUI.includes('de mora)');

        let textoAcuerdo = 'Acuerdo de Refinanciamiento';
        if (tieneBannerAcuerdo) {
            const match = panelUI.match(/ACUERDO DE REFINANCIAMIENTO ACTIVO[\s\S]*?"([^"]+)"/i);
            if (match) textoAcuerdo = match[1];
        }

        doc.setDrawColor(200, 200, 200);
        doc.line(14, 38, 196, 38);

        let startYDatos = 46;

        if (tieneBannerAcuerdo) {
            doc.setFillColor(254, 240, 138);
            doc.roundedRect(14, 42, 182, 12, 2, 2, 'F');
            doc.setTextColor(161, 98, 7);
            doc.setFontSize(10);
            doc.setFont(undefined, 'bold');
            doc.text('ACUERDO DE REFINANCIAMIENTO ACTIVO', 20, 47);
            doc.setFont(undefined, 'normal');
            doc.text(`"${textoAcuerdo}"`, 20, 52);
            startYDatos = 62;
            doc.setTextColor(0, 0, 0);
        }

        doc.setFontSize(11);
        doc.setTextColor(0, 0, 0);

        doc.text(`Cliente: ${nombreCompleto}`, 14, startYDatos);
        doc.text(`Cédula: ${cli.cedula}`, 14, startYDatos + 6);
        doc.text(`Referencia: ${creText}`, 14, startYDatos + 12);
        doc.text(`Fecha de Crédito: ${fechaEmisionCredito}`, 14, startYDatos + 18);

        let totalPagar = parseFloat(creditoSeleccionadoCobro.total_pagar).toFixed(2);
        const matchTotal = panelUI.match(/Total del Crédito original:\s*\$([\d,.]+)/i);
        if (matchTotal) {
            totalPagar = matchTotal[1];
        }

        const saldoActual = parseFloat(creditoSeleccionadoCobro.saldoNeto).toFixed(2);
        const cuotaFija = parseFloat(creditoSeleccionadoCobro.valor_cuota).toFixed(2);

        const cuotasTotales = parseInt(creditoSeleccionadoCobro.num_cuotas) || 1;
        let cuotasPendientes = Math.ceil(parseFloat(saldoActual) / parseFloat(cuotaFija));
        if (cuotasPendientes < 0) cuotasPendientes = 0;

        doc.text(`Total del Crédito: $${totalPagar}`, 120, startYDatos);

        if (tieneBannerAcuerdo) {
            doc.setTextColor(217, 119, 6);
            doc.setFont(undefined, 'bold');
            doc.text(`Valor de Cuota: $${cuotaFija} (CUENTA CONGELADA)`, 120, startYDatos + 6);
            doc.text(`N° de Cuotas: N/A (${cuotasPendientes} Pendientes Aprox.)`, 120, startYDatos + 12);
            doc.setTextColor(0, 0, 0);
            doc.setFont(undefined, 'normal');
        } else {
            doc.text(`Valor de Cuota: $${cuotaFija}`, 120, startYDatos + 6);
            doc.text(`N° de Cuotas: ${cuotasTotales} (${cuotasPendientes} Pendientes)`, 120, startYDatos + 12);
        }

        let inicioTablaY = startYDatos + 32;

        if (esRefinanciado) {
            doc.setTextColor(147, 51, 234);
            doc.setFont(undefined, 'bold');
            doc.text('Estado: CAPITAL REFINANCIADO', 120, startYDatos + 18);
            doc.setTextColor(0, 0, 0);
            doc.text(`Saldo Pendiente Actual: $${saldoActual}`, 120, startYDatos + 24);
            doc.setFont(undefined, 'normal');
            inicioTablaY = startYDatos + 36;
        } else if (incluyeMora) {
            const moraPDF = parseFloat(creditoSeleccionadoCobro.monto_mora) || 0;
            doc.setTextColor(220, 38, 38);
            doc.setFont(undefined, 'bold');
            doc.text(`Mora Acumulada: $${moraPDF.toFixed(2)}`, 120, startYDatos + 18);

            doc.setTextColor(0, 0, 0);
            const deudaTotalMora = (parseFloat(saldoActual) + moraPDF).toFixed(2);
            doc.text(`Deuda Total a Pagar: $${deudaTotalMora}`, 120, startYDatos + 24);

            doc.setFont(undefined, 'normal');
            inicioTablaY = startYDatos + 36;
        } else {
            doc.setFont(undefined, 'bold');
            doc.text(`Saldo Pendiente (Al día): $${saldoActual}`, 120, startYDatos + 18);
            doc.setFont(undefined, 'normal');
            inicioTablaY = startYDatos + 28;
        }

        let abonosOrdenados = [...abonosClienteActual].sort((a, b) => new Date(a.fecha_pago) - new Date(b.fecha_pago));

        let saldoEnTransito = parseFloat(creditoSeleccionadoCobro.total_pagar);
        const filasTabla = [];

        abonosOrdenados.forEach((abono) => {
            const fechaTabla = formatearFechaPagoAlpha(abono.fecha_pago, ' - ', false);
            const montoPagado = parseFloat(abono.abono_total);

            saldoEnTransito = saldoEnTransito - montoPagado;
            if (saldoEnTransito < 0) saldoEnTransito = 0;

            filasTabla.push([
                abono.numero_pago,
                fechaTabla,
                abono.forma_pago ? abono.forma_pago.toUpperCase() : 'EFECTIVO',
                `$${montoPagado.toFixed(2)}`,
                `$${saldoEnTransito.toFixed(2)}`
            ]);
        });

        doc.autoTable({
            startY: inicioTablaY,
            head: [['N° Pago', 'Fecha y Hora Exacta', 'Método', 'Abono', 'Saldo Restante']],
            body: filasTabla,
            theme: 'striped',
            headStyles: { fillColor: [15, 23, 42] },
            styles: { fontSize: 9, cellPadding: 3 },
            columnStyles: {
                0: { halign: 'center', cellWidth: 15 },
                1: { cellWidth: 58 },
                3: { halign: 'right', fontStyle: 'bold', textColor: [16, 185, 129] },
                4: { halign: 'right', fontStyle: 'bold' }
            }
        });

        let finalY = doc.lastAutoTable.finalY || inicioTablaY;

        try {
            const { data: historial, error } = await db
                .from('historial_moras')
                .select('*')
                .eq('credito_id', creditoSeleccionadoCobro.id)
                .order('fecha_registro', { ascending: false });

            if (!error && historial && historial.length > 0) {
                finalY += 10;

                doc.setFontSize(10);
                doc.setTextColor(220, 38, 38);
                doc.setFont(undefined, 'bold');
                doc.text('ANEXO: HISTORIAL DE SANCIONES Y REFINANCIAMIENTOS', 14, finalY);

                const filasCastigos = historial.map(h => {
                    const f = new Date(h.fecha_registro);
                    const mesesArr = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
                    const fechaStr = `${f.getDate()} ${mesesArr[f.getMonth()]} ${f.getFullYear()}`;
                    const tipo = h.tipo_accion || 'Mora s/ Capital';
                    const monto = parseFloat(h.monto_castigo || 0).toFixed(2);
                    return [fechaStr, tipo, `$${monto}`];
                });

                doc.autoTable({
                    startY: finalY + 4,
                    head: [['FECHA', 'TIPO DE SANCIÓN', 'MONTO']],
                    body: filasCastigos,
                    theme: 'plain',
                    headStyles: { fillColor: [254, 242, 242], textColor: [220, 38, 38], fontStyle: 'bold' },
                    styles: { fontSize: 8, cellPadding: 3 },
                    columnStyles: {
                        0: { cellWidth: 35 },
                        1: { cellWidth: 'auto' },
                        2: { halign: 'right', fontStyle: 'bold', textColor: [220, 38, 38], cellWidth: 30 }
                    }
                });

                finalY = doc.lastAutoTable.finalY;
            }
        } catch (errSupabase) {
            console.warn('No se pudo cargar el historial de moras para el PDF', errSupabase);
        }

        doc.setFontSize(9);
        doc.setTextColor(150, 150, 150);
        doc.setFont(undefined, 'normal');
        doc.text('Este documento es un comprobante de auditoría emitido por Sistema Alpha V5.', 14, finalY + 15);
        doc.text('Las fechas y horas exactas garantizan la validez e inmutabilidad de cada abono.', 14, finalY + 20);

        doc.save(`Estado_Cuenta_${cli.cedula}.pdf`);

    } catch (error) {
        alert('❌ Error al generar el PDF: ' + error.message);
        console.error(error);
    }
}

// =========================================================================
// 📲 ENVÍO DE ESTADO DE CUENTA (WHATSAPP / SMS / AMBOS — BLINDADO POR ROL)
// =========================================================================
async function enviarResumenSMS() {
    if (!creditoSeleccionadoCobro) {
        alert('⚠️ Selecciona un cliente primero.');
        return;
    }

    const db = getDbPagos();
    const esCobrador = esCobradorPagosAlpha();
    const firma = obtenerFirmaCobroPagosAlpha();

    if (esCobrador && String(creditoSeleccionadoCobro.cobrador_id) !== String(firma.cobradorId)) {
        alert('🔒 No tienes permiso para enviar estados de cuenta fuera de tu ruta.');
        return;
    }

    let cli = creditoSeleccionadoCobro.clientes || {};
    let numeroCliente = cli.whatsapp;

    try {
        if (!numeroCliente || numeroCliente.trim() === '') {
            const { data: infoDB } = await db
                .from('clientes')
                .select('whatsapp')
                .eq('id', creditoSeleccionadoCobro.cliente_id)
                .single();
            if (infoDB && infoDB.whatsapp) numeroCliente = infoDB.whatsapp;
        }

        if (!numeroCliente || numeroCliente.trim() === '') {
            alert('❌ Error: Este cliente NO tiene un número registrado.');
            return;
        }

        const nombreCompleto = `${cli.nombres || ''} ${cli.apellidos || ''}`.trim().toUpperCase();

        const canalElegido = typeof window.elegirCanalComunicacionAlpha === 'function'
            ? await window.elegirCanalComunicacionAlpha({
                titulo: 'Enviar Estado de Cuenta',
                subtitulo: `👤 ${nombreCompleto}`,
                conImagen: false
            })
            : 'ninguno';

        if (canalElegido === 'ninguno') return;

        const cobrar = confirm('💰 SERVICIO DE AUDITORÍA\n\n¿Deseas cobrar $1.00 por el envío de este estado de cuenta detallado?\n\n🟢 ACEPTAR = Cobrar $1.00\n🔴 CANCELAR = Envío GRATIS (Cortesía)');

        if (cobrar) {
            try {
                if (esCobrador) {
                    const { data: cobData } = await db
                        .from('personal')
                        .select('saldo_interes')
                        .eq('id', firma.cobradorId)
                        .single();
                    const saldoIntAnt = redondearMonedaPago(cobData?.saldo_interes);
                    const saldoIntNuevo = redondearMonedaPago(saldoIntAnt + 1.00);

                    await db.from('personal').update({ saldo_interes: saldoIntNuevo }).eq('id', firma.cobradorId);
                    await db.from('historial_caja_cobradores').insert([{
                        cobrador_id: firma.cobradorId,
                        boveda: 'INTERES',
                        naturaleza: 'INGRESO',
                        tipo: 'COBRO_ESTADO_CUENTA',
                        metodo_pago: 'EFECTIVO',
                        monto: 1.00,
                        saldo_anterior: saldoIntAnt,
                        saldo_nuevo: saldoIntNuevo,
                        referencia_id: creditoSeleccionadoCobro.id,
                        concepto: `Servicio Estado de Cuenta - ${nombreCompleto}`,
                        realizado_por: firma.usuarioRegistro
                    }]);
                } else {
                    const { data: cajaData } = await db.from('cajas_capital').select('saldo_actual').eq('id', 1).single();
                    await db.from('cajas_capital').update({ saldo_actual: redondearMonedaPago(parseFloat(cajaData.saldo_actual) + 1.00) }).eq('id', 1);
                    await db.from('historial_capital').insert([{
                        caja_id: 1,
                        monto: 1.00,
                        concepto: `🟢 INGRESO: Servicio Estado de Cuenta - ${cli.nombres || ''} ${cli.apellidos || ''}`.trim()
                    }]);
                    if (typeof cargarDatosCapital === 'function') cargarDatosCapital();
                }
            } catch (e) { console.error('Error al cobrar:', e); }
        }

        const iN = (cli.nombres || '').trim().charAt(0);
        const iA = (cli.apellidos || '').trim().charAt(0);
        const u4 = (cli.cedula || '').trim().slice(-4);
        const refFinal = `${iN}${iA}-${u4}`.toUpperCase();

        let creText = 'CRE # ?';
        const lblRef = document.getElementById('lbl-recaudacion-ref');
        if (lblRef && lblRef.innerText) {
            const match = lblRef.innerText.match(/CRE\s*#[^|]+/);
            if (match) {
                const matchLetra = match[0].match(/\[(.*?)\]/);
                creText = (matchLetra && matchLetra[1]) ? `CRE #${matchLetra[1]}` : match[0].trim();
            }
        }

        const fechaImpresoFull = formatearFechaPagoAlpha(new Date(), ' | ', false);
        const fechaEmisionCredito = creditoSeleccionadoCobro.fecha_emision
            ? formatearFechaPagoAlpha(creditoSeleccionadoCobro.fecha_emision, ' ', false)
            : 'N/A';

        const panelUI = document.body.innerText;

        let totalPagar = parseFloat(creditoSeleccionadoCobro.total_pagar) || 0;
        const matchTotal = panelUI.match(/Total del Crédito original:\s*\$([\d,.]+)/i);
        if (matchTotal) totalPagar = parseFloat(matchTotal[1].replace(/,/g, ''));

        let saldo = parseFloat(creditoSeleccionadoCobro.saldoNeto) || 0;
        const matchSaldo = panelUI.match(/Saldo Neto Pendiente:\s*\$([\d,.]+)/i);
        if (matchSaldo) saldo = parseFloat(matchSaldo[1].replace(/,/g, ''));

        const cuotaFija = parseFloat(creditoSeleccionadoCobro.valor_cuota) || 1;
        const cuotasTotales = parseInt(creditoSeleccionadoCobro.num_cuotas) || 1;
        let cuotasPendientes = Math.ceil(saldo / cuotaFija);
        if (cuotasPendientes < 0) cuotasPendientes = 0;

        let historialSMS = '';
        let historialWA = '';

        if (abonosClienteActual && abonosClienteActual.length > 0) {
            const abonosOrdenados = [...abonosClienteActual].sort((a, b) => new Date(a.fecha_pago) - new Date(b.fecha_pago));
            const totalAbonado = abonosOrdenados.reduce((sum, abono) => sum + parseFloat(abono.abono_total || 0), 0);
            let saldoEnTransito = saldo + totalAbonado;

            const abonosConSaldo = abonosOrdenados.map(abono => {
                saldoEnTransito -= parseFloat(abono.abono_total || 0);
                if (saldoEnTransito < 0) saldoEnTransito = 0;
                return { ...abono, saldoRestante: saldoEnTransito };
            });

            const ultimos5 = abonosConSaldo.slice(-5);

            historialSMS += `\n🧾 ÚLTIMOS 5 MOVIMIENTOS:\n`;
            historialWA += `\n🧾 *ÚLTIMOS 5 MOVIMIENTOS*\n`;

            ultimos5.forEach((abono) => {
                const fPago = new Date(abono.fecha_pago);
                const diaFormato = fPago.toLocaleDateString('es-EC', { day: '2-digit', month: '2-digit', year: 'numeric' });
                const montoPagado = parseFloat(abono.abono_total || 0);

                historialSMS += `• Pago #${abono.numero_pago || '?'} | ${diaFormato}\n  Abono: $${montoPagado.toFixed(2)} | Queda: $${abono.saldoRestante.toFixed(2)}\n`;
                historialWA += `✅ *Pago #${abono.numero_pago || '?'}* _(${diaFormato})_ — *$${montoPagado.toFixed(2)}* | Queda: $${abono.saldoRestante.toFixed(2)}\n`;
            });

            if (abonosConSaldo.length > 5) {
                const anteriores = abonosConSaldo.length - 5;
                historialSMS += `*(Y ${anteriores} pagos anteriores)*\n`;
                historialWA += `_(Y ${anteriores} pagos anteriores)_\n`;
            }
        } else {
            historialSMS += `\n🧾 MOVIMIENTOS:\nSin abonos registrados.\n`;
            historialWA += `\n🧾 *MOVIMIENTOS*\n_Sin abonos registrados._\n`;
        }

        const etiquetaSMS = cobrar ? '[ESTADO DE CTA] val $1.00\n' : '';
        const msjSMS = `=== SISTEMA ALPHA ===\n${etiquetaSMS}Impreso: ${fechaImpresoFull}\n\n🆔 Ref: ${refFinal} | ${creText}\n👤 Cliente: ${nombreCompleto}\n💳 Cédula: ${cli.cedula || 'N/A'}\n📅 Fecha Crédito: ${fechaEmisionCredito}\n\n📊 Total Crédito: $${totalPagar.toFixed(2)}\n💵 Valor Cuota: $${cuotaFija.toFixed(2)}\n📉 Saldo Pendiente: $${saldo.toFixed(2)}\n🔢 N° Cuotas: ${cuotasTotales} (${cuotasPendientes} Pendientes)\n${historialSMS}${firma.icono} Emitido: ${firma.etiquetaFirma}\n\n¡Gracias por tu confianza!\n🚫 NO RESPONDER AL MENSAJE.`;

        const notaCostoWA = cobrar ? `\n💰 _Servicio de auditoría: $1.00_` : ``;
        const msjWA = `🏛️ *SISTEMA ALPHA — ESTADO DE CUENTA*${notaCostoWA}\n📅 _Emitido: ${fechaImpresoFull}_\n━━━━━━━━━━━━━━━━━━━━\n🆔 *Ref:* \`${refFinal} | ${creText}\`\n👤 *Cliente:* ${nombreCompleto}\n💳 *Cédula:* ${cli.cedula || 'N/A'}\n🗓️ *Fecha Crédito:* ${fechaEmisionCredito}\n\n📊 *RESUMEN FINANCIERO*\n• *Total Crédito:* $${totalPagar.toFixed(2)}\n• *Valor Cuota:* $${cuotaFija.toFixed(2)}\n• *Saldo Pendiente:* *$${saldo.toFixed(2)}*\n• *N° de Cuotas:* ${cuotasTotales} _(${cuotasPendientes} Pendientes)_\n${historialWA}${firma.icono} *Emitido por:* ${firma.etiquetaFirma}\n━━━━━━━━━━━━━━━━━━━━\n🙏 ¡Gracias por su puntualidad y confianza!\n\n🚫 _Mensaje automático — Por favor no responder._`;

        await window.enviarComunicacionAlpha({
            canal: canalElegido,
            telefono: numeroCliente,
            nombreCliente: nombreCompleto,
            mensajeSMS: msjSMS,
            mensajeWA: msjWA,
            copiaGerenteSMS: true,
            etiquetaCopiaGerente: cobrar
                ? `[COPIA RESUMEN COBRADO $1.00 - ${firma.etiquetaCopia}]`
                : `[COPIA RESUMEN GRATIS - ${firma.etiquetaCopia}]`
        });

    } catch (e) {
        console.error('Error en Resumen:', e);
        alert('❌ Error al procesar el estado de cuenta: ' + e.message);
    }
}

// =========================================================================
// 🔄 BOTÓN REFRESCAR MÓDULO DE RECAUDACIÓN (LIMPIA Y ACTUALIZA CARTERA)
// =========================================================================
window.refrescarModuloPagos = async function() {
    creditoSeleccionadoCobro = null;
    abonosClienteActual = [];
    listaCreditosActivosCliente = [];
    paginaActualAbonos = 1;
    interesYaPagado = 0;
    interesTotalPactado = 0;

    const panelActivo = document.getElementById('panel-recaudacion-activo');
    const panelMulti = document.getElementById('contenedor-multicredito');
    const msgEspera = document.getElementById('recaudacion-espera-msg');

    if (panelActivo) panelActivo.style.display = 'none';
    if (panelMulti) panelMulti.style.display = 'none';
    if (msgEspera) msgEspera.style.display = 'block';

    if (document.getElementById('monto-cobro-input')) document.getElementById('monto-cobro-input').value = '';
    if (document.getElementById('select-banco')) document.getElementById('select-banco').value = '';
    if (document.getElementById('input-referencia')) document.getElementById('input-referencia').value = '';
    if (document.getElementById('input-detalles-banco')) document.getElementById('input-detalles-banco').value = '';
    if (typeof cambiarMetodoPago === 'function') cambiarMetodoPago('efectivo');

    const filtroSector = document.getElementById('filtro-sector-recaudacion');
    if (filtroSector) filtroSector.value = '';

    if (typeof cargarDropdownClientes === 'function') {
        await cargarDropdownClientes();
    }
};

// =========================================================================
// 🔄 SINCRONIZADOR AUTOMÁTICO AL ABRIR EL MÓDULO DE PAGOS SEGÚN ROL
// =========================================================================
function enlazarAperturaModuloPagosAlpha() {
    if (typeof window.cambiarModulo !== 'function' || window.cambiarModulo.__pagosAisladoAlpha) return;
    const prevCambiarModulo = window.cambiarModulo;

    window.cambiarModulo = function(modulo) {
        const res = prevCambiarModulo.apply(this, arguments);
        if (modulo === 'pagos' && window.sesionAlpha && (window.sesionAlpha.rol === 'gerente' || window.sesionAlpha.rol === 'cobrador')) {
            if (window.vinoDesdeRuta) {
                cargarDropdownClientes();
            } else {
                window.refrescarModuloPagos();
            }
        }
        return res;
    };
    window.cambiarModulo.__pagosAisladoAlpha = true;
}

window.addEventListener('DOMContentLoaded', () => {
    setTimeout(() => {
        enlazarAperturaModuloPagosAlpha();
        const dropSector = document.getElementById('filtro-sector-recaudacion');
        if (dropSector && window.sesionAlpha) cargarDropdownClientes();
    }, 600);
});

// =========================================================================
// 🎨 GENERADOR DE COMPROBANTE EN IMAGEN (TARJETA PREMIUM SISTEMA ALPHA)
// =========================================================================
function generarImagenComprobanteAlpha(datos) {
    const canvas = document.createElement('canvas');
    canvas.width = 700;
    canvas.height = 485;
    const ctx = canvas.getContext('2d');

    const colorPrincipal = datos.esCancelacionTotal ? '#7c3aed' : '#10b981';
    const colorFondoSuave = datos.esCancelacionTotal ? '#f5f3ff' : '#ecfdf5';

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, canvas.width, 82);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 26px Arial';
    ctx.fillText('SISTEMA ALPHA', 30, 42);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '15px Arial';
    ctx.fillText(datos.esCancelacionTotal ? 'COMPROBANTE DE LIQUIDACIÓN TOTAL' : 'COMPROBANTE OFICIAL DE ABONO', 30, 66);

    ctx.fillStyle = colorPrincipal;
    ctx.fillRect(500, 14, 175, 32);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 14px Arial';
    ctx.textAlign = 'center';
    ctx.fillText(datos.metodo.toUpperCase(), 587, 35);

    if (datos.detallesBanco) {
        ctx.fillStyle = '#e2e8f0';
        ctx.font = 'bold 13px Arial';
        ctx.fillText(datos.detallesBanco, 587, 66);
    }
    ctx.textAlign = 'left';

    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(30, 102, 110, 30);
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 16px Arial';
    ctx.fillText(`Pago #${datos.numeroPago}`, 42, 123);

    ctx.fillStyle = '#0284c7';
    ctx.font = 'bold 15px Arial';
    ctx.fillText(`REF: ${datos.refFinal}`, 155, 123);

    ctx.fillStyle = '#65a30d';
    ctx.fillText(`|  ${datos.creText}`, 285, 123);

    ctx.fillStyle = '#475569';
    ctx.font = '14px Arial';
    ctx.fillText(`📅 ${datos.fechaHora}`, 30, 155);

    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 19px Arial';
    ctx.fillText(`👤 ${datos.cliente}`, 30, 190);

    ctx.fillStyle = colorFondoSuave;
    ctx.fillRect(30, 212, 640, 90);
    ctx.strokeStyle = colorPrincipal;
    ctx.lineWidth = 2;
    ctx.strokeRect(30, 212, 640, 90);

    ctx.fillStyle = '#475569';
    ctx.font = 'bold 14px Arial';
    ctx.fillText('MONTO ABONADO', 50, 240);

    ctx.fillStyle = colorPrincipal;
    ctx.font = 'bold 42px Arial';
    ctx.fillText(`+$${datos.monto.toFixed(2)}`, 50, 286);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#475569';
    ctx.font = 'bold 14px Arial';
    ctx.fillText('SALDO PENDIENTE', 650, 240);

    ctx.fillStyle = datos.esCancelacionTotal ? '#15803d' : '#dc2626';
    ctx.font = 'bold 30px Arial';
    ctx.fillText(datos.esCancelacionTotal ? '$0.00 (PAGADO)' : `$${datos.saldo.toFixed(2)}`, 650, 282);
    ctx.textAlign = 'left';

    ctx.fillStyle = '#334155';
    ctx.font = 'bold 16px Arial';
    const textoCuotas = datos.esCancelacionTotal
        ? '🏆 Crédito liquidado al 100% — Récord Impecable'
        : `🔢 Cuotas pendientes: ${datos.cuotasPendientes} de ${datos.cuotasTotales}`;
    ctx.fillText(textoCuotas, 30, 338);

    if (datos.detallesBanco) {
        ctx.fillStyle = '#0369a1';
        ctx.font = 'bold 15px Arial';
        ctx.fillText(`🏦 Banco / Comprobante: ${datos.detallesBanco}`, 30, 366);
    }

    if (datos.firmaEmisor) {
        ctx.fillStyle = '#475569';
        ctx.font = 'bold 13px Arial';
        ctx.fillText(`Atendido por: ${datos.firmaEmisor}`, 30, datos.detallesBanco ? 392 : 368);
    }

    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(30, 412);
    ctx.lineTo(670, 412);
    ctx.stroke();

    ctx.fillStyle = '#64748b';
    ctx.font = '13px Arial';
    ctx.fillText('Conserva este comprobante digital. ¡Gracias por tu puntualidad!', 30, 440);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '12px Arial';
    ctx.fillText('🚫 Por favor, no responder a este mensaje automático.', 30, 462);

    return canvas.toDataURL('image/jpeg', 0.88);
}

// =========================================================================
// 🤖 ENCOLAR MENSAJE / IMAGEN AL BOT DE WHATSAPP (SUPABASE)
// =========================================================================
async function encolarWhatsAppBot(telefono, mensaje, imagenBase64 = null) {
    if (!telefono) return;
    const { error } = await getDbPagos()
        .from('cola_whatsapp')
        .insert([{
            telefono: telefono.toString().trim(),
            mensaje: mensaje || '',
            imagen_base64: imagenBase64
        }]);

    if (error) {
        console.error('Error encolando WhatsApp:', error);
        alert('⚠️ No se pudo encolar el WhatsApp: ' + error.message);
    }
}