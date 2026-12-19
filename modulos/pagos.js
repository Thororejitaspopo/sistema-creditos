// aqui empieza el modulo registrar pago 

// aqui termina el modulo registrar pago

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

// =========================================================================
// 📍 MOTOR DE FILTRADO DE CLIENTES POR SECTOR
// =========================================================================
async function cargarDropdownClientes() {
    const sectorSeleccionado = document.getElementById('filtro-sector-recaudacion').value;
    const dropdown = document.getElementById('selector-cliente-recaudacion');
    
    dropdown.innerHTML = '<option value="">⏳ Buscando clientes en ruta...</option>';

    try {
        const { data: creditos, error } = await supabaseClient
            .from('creditos')
            .select(`id, clientes (nombres, apellidos, cedula, sector)`)
            .eq('estado', 'activo');

        if (error) throw error;

        let clientesUnicos = new Map();

        creditos.forEach(c => {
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
        console.error("Error al cargar clientes:", err);
        dropdown.innerHTML = '<option value="">⚠️ Error al cargar datos</option>';
    }
}

// Carga automática inicial del Dropdown al abrir la página
window.addEventListener('DOMContentLoaded', () => {
    setTimeout(() => {
        const dropSector = document.getElementById('filtro-sector-recaudacion');
        if(dropSector) cargarDropdownClientes();
    }, 1000);
});

// =========================================================================
// 🔎 BUSCADOR INTELIGENTE POR MENÚ DESPLEGABLE (CON ETIQUETAS DE ACCIÓN V5)
// =========================================================================
let listaCreditosActivosCliente = [];

async function buscarCreditoParaCobro() {
    const busqueda = document.getElementById('selector-cliente-recaudacion').value.trim();
    
    if (!busqueda) {
        alert("Por favor, selecciona un cliente de la lista.");
        return;
    }

    try {
        const { data: creditos, error } = await supabaseClient
            .from('creditos')
            // 🔥 AQUÍ ESTÁ LA MAGIA: Agregamos "fecha_vencimiento_actual" para que el empujón funcione
            .select(`id, monto_capital, total_pagar, monto_mora, valor_cuota, frecuencia_pago, estado, fecha_emision, fecha_vencimiento_actual, cliente_id, num_cuotas, clientes (nombres, apellidos, cedula)`)
            .in('estado', ['activo', 'congelado']); 

        if (error) throw error;

        // Filtramos para quedarnos solo con los créditos del cliente seleccionado
        const creditosDelCliente = creditos.filter(c => {
            const cli = c.clientes || {};
            return (cli.cedula || '').trim() === busqueda;
        });

        if (creditosDelCliente.length === 0) {
            alert("🔍 No se encontró ningún crédito ACTIVO o CONGELADO para este cliente.");
            return;
        }

        // TRAMOS EL HISTORIAL COMPLETO PARA SABER QUÉ NÚMERO DE CRÉDITO ES CADA UNO
        const idDelCliente = creditosDelCliente[0].cliente_id;
        const { data: todosCreditosCliente } = await supabaseClient
            .from('creditos')
            .select('id')
            .eq('cliente_id', idDelCliente)
            .order('id', { ascending: true });

        // Traemos los pagos para restar lo que ya abonó
        const idsActivos = creditosDelCliente.map(c => c.id);
        const { data: pagosCliente } = await supabaseClient
            .from('historial_pagos')
            .select('id_credito, abono_total')
            .in('id_credito', idsActivos);

        // 🔥 NUEVO: Traemos la memoria de sanciones y perdones para poner las etiquetas 🔥
        const { data: morasCliente } = await supabaseClient
            .from('historial_moras')
            .select('credito_id, tipo_accion')
            .in('credito_id', idsActivos)
            .order('id', { ascending: true });

        listaCreditosActivosCliente = creditosDelCliente;

        // EVALUACIÓN DE RUTAS: 1 crédito vs Múltiples créditos
        if (creditosDelCliente.length === 1) {
            await cargarEstadoCuentaCredito(creditosDelCliente[0].id);
        } else {
            const selectMulti = document.getElementById('selector-multicredito');
            selectMulti.innerHTML = '<option value="">-- Seleccione el crédito --</option>';
            
            creditosDelCliente.forEach(c => {
                const f = new Date(c.fecha_emision);
                const dias = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
                const meses = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
                const fechaTxt = `${dias[f.getDay()]} ${f.getDate()}/${meses[f.getMonth()]}/${f.getFullYear()}`;
                
                let numeroCredito = 1;
                if (todosCreditosCliente) {
                    const index = todosCreditosCliente.findIndex(tc => tc.id === c.id);
                    if (index !== -1) numeroCredito = index + 1;
                }
                const codigoCifrado = typeof cifrarNumeroCredito === 'function' ? cifrarNumeroCredito(numeroCredito).toUpperCase() : '?';

                const cli = c.clientes || {};
                
               // =========================================================
                // 🔥 CÁLCULO DEL SALDO NETO REAL PARA LA LISTA DESPLEGABLE
                // =========================================================
                const moraCredito = parseFloat(c.monto_mora) || 0;
                let totalPagadoHastaHoy = 0;
                
                if (pagosCliente) {
                    pagosCliente.forEach(p => {
                        if (p.id_credito === c.id) {
                            totalPagadoHastaHoy += parseFloat(p.abono_total || 0);
                        }
                    });
                }
                
                // Calculamos el saldo vivo (Total a pagar original - Todo lo que ha pagado)
                let saldoNeto = (parseFloat(c.total_pagar) || 0) - totalPagadoHastaHoy;
                if (saldoNeto < 0) saldoNeto = 0; // Para que no salgan saldos negativos si pagó de más

                let deudaTotalConMora = ((parseFloat(c.total_pagar) || 0) + moraCredito) - totalPagadoHastaHoy;
if (deudaTotalConMora < 0) deudaTotalConMora = 0;
                
                let textoMoraExtra = "";
                if (moraCredito > 0) {
                    textoMoraExtra = ` | 🚨 Mora $${moraCredito.toFixed(0)} | 👉 Deuda Total: $${deudaTotalConMora.toFixed(2)}`;
                }
                
                // Formateamos el texto que se verá en la lista
                const prestamo = `Saldo: $${saldoNeto.toFixed(2)}`;

                // 🔥 MAGIA DE ETIQUETAS: Detectar Botón Morado o Verde 🔥
                let etiquetaAccion = "";
                if (morasCliente) {
                    const morasEsteCredito = morasCliente.filter(m => m.credito_id === c.id);
                    if (morasEsteCredito.length > 0) {
                        const ultimaAccion = morasEsteCredito[morasEsteCredito.length - 1].tipo_accion || '';
                        
                        if (ultimaAccion.includes('Refinanciamiento') || ultimaAccion.includes('Renovación')) {
                            etiquetaAccion = " | 🔄 RENOVADO";
                        } else if (ultimaAccion.includes('Perdón')) {
                            etiquetaAccion = " | 🛡️ PERDONADO";
                        }
                    }
                }
                
                const alertaCongelado = c.estado === 'congelado' ? ' [🧊 CONGELADO]' : '';
                
                // Formateamos la fecha en versión corta (ej: 18/oct/2026)
                const fMesCorto = meses[f.getMonth()].substring(0, 3);
                const fechaTxtCorta = `${f.getDate()}/${fMesCorto}/${f.getFullYear()}`;
                
               // Formateamos el dinero
const totalOriginal = parseFloat(c.total_pagar || 0).toFixed(2);
const infoDinero = `Total: $${totalOriginal} ➡️ Saldo: $${saldoNeto.toFixed(2)}`;
                
// --- FORMATO GERENCIAL [CRIPTO][FRECUENCIA][CUOTA][PAGOS] ---
let letraF = '-';
let fP = (c.frecuencia_pago || '').toUpperCase();
if (fP.includes('DIARIO')) letraF = 'D';
else if (fP.includes('SEMANAL')) letraF = 'S';
else if (fP.includes('QUINCENAL')) letraF = 'Q';
else if (fP.includes('MENSUAL')) letraF = 'M';

let valorC = c.valor_cuota ? parseFloat(c.valor_cuota).toFixed(2) : '0.00';
if (valorC.endsWith('.00')) valorC = parseInt(valorC);

// Calculamos las cuotas pagadas para la "P"
let cuotasPendientesVisual = Math.ceil(saldoNeto / parseFloat(c.valor_cuota || 1));
let cuotasOriginalesVisual = parseInt(c.num_cuotas) || 1;
let pagadasVisual = cuotasOriginalesVisual - cuotasPendientesVisual;
if (pagadasVisual < 0) pagadasVisual = 0;
// ------------------------------------------------------------

// 🔥 NUEVA VERSIÓN: [R][D][C3][P20]
const codigosVisuales = `[${codigoCifrado}][${letraF}][C${valorC}][P${pagadasVisual}]`;

const textoOpcion = `CRÉDITO #${c.id} | CRE #${numeroCredito} ${codigosVisuales} | Emitido: ${fechaTxtCorta} | ${infoDinero}${textoMoraExtra}${etiquetaAccion}${alertaCongelado}`;
selectMulti.innerHTML += `<option value="${c.id}">${textoOpcion}</option>`;
});

const badgeMulti = document.getElementById('contador-multicredito');
if (badgeMulti) badgeMulti.innerText = `💳 Créditos Activos: ${creditosDelCliente.length}`;

document.getElementById('recaudacion-espera-msg').style.display = 'none';
document.getElementById('panel-recaudacion-activo').style.display = 'none';
document.getElementById('contenedor-multicredito').style.display = 'block';
}

} catch (err) {
    alert("Error al buscar créditos: " + err.message);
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
    
    const encontrado = listaCreditosActivosCliente.find(c => c.id == idCredito);
    if (!encontrado) return;

    creditoSeleccionadoCobro = encontrado;
    let totalPagadoHastaHoy = 0;
    interesYaPagado = 0;
    
    abonosClienteActual = [];
    paginaActualAbonos = 1;

    let ultimaAccion = ""; 

    try {
        const { data: pagosPrevios, errorPagos } = await supabaseClient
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

        const { data: moras } = await supabaseClient.from('historial_moras').select('tipo_accion').eq('credito_id', encontrado.id).order('id', { ascending: true });
        if (moras && moras.length > 0) {
            ultimaAccion = moras[moras.length - 1].tipo_accion || '';
        }

    } catch (e) {
        abonosClienteActual = [];
    }

    interesTotalPactado = parseFloat(encontrado.total_pagar) - parseFloat(encontrado.monto_capital);
    const saldoRestanteNeto = parseFloat(encontrado.total_pagar) - totalPagadoHastaHoy;
    creditoSeleccionadoCobro.saldoNeto = saldoRestanteNeto;

    const cli = encontrado.clientes || {};
    const iN = (cli.nombres || '').trim().charAt(0);
    const iA = (cli.apellidos || '').trim().charAt(0);
    const u4 = (cli.cedula || '').trim().slice(-4);
    const refFinal = `${iN}${iA}-${u4}`.toUpperCase();

    // 🔥 FORMATO VIP DE FECHA Y HORA DE EMISIÓN
    let fechaEmisionStr = 'N/A';
    if(encontrado.fecha_emision) {
        // Pasamos la fecha con todo y hora al motor (igual que en los recibos)
        let fEmi = new Date(encontrado.fecha_emision);
        
        // Truco de seguridad por si Supabase manda un formato extraño
        if (isNaN(fEmi.getTime()) && typeof encontrado.fecha_emision === 'string') {
            fEmi = new Date(encontrado.fecha_emision.replace(/-/g, '/').replace('T', ' ').split('.')[0]);
        }

        if (!isNaN(fEmi.getTime())) {
            const dias = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
            const meses = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
            
            let horasEmi = fEmi.getHours();
            let minutosEmi = String(fEmi.getMinutes()).padStart(2, '0');
            let segundosEmi = String(fEmi.getSeconds()).padStart(2, '0');
            const ampmEmi = horasEmi >= 12 ? 'p. m.' : 'a. m.';
            horasEmi = horasEmi % 12; horasEmi = horasEmi ? horasEmi : 12;
            horasEmi = String(horasEmi).padStart(2, '0');

            fechaEmisionStr = `${dias[fEmi.getDay()]}, ${fEmi.getDate()}/${meses[fEmi.getMonth()]}/${fEmi.getFullYear()} | ${horasEmi}:${minutosEmi}:${segundosEmi} ${ampmEmi}`;
        }
    }

    let numCre = '?';
    let textoAcuerdo = ''; 
    let nuevaCuotaAcuerdo = null;
    let nuevaFrecuenciaAcuerdo = null;

    try {
        const { data: credFull } = await supabaseClient.from('creditos').select('*').eq('id', encontrado.id).single();
            
        if (credFull) {
            textoAcuerdo = credFull.acuerdo_pago || ''; 
            
            if (encontrado.estado === 'congelado' && textoAcuerdo.trim() !== '') {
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
                const { data: historialCli } = await supabaseClient.from('creditos').select('id').eq('cliente_id', credFull.cliente_id).order('id', { ascending: true });
                if (historialCli) {
                    const pos = historialCli.findIndex(c => c.id == encontrado.id);
                    if (pos !== -1) numCre = pos + 1;
                }
            }
        }
    } catch (errorCRE) {}

    const codigoCifrado = typeof cifrarNumeroCredito === 'function' ? cifrarNumeroCredito(numCre).toUpperCase() : '?';

    document.getElementById('lbl-recaudacion-ref').innerHTML = `REF: ${refFinal} | CRÉDITO #${encontrado.id} | CRE #${numCre} [${codigoCifrado}] &nbsp;&nbsp;|&nbsp;&nbsp; 📅 <span style="background:#fff; padding: 2px 6px; border-radius: 4px; border: 1px dashed #cbd5e1; font-weight: bold; color: #475569; font-size: 10px; display: inline-block; transform: translateY(-1px);">${fechaEmisionStr}</span>`;  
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
    if (encontrado.estado === 'congelado' && textoAcuerdo.trim() !== '') {
        cajaBanderas.innerHTML = `<div style="background: linear-gradient(135deg, #fef08a 0%, #fde047 100%); border: 1px solid #eab308; border-left: 6px solid #ca8a04; border-radius: 8px; padding: 12px 15px; margin-top: 10px;"><div style="display: flex; align-items: center; gap: 8px; margin-bottom: 5px;"><span style="font-size: 18px;">🤝</span><span style="color: #854d0e; font-weight: 900; font-size: 14px; text-transform: uppercase;">Acuerdo de Refinanciamiento Activo</span></div><div style="color: #422006; font-size: 14px; font-weight: bold; padding-left: 26px;">"${textoAcuerdo}"</div></div>`;
    } else if (encontrado.estado === 'congelado' && textoAcuerdo.trim() === '') {
         cajaBanderas.innerHTML = `<div style="background: #e0f2fe; border: 1px solid #bae6fd; border-left: 6px solid #0284c7; border-radius: 8px; padding: 10px 15px; margin-top: 10px;"><div style="display: flex; align-items: center; gap: 8px;"><span style="font-size: 16px;">🧊</span><span style="color: #0369a1; font-weight: 800; font-size: 13px;">Cuenta Protegida (Sin acuerdo escrito)</span></div></div>`;
    } else {
        cajaBanderas.innerHTML = ''; 
    }

    const moraGuardada = parseFloat(encontrado.monto_mora) || 0;
    const saldoFinalMora = saldoRestanteNeto + moraGuardada;

    const frecuenciaBruta = (encontrado.frecuencia_pago || 'DIARIO').toUpperCase();
    const frecuenciaFinal = nuevaFrecuenciaAcuerdo !== null ? nuevaFrecuenciaAcuerdo : frecuenciaBruta.replace('📅', '').trim();
    
    // 🔥 LA CURA MULTI-MESES: Identificamos cuántas cuotas tiene realmente el crédito
    const numeroCuotasOriginales = parseInt(encontrado.num_cuotas) || 1;
   const cuotaPuraCalculada = parseFloat(encontrado.valor_cuota) || (parseFloat(encontrado.total_pagar) / numeroCuotasOriginales);
    
    let cuotaFinal = nuevaCuotaAcuerdo !== null ? nuevaCuotaAcuerdo : cuotaPuraCalculada;

    // 🔥 SOLO suma todo de golpe si es MENSUAL y de 1 SOLA CUOTA. Si son 11 cuotas, respeta la división ($200)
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
    let cuotasPendientes = Math.ceil(saldoRestanteNeto / valorDeCuota);
    if (cuotasPendientes < 0) cuotasPendientes = 0; 

    // 🔥 AUDITORÍA: Cálculo exacto de cuotas pagadas
    let cuotasPagadas = numeroCuotasOriginales - cuotasPendientes;
    if (cuotasPagadas < 0) cuotasPagadas = 0; // Seguro contra negativos
    
    const textoCuotasTotales = nuevaCuotaAcuerdo !== null ? '<span title="Modificado por convenio">N/A</span>' : numeroCuotasOriginales;
    
    // 🔥 VERSIÓN VIP: Etiqueta Verde de Pagadas + Etiqueta Roja de Pendientes
    elCuotas.innerHTML = `${textoCuotasTotales} &nbsp; ` +
        `<span style="color: #15803d; font-size: 11px; font-weight: bold; background: #dcfce7; padding: 2px 6px; border-radius: 4px; margin-right: 5px;">(✔️ ${cuotasPagadas} Pagadas)</span>` +
        `<span style="color: #ef4444; font-size: 11px; font-weight: bold; background: #fee2e2; padding: 2px 6px; border-radius: 4px;">(${cuotasPendientes} Pendientes)</span>`;
}
    
    let htmlSaldoNeto = `<div style="display: flex; flex-direction: column; align-items: flex-end; line-height: 1.2;">
        <span style="font-size: 18px; font-weight: 900; color: #dc2626;">$${saldoFinalMora.toFixed(2)}</span>`;
    
    if (moraGuardada > 0) {
        htmlSaldoNeto += `<span style="font-size: 11px; font-weight: normal; color: #64748b;">(Incluye $${moraGuardada.toFixed(2)} de mora)</span>`;
    } else if (ultimaAccion.includes('Refinanciamiento') || ultimaAccion.includes('Renovación')) {
        htmlSaldoNeto += `<span style="font-size: 11px; font-weight: bold; color: #8b5cf6;">(Capital Refinanciado)</span>`;
    }
    htmlSaldoNeto += `</div>`;
    
    const totalVisual = parseFloat(encontrado.valor_cuota) * numeroCuotasOriginales;
    document.getElementById('lbl-recaudacion-total').innerText = `$${totalVisual.toFixed(2)}`;
    
    document.getElementById('lbl-recaudacion-saldo').innerHTML = htmlSaldoNeto;

    let cajonSugerido = cuotaFinal;
    // Sugiere todo de golpe SÓLO si es mensual de 1 sola cuota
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
// 🎨 FUNCIONES AUXILIARES: DIBUJAR LISTA DE ABONOS Y BOTONES (NIVEL PREMIUM)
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

    const inicio = (paginaActualAbonos - 1) * ABONOS_POR_PAGINA;
    const fin = inicio + ABONOS_POR_PAGINA;
    const abonosPagina = abonosClienteActual.slice(inicio, fin);
    const totalPaginas = Math.ceil(abonosClienteActual.length / ABONOS_POR_PAGINA);
    const totalAbonos = abonosClienteActual.length;

    // 🔥 EXTRAER REF Y CRE (Para el nuevo encabezado premium)
    const cli = creditoSeleccionadoCobro.clientes || {};
    const iN = (cli.nombres || '').trim().charAt(0);
    const iA = (cli.apellidos || '').trim().charAt(0);
    const u4 = (cli.cedula || '').trim().slice(-4);
    const refFinal = `${iN}${iA}-${u4}`.toUpperCase();
    
    // Capturamos el CRE directamente de la etiqueta principal para que sea idéntico
    let creText = "CRE # ?";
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
        const esEditable = (ahora - fPago.getTime()) < 86400000;

      // 🔥 NUEVO FORMATO DE HORA (12h con segundos, igual a Emisión de Crédito)
        const diasAbono = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
        const mesesAbono = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
        const diaSemana = diasAbono[fPago.getDay()];
        const dia = String(fPago.getDate()).padStart(2, '0');
        const mes = mesesAbono[fPago.getMonth()];
        const anio = fPago.getFullYear();
        
        let horas = fPago.getHours();
        let minutos = String(fPago.getMinutes()).padStart(2, '0');
        let segundos = String(fPago.getSeconds()).padStart(2, '0');
        const ampm = horas >= 12 ? 'p. m.' : 'a. m.';
        horas = horas % 12; horas = horas ? horas : 12;
        horas = String(horas).padStart(2, '0');
        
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
                        <span style="text-transform: lowercase;">📅 ${diaSemana}, ${dia}/${mes}/${anio} | ${horas}:${minutos}:${segundos} ${ampm}</span>
                    </div>
                    
                    <!-- 🔥 AQUÍ ESTÁ LA MAGIA: AGRUPAMOS EL MÉTODO Y EL BANCO A LA DERECHA -->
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

    // Paginación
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
// ⚙️ LÓGICA DE AUDITORÍA Y EDICIÓN DE ABONOS (REGLA 24H Y RE-ENRUTAMIENTO)
// =========================================================================

async function validarRegla24HorasAbono(idAbono) {
    const idNum = parseInt(idAbono);
    const { data: abono, error } = await supabaseClient
        .from('historial_pagos')
        .select('fecha_pago')
        .eq('id', idNum)
        .single();

    if (error || !abono) {
        alert("❌ Error al verificar la fecha del abono en la base de datos.");
        return false;
    }

    const fPago = new Date(abono.fecha_pago).getTime();
    const ahora = new Date().getTime();
    
    // Si han pasado 24 horas (86400000 ms), bloqueamos la acción
    if ((ahora - fPago) >= 86400000) { 
        alert("🔒 REGLA DE ORO ALPHA:\nHan pasado más de 24 horas desde este registro. El abono ya está sellado en contabilidad y NO puede ser modificado ni eliminado por seguridad.");
        return false;
    }
    return true;
}
// -------------------------------------------------------------------------
// ✏️ 1. EDITAR ABONO (Motor Matemático + Cajas + Fechas + Central Unificada)
// -------------------------------------------------------------------------
async function editarAbono(idAbono) {
    const idNum = parseInt(idAbono);
    const esValido = await validarRegla24HorasAbono(idNum);
    if (!esValido) return;

    try {
        const { data: abonoActual, error: errAbono } = await supabaseClient.from('historial_pagos').select('*').eq('id', idNum).single();
        if (errAbono || !abonoActual) throw new Error("No se pudo obtener la información del abono.");

        const { data: creditoAct, error: errCredito } = await supabaseClient.from('creditos').select('*').eq('id', abonoActual.id_credito).single();
        if (errCredito || !creditoAct) throw new Error("No se pudo obtener la información del crédito.");

        const numPago = abonoActual.numero_pago || '?';
        const montoAnterior = parseFloat(abonoActual.abono_total || 0);
        const capitalViejo = parseFloat(abonoActual.monto_capital || 0);
        const metodoPago = abonoActual.forma_pago || 'efectivo';

        let nuevoMonto = prompt(`✏️ EDICIÓN DE ABONO #${numPago}\n\nMonto actual: $${montoAnterior.toFixed(2)}\n\nEscribe el NUEVO monto total correcto para este pago:`, montoAnterior);

        if (!nuevoMonto || isNaN(nuevoMonto)) return;

        nuevoMonto = parseFloat(nuevoMonto);
        if (nuevoMonto <= 0) {
            alert("❌ El monto debe ser mayor a cero.");
            return;
        }

        if (!confirm(`¿Confirmas que quieres cambiar este abono de $${montoAnterior.toFixed(2)} a $${nuevoMonto.toFixed(2)}?\n\nEl sistema recalculará automáticamente la distribución de Capital e Interés y ajustará las cajas.`)) return;

        // 🪟 NUEVA VENTANA MODERNA DE 4 BOTONES (Reemplaza al confirm viejo)
        const cliModal = creditoSeleccionadoCobro?.clientes || {};
        const nombreModal = `${cliModal.nombres || ''} ${cliModal.apellidos || ''}`.trim().toUpperCase();
        const canalElegido = typeof window.elegirCanalComunicacionAlpha === 'function'
            ? await window.elegirCanalComunicacionAlpha({
                titulo: `Notificar corrección — Pago #${numPago}`,
                subtitulo: `👤 ${nombreModal} • $${montoAnterior.toFixed(2)} ➡️ $${nuevoMonto.toFixed(2)}`,
                conImagen: false
            })
            : 'ninguno';

        // 🧠 Re-enrutamiento matemático Alpha
        const moraExtra = parseFloat(creditoAct.monto_mora) || 0;
        const interesPactadoTotal = parseFloat(creditoAct.total_pagar) - parseFloat(creditoAct.monto_capital) + moraExtra;

        const { data: otrosPagos } = await supabaseClient
            .from('historial_pagos')
            .select('monto_interes')
            .eq('id_credito', abonoActual.id_credito)
            .neq('id', idNum);

        let interesYaPagadoOtros = 0;
        if (otrosPagos) {
            interesYaPagadoOtros = otrosPagos.reduce((sum, p) => sum + parseFloat(p.monto_interes || 0), 0);
        }

        const interesRestante = interesPactadoTotal - interesYaPagadoOtros;
        let nuevoInteres = 0;
        let nuevoCapital = 0;

        if (nuevoMonto <= interesRestante) {
            nuevoInteres = nuevoMonto;
            nuevoCapital = 0;
        } else {
            nuevoInteres = interesRestante;
            nuevoCapital = nuevoMonto - interesRestante;
        }

        // Ejecutamos la actualización y FORZAMOS a Supabase a devolver el registro actualizado
        const { data: updatedRows, error: errUpdate } = await supabaseClient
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
            alert("⚠️ BLOQUEO DE BASE DE DATOS: Supabase no permitió guardar el cambio. Por favor revisa los permisos RLS.");
            return;
        }

        // =================================================================
        // 🔥 MAGIA DE AUDITORÍA: AJUSTAR EL CAPITAL EN CAJA (Si hubo cambios)
        // =================================================================
        const diferenciaCapital = nuevoCapital - capitalViejo;

        if (diferenciaCapital !== 0) {
            const tipoCaja = (metodoPago.toLowerCase() === 'transferencia' || metodoPago.toLowerCase() === 'banco') ? 'banco' : 'efectivo';

            const { data: cajasTarget, error: errCajas } = await supabaseClient
                .from('cajas_capital')
                .select('id, saldo_actual')
                .eq('tipo', tipoCaja)
                .order('id', { ascending: true })
                .limit(1);

            if (!errCajas && cajasTarget && cajasTarget.length > 0) {
                const cajaId = cajasTarget[0].id;
                const saldoActualCaja = parseFloat(cajasTarget[0].saldo_actual || 0);
                const nuevoSaldoCaja = saldoActualCaja + diferenciaCapital;

                await supabaseClient.from('cajas_capital').update({ saldo_actual: nuevoSaldoCaja }).eq('id', cajaId);

                let creTextHistorial = "CRE # ?";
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

                await supabaseClient.from('historial_capital').insert([{
                    caja_id: cajaId,
                    monto: diferenciaCapital,
                    concepto: `AJUSTE DE EDICIÓN: Abono #${numPago} | ${creTextHistorial} | ${nomCliente} (Ajuste cap. de $${capitalViejo.toFixed(2)} a $${nuevoCapital.toFixed(2)})`
                }]);
            }
        }

        // =================================================================
        // 🚀 🔥 RECALCULAR FECHA DE VENCIMIENTO (SISTEMA DELTA ALPHA) 🔥
        // =================================================================
        try {
            const { data: todosPagosActuales } = await supabaseClient
                .from('historial_pagos')
                .select('abono_total')
                .eq('id_credito', creditoAct.id);

            let pagadoTotalActualizado = 0;
            if (todosPagosActuales) {
                pagadoTotalActualizado = todosPagosActuales.reduce((acc, p) => acc + parseFloat(p.abono_total || 0), 0);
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

                await supabaseClient
                    .from('creditos')
                    .update({ fecha_vencimiento_actual: nuevaFechaCalculada })
                    .eq('id', creditoAct.id);

                if (creditoSeleccionadoCobro) creditoSeleccionadoCobro.fecha_vencimiento_actual = nuevaFechaCalculada;
            }
        } catch (errorFecha) {
            console.error("Error al recalcular la fecha en edición:", errorFecha);
        }

        // =================================================================
        // 📡 NOTIFICACIÓN UNIFICADA (WHATSAPP EJECUTIVO / SMS COMPACTO / AMBOS)
        // =================================================================
        if (canalElegido !== 'ninguno') {
            const cli = creditoSeleccionadoCobro.clientes || {};
            let numeroCliente = cli.whatsapp;

            if (!numeroCliente) {
                const idBuscado = creditoAct.cliente_id || cli.id;
                if (idBuscado) {
                    const { data: infoDB } = await supabaseClient.from('clientes').select('whatsapp').eq('id', idBuscado).single();
                    if (infoDB && infoDB.whatsapp) numeroCliente = infoDB.whatsapp;
                }
            }

            const nombre = `${cli.nombres || ''} ${cli.apellidos || ''}`.trim().toUpperCase();
            const iN = (cli.nombres || '').trim().charAt(0);
            const iA = (cli.apellidos || '').trim().charAt(0);
            const u4 = (cli.cedula || '').trim().slice(-4);
            const refFinal = `${iN}${iA}-${u4}`.toUpperCase();

            let creText = "CRE # ?";
            const lblRef = document.getElementById('lbl-recaudacion-ref');
            if (lblRef && lblRef.innerText) {
                const match = lblRef.innerText.match(/CRE\s*#[^|]+/);
                if (match) {
                    const textoCrudo = match[0].trim();
                    const matchLetra = textoCrudo.match(/\[(.*?)\]/);
                    creText = (matchLetra && matchLetra[1]) ? `CRE #${matchLetra[1]}` : textoCrudo;
                }
            }

            const ahora = new Date();
            const dias = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
            const meses = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

            let horas = ahora.getHours();
            const minutos = String(ahora.getMinutes()).padStart(2, '0');
            const ampm = horas >= 12 ? 'p.m.' : 'a.m.';
            horas = horas % 12 || 12;

            const fechaHoraTxt = `${dias[ahora.getDay()]} ${String(ahora.getDate()).padStart(2, '0')}/${meses[ahora.getMonth()]}/${ahora.getFullYear()} | ${String(horas).padStart(2, '0')}:${minutos} ${ampm}`;

            const { data: todosLosPagos } = await supabaseClient.from('historial_pagos').select('abono_total').eq('id_credito', abonoActual.id_credito);
            let pagadoTotalActualizado = 0;
            if (todosLosPagos) {
                pagadoTotalActualizado = todosLosPagos.reduce((sum, p) => sum + parseFloat(p.abono_total || 0), 0);
            }

            const saldoConMora = parseFloat(creditoAct.total_pagar) + parseFloat(creditoAct.monto_mora || 0);
            const nuevoSaldoFinal = Math.max(0, saldoConMora - pagadoTotalActualizado);

            const cuotasTotales = parseInt(creditoAct.num_cuotas) || 1;
            const valorDeCuota = parseFloat(creditoAct.valor_cuota) || 1;
            let cuotasPendientes = Math.ceil(nuevoSaldoFinal / valorDeCuota);
            if (cuotasPendientes < 0) cuotasPendientes = 0;

            const metodoMayus = abonoActual.forma_pago ? abonoActual.forma_pago.toUpperCase() : 'EFECTIVO';
            const tieneBanco = abonoActual.forma_pago && abonoActual.forma_pago.toLowerCase() === 'transferencia' && abonoActual.detalles_banco;

            let infoMetodoSMS = `💳 Método: ${metodoMayus}`;
            let infoMetodoWA = `💳 *Método:* ${metodoMayus}`;
            if (tieneBanco) {
                infoMetodoSMS += `\n🏦 Banco: ${abonoActual.detalles_banco}`;
                infoMetodoWA += `\n🏦 *Banco:* ${abonoActual.detalles_banco}`;
            }

            // 📲 Formato Compacto para SMS
            const msjActualizacionSMS = `=== SISTEMA ALPHA (Actualización) ===\n${fechaHoraTxt}\n\n🆔 Ref: ${refFinal} | ${creText}\n👤 Cliente: ${nombre}\n\nHola, te notificamos un ajuste en tu historial tras nuestra revisión de caja.\n\n🔄 Pago Corregido: #${numPago}\n💰 Monto Exacto: $${nuevoMonto.toFixed(2)}\n📉 Nuevo Saldo: $${nuevoSaldoFinal.toFixed(2)}\n🔢 N° de Cuotas: ${cuotasPendientes}/${cuotasTotales}\n${infoMetodoSMS}\n\nLamentamos las molestias. ¡Gracias!\n🚫 NO RESPONDER A ESTE MENSAJE.`;

            // 💬 Formato Ejecutivo Enriquecido para WhatsApp
            const msjActualizacionWA = `🏛️ *SISTEMA ALPHA — COMPROBANTE DE AJUSTE*\n📅 _${fechaHoraTxt}_\n━━━━━━━━━━━━━━━━━━━━\n🆔 *Ref:* \`${refFinal} | ${creText}\`\n👤 *Cliente:* ${nombre}\n\n✏️ *CORRECCIÓN EN HISTORIAL DE PAGOS*\nEstimado cliente, tras nuestra auditoría de caja hemos actualizado los datos de su pago para mantener su cuenta al día:\n\n🔄 *Pago Corregido:* #${numPago}\n🔸 *Monto Anterior:* ~$${montoAnterior.toFixed(2)}~\n✅ *Monto Corregido:* *$${nuevoMonto.toFixed(2)}*\n📉 *Nuevo Saldo:* *$${nuevoSaldoFinal.toFixed(2)}*\n🔢 *Cuotas Pendientes:* ${cuotasPendientes} de ${cuotasTotales}\n${infoMetodoWA}\n━━━━━━━━━━━━━━━━━━━━\n🛡️ _Su historial y saldo han sido recalculados automáticamente._\n🙏 Lamentamos las molestias. ¡Gracias por su confianza!\n\n🚫 _Mensaje automático — Por favor no responder._`;

            await window.enviarComunicacionAlpha({
                canal: canalElegido,
                telefono: numeroCliente,
                nombreCliente: nombre,
                mensajeSMS: msjActualizacionSMS,
                mensajeWA: msjActualizacionWA,
                copiaGerenteSMS: true,
                etiquetaCopiaGerente: '[COPIA EDICIÓN ABONO]'
            });
        }

        alert("✅ Abono editado, saldos, cajas y FECHAS recalculadas exitosamente.");

        if (creditoSeleccionadoCobro) {
            await cargarEstadoCuentaCredito(creditoSeleccionadoCobro.id);
        }

        if (typeof inicializarModuloCapital === 'function') {
            await inicializarModuloCapital();
        }

    } catch (error) {
        alert("❌ Error al editar el abono: " + error.message);
    }
}

// -------------------------------------------------------------------------
// 🚫 2. ELIMINAR ABONO (Auditoría Avanzada + Ajuste Cajas + SMS + REVERSA FECHAS)
// -------------------------------------------------------------------------
// -------------------------------------------------------------------------
// 🚫 2. ELIMINAR ABONO (Bóveda + Cajas + Fechas + Central Unificada)
// -------------------------------------------------------------------------
async function eliminarAbono(idAbono) {
    const idNum = parseInt(idAbono);
    const esValido = await validarRegla24HorasAbono(idNum);
    if (!esValido) return;

    if (!confirm("⚠️ ALERTA DE AUDITORÍA GERENCIAL ⚠️\n\n¿Estás absolutamente seguro de ELIMINAR este abono de la historia?\nEl saldo de la deuda del cliente volverá a subir y las cajas se ajustarán.")) return;

    // 🪟 NUEVA VENTANA MODERNA DE 4 BOTONES (Reemplaza al confirm viejo)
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

    try {
        // 🔥 EXTRAER EL 'CRE' DESDE LA PANTALLA ANTES DE BORRAR Y LIMPIAR CORCHETES
        let creText = "CRE # ?";
        const lblRef = document.getElementById('lbl-recaudacion-ref');
        if (lblRef && lblRef.innerText) {
            const match = lblRef.innerText.match(/CRE\s*#[^|]+/);
            if (match) {
                const textoCrudo = match[0].trim();
                const matchLetra = textoCrudo.match(/\[(.*?)\]/);
                creText = matchLetra && matchLetra[1] ? `CRE #${matchLetra[1]}` : textoCrudo;
            }
        }

        // 1. PRIMERO: Recuperamos los datos del abono original
        const { data: abonoABorrar, error: errLectura } = await supabaseClient
            .from('historial_pagos')
            .select('*')
            .eq('id', idNum)
            .single();

        if (errLectura || !abonoABorrar) {
            alert("⚠️ Error: No se pudo leer el abono para su auditoría.");
            return;
        }

        const { data: creditoAct } = await supabaseClient.from('creditos').select('*').eq('id', abonoABorrar.id_credito).single();

        // 2. SEGUNDO: Guardamos TODO en la Bóveda de Eliminados (Papelera)
        const { error: errAuditoria } = await supabaseClient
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
            alert("⚠️ Error: No se pudo guardar el respaldo. Anulación cancelada.");
            return;
        }

        // 3. TERCERO: Eliminamos de la tabla activa
        const { error: errBorrado } = await supabaseClient.from('historial_pagos').delete().eq('id', idNum);
        if (errBorrado) throw errBorrado;

        // =================================================================
        // 🔥 MAGIA DE AUDITORÍA: REVERTIR EL CAPITAL EN CAJA
        // =================================================================
        const capitalReversar = parseFloat(abonoABorrar.monto_capital || 0);

        if (capitalReversar > 0) {
            const metodoPago = abonoABorrar.forma_pago || 'efectivo';
            const tipoCaja = (metodoPago.toLowerCase() === 'transferencia' || metodoPago.toLowerCase() === 'banco') ? 'banco' : 'efectivo';

            const { data: cajasTarget, error: errCajas } = await supabaseClient
                .from('cajas_capital')
                .select('id, saldo_actual')
                .eq('tipo', tipoCaja)
                .order('id', { ascending: true })
                .limit(1);

            if (!errCajas && cajasTarget && cajasTarget.length > 0) {
                const cajaId = cajasTarget[0].id;
                const saldoActualCaja = parseFloat(cajasTarget[0].saldo_actual || 0);
                const nuevoSaldoCaja = saldoActualCaja - capitalReversar;

                await supabaseClient.from('cajas_capital').update({ saldo_actual: nuevoSaldoCaja }).eq('id', cajaId);

                const cliInfo = creditoSeleccionadoCobro.clientes || {};
                const nomCliente = `${cliInfo.nombres || ''} ${cliInfo.apellidos || ''}`.toUpperCase().trim();

                await supabaseClient.from('historial_capital').insert([{
                    caja_id: cajaId,
                    monto: -capitalReversar,
                    concepto: `REVERSO DE ANULACIÓN: Abono #${abonoABorrar.numero_pago} | ${creText} | ${nomCliente} (Eliminado)`
                }]);
            }
        }

        // =================================================================
        // 🚀 🔥 RECALCULAR FECHA DE VENCIMIENTO (SISTEMA DELTA ALPHA) 🔥
        // =================================================================
        if (creditoAct) {
            try {
                const oldMonto = parseFloat(abonoABorrar.abono_total || 0);

                const { data: todosPagosActuales } = await supabaseClient
                    .from('historial_pagos')
                    .select('abono_total')
                    .eq('id_credito', creditoAct.id);

                let pagadoTotalActualizado = 0;
                if (todosPagosActuales) {
                    pagadoTotalActualizado = todosPagosActuales.reduce((acc, p) => acc + parseFloat(p.abono_total || 0), 0);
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

                    await supabaseClient
                        .from('creditos')
                        .update({ fecha_vencimiento_actual: nuevaFechaCalculada })
                        .eq('id', creditoAct.id);

                    if (creditoSeleccionadoCobro) creditoSeleccionadoCobro.fecha_vencimiento_actual = nuevaFechaCalculada;
                }
            } catch (errorFecha) {
                console.error("Error al recalcular la fecha en eliminación:", errorFecha);
            }
        }

        // =================================================================
        // 📡 NOTIFICACIÓN UNIFICADA DE ANULACIÓN (WHATSAPP / SMS / AMBOS)
        // =================================================================
        if (canalElegido !== 'ninguno' && creditoAct) {
            const cli = creditoSeleccionadoCobro.clientes || {};
            let numeroCliente = cli.whatsapp;

            if (!numeroCliente) {
                const { data: infoDB } = await supabaseClient.from('clientes').select('whatsapp').eq('id', creditoAct.cliente_id).single();
                if (infoDB && infoDB.whatsapp) numeroCliente = infoDB.whatsapp;
            }

            const nombre = `${cli.nombres || ''} ${cli.apellidos || ''}`.trim().toUpperCase();
            const iN = (cli.nombres || '').trim().charAt(0);
            const iA = (cli.apellidos || '').trim().charAt(0);
            const u4 = (cli.cedula || '').trim().slice(-4);
            const refFinal = `${iN}${iA}-${u4}`.toUpperCase();

            const ahora = new Date();
            const dias = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
            const meses = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

            let horas = ahora.getHours();
            const minutos = String(ahora.getMinutes()).padStart(2, '0');
            const ampm = horas >= 12 ? 'p.m.' : 'a.m.';
            horas = horas % 12 || 12;

            const fechaHoraTxt = `${dias[ahora.getDay()]} ${String(ahora.getDate()).padStart(2, '0')}/${meses[ahora.getMonth()]}/${ahora.getFullYear()} | ${String(horas).padStart(2, '0')}:${minutos} ${ampm}`;

            const montoReversado = parseFloat(abonoABorrar.abono_total || 0);
            const nuevoSaldoFinal = parseFloat(creditoSeleccionadoCobro.saldoNeto) + montoReversado;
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

            // 📲 Formato Compacto para SMS
            const msjAnulacionSMS = `=== SISTEMA ALPHA (Anulación Oficial) ===\n${fechaHoraTxt}\n\n🆔 Ref: ${refFinal} | ${creText}\n👤 Cliente: ${nombre}\n\nPor transparencia y control de auditoría, te notificamos que el siguiente abono ha sido ELIMINADO del sistema por una corrección interna.\n\n❌ Pago Anulado: #${abonoABorrar.numero_pago}\n💰 Monto Reversado: $${montoReversado.toFixed(2)}\n📈 Saldo Restablecido: $${nuevoSaldoFinal.toFixed(2)}\n🔢 Cuotas Pendientes: ${cuotasPendientes}/${cuotasTotales}\n${infoMetodoSMS}\n\nTu cuenta está protegida. Conserva este msj.\n🚫 NO RESPONDER A ESTE MENSAJE.`;

            // 💬 Formato Ejecutivo Enriquecido para WhatsApp
            const msjAnulacionWA = `🏛️ *SISTEMA ALPHA — ANULACIÓN OFICIAL*\n📅 _${fechaHoraTxt}_\n━━━━━━━━━━━━━━━━━━━━\n🆔 *Ref:* \`${refFinal} | ${creText}\`\n👤 *Cliente:* ${nombre}\n\n🚫 *COMPROBANTE DE ANULACIÓN DE PAGO*\nPor transparencia y control de auditoría, le notificamos que el siguiente abono ha sido *ELIMINADO* del sistema tras una corrección interna:\n\n❌ *Pago Anulado:* #${abonoABorrar.numero_pago}\n💸 *Monto Reversado:* ~$${montoReversado.toFixed(2)}~\n📈 *Saldo Restablecido:* *$${nuevoSaldoFinal.toFixed(2)}*\n🔢 *Cuotas Pendientes:* ${cuotasPendientes} de ${cuotasTotales}\n${infoMetodoWA}\n━━━━━━━━━━━━━━━━━━━━\n🛡️ _Su cuenta está protegida y su saldo fue restablecido automáticamente._\n📌 Conserve este comprobante para su respaldo.\n\n🚫 _Mensaje automático — Por favor no responder._`;

            await window.enviarComunicacionAlpha({
                canal: canalElegido,
                telefono: numeroCliente,
                nombreCliente: nombre,
                mensajeSMS: msjAnulacionSMS,
                mensajeWA: msjAnulacionWA,
                copiaGerenteSMS: true,
                etiquetaCopiaGerente: '[COPIA ANULACIÓN ABONO]'
            });
        }

        if (creditoSeleccionadoCobro.estado === 'finalizado') {
            await supabaseClient.from('creditos').update({ estado: 'activo' }).eq('id', creditoSeleccionadoCobro.id);
        }

        alert("✅ Abono borrado y FECHAS recalculadas. Respaldado en la bóveda de eliminados.");

        if (creditoSeleccionadoCobro) {
            await cargarEstadoCuentaCredito(creditoSeleccionadoCobro.id);
        }

        if (typeof inicializarModuloCapital === 'function') {
            await inicializarModuloCapital();
        }

    } catch (error) {
        alert("❌ Error al procesar la anulación: " + error.message);
    }
}

// -------------------------------------------------------------------------
// 📩 3. REENVIAR RECIBO DE ABONO (IMAGEN EN WHATSAPP + SMS + CENTRAL ALPHA)
// -------------------------------------------------------------------------
async function reenviarReciboAbono(idAbono) {
    // 1. Buscamos el abono específico dentro de nuestra lista en memoria
    const abono = abonosClienteActual.find(a => a.id == idAbono);
    if (!abono) {
        alert("⚠️ Error: No se encontró la información de este abono en el sistema.");
        return;
    }

    const numPago = abono.numero_pago || '?';
    const cli = creditoSeleccionadoCobro.clientes || {};
    const nombre = `${cli.nombres || ''} ${cli.apellidos || ''}`.trim().toUpperCase();

    // 2. 🪟 VENTANA MODERNA DE 4 BOTONES (Si elige "No enviar", salimos de una vez)
    const canalElegido = typeof window.elegirCanalComunicacionAlpha === 'function'
        ? await window.elegirCanalComunicacionAlpha({
            titulo: `Reenviar comprobante — Pago #${numPago}`,
            subtitulo: `👤 ${nombre} • $${parseFloat(abono.abono_total || 0).toFixed(2)}`,
            conImagen: true
        })
        : 'ninguno';

    if (canalElegido === 'ninguno') return;

    // 3. Decisión de cobro de $0.50 o cortesía
    const cobrarCosto = confirm(`¿Deseas incluir el recargo por reenvío del Pago #${numPago}?\n\n• Presione [ACEPTAR] si le va a cobrar los 0.50 ctv al cliente.\n• Presione [CANCELAR] si prefiere enviarlo totalmente GRATIS (Ayuda Social).`);

    const encabezadoSMS = cobrarCosto
        ? `=== SISTEMA ALPHA (Copia)(VAL 0.50 ctv) ===`
        : `=== SISTEMA ALPHA (Copia) ===`;

    try {
        // 4. Extracción directa y segura del número desde memoria o Supabase
        let numeroCliente = cli.whatsapp;

        if (!numeroCliente) {
            const idBuscado = creditoSeleccionadoCobro.cliente_id || cli.id;
            if (idBuscado) {
                const { data: infoClienteDB } = await supabaseClient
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

        // 5. Reconstrucción de la Referencia y CRE cifrado
        const iN = (cli.nombres || '').trim().charAt(0);
        const iA = (cli.apellidos || '').trim().charAt(0);
        const u4 = (cli.cedula || '').trim().slice(-4);
        const refFinal = `${iN}${iA}-${u4}`.toUpperCase();

        let creText = "CRE # ?";
        const lblRef = document.getElementById('lbl-recaudacion-ref');
        if (lblRef && lblRef.innerText) {
            const match = lblRef.innerText.match(/CRE\s*#[^|]+/);
            if (match) {
                const textoCrudo = match[0].trim();
                const matchLetra = textoCrudo.match(/\[(.*?)\]/);
                creText = (matchLetra && matchLetra[1]) ? `CRE #${matchLetra[1]}` : textoCrudo;
            }
        }

        // 6. Fecha y hora exacta del abono original
        const fPago = new Date(abono.fecha_pago);
        const dias = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
        const meses = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

        let horas = fPago.getHours();
        const minutos = String(fPago.getMinutes()).padStart(2, '0');
        const ampm = horas >= 12 ? 'p.m.' : 'a.m.';
        horas = horas % 12 || 12;

        const fechaHoraSMS = `${dias[fPago.getDay()]} ${String(fPago.getDate()).padStart(2, '0')}/${meses[fPago.getMonth()]}/${fPago.getFullYear()} | ${String(horas).padStart(2, '0')}:${minutos} ${ampm}`;

        // 7. Matemática reconstructiva: saldo y cuotas en ESE momento exacto
        const pagosHastaAqui = abonosClienteActual.filter(a => new Date(a.fecha_pago) <= fPago);
        const totalPagadoHastaAqui = pagosHastaAqui.reduce((sum, a) => sum + parseFloat(a.abono_total || 0), 0);

        let saldoEnEseMomento = parseFloat(creditoSeleccionadoCobro.total_pagar) - totalPagadoHastaAqui;
        if (saldoEnEseMomento < 0) saldoEnEseMomento = 0;

        const cuotasTotales = parseInt(creditoSeleccionadoCobro.num_cuotas) || 1;
        const valorDeCuota = parseFloat(creditoSeleccionadoCobro.valor_cuota) || 1;
        let cuotasPendientes = Math.ceil(saldoEnEseMomento / valorDeCuota);
        if (cuotasPendientes < 0) cuotasPendientes = 0;

        const metodoPago = abono.forma_pago || 'efectivo';
        const esTransferencia = metodoPago.toLowerCase() === 'transferencia' && abono.detalles_banco;

        let infoMetodo = `💳 Método: ${metodoPago.toUpperCase()}`;
        if (esTransferencia) {
            infoMetodo += `\n🏦 Banco: ${abono.detalles_banco}`;
        }

        // 8. 📲 Texto compacto para SMS
        const msjAbonoSMS = `${encabezadoSMS}\n${fechaHoraSMS}\n\n🆔 Ref: ${refFinal} | ${creText}\n👤 Cliente: ${nombre}\n\nHola, aquí tienes el respaldo de tu abono.\n\n✅ Pago: #${numPago}\n💰 Monto: $${parseFloat(abono.abono_total).toFixed(2)}\n📊 Saldo: $${saldoEnEseMomento.toFixed(2)}\n🔢 N° de Cuotas: ${cuotasPendientes}/${cuotasTotales}\n${infoMetodo}\n\nConserva este msj. ¡Gracias!\n🚫 POR FAVOR, NO RESPONDER A ESTE MENSAJE.`;

        // 9. 🖼️ Tarjeta en imagen + pie de foto ejecutivo para WhatsApp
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
                esCancelacionTotal: saldoEnEseMomento <= 0
            });

            const lineaCostoWA = cobrarCosto
                ? `💰 *Recargo por reenvío:* $0.50`
                : `🎁 *Envío de cortesía:* Sin costo`;
            const lineaBancoWA = esTransferencia
                ? `\n🏦 *Banco / Comprobante:* ${abono.detalles_banco}`
                : '';

            pieFotoWA = `📄 *SISTEMA ALPHA — COPIA DE COMPROBANTE*\n━━━━━━━━━━━━━━━━━━━━\nHola *${cli.nombres || nombre}*, aquí tiene el respaldo oficial de su *Pago #${numPago}*.\n\n${lineaCostoWA}${lineaBancoWA}\n━━━━━━━━━━━━━━━━━━━━\n📌 _Conserve esta imagen para su control._\n🚫 _Mensaje automático — Por favor no responder._`;
        }

        // 10. 🚀 Despacho unificado por la Central Alpha
        const estadoCobro = cobrarCosto ? "COBRADO $0.50" : "GRATIS";
        await window.enviarComunicacionAlpha({
            canal: canalElegido,
            telefono: numeroCliente,
            nombreCliente: nombre,
            mensajeSMS: msjAbonoSMS,
            mensajeWA: pieFotoWA,
            imagenBase64: imgBase64,
            copiaGerenteSMS: true,
            etiquetaCopiaGerente: `[AVISO REENVÍO ABONO - ${estadoCobro}]`
        });

    } catch (err) {
        alert("Error al procesar el reenvío de abono: " + err.message);
    }
}
// =========================================================================
// ⚡ SIMULADOR DE ENRUTAMIENTO EN VIVO (REGLA DE ORO ALPHA + BYPASS CONVENIOS)
// =========================================================================
// =========================================================================
// ⚡ SIMULADOR DE ENRUTAMIENTO EN VIVO (REGLA DE ORO ALPHA PURA)
// =========================================================================
function simularEnrutamientoFlujo(valor) {
    const monto = parseFloat(valor);
    if (isNaN(monto) || monto <= 0 || !creditoSeleccionadoCobro) return;

    // 🔥 REGLA DE ORO ALPHA: La mora es pura ganancia, se suma al interés esperado
    const moraExtra = parseFloat(creditoSeleccionadoCobro.monto_mora) || 0;
    const interesFaltantePorAsegurar = (interesTotalPactado + moraExtra) - interesYaPagado;
    
    let destinoInteres = 0; 
    let destinoCapital = 0;

    if (interesFaltantePorAsegurar > 0) {
        if (monto <= interesFaltantePorAsegurar) {
            destinoInteres = monto; 
            destinoCapital = 0;
            document.getElementById('sim-leyenda-fase').innerHTML = `👑 FASE 1: Asegurando Utilidades ($${(interesFaltantePorAsegurar - monto).toFixed(2)} restantes)`;
            document.getElementById('sim-leyenda-fase').style.color = "#ca8a04";
        } else {
            destinoInteres = interesFaltantePorAsegurar;
            destinoCapital = monto - interesFaltantePorAsegurar;
            document.getElementById('sim-leyenda-fase').innerHTML = `🚀 FRONTERA CRUZADA! Excedente ($${destinoCapital.toFixed(2)}) repone Capital.`;
            document.getElementById('sim-leyenda-fase').style.color = "#0284c7";
        }
    } else {
        destinoInteres = 0; 
        destinoCapital = monto;
        document.getElementById('sim-leyenda-fase').innerText = "🛡️ FASE 2: Interés blindado. Todo repone tu Capital.";
        document.getElementById('sim-leyenda-fase').style.color = "#10b981";
    }

    // Dibujamos los números finales en pantalla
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
// 🚀 INYECCIÓN OFICIAL DE COBRO A LA BASE DE DATOS, TICKET Y NOTIFICACIÓN SMS
// =========================================================================
// =========================================================================
// 🚀 INYECCIÓN OFICIAL DE COBRO A LA BASE DE DATOS, TICKET Y NOTIFICACIÓN
// =========================================================================
async function procesarCobroOficial() {
    const montoInput = parseFloat(document.getElementById('monto-cobro-input').value);
    const metodoPago = document.getElementById('metodo-pago-seleccionado').value;
    const detallesBanco = document.getElementById('input-detalles-banco').value.trim();

    if (isNaN(montoInput) || montoInput <= 0 || !creditoSeleccionadoCobro) {
        alert("⚠️ Por favor introduce un monto de abono válido.");
        return;
    }

    if (metodoPago === 'transferencia' && detallesBanco === '') {
        alert("⚠️ Seleccionaste Transferencia. Por favor ingresa los datos del banco o comprobante.");
        return;
    }

    // 🔥 REGLA DE ORO ALPHA: Calculamos el límite real sumando la mora al saldo
    const moraExtra = parseFloat(creditoSeleccionadoCobro.monto_mora) || 0;
    const saldoRealTotal = parseFloat(creditoSeleccionadoCobro.saldoNeto) + moraExtra;

    if (montoInput > saldoRealTotal) {
        alert(`⚠️ Alerta: El abono no puede ser mayor al saldo pendiente actual ($${saldoRealTotal.toFixed(2)}).`);
        return;
    }

    const confirmar = confirm(`¿Estás seguro de registrar un cobro de $${montoInput.toFixed(2)} en ${metodoPago.toUpperCase()}?`);
    if (!confirmar) return;

    // 🪟 NUEVA VENTANA MODERNA DE 4 BOTONES (Reemplaza al prompt viejo)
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

    try {
        // 🌟 MAGIA 1: Traemos todos los pagos previos de la BD para sumar los pedacitos
        const { data: pagosPrevios } = await supabaseClient
            .from('historial_pagos')
            .select('abono_total')
            .eq('id_credito', creditoSeleccionadoCobro.id);

        let totalAbonadoPrevio = 0;
        if (pagosPrevios) {
            totalAbonadoPrevio = pagosPrevios.reduce((acc, p) => acc + (parseFloat(p.abono_total) || 0), 0);
        }
        const numeroNuevoPago = (pagosPrevios ? pagosPrevios.length : 0) + 1;

        // 🔥 REGLA DE ORO ALPHA: Asignamos la mora a la Bóveda de Interés
        const interesFaltantePorAsegurar = (interesTotalPactado + moraExtra) - interesYaPagado;
        let finalInteres = 0; let finalCapital = 0;

        if (interesFaltantePorAsegurar > 0) {
            if (montoInput <= interesFaltantePorAsegurar) {
                finalInteres = montoInput;
            } else {
                finalInteres = interesFaltantePorAsegurar;
                finalCapital = montoInput - interesFaltantePorAsegurar;
            }
        } else {
            finalCapital = montoInput;
        }

        // 1. REGISTRAR EL PAGO EN EL HISTORIAL
        const { error: errorHistorial } = await supabaseClient
            .from('historial_pagos')
            .insert([{
                id_credito: creditoSeleccionadoCobro.id,
                abono_total: montoInput,
                monto_interes: finalInteres,
                monto_capital: finalCapital,
                forma_pago: metodoPago,
                detalles_banco: detallesBanco,
                fecha_pago: new Date().toISOString(),
                numero_pago: numeroNuevoPago
            }]);

        if (errorHistorial) throw errorHistorial;

        // =================================================================
        // 🔥 MAGIA DE CAPITAL: INYECTAR EL RETORNO DE CAPITAL A LAS CAJAS
        // =================================================================
        if (finalCapital > 0) {
            const tipoCaja = metodoPago === 'transferencia' ? 'banco' : 'efectivo';

            const { data: cajasTarget, error: errCajas } = await supabaseClient
                .from('cajas_capital')
                .select('id, saldo_actual')
                .eq('tipo', tipoCaja)
                .order('id', { ascending: true })
                .limit(1);

            if (!errCajas && cajasTarget && cajasTarget.length > 0) {
                const cajaId = cajasTarget[0].id;
                const saldoActualCaja = parseFloat(cajasTarget[0].saldo_actual || 0);
                const nuevoSaldoCaja = saldoActualCaja + finalCapital;

                await supabaseClient
                    .from('cajas_capital')
                    .update({ saldo_actual: nuevoSaldoCaja })
                    .eq('id', cajaId);

                const cli = creditoSeleccionadoCobro.clientes || {};
                const nombreCliente = `${cli.nombres || ''} ${cli.apellidos || ''}`.toUpperCase().trim();

                let creTextHistorial = "CRE # ?";
                const lblRefH = document.getElementById('lbl-recaudacion-ref');
                if (lblRefH && lblRefH.innerText) {
                    const matchH = lblRefH.innerText.match(/CRE\s*#[^|]+/);
                    if (matchH) {
                        const textoCrudoH = matchH[0].trim();
                        const matchLetraH = textoCrudoH.match(/\[.*?\]/);
                        creTextHistorial = matchLetraH ? `CRE #${matchLetraH[0]}` : textoCrudoH;
                    }
                }

                await supabaseClient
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

        // =================================================================
        // 🧮 CÁLCULO DE SALDO RESIDUAL Y VALIDACIÓN DE LIQUIDACIÓN
        // =================================================================
        const nuevoSaldo = parseFloat((saldoRealTotal - montoInput).toFixed(2));
        const esCancelacionTotal = nuevoSaldo <= 0;

        // =================================================================
        // 🔥 EXTRACCIÓN DIRECTA DEL WHATSAPP
        // =================================================================
        const cli = creditoSeleccionadoCobro.clientes || {};
        let numeroCliente = cli.whatsapp;

        if (!numeroCliente) {
            const { data: infoClienteDB } = await supabaseClient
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

            let creText = "CRE # ?";
            const lblRef = document.getElementById('lbl-recaudacion-ref');
            if (lblRef && lblRef.innerText) {
                const match = lblRef.innerText.match(/CRE\s*#[^|]+/);
                if (match) {
                    const textoCrudo = match[0].trim();
                    const matchLetra = textoCrudo.match(/\[.*?\]/);
                    creText = matchLetra ? `CRE #${matchLetra[0]}` : textoCrudo;
                }
            }

            const ahora = new Date();
            const dias = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
            const meses = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
            let horas = ahora.getHours();
            let minutos = String(ahora.getMinutes()).padStart(2, '0');
            const ampm = horas >= 12 ? 'p.m.' : 'a.m.';
            horas = horas % 12; horas = horas ? horas : 12;
            const fechaHoraComprobante = `${dias[ahora.getDay()]} ${String(ahora.getDate()).padStart(2, '0')}/${meses[ahora.getMonth()]}/${String(ahora.getFullYear()).slice(-2)} | ${String(horas).padStart(2, '0')}:${minutos} ${ampm}`;

            const cuotasTotales = parseInt(creditoSeleccionadoCobro.num_cuotas) || 1;
            const valorDeCuota = parseFloat(creditoSeleccionadoCobro.valor_cuota) || 1;
            let cuotasPendientes = Math.ceil(nuevoSaldo / valorDeCuota);
            if (cuotasPendientes < 0) cuotasPendientes = 0;

            let infoMetodo = `💳 Método: ${metodoPago.toUpperCase()}`;
            if (metodoPago === 'transferencia' && detallesBanco !== "") {
                infoMetodo += `\n🏦 Banco: ${detallesBanco}`;
            }

            const msjSalida = esCancelacionTotal
                ? `=== SISTEMA ALPHA ===\n${fechaHoraComprobante}\n\n🆔 Ref: ${refFinal} | ${creText}\n👤 Cliente: ${nombre}\n\n🎉 ¡CONTRATO CANCELADO AL 100%! 🎉\n\nTe notificamos de manera oficial que tu crédito ha sido liquidado exitosamente en nuestra base de datos.\n\n✅ Pago de Cierre: #${numeroNuevoPago}\n💰 Monto Recibido: $${montoInput.toFixed(2)}\n📉 Saldo Pendiente: $0.00\n${infoMetodo}\n📊 Récord Crediticio: EXCELENTE / IMPECABLE\n\nQueremos agradecer enormemente tu compromiso y puntualidad. ¡Tienes las puertas totalmente abiertas para tu siguiente solicitud cuando la requieras! 🚀\n\n🚫 POR FAVOR, NO RESPONDER A ESTE MENSAJE.`
                : `=== SISTEMA ALPHA ===\n${fechaHoraComprobante}\n\n🆔 Ref: ${refFinal} | ${creText}\n👤 Cliente: ${nombre}\n\nHola, aquí tienes el respaldo de tu abono.\n\n✅ Pago: #${numeroNuevoPago}\n💰 Monto: $${montoInput.toFixed(2)}\n📉 Saldo: $${nuevoSaldo.toFixed(2)}\n🔢 Cuotas: ${cuotasPendientes}/${cuotasTotales}\n${infoMetodo}\n\nConserva este msj. ¡Gracias!\n🚫 POR FAVOR, NO RESPONDER A ESTE MENSAJE.`;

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
                    esCancelacionTotal
                });

                const infoBancoWA = (metodoPago.toLowerCase() === 'transferencia' && detallesBanco)
                    ? `\n🏦 Banco / Comprobante: ${detallesBanco}`
                    : '';

                pieFoto = esCancelacionTotal
                    ? `🎉 ¡Felicidades ${cli.nombres}! Tu crédito ha sido cancelado al 100%.${infoBancoWA}`
                    : `✅ Hola ${cli.nombres}, aquí tienes el comprobante de tu Pago #${numeroNuevoPago}.${infoBancoWA}`;
            }

            await window.enviarComunicacionAlpha({
                canal: canalElegido,
                telefono: numeroCliente,
                nombreCliente: nombre,
                mensajeSMS: msjSalida,
                mensajeWA: pieFoto,
                imagenBase64: imgBase64,
                copiaGerenteSMS: true,
                etiquetaCopiaGerente: esCancelacionTotal ? '[COPIA LIQUIDACIÓN]' : '[COPIA NUEVO ABONO]'
            });
        }

        if (esCancelacionTotal) {
            await supabaseClient
                .from('creditos')
                .update({ estado: 'finalizado', acuerdo_pago: '' })
                .eq('id', creditoSeleccionadoCobro.id);
        }

        // =================================================================
        // 🔥 TICKET DIGITAL DINÁMICO
        // =================================================================
        const ticketDiv = document.createElement('div');

        ticketDiv.style.cssText = esCancelacionTotal
            ? "position:fixed; top:15%; left:30%; width:40%; background:white; padding:30px; border-radius:15px; box-shadow:0 10px 25px rgba(0,0,0,0.3); z-index:9999; border:3px solid #8b5cf6; text-align:center;"
            : "position:fixed; top:15%; left:30%; width:40%; background:white; padding:30px; border-radius:15px; box-shadow:0 10px 25px rgba(0,0,0,0.3); z-index:9999; border:2px solid #10b981; text-align:center;";

        const f = new Date();
        const fechaHoraExacta = `${f.toLocaleDateString()} ${f.getHours()}:${String(f.getMinutes()).padStart(2, '0')}`;

        let btnWhatsApp = "";
        if (numeroCliente) {
            let numeroWA = numeroCliente.toString().trim();
            if (numeroWA.startsWith('0')) numeroWA = numeroWA.substring(1);

            const extraBanco = (metodoPago.toLowerCase() === 'transferencia' && detallesBanco) ? ` (${detallesBanco})` : '';
            const msjWP = esCancelacionTotal
                ? `¡Felicidades ${cli.nombres}! Confirmamos tu pago final de $${montoInput.toFixed(2)}${extraBanco}. Tu crédito ha sido CANCELADO AL 100% con récord impecable. ¡Gracias por tu puntualidad! 🚀`
                : `Hola ${cli.nombres}, confirmamos tu PAGO #${numeroNuevoPago} de $${montoInput.toFixed(2)}${extraBanco}. ¡Gracias por tu puntualidad!`;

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
            <p style="font-size:14px; color:#475569; margin-bottom:15px;">📅 ${fechaHoraExacta}</p>
            <div style="text-align:left; font-family:monospace; background:#f8fafc; padding:15px; border-radius:8px;">
                <p><strong>Cliente:</strong> ${cli.nombres} ${cli.apellidos}</p>
                <p><strong>Total Abono:</strong> $${montoInput.toFixed(2)}</p>
                <hr style="border: 1px dashed #cbd5e1;">
                <p style="color:#ca8a04;">💼 Interés: $${finalInteres.toFixed(2)}</p>
                <p style="color:#0284c7;">🏦 Capital: $${finalCapital.toFixed(2)}</p>
                <hr style="border: 1px dashed #cbd5e1;">
                <p><strong>Método:</strong> ${metodoPago.toUpperCase()}</p>
                ${esCancelacionTotal
                    ? `<p style="color:#166534; font-weight:900; text-align:center; margin-top:10px; font-size:14px;">🎉 SALDO PENDIENTE: $0.00 🎉</p>`
                    : `<p><strong>Saldo Restante:</strong> $${nuevoSaldo.toFixed(2)}</p>`
                }
            </div>
            <div style="margin-top:20px; display: flex; gap: 10px; justify-content: center;">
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
            } else {
                cargarEstadoCuentaCredito(idCreditoActual);
            }
        };

        document.getElementById('monto-cobro-input').value = "";
        document.getElementById('input-detalles-banco').value = "";

        // 🔥 Limpiar los nuevos selectores VIP
        if (document.getElementById('select-banco')) document.getElementById('select-banco').value = "";
        if (document.getElementById('input-referencia')) document.getElementById('input-referencia').value = "";

        if (typeof cambiarMetodoPago === 'function') cambiarMetodoPago('efectivo');

        if (typeof cargarDatosCapital === 'function') cargarDatosCapital();

        // =================================================================
        // 🚀 NUEVO: REPROGRAMAR LA FECHA DE COBRO (CEREBRO DE PAGOS PARCIALES)
        // =================================================================
        if (!esCancelacionTotal && creditoSeleccionadoCobro.fecha_vencimiento_actual) {
            try {
                // 🔥 EL CANDADO DEL GERENTE (REGLA DE ALERTAS) 🔥
                const fVenc = new Date(creditoSeleccionadoCobro.fecha_vencimiento_actual + 'T12:00:00');
                const fHoy = new Date();

                fVenc.setHours(0, 0, 0, 0);
                fHoy.setHours(0, 0, 0, 0);

                // Si la fecha de vencimiento es de AYER o más antigua, está atrapado en Alertas.
                const estaEnAlertas = fVenc.getTime() < fHoy.getTime();

                if (estaEnAlertas) {
                    console.log("🔒 Candado Alpha Activo: El cliente está en mora. La fecha de vencimiento ha sido bloqueada.");
                } else {
                    const { data: dbCredito } = await supabaseClient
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

                        await supabaseClient
                            .from('creditos')
                            .update({ fecha_vencimiento_actual: nuevaFechaVenc })
                            .eq('id', creditoSeleccionadoCobro.id);

                        creditoSeleccionadoCobro.fecha_vencimiento_actual = nuevaFechaVenc;
                    }
                }
            } catch (errorFecha) {
                console.error("Error moviendo la fecha:", errorFecha);
            }
        }
        // =================================================================

    } catch (err) {
        alert("Error crítico al registrar abono: " + err.message);
    }
}

// =========================================================================
// 🔄 UNIR BANCO Y REFERENCIA AUTOMÁTICAMENTE
// =========================================================================
// =========================================================================
// 🔄 UNIR BANCO Y REFERENCIA AUTOMÁTICAMENTE (CON SIGNO # VIP)
// =========================================================================
function unirDetallesTransferencia() {
    const banco = document.getElementById('select-banco').value;
    const ref = document.getElementById('input-referencia').value.trim();
    const inputOculto = document.getElementById('input-detalles-banco');
    
    if (banco && ref) {
        // 🔥 Aquí está la magia: le inyectamos el espacio y el # automáticamente
        inputOculto.value = `${banco} #${ref}`; 
    } else {
        inputOculto.value = ""; 
    }
}


// =========================================================================
// 📄 GENERADOR DE ESTADO DE CUENTA CORPORATIVO (PDF) BLINDADO V2
// =========================================================================
async function generarEstadoCuentaPDF() {
    if (!creditoSeleccionadoCobro || !abonosClienteActual) {
        alert("⚠️ Por favor, selecciona un cliente y un crédito primero.");
        return;
    }

    try {
        const cli = creditoSeleccionadoCobro.clientes;
        const nombreCompleto = `${cli.nombres} ${cli.apellidos}`.toUpperCase();
        
        // 1. EXTRAER EL CRE CIFRADO
        let creText = "CRE # ?";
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

        // 2. FORMATEAR LA FECHA ORIGINAL DEL CRÉDITO (CON MES EN LETRAS)
        let fechaEmisionCredito = "Fecha no disponible";
        if (creditoSeleccionadoCobro.fecha_emision) {
            const fObj = new Date(creditoSeleccionadoCobro.fecha_emision);
            const mesesArr = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
            const diaSemana = fObj.toLocaleDateString('es-EC', { weekday: 'long' });
            const diaSemanaLimpio = diaSemana.charAt(0).toUpperCase() + diaSemana.slice(1);
            const numDia = String(fObj.getDate()).padStart(2, '0');
            const mesNombre = mesesArr[fObj.getMonth()];
            const anio = fObj.getFullYear();
            
            fechaEmisionCredito = `${diaSemanaLimpio} ${numDia}/${mesNombre}/${anio}`;
        }

        // Inicializar jsPDF
        const { jsPDF } = window.jspdf;
        const doc = new jsPDF();

        // --- ENCABEZADO CORPORATIVO ---
        doc.setFontSize(22);
        doc.setTextColor(16, 185, 129); // Verde Alpha
        doc.text("SISTEMA ALPHA V5", 14, 20);
        
        doc.setFontSize(12);
        doc.setTextColor(0, 0, 0);
        doc.text("ESTADO DE CUENTA OFICIAL", 14, 28);
        
        doc.setFontSize(10);
        doc.setTextColor(100, 100, 100);
        const hoy = new Date().toLocaleDateString('es-EC', { year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' });
        doc.text(`Impreso: ${hoy}`, 14, 34);

       // --- 🧠 CEREBRO DEL PDF INTELIGENTE: LEER LA PANTALLA ---
        const panelUI = document.body.innerText;
        
        // 1. Detectar Estados Especiales Visuales (Ojos del PDF)
        const tieneBannerAcuerdo = panelUI.includes("ACUERDO DE REFINANCIAMIENTO ACTIVO");
        const esRefinanciado = panelUI.includes("(Capital Refinanciado)");
        const incluyeMora = panelUI.includes("de mora)");
        
        let textoAcuerdo = "Acuerdo de Refinanciamiento";
        if (tieneBannerAcuerdo) {
            const match = panelUI.match(/ACUERDO DE REFINANCIAMIENTO ACTIVO[\s\S]*?"([^"]+)"/i);
            if (match) textoAcuerdo = match[1];
        }

        // --- DATOS DEL CLIENTE Y CRÉDITO ---
        doc.setDrawColor(200, 200, 200);
        doc.line(14, 38, 196, 38); // Línea separadora
        
        let startYDatos = 46; 

        // 🌟 BANNER AMARILLO VIP (Solo si está visible en pantalla) 🌟
        if (tieneBannerAcuerdo) {
             doc.setFillColor(254, 240, 138); 
             doc.roundedRect(14, 42, 182, 12, 2, 2, 'F');
             doc.setTextColor(161, 98, 7); 
             doc.setFontSize(10);
             doc.setFont(undefined, 'bold');
             doc.text("ACUERDO DE REFINANCIAMIENTO ACTIVO", 20, 47);
             doc.setFont(undefined, 'normal');
             doc.text(`"${textoAcuerdo}"`, 20, 52);
             startYDatos = 62; 
             doc.setTextColor(0, 0, 0); 
        }

        doc.setFontSize(11);
        doc.setTextColor(0, 0, 0);
        
        // Columna Izquierda 
        doc.text(`Cliente: ${nombreCompleto}`, 14, startYDatos);
        doc.text(`Cédula: ${cli.cedula}`, 14, startYDatos + 6);
        doc.text(`Referencia: ${creText}`, 14, startYDatos + 12); 
        doc.text(`Fecha de Crédito: ${fechaEmisionCredito}`, 14, startYDatos + 18); 

       // Columna Derecha (Valores base)
        let totalPagar = parseFloat(creditoSeleccionadoCobro.total_pagar).toFixed(2);
        
        // 🔥 🧠 CEREBRO VIP: Leer el "Total original" directo de la pantalla
        const matchTotal = panelUI.match(/Total del Crédito original:\s*\$([\d,.]+)/i);
        if (matchTotal) {
            totalPagar = matchTotal[1]; // Atrapamos el 120.00 limpiecito que se ve en la interfaz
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

        // 🔥 🧠 RENDERIZADO INTELIGENTE DEL SALDO SEGÚN LA PANTALLA 🔥
        let inicioTablaY = startYDatos + 32; 

        if (esRefinanciado) {
            // Caso 1: Botón Morado (Capital Refinanciado detectado en pantalla)
            doc.setTextColor(147, 51, 234); // Color Morado elegante
            doc.setFont(undefined, 'bold');
            doc.text(`Estado: CAPITAL REFINANCIADO`, 120, startYDatos + 18);
            doc.setTextColor(0, 0, 0);
            doc.text(`Saldo Pendiente Actual: $${saldoActual}`, 120, startYDatos + 24);
            doc.setFont(undefined, 'normal');
            inicioTablaY = startYDatos + 36;
            
      } else if (incluyeMora) {
            // Caso 2: Tiene Mora en pantalla
            const moraPDF = parseFloat(creditoSeleccionadoCobro.monto_mora) || 0;
            doc.setTextColor(220, 38, 38); 
            doc.setFont(undefined, 'bold');
            doc.text(`Mora Acumulada: $${moraPDF.toFixed(2)}`, 120, startYDatos + 18);
            
            doc.setTextColor(0, 0, 0);
            const deudaTotalMora = (parseFloat(saldoActual) + moraPDF).toFixed(2);
            doc.text(`Deuda Total a Pagar: $${deudaTotalMora}`, 120, startYDatos + 24);
            
            // 🔥 VIP: Eliminamos el "Saldo de Capital" para evitar excusas del cliente
            doc.setFont(undefined, 'normal');
            inicioTablaY = startYDatos + 36; // Subimos la tabla un poquito para compensar el espacio
            
        } else {
            // Caso 3: Crédito normal al día
            doc.setFont(undefined, 'bold');
            doc.text(`Saldo Pendiente (Al día): $${saldoActual}`, 120, startYDatos + 18);
            doc.setFont(undefined, 'normal');
            inicioTablaY = startYDatos + 28;
        }
        // --- MATEMÁTICA PARA LA TABLA HISTÓRICA ---
        let abonosOrdenados = [...abonosClienteActual].sort((a, b) => new Date(a.fecha_pago) - new Date(b.fecha_pago));
        
        let saldoEnTransito = parseFloat(creditoSeleccionadoCobro.total_pagar);
        const filasTabla = [];

        abonosOrdenados.forEach((abono) => {
            const fPago = new Date(abono.fecha_pago);
            const diaNombre = fPago.toLocaleDateString('es-EC', { weekday: 'short' }); 
            
            const mesesArr = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
            const numDia = String(fPago.getDate()).padStart(2, '0');
            const mesNombre = mesesArr[fPago.getMonth()];
            const anio = fPago.getFullYear();
            
            const diaNum = `${numDia}/${mesNombre}/${anio}`; 
            const horaExacta = fPago.toLocaleTimeString('es-EC', { hour: '2-digit', minute: '2-digit' }); 
            
            const fechaTabla = `${diaNombre}. ${diaNum} - ${horaExacta}`;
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
// --- DIBUJAR LA TABLA PRINCIPAL ---
        doc.autoTable({
            startY: inicioTablaY, // Variable Dinámica que respeta el espacio
            head: [['N° Pago', 'Fecha y Hora Exacta', 'Método', 'Abono', 'Saldo Restante']],
            body: filasTabla,
            theme: 'striped',
            headStyles: { fillColor: [15, 23, 42] }, 
            styles: { fontSize: 9, cellPadding: 3 }, 
            columnStyles: {
                0: { halign: 'center', cellWidth: 15 },
                1: { cellWidth: 55 },
                3: { halign: 'right', fontStyle: 'bold', textColor: [16, 185, 129] }, 
                4: { halign: 'right', fontStyle: 'bold' } 
            }
        });

        let finalY = doc.lastAutoTable.finalY || inicioTablaY;

        // 📜 --- ANEXO SEGURO: HISTORIAL DE CASTIGOS (CONECTADO A SUPABASE) --- 📜
        try {
            // Vamos directo a la base de datos a traer las moras de este crédito
            const { data: historial, error } = await supabaseClient
                .from('historial_moras')
                .select('*')
                .eq('credito_id', creditoSeleccionadoCobro.id)
                .order('fecha_registro', { ascending: false });

            if (!error && historial && historial.length > 0) {
                finalY += 10; // Espacio estético después de la primera tabla
                
                // Título del anexo
                doc.setFontSize(10);
                doc.setTextColor(220, 38, 38); 
                doc.setFont(undefined, 'bold');
                doc.text("ANEXO: HISTORIAL DE SANCIONES Y REFINANCIAMIENTOS", 14, finalY);
                
                // Mapeo usando los nombres de columna correctos de su base de datos
                const filasCastigos = historial.map(h => {
                    const f = new Date(h.fecha_registro);
                    const mesesArr = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
                    const fechaStr = `${f.getDate()} ${mesesArr[f.getMonth()]} ${f.getFullYear()}`; 
                    
                    const tipo = h.tipo_accion || "Mora s/ Capital";
                    const monto = parseFloat(h.monto_castigo || 0).toFixed(2);
                    
                    return [fechaStr, tipo, `$${monto}`];
                });

                // Dibujar la tabla de castigos en el PDF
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
                
                finalY = doc.lastAutoTable.finalY; // Actualizamos el nivel para el pie de página
            }
        } catch (errSupabase) {
            console.warn("No se pudo cargar el historial de moras para el PDF", errSupabase);
        }

        // --- PIE DE PÁGINA LEGAL ---
        doc.setFontSize(9);
        doc.setTextColor(150, 150, 150);
        doc.setFont(undefined, 'normal');
        doc.text("Este documento es un comprobante de auditoría emitido por Sistema Alpha V5.", 14, finalY + 15);
        doc.text("Las fechas y horas exactas garantizan la validez e inmutabilidad de cada abono.", 14, finalY + 20);

        // --- DESCARGAR EL PDF ---
        doc.save(`Estado_Cuenta_${cli.cedula}.pdf`);
        
    } catch (error) {
        alert("❌ Error al generar el PDF: " + error.message);
        console.error(error);
    }
}
// =========================================================================
// 📲 ENVÍO DE ESTADO DE CUENTA (WHATSAPP EJECUTIVO / SMS / AMBOS - PC)
// =========================================================================
async function enviarResumenSMS() {
    if (!creditoSeleccionadoCobro) {
        alert("⚠️ Selecciona un cliente primero.");
        return;
    }

    // 🛡️ BLINDAJE DE DATOS
    let cli = creditoSeleccionadoCobro.clientes || {};
    let numeroCliente = cli.whatsapp;

    try {
        if (!numeroCliente || numeroCliente.trim() === "") {
            const { data: infoDB } = await supabaseClient
                .from('clientes')
                .select('whatsapp')
                .eq('id', creditoSeleccionadoCobro.cliente_id)
                .single();
            if (infoDB && infoDB.whatsapp) numeroCliente = infoDB.whatsapp;
        }

        if (!numeroCliente || numeroCliente.trim() === "") {
            alert("❌ Error: Este cliente NO tiene un número registrado.");
            return;
        }

        const nombreCompleto = `${cli.nombres || ''} ${cli.apellidos || ''}`.trim().toUpperCase();

        // 🪟 1. PRIMERO ELEGIMOS CANAL (Si elige "No enviar", salimos sin cobrar $1.00)
        const canalElegido = typeof window.elegirCanalComunicacionAlpha === 'function'
            ? await window.elegirCanalComunicacionAlpha({
                titulo: 'Enviar Estado de Cuenta',
                subtitulo: `👤 ${nombreCompleto}`,
                conImagen: false
            })
            : 'ninguno';

        if (canalElegido === 'ninguno') return;

        const cobrar = confirm("💰 SERVICIO DE AUDITORÍA\n\n¿Deseas cobrar $1.00 por el envío de este estado de cuenta detallado?\n\n🟢 ACEPTAR = Cobrar $1.00\n🔴 CANCELAR = Envío GRATIS (Cortesía)");

        if (cobrar) {
            try {
                const { data: cajaData } = await supabaseClient.from('cajas_capital').select('saldo_actual').eq('id', 1).single();
                await supabaseClient.from('cajas_capital').update({ saldo_actual: parseFloat(cajaData.saldo_actual) + 1.00 }).eq('id', 1);
                await supabaseClient.from('historial_capital').insert([{
                    caja_id: 1,
                    monto: 1.00,
                    concepto: `🟢 INGRESO: Servicio Estado de Cuenta - ${cli.nombres || ''} ${cli.apellidos || ''}`.trim()
                }]);
                if (typeof cargarDatosCapital === 'function') cargarDatosCapital();
            } catch (e) { console.error("Error al cobrar:", e); }
        }

        // 2. Extraer Referencia y CRE cifrado limpio
        const iN = (cli.nombres || '').trim().charAt(0);
        const iA = (cli.apellidos || '').trim().charAt(0);
        const u4 = (cli.cedula || '').trim().slice(-4);
        const refFinal = `${iN}${iA}-${u4}`.toUpperCase();

        let creText = "CRE # ?";
        const lblRef = document.getElementById('lbl-recaudacion-ref');
        if (lblRef && lblRef.innerText) {
            const match = lblRef.innerText.match(/CRE\s*#[^|]+/);
            if (match) {
                const matchLetra = match[0].match(/\[(.*?)\]/);
                creText = (matchLetra && matchLetra[1]) ? `CRE #${matchLetra[1]}` : match[0].trim();
            }
        }

        // 3. Formatear Fecha "Impreso"
        const ahora = new Date();
        const fechaImpreso = ahora.toLocaleDateString('es-EC', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }).replace(',', '');
        const horaImpreso = ahora.toLocaleTimeString('es-EC', { hour: '2-digit', minute: '2-digit' });

        // 4. Formatear Fecha Original Crédito
        let fechaEmisionCredito = "N/A";
        if (creditoSeleccionadoCobro.fecha_emision) {
            const fObj = new Date(creditoSeleccionadoCobro.fecha_emision);
            const diaSemana = fObj.toLocaleDateString('es-EC', { weekday: 'long' });
            const diaSemanaCap = diaSemana.charAt(0).toUpperCase() + diaSemana.slice(1);
            const mesNombre = fObj.toLocaleDateString('es-EC', { month: 'long' });
            const diaNum = fObj.toLocaleDateString('es-EC', { day: '2-digit' });
            const anioNum = fObj.toLocaleDateString('es-EC', { year: 'numeric' });
            fechaEmisionCredito = `${diaSemanaCap} ${diaNum}/${mesNombre}/${anioNum}`;
        }

        // 5. Montos y Cuotas (Con lectura visual inteligente)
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

        // 6. Historial (Últimos 5 pagos + Matemática Inversa — SMS compacto + WhatsApp ejecutivo)
        let historialSMS = "";
        let historialWA = "";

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

        // 7. 📲 Formato Compacto para SMS
        const etiquetaSMS = cobrar ? "[ESTADO DE CTA] val $1.00\n" : "";
        const msjSMS = `=== SISTEMA ALPHA ===\n${etiquetaSMS}Impreso: ${fechaImpreso} a las ${horaImpreso}\n\n🆔 Ref: ${refFinal} | ${creText}\n👤 Cliente: ${nombreCompleto}\n💳 Cédula: ${cli.cedula || 'N/A'}\n📅 Fecha Crédito: ${fechaEmisionCredito}\n\n📊 Total Crédito: $${totalPagar.toFixed(2)}\n💵 Valor Cuota: $${cuotaFija.toFixed(2)}\n📉 Saldo Pendiente: $${saldo.toFixed(2)}\n🔢 N° Cuotas: ${cuotasTotales} (${cuotasPendientes} Pendientes)\n${historialSMS}\n¡Gracias por tu confianza!\n🚫 NO RESPONDER AL MENSAJE.`;

        // 8. 💬 Formato Ejecutivo para WhatsApp
        const notaCostoWA = cobrar ? `\n💰 _Servicio de auditoría: $1.00_` : ``;
        const msjWA = `🏛️ *SISTEMA ALPHA — ESTADO DE CUENTA*${notaCostoWA}\n📅 _Emitido: ${fechaImpreso} a las ${horaImpreso}_\n━━━━━━━━━━━━━━━━━━━━\n🆔 *Ref:* \`${refFinal} | ${creText}\`\n👤 *Cliente:* ${nombreCompleto}\n💳 *Cédula:* ${cli.cedula || 'N/A'}\n🗓️ *Fecha Crédito:* ${fechaEmisionCredito}\n\n📊 *RESUMEN FINANCIERO*\n• *Total Crédito:* $${totalPagar.toFixed(2)}\n• *Valor Cuota:* $${cuotaFija.toFixed(2)}\n• *Saldo Pendiente:* *$${saldo.toFixed(2)}*\n• *N° de Cuotas:* ${cuotasTotales} _(${cuotasPendientes} Pendientes)_\n${historialWA}━━━━━━━━━━━━━━━━━━━━\n🙏 ¡Gracias por su puntualidad y confianza!\n\n🚫 _Mensaje automático — Por favor no responder._`;

        // 9. 🚀 Despacho unificado por la Central Alpha
        await window.enviarComunicacionAlpha({
            canal: canalElegido,
            telefono: numeroCliente,
            nombreCliente: nombreCompleto,
            mensajeSMS: msjSMS,
            mensajeWA: msjWA,
            copiaGerenteSMS: true,
            etiquetaCopiaGerente: cobrar ? '[COPIA RESUMEN - COBRADO $1.00]' : '[COPIA RESUMEN - GRATIS]'
        });

    } catch (e) {
        console.error("Error en Resumen:", e);
        alert("❌ Error al procesar el estado de cuenta: " + e.message);
    }
}


// =========================================================================
// 🔄 BOTÓN REFRESCAR MÓDULO DE RECAUDACIÓN (LIMPIA Y ACTUALIZA CARTERA)
// =========================================================================
window.refrescarModuloPagos = async function() {
    // 1. Limpiamos la memoria del cliente actual
    creditoSeleccionadoCobro = null;
    abonosClienteActual = [];
    listaCreditosActivosCliente = [];
    paginaActualAbonos = 1;
    interesYaPagado = 0;
    interesTotalPactado = 0;

    // 2. Ocultamos los paneles activos y mostramos la pantalla limpia de inicio
    const panelActivo = document.getElementById('panel-recaudacion-activo');
    const panelMulti = document.getElementById('contenedor-multicredito');
    const msgEspera = document.getElementById('recaudacion-espera-msg');

    if (panelActivo) panelActivo.style.display = 'none';
    if (panelMulti) panelMulti.style.display = 'none';
    if (msgEspera) msgEspera.style.display = 'block';

    // 3. Limpiamos campos de cobro y transferencia
    if (document.getElementById('monto-cobro-input')) document.getElementById('monto-cobro-input').value = '';
    if (document.getElementById('select-banco')) document.getElementById('select-banco').value = '';
    if (document.getElementById('input-referencia')) document.getElementById('input-referencia').value = '';
    if (document.getElementById('input-detalles-banco')) document.getElementById('input-detalles-banco').value = '';
    if (typeof cambiarMetodoPago === 'function') cambiarMetodoPago('efectivo');

    // 4. Regresamos el filtro a "TODOS LOS SECTORES" y recargamos la lista actualizada desde Supabase
    const filtroSector = document.getElementById('filtro-sector-recaudacion');
    if (filtroSector) filtroSector.value = '';

    if (typeof cargarDropdownClientes === 'function') {
        await cargarDropdownClientes();
    }
};

// =========================================================================
// 🎨 GENERADOR DE COMPROBANTE EN IMAGEN (TARJETA PREMIUM SISTEMA ALPHA)
// =========================================================================
function generarImagenComprobanteAlpha(datos) {
    const canvas = document.createElement('canvas');
    canvas.width = 700;
    canvas.height = 460;
    const ctx = canvas.getContext('2d');

    const colorPrincipal = datos.esCancelacionTotal ? '#7c3aed' : '#10b981';
    const colorFondoSuave = datos.esCancelacionTotal ? '#f5f3ff' : '#ecfdf5';

    // Fondo blanco con borde redondeado
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Barra superior de color
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, canvas.width, 82);

    // Título SISTEMA ALPHA
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 26px Arial';
    ctx.fillText('SISTEMA ALPHA', 30, 42);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '15px Arial';
    ctx.fillText(datos.esCancelacionTotal ? 'COMPROBANTE DE LIQUIDACIÓN TOTAL' : 'COMPROBANTE OFICIAL DE ABONO', 30, 66);

    // Etiqueta de método a la derecha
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

    // Fila de badges: Pago # | REF | CRE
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

    // Fecha y hora
    ctx.fillStyle = '#475569';
    ctx.font = '14px Arial';
    ctx.fillText(`📅 ${datos.fechaHora}`, 30, 155);

    // Cliente
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 19px Arial';
    ctx.fillText(`👤 ${datos.cliente}`, 30, 190);

    // Caja destacada del monto abonado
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

    // Saldo restante a la derecha dentro de la caja
    ctx.textAlign = 'right';
    ctx.fillStyle = '#475569';
    ctx.font = 'bold 14px Arial';
    ctx.fillText('SALDO PENDIENTE', 650, 240);

    ctx.fillStyle = datos.esCancelacionTotal ? '#15803d' : '#dc2626';
    ctx.font = 'bold 30px Arial';
    ctx.fillText(datos.esCancelacionTotal ? '$0.00 (PAGADO)' : `$${datos.saldo.toFixed(2)}`, 650, 282);
    ctx.textAlign = 'left';

    // Detalles inferiores (Cuotas y Banco si aplica)
    ctx.fillStyle = '#334155';
    ctx.font = 'bold 16px Arial';
    const textoCuotas = datos.esCancelacionTotal
        ? '🏆 Crédito liquidado al 100% — Récord Impecable'
        : `🔢 Cuotas pendientes: ${datos.cuotasPendientes} de ${datos.cuotasTotales}`;
    ctx.fillText(textoCuotas, 30, 338);

    if (datos.detallesBanco) {
        ctx.fillStyle = '#0369a1';
        ctx.font = 'bold 16px Arial';
        ctx.fillText(`🏦 Banco / Comprobante: ${datos.detallesBanco}`, 30, 368);
    }

    // Línea divisoria y pie de página
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(30, 395);
    ctx.lineTo(670, 395);
    ctx.stroke();

    ctx.fillStyle = '#64748b';
    ctx.font = '13px Arial';
    ctx.fillText('Conserva este comprobante digital. ¡Gracias por tu puntualidad!', 30, 422);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '12px Arial';
    ctx.fillText('🚫 Por favor, no responder a este mensaje automático.', 30, 442);

    return canvas.toDataURL('image/jpeg', 0.88);
}

// =========================================================================
// 🤖 ENCOLAR MENSAJE / IMAGEN AL BOT DE WHATSAPP (SUPABASE)
// =========================================================================
async function encolarWhatsAppBot(telefono, mensaje, imagenBase64 = null) {
    if (!telefono) return;
    const { error } = await supabaseClient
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