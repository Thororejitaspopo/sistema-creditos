// =========================================================================
// MOTOR FINANCIERO V5: RELOJ DE AUDITORÍA, MATEMÁTICA Y BLINDAJE POR ROLES
// =========================================================================

let guardandoCreditoAlpha = false;

function getDbCreditos() {
    return window.supabaseClient || supabaseClient;
}

function esCobradorCreditosAlpha() {
    return Boolean(window.sesionAlpha && window.sesionAlpha.rol === 'cobrador' && window.sesionAlpha.id);
}

function esGerenteCreditosAlpha() {
    return Boolean(window.sesionAlpha && window.sesionAlpha.rol === 'gerente');
}

function obtenerNumeroClienteVisibleAlpha(cliente) {
    if (!cliente) return '?';
    return (cliente.cobrador_id !== null && cliente.cobrador_id !== undefined && cliente.numero_cliente_ruta)
        ? cliente.numero_cliente_ruta
        : cliente.id;
}

function obtenerNumeroCreditoVisibleAlpha(credito) {
    if (!credito) return '?';
    return (credito.cobrador_id !== null && credito.cobrador_id !== undefined && credito.numero_credito_ruta)
        ? credito.numero_credito_ruta
        : credito.id;
}

function redondearMonedaCredito(val) {
    return Math.round((parseFloat(val) || 0) * 100) / 100;
}

function formatearFechaCreditoAlpha(fechaInput, separador = ' | ', incluirSegundos = false) {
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

function obtenerFirmaEmisorCreditosAlpha() {
    if (esCobradorCreditosAlpha()) {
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
        usuarioRegistro: 'Administrador',
        etiquetaCopia: 'GERENCIA'
    };
}

/**
- CONTROL DE TIEMPO EN VIVO
- Captura de forma continua los datos cronológicos del equipo local,
- formateando el string para que calce idéntico a las reglas de auditoría.
 */
function actualizarFechaEmision() {
    const contenedorFecha = document.getElementById('cred-fecha-servidor');
    if (!contenedorFecha) return;
    contenedorFecha.innerText = formatearFechaCreditoAlpha(new Date(), ' | ', true);
}

setInterval(actualizarFechaEmision, 1000);

/**
- CÁLCULO DE PROYECCIÓN DE CRÉDITO
 */
function calcularProyeccionCredito() {
    const inputMonto = document.getElementById('cred-monto');
    const inputTasa = document.getElementById('cred-tasa-interes');
    const inputCuotas = document.getElementById('cred-cuotas');

    if (!inputMonto || !inputTasa || !inputCuotas) return;

    const monto = parseFloat(inputMonto.value) || 0;
    const porcentajeTasa = parseFloat(inputTasa.value) || 0;
    const cuotas = parseInt(inputCuotas.value) || 1;

    const totalInteres = monto * (porcentajeTasa / 100);
    const totalADevolver = monto + totalInteres;
    const valorCuota = cuotas > 0 ? (totalADevolver / cuotas) : 0;

    document.getElementById('lbl-cuota-valor').innerText = `$${valorCuota.toFixed(2)}`;
    document.getElementById('lbl-interes-total').innerText = `$${totalInteres.toFixed(2)}`;
    document.getElementById('lbl-pagar-total').innerText = `$${totalADevolver.toFixed(2)}`;
}

/**
- ACTUALIZACIÓN DE TASA EN MEMORIA
 */
function actualizarTasaMemoria() {
    const inputTasaMenu = document.getElementById('menu-tasa-base');
    if (!inputTasaMenu) return;

    tasaBaseSistema = parseFloat(inputTasaMenu.value) || 20;

    const inputTasaCredito = document.getElementById('cred-tasa-interes');
    if (inputTasaCredito) {
        inputTasaCredito.value = tasaBaseSistema;
        calcularProyeccionCredito();
    }
}

/**
- SINCRONIZACIÓN AL CAMBIAR DE MÓDULO
 */
function aplicarTasaAlAbrirModulo() {
    const inputTasaCredito = document.getElementById('cred-tasa-interes');
    const tasaActual = typeof tasaBaseSistema !== 'undefined' ? tasaBaseSistema : 20;

    if (inputTasaCredito) {
        inputTasaCredito.value = tasaActual;
        calcularProyeccionCredito();
    }
}

window.addEventListener('DOMContentLoaded', () => {
    actualizarTasaMemoria();
    actualizarFechaEmision();
});

// =========================================================================
// 2. FUNCIÓN PARA GUARDAR EL CRÉDITO EN SUPABASE (GERENTE + COBRADOR AISLADO)
// =========================================================================
async function guardarNuevoCredito() {
    if (guardandoCreditoAlpha) return;

    const selectorCliente = document.getElementById('cred-cliente-id');
    const clienteId = selectorCliente ? selectorCliente.value : '';

    const monto = redondearMonedaCredito(document.getElementById('cred-monto')?.value);
    const tasa = parseFloat(document.getElementById('cred-tasa-interes')?.value);
    const cuotas = parseInt(document.getElementById('cred-cuotas')?.value);
    const cajaSeleccionada = document.getElementById('cred-forma-entrega')?.value || '';

    const esCobrador = esCobradorCreditosAlpha();
    const firma = obtenerFirmaEmisorCreditosAlpha();
    const db = getDbCreditos();

    if (!window.sesionAlpha) {
        alert('🔒 Debe iniciar sesión para aprobar créditos.');
        return;
    }

    if (!clienteId || !monto || isNaN(monto) || isNaN(tasa) || !cuotas || cuotas <= 0 || !cajaSeleccionada) {
        alert('⚠️ Por favor, complete todos los campos obligatorios antes de aprobar.');
        return;
    }

    if (monto <= 0) {
        alert('⚠️ Error: El monto del crédito debe ser un valor positivo mayor a cero.');
        return;
    }

    const totalInteres = redondearMonedaCredito((monto * tasa) / 100);
    const totalPagar = redondearMonedaCredito(monto + totalInteres);
    const valorCuota = redondearMonedaCredito(totalPagar / cuotas);

    // 🔥 CÁLCULO DE FECHA DE VENCIMIENTO INICIAL (EL CEREBRO DEL RADAR) 🔥
    const selectModalidad = document.getElementById('cred-modalidad');
    const modalidadOriginalTxt = selectModalidad ? selectModalidad.options[selectModalidad.selectedIndex].text : 'Diario';
    const modalidadText = modalidadOriginalTxt.toUpperCase();

    let fechaVencimientoCalculada = null;
    if (!modalidadText.includes('DIARIO')) {
        const fechaNacimiento = new Date();
        if (modalidadText.includes('SEMANAL')) {
            fechaNacimiento.setDate(fechaNacimiento.getDate() + 7);
        } else if (modalidadText.includes('QUINCENAL')) {
            fechaNacimiento.setDate(fechaNacimiento.getDate() + 15);
        } else if (modalidadText.includes('MENSUAL')) {
            fechaNacimiento.setMonth(fechaNacimiento.getMonth() + 1);
        }
        fechaVencimientoCalculada = fechaNacimiento.toISOString().split('T')[0];
    }

    guardandoCreditoAlpha = true;

    try {
        // 1. VALIDAR CLIENTE Y CANDADO DE PERTENENCIA POR GAVETA
        const { data: infoCliente, error: errorCliente } = await db
            .from('clientes')
            .select('nivel, limite_creditos, whatsapp, nombres, apellidos, cedula, cobrador_id')
            .eq('id', parseInt(clienteId))
            .single();

        if (errorCliente) throw errorCliente;

        if (esCobrador && String(infoCliente.cobrador_id) !== String(firma.cobradorId)) {
            alert('🔒 Operación bloqueada: este cliente no pertenece a tu ruta asignada.');
            return;
        }
        if (!esCobrador && infoCliente.cobrador_id !== null) {
            alert('⚠️ Este cliente pertenece a la ruta de un cobrador. Si desea prestarle desde Gerencia, traspáselo primero a su cartera privada.');
            return;
        }

        // 2. VERIFICAR LÍMITE DE CRÉDITOS ACTIVOS DEL CLIENTE
        const { data: creditosCliente, error: errorConteo } = await db
            .from('creditos')
            .select('id, estado')
            .eq('cliente_id', parseInt(clienteId));

        if (errorConteo) throw errorConteo;

        const creditosActivos = (creditosCliente || []).filter(c => c.estado === 'activo');
        const limiteMaximoPermitido = parseInt(infoCliente.limite_creditos) || 2;

        if (creditosActivos.length >= limiteMaximoPermitido) {
            alert(`❌ Operación Cancelada: El cliente ha alcanzado su límite de créditos permitidos.\n\nNivel Actual: ${infoCliente.nivel || 'Sin Nivel'}\nCréditos Activos: ${creditosActivos.length}\nLímite Máximo: ${limiteMaximoPermitido}`);
            return;
        }

        const numeroCredito = (creditosCliente || []).length + 1;
        const inicialN = infoCliente.nombres.charAt(0).toUpperCase();
        const inicialA = infoCliente.apellidos.charAt(0).toUpperCase();
        const ultimos4 = infoCliente.cedula.slice(-4);
        const codigoClienteBancario = `${inicialN}${inicialA}-${ultimos4}`;
        const codigoCifrado = typeof cifrarNumeroCredito === 'function' ? cifrarNumeroCredito(numeroCredito).toUpperCase() : '?';

        const codigoCreditoOficial = `${codigoClienteBancario} | CRE #${numeroCredito} [${codigoCifrado}]`;
        const codigoCreditoSMS = `${codigoClienteBancario} | CRE #${codigoCifrado}`;
        const nombreCompletoHistorial = `${infoCliente.nombres.toUpperCase()} ${infoCliente.apellidos.toUpperCase()}`;

        let nuevoCreditoId = null;

        // =====================================================================
        // RUTA A: COBRADOR (SOLO DESCUENTA DE SU PROPIA CAJA — CERO TOQUE MATRIZ)
        // =====================================================================
        if (esCobrador) {
            const { data: perfilCob, error: errCob } = await db
                .from('personal')
                .select('saldo_caja')
                .eq('id', firma.cobradorId)
                .single();

            if (errCob) throw errCob;

            const saldoCajaAnterior = redondearMonedaCredito(perfilCob.saldo_caja);
            if (monto > saldoCajaAnterior) {
                alert(`❌ Operación Cancelada: Fondos insuficientes en tu Caja Operativa.\n\n💵 Saldo disponible actual: $${saldoCajaAnterior.toFixed(2)}\n💳 Monto que intentas prestar: $${monto.toFixed(2)}\n\nSolicita un fondeo a Gerencia para continuar.`);
                return;
            }

            const saldoCajaNuevo = redondearMonedaCredito(saldoCajaAnterior - monto);
            const formaEntregaTexto = `Caja Cobrador — ${firma.nombreCobrador} (Efectivo)`;

            // A1. Insertar crédito ligado a la gaveta del cobrador
            const { data: resultadoCredito, error: errInsertCred } = await db
                .from('creditos')
                .insert([{
                    cliente_id: parseInt(clienteId),
                    cobrador_id: firma.cobradorId,
                    caja_id: null,
                    monto_capital: monto,
                    tasa_interes: tasa,
                    total_interes: totalInteres,
                    total_pagar: totalPagar,
                    saldo_pendiente: totalPagar,
                    num_cuotas: cuotas,
                    valor_cuota: valorCuota,
                    estado: 'activo',
                    usuario_registro: firma.usuarioRegistro,
                    frecuencia_pago: modalidadOriginalTxt,
                    forma_entrega: formaEntregaTexto,
                    fecha_vencimiento_actual: fechaVencimientoCalculada
                }])
                .select();

            if (errInsertCred) throw errInsertCred;
            nuevoCreditoId = resultadoCredito && resultadoCredito.length > 0 ? resultadoCredito[0].id : null;

            // A2. Descontar del saldo_caja del cobrador (con rollback si falla)
            const { error: errUpdSaldoCob } = await db
                .from('personal')
                .update({ saldo_caja: saldoCajaNuevo })
                .eq('id', firma.cobradorId);

            if (errUpdSaldoCob) {
                if (nuevoCreditoId) await db.from('creditos').delete().eq('id', nuevoCreditoId);
                throw errUpdSaldoCob;
            }

            // A3. Registrar auditoría en historial_caja_cobradores (con rollback completo si falla)
            const { error: errHistCob } = await db
                .from('historial_caja_cobradores')
                .insert([{
                    cobrador_id: firma.cobradorId,
                    boveda: 'CAPITAL',
                    naturaleza: 'EGRESO',
                    tipo: 'DESEMBOLSO_CREDITO',
                    metodo_pago: 'EFECTIVO',
                    monto: monto,
                    saldo_anterior: saldoCajaAnterior,
                    saldo_nuevo: saldoCajaNuevo,
                    origen_gerencia: null,
                    referencia_id: nuevoCreditoId,
                    concepto: `DESEMBOLSO: ${codigoCreditoOficial} - ${nombreCompletoHistorial}`,
                    realizado_por: firma.usuarioRegistro
                }]);

            if (errHistCob) {
                await db.from('personal').update({ saldo_caja: saldoCajaAnterior }).eq('id', firma.cobradorId);
                if (nuevoCreditoId) await db.from('creditos').delete().eq('id', nuevoCreditoId);
                throw errHistCob;
            }

        // =====================================================================
        // RUTA B: GERENTE (MOTOR ORIGINAL 100% INTACTO SOBRE cajas_capital)
        // =====================================================================
        } else {
            const cajaIdNum = parseInt(cajaSeleccionada);
            const { data: caja, error: errorCaja } = await db
                .from('cajas_capital')
                .select('saldo_actual, nombre_caja')
                .eq('id', cajaIdNum)
                .single();

            if (errorCaja) throw errorCaja;

            if (monto > parseFloat(caja.saldo_actual)) {
                alert(`❌ Operación Cancelada: Fondos insuficientes en [${caja.nombre_caja}].\n\nSaldo disponible actual: $${parseFloat(caja.saldo_actual).toFixed(2)}\nMonto que intenta prestar: $${monto.toFixed(2)}`);
                return;
            }

            const selectEntrega = document.getElementById('cred-forma-entrega');
            const formaEntregaTexto = selectEntrega ? selectEntrega.options[selectEntrega.selectedIndex].text : caja.nombre_caja;

            const { data: resultadoCredito, error } = await db
                .from('creditos')
                .insert([{
                    cliente_id: parseInt(clienteId),
                    cobrador_id: null,
                    caja_id: cajaIdNum,
                    monto_capital: monto,
                    tasa_interes: tasa,
                    total_interes: totalInteres,
                    total_pagar: totalPagar,
                    saldo_pendiente: totalPagar,
                    num_cuotas: cuotas,
                    valor_cuota: valorCuota,
                    estado: 'activo',
                    usuario_registro: firma.usuarioRegistro,
                    frecuencia_pago: modalidadOriginalTxt,
                    forma_entrega: formaEntregaTexto,
                    fecha_vencimiento_actual: fechaVencimientoCalculada
                }])
                .select();

            if (error) throw error;
            nuevoCreditoId = resultadoCredito && resultadoCredito.length > 0 ? resultadoCredito[0].id : null;

            const nuevoSaldoCaja = redondearMonedaCredito(parseFloat(caja.saldo_actual) - monto);
            const { error: errorUpdateCaja } = await db
                .from('cajas_capital')
                .update({ saldo_actual: nuevoSaldoCaja })
                .eq('id', cajaIdNum);

            if (errorUpdateCaja) throw errorUpdateCaja;

            const { error: errorHistorial } = await db
                .from('historial_capital')
                .insert([{
                    caja_id: cajaIdNum,
                    credito_id: nuevoCreditoId,
                    monto: -monto,
                    concepto: `DESEMBOLSO: ${codigoCreditoOficial} - ${nombreCompletoHistorial}`
                }]);

            if (errorHistorial) throw errorHistorial;
        }

        // =====================================================================
        // 📡 ENVÍO UNIFICADO DE VOUCHER (WHATSAPP / SMS / AMBOS) CON FIRMA
        // =====================================================================
        const canalElegido = typeof window.elegirCanalComunicacionAlpha === 'function'
            ? await window.elegirCanalComunicacionAlpha({
                titulo: `Crédito Aprobado — ${codigoCreditoSMS}`,
                subtitulo: `👤 ${nombreCompletoHistorial} • Capital $${monto.toFixed(2)}`,
                conImagen: false
            })
            : 'sms';

        if (canalElegido !== 'ninguno') {
            if (infoCliente.whatsapp) {
                const nombreLimpio = nombreCompletoHistorial;
                let modalidadNombre = modalidadOriginalTxt.replace(/.*Cobro\s+/i, '').replace('📅', '').trim();
                const fechaHoraTxt = formatearFechaCreditoAlpha(new Date(), ' | ', false);

                // 📲 Formato Compacto para SMS
                const mensajeVoucherSMS = `=== SISTEMA ALPHA ===\n${fechaHoraTxt}\n\n🆔 Ref: ${codigoCreditoSMS}\n👤 Cliente: ${nombreLimpio}\n\n💰 Monto: $${monto.toFixed(2)}\n💵 Cuota: $${valorCuota.toFixed(2)}\n🔄 Modalidad: ${modalidadNombre}\n📊 Total: $${totalPagar.toFixed(2)}\n🔢 Cuotas: ${cuotas}\n${firma.icono} Emitido por: ${firma.etiquetaFirma}\n\nConserva este msj. ¡Gracias!\n🚫 POR FAVOR, NO RESPONDER A ESTE MENSAJE.`;

                // 💬 Formato Ejecutivo para WhatsApp
                const mensajeVoucherWA = `🏛️ *SISTEMA ALPHA — CONTRATO APROBADO*\n📅 _${fechaHoraTxt}_\n━━━━━━━━━━━━━━━━━━━━\n🆔 *Ref:* \`${codigoCreditoSMS}\`\n👤 *Cliente:* ${nombreLimpio}\n\n🎉 *¡SU CRÉDITO HA SIDO DESEMBOLSADO!*\nEstimado cliente, aquí tiene el respaldo oficial de las condiciones de su contrato:\n\n💰 *Capital Entregado:* *$${monto.toFixed(2)}*\n💵 *Valor de Cuota:* *$${valorCuota.toFixed(2)}*\n🔄 *Modalidad:* ${modalidadNombre}\n📊 *Total a Pagar:* *$${totalPagar.toFixed(2)}*\n🔢 *N° de Cuotas:* ${cuotas}\n${firma.icono} *Emitido por:* ${firma.etiquetaFirma}\n━━━━━━━━━━━━━━━━━━━━\n📌 _Conserve este comprobante digital para su control._\n🙏 ¡Gracias por su confianza!\n\n🚫 _Mensaje automático — Por favor no responder._`;

                if (typeof window.enviarComunicacionAlpha === 'function') {
                    await window.enviarComunicacionAlpha({
                        canal: canalElegido,
                        telefono: infoCliente.whatsapp,
                        nombreCliente: nombreLimpio,
                        mensajeSMS: mensajeVoucherSMS,
                        mensajeWA: mensajeVoucherWA,
                        copiaGerenteSMS: true,
                        etiquetaCopiaGerente: `[COPIA NUEVO CRÉDITO - ${firma.etiquetaCopia}]`
                    });
                } else if (typeof enviarSMSAutomatico === 'function') {
                    await enviarSMSAutomatico(infoCliente.whatsapp, mensajeVoucherSMS);
                }
            } else {
                alert(`🚀 ¡${codigoCreditoOficial} aprobado!\n\n⚠️ No se envió comprobante porque este cliente no tiene teléfono registrado.`);
            }
        } else if (typeof window.mostrarToastAlpha === 'function') {
            window.mostrarToastAlpha(`🚀 ¡${codigoCreditoOficial} aprobado y descontado con éxito!`, 'ok');
        } else {
            alert(`🚀 ¡${codigoCreditoOficial} aprobado, registrado y descontado con éxito!`);
        }

        // LIMPIEZA DE FORMULARIO Y REFRESCOS SEGÚN ROL
        document.getElementById('cred-cliente-id').value = '';
        const inpBuscarCli = document.getElementById('cred-cliente-buscar');
        if (inpBuscarCli) inpBuscarCli.value = '';
        document.getElementById('cred-monto').value = '';
        document.getElementById('cred-cuotas').value = '1';
        if (!esCobrador) {
            document.getElementById('cred-forma-entrega').value = '';
        }

        document.getElementById('lbl-cuota-valor').innerText = '$0.00';
        document.getElementById('lbl-interes-total').innerText = '$0.00';
        document.getElementById('lbl-pagar-total').innerText = '$0.00';

        if (typeof window.cargarHistorialCreditos === 'function') {
            await window.cargarHistorialCreditos();
        }
        if (typeof cargarSaldosEnSelectorCredito === 'function') {
            await cargarSaldosEnSelectorCredito();
        }

        if (!esCobrador) {
            if (typeof inicializarModuloCapital === 'function') await inicializarModuloCapital();
            if (typeof cargarHistorialCapital === 'function') cargarHistorialCapital();
        }

    } catch (error) {
        console.error('Error al registrar crédito:', error);
        alert('❌ Hubo un error al guardar en la base de datos: ' + error.message);
    } finally {
        guardandoCreditoAlpha = false;
    }
}

// =========================================================================
// BLOCK 12: ESCUCHADOR EN TIEMPO REAL PARA RESTRINGIR LETRAS EN EL MONTO
// =========================================================================
const inputMontoCred = document.getElementById('cred-monto');
if (inputMontoCred) {
    inputMontoCred.addEventListener('input', function () {
        let entrada = this.value;
        let entradaLimpia = entrada.replace(/[^0-9.]/g, '');
        const partes = entradaLimpia.split('.');
        if (partes.length > 2) {
            entradaLimpia = partes[0] + '.' + partes.slice(1).join('');
        }
        this.value = entradaLimpia;
    });
}

// =========================================================================
// BLOCK 14: BUSCADOR DINÁMICO DE CLIENTES EN TIEMPO REAL (AISLADO POR SESIÓN)
// =========================================================================
let opcionesOriginalesCredClientes = [];

(function() {
    const selector = document.getElementById('cred-cliente-id');
    if (!selector || document.getElementById('cred-cliente-buscar')) return;

    const buscarInput = document.createElement('input');
    buscarInput.type = 'text';
    buscarInput.id = 'cred-cliente-buscar';
    buscarInput.placeholder = '🔍 Escribe aquí para buscar cliente... (Ej: Piguave)';
    buscarInput.style.width = '100%';
    buscarInput.style.marginBottom = '6px';
    buscarInput.style.padding = '8px';
    buscarInput.style.boxSizing = 'border-box';

    selector.parentNode.insertBefore(buscarInput, selector);

    buscarInput.addEventListener('focus', function() {
        if (this.value === '') {
            opcionesOriginalesCredClientes = Array.from(selector.options);
        }
    });

    buscarInput.addEventListener('input', function() {
        const termino = this.value.toLowerCase().trim();
        if (opcionesOriginalesCredClientes.length === 0) {
            opcionesOriginalesCredClientes = Array.from(selector.options);
        }

        if (termino === '') {
            selector.innerHTML = '';
            opcionesOriginalesCredClientes.forEach(opt => selector.add(opt.cloneNode(true)));
            return;
        }

        const filtradas = opcionesOriginalesCredClientes.filter(opt => {
            if (opt.value === '') return true;
            return opt.text.toLowerCase().includes(termino);
        });

        selector.innerHTML = '';
        filtradas.forEach(opt => selector.add(opt.cloneNode(true)));
    });

    selector.addEventListener('change', function() {
        if (buscarInput.value !== '' && opcionesOriginalesCredClientes.length > 0) {
            const valorSeleccionado = selector.value;
            buscarInput.value = '';
            selector.innerHTML = '';
            opcionesOriginalesCredClientes.forEach(opt => selector.add(opt.cloneNode(true)));
            selector.value = valorSeleccionado;
        }
    });
})();

// =========================================================================
// 3. TRAER CLIENTES DESDE SUPABASE AL SELECTOR (FILTRADO POR GAVETA)
// =========================================================================
async function cargarClientesDropdown() {
    const selectCliente = document.getElementById('cred-cliente-id');
    if (!selectCliente) return;

    // Sin sesión activa no cargamos datos privados todavía
    if (!window.sesionAlpha) {
        selectCliente.innerHTML = '<option value="">-- Seleccione un cliente activo --</option>';
        opcionesOriginalesCredClientes = Array.from(selectCliente.options);
        return;
    }

    try {
        const db = getDbCreditos();
        let consulta = db
            .from('clientes')
        .select('id, cobrador_id, numero_cliente_ruta, nombres, apellidos')
            .order('nombres', { ascending: true });

        if (esCobradorCreditosAlpha()) {
            consulta = consulta.eq('cobrador_id', window.sesionAlpha.id);
        } else {
            consulta = consulta.is('cobrador_id', null);
        }

        const { data: clientes, error } = await consulta;
        if (error) throw error;

        const buscarInput = document.getElementById('cred-cliente-buscar');
        if (buscarInput) buscarInput.value = '';

        selectCliente.innerHTML = '<option value="">-- Seleccione un cliente activo --</option>';

        (clientes || []).forEach(cliente => {
            const option = document.createElement('option');
            option.value = cliente.id;
        option.textContent = `🆔 ${obtenerNumeroClienteVisibleAlpha(cliente)} - ${cliente.nombres} ${cliente.apellidos}`.toUpperCase();
            selectCliente.appendChild(option);
        });

        opcionesOriginalesCredClientes = Array.from(selectCliente.options);
        console.log(`👥 Selector de clientes cargado (${(clientes || []).length} en gaveta).`);
    } catch (error) {
        console.error('Error al cargar clientes en el dropdown:', error);
    }
}

/**
- RENDERIZAR OPCIONES DE ENTREGA CON SALDOS EN VIVO (AISLADO POR ROL)
- Gerente: carga cajas_capital (Matriz / Bancos).
- Cobrador: carga EXCLUSIVAMENTE su propia caja operativa (personal.saldo_caja).
 */
async function cargarSaldosEnSelectorCredito() {
    const comboEntrega = document.getElementById('cred-forma-entrega');
    if (!comboEntrega) return;

    if (!window.sesionAlpha) {
        comboEntrega.innerHTML = '<option value="">-- Seleccione forma de entrega --</option>';
        return;
    }

    const db = getDbCreditos();

    try {
        // RUTA COBRADOR: JAMÁS CONSULTA cajas_capital
        if (esCobradorCreditosAlpha()) {
            const { data: cob, error } = await db
                .from('personal')
                .select('saldo_caja, nombres, apellidos')
                .eq('id', window.sesionAlpha.id)
                .single();

            if (error) throw error;

            const saldoCob = redondearMonedaCredito(cob?.saldo_caja).toFixed(2);
            comboEntrega.innerHTML = `<option value="CAJA_COBRADOR" selected>💵 Mi Caja Operativa (Efectivo) — Disponible: $${saldoCob}</option>`;
            comboEntrega.value = 'CAJA_COBRADOR';
            return;
        }

        // RUTA GERENTE: CONSULTA ORIGINAL A cajas_capital
        const { data: cajas, error } = await db
            .from('cajas_capital')
            .select('id, nombre_caja, saldo_actual')
            .order('id', { ascending: true });

        if (error) throw error;

        const seleccionPrevia = comboEntrega.value;
        comboEntrega.innerHTML = '<option value="">-- Seleccione forma de entrega --</option>';

        (cajas || []).forEach(caja => {
            const saldoNumero = parseFloat(caja.saldo_actual).toFixed(2);
            const opcionHTML = `<option value="${caja.id}">${caja.nombre_caja} ($${saldoNumero})</option>`;
            comboEntrega.insertAdjacentHTML('beforeend', opcionHTML);
        });

        if (seleccionPrevia && seleccionPrevia !== 'CAJA_COBRADOR') {
            comboEntrega.value = seleccionPrevia;
        }
    } catch (error) {
        console.error('Error al cargar saldos en el selector de créditos:', error.message);
    }
}

// ==========================================
// VARIABLES DE CONTROL DE PAGINACIÓN Y BÚSQUEDA (CRÉDITOS)
// ==========================================
window.paginaActualCreditos = 1;
window.itemsPorPaginaCreditos = 3;
window.filtroTextoCredito = '';

window.buscarCreditoEnVivo = function() {
    const inputBuscador = document.getElementById('buscador-creditos');
    if (inputBuscador) {
        window.filtroTextoCredito = inputBuscador.value.trim();
        window.paginaActualCreditos = 1;
        window.cargarHistorialCreditos();
    }
};

// Guardia original intacto
const observador = new MutationObserver(() => {
    if (typeof aplicarFiltroAlHistorial === 'function') aplicarFiltroAlHistorial();
});
const contenedorHistorial = document.getElementById('historial-capital-lista');
if (contenedorHistorial) {
    observador.observe(contenedorHistorial, { childList: true, subtree: true });
}

// =========================================================================
// 1. CARGAR EL HISTORIAL DE CRÉDITOS (AISLADO POR GAVETA + ANTI-SABOTAJE)
// =========================================================================
window.cargarHistorialCreditos = async function() {
    const contenedor = document.getElementById('lista-creditos-derecha');
    if (!contenedor) return;

    if (!window.sesionAlpha) {
        contenedor.innerHTML = '';
        return;
    }

    const db = getDbCreditos();
    const esCobrador = esCobradorCreditosAlpha();
    const desde = (window.paginaActualCreditos - 1) * window.itemsPorPaginaCreditos;
    const hasta = desde + window.itemsPorPaginaCreditos - 1;

    let consulta = db
        .from('creditos')
        .select(`
           id, numero_credito_ruta, cliente_id, cobrador_id, monto_capital, total_pagar, monto_mora, tasa_interes,
            fecha_emision, frecuencia_pago, valor_cuota, forma_entrega, num_cuotas, estado,
            clientes!inner(nombres, apellidos, cedula, estado)
        `, { count: 'exact' })
        .eq('clientes.estado', 'activo')
        .in('estado', ['activo', 'congelado']);

    // 🔒 AISLAMIENTO ESTRICTO DE GAVETA
    if (esCobrador) {
        consulta = consulta.eq('cobrador_id', window.sesionAlpha.id);
    } else {
        consulta = consulta.is('cobrador_id', null);
    }

    if (window.filtroTextoCredito !== '') {
        consulta = consulta.or(
            `nombres.ilike.%${window.filtroTextoCredito}%,apellidos.ilike.%${window.filtroTextoCredito}%,cedula.ilike.%${window.filtroTextoCredito}%`,
            { foreignTable: 'clientes' }
        );
    }

    const { data, error, count } = await consulta
        .order('id', { ascending: false })
        .range(desde, hasta);

    if (error) {
        console.error('Error al cargar historial de créditos:', error);
        return;
    }

    if (data && data.length > 0) {
        const idsCreditosVisibles = data.map(c => c.id);
        let pagosTotalesPorCredito = {};

        if (idsCreditosVisibles.length > 0) {
            const { data: historialPagos } = await db
                .from('historial_pagos')
                .select('id_credito, abono_total')
                .in('id_credito', idsCreditosVisibles);

            if (historialPagos) {
                historialPagos.forEach(p => {
                    if (!pagosTotalesPorCredito[p.id_credito]) pagosTotalesPorCredito[p.id_credito] = 0;
                    pagosTotalesPorCredito[p.id_credito] += parseFloat(p.abono_total || 0);
                });
            }
        }

        const creditosProcesados = await Promise.all(data.map(async (c) => {
            const inicialN = c.clientes?.nombres ? c.clientes.nombres.charAt(0).toUpperCase() : 'X';
            const inicialA = c.clientes?.apellidos ? c.clientes.apellidos.charAt(0).toUpperCase() : 'X';
            const ultimos4 = c.clientes?.cedula ? c.clientes.cedula.slice(-4) : '0000';
            const codigoBancario = `${inicialN}${inicialA}-${ultimos4}`;

            const { data: todosCreditos } = await db
                .from('creditos')
                .select('id')
                .eq('cliente_id', c.cliente_id)
                .order('id', { ascending: true });

            let numeroCredito = 1;
            if (todosCreditos) {
                const index = todosCreditos.findIndex(tc => tc.id === c.id);
                if (index !== -1) numeroCredito = index + 1;
            }

            const codigoCifrado = typeof cifrarNumeroCredito === 'function' ? cifrarNumeroCredito(numeroCredito).toUpperCase() : '?';

            c.codigoOficial = `${codigoBancario} | CRE #${numeroCredito} [${codigoCifrado}]`;
            c.totalAbonado = pagosTotalesPorCredito[c.id] || 0;

            return c;
        }));

        const htmlCreditos = creditosProcesados.map(c => {
            const fechaObj = new Date(c.fecha_emision);
            const ahora = new Date().getTime();

            // 🔒 SOLO GERENCIA PUEDE EDITAR O ANULAR CRÉDITOS (CERO SABOTAJE)
            const esEditable = !esCobrador && (ahora - fechaObj.getTime()) < 86400000;

            const fechaHoraAlpha = formatearFechaCreditoAlpha(c.fecha_emision, ' | ', true);
            const nombre = c.clientes ? `${c.clientes.nombres} ${c.clientes.apellidos}`.toUpperCase() : 'SIN NOMBRE';

            const moraExtra = parseFloat(c.monto_mora) || 0;
            const deudaTotalCalculada = (parseFloat(c.total_pagar) - c.totalAbonado) + moraExtra;

            const etiquetaMora = moraExtra > 0 ? `<span style="color: #ef4444; background: #fee2e2; padding: 2px 6px; border-radius: 4px; font-size: 10px; font-weight: bold; white-space: nowrap;">Mora $${moraExtra.toFixed(2)}</span>` : '';
            const etiquetaDeuda = moraExtra > 0 ? `<span style="margin-left: 6px; color: #854d0e; font-size: 11px; font-weight: bold; background: #fef08a; padding: 2px 6px; border-radius: 4px; border: 1px dashed #ca8a04; white-space: nowrap;">👉 Deuda Total: $${deudaTotalCalculada.toFixed(2)}</span>` : '';

            const esCongelado = c.estado === 'congelado';
            const badgeCongelado = esCongelado ? `<span style="background: #e0f2fe; color: #0284c7; padding: 2px 6px; border-radius: 4px; font-size: 10px; margin-left: 8px;">🧊 CONGELADO</span>` : '';

            return `
            <div style="padding: 15px; border-bottom: 2px solid #e2e8f0; background: #fff; margin-bottom: 12px; border-radius: 8px; border-left: 6px solid ${esCongelado ? '#0284c7' : '#10b981'}; box-shadow: 0 2px 4px rgba(0,0,0,0.05);">

                <div style="font-weight: 900; font-size: 13px; color: #1e293b; margin-bottom: 10px; display: flex; flex-wrap: wrap; gap: 8px; align-items: center;">
                  <span>ID: ${obtenerNumeroCreditoVisibleAlpha(c)}</span> <span style="color: #cbd5e1;">|</span>
                    <span>${nombre} ${badgeCongelado}</span> <span style="color: #cbd5e1;">|</span>
                    <span style="color: #0284c7; background: #e0f2fe; padding: 3px 8px; border-radius: 4px; border: 1px solid #bae6fd;">
                        🆔 ${c.codigoOficial}
                    </span>
                    <span style="color: #cbd5e1;">|</span>
                    <span style="color: #64748b; font-weight: normal; font-size: 11px;">${fechaHoraAlpha}</span>

                    <div style="margin-left: auto; display: flex; gap: 12px; align-items: center;">
                        <button onclick="reenviarVoucher(${c.id})" style="cursor:pointer; border:none; background:none; font-size: 14px; padding: 0;" title="Reenviar Soporte ($0.50)">📩</button>
                        ${esEditable ? `
                            <button onclick="abrirModalEdicion(${c.id})" style="cursor:pointer; border:none; background:none; font-size: 14px; padding: 0;" title="Editar crédito">✏️</button>
                            <button onclick="intentarAnularCredito(${c.id},${c.monto_capital})" style="cursor:pointer; border:none; background:none; font-size: 14px; padding: 0;" title="Eliminar crédito">🚫</button>
                        ` : ''}
                    </div>
                </div>

                <div style="display: grid; grid-template-columns: 120px 1fr; gap: 15px; font-size: 12px; margin-bottom: 10px; align-items: center;">
                    <div>Capital: <b>$${c.monto_capital}</b></div>
                    <div>Interés: <b>${~~c.tasa_interes ? c.tasa_interes : 0}%</b></div>
                    <div>Cuota: <b>$${c.valor_cuota || 0}</b></div>
                    <div style="display: flex; align-items: center; gap: 4px; color: #0284c7;">
                        💰 Total a Pagar: <b>$${parseFloat(c.total_pagar).toFixed(2)}</b> ${etiquetaMora} ${etiquetaDeuda}
                    </div>
                </div>

                <div style="border-top: 1px dashed #cbd5e1; padding-top: 8px; margin-top: 10px; font-size: 12px; color: #475569;">
                    <div>🔄 Frecuencia de Pago: <b>${c.frecuencia_pago || 'No especificada'}</b></div>
                    <div style="margin-top: 4px;">🔢 N° de Cuotas: <b>${c.num_cuotas || 'N/A'}</b></div>
                    <div style="margin-top: 4px;">💳 Forma de Entrega / Origen: <b>${c.forma_entrega || 'No especificada'}</b></div>
                </div>
            </div>`;
        }).join('');

        const totalPaginas = Math.ceil(count / window.itemsPorPaginaCreditos);

        const paginacionHTML = `
            <div style="display: flex; justify-content: space-between; align-items: center; margin-top: 15px; padding-top: 12px; border-top: 2px dashed #e2e8f0; gap: 10px;">
                <button onclick="window.cambiarPaginaCreditos(${window.paginaActualCreditos - 1})" ${window.paginaActualCreditos === 1 ? 'disabled' : ''}
                    style="padding: 6px 12px; font-size: 12px; font-weight: bold; background: ${window.paginaActualCreditos === 1 ? '#f1f5f9' : 'white'}; color: ${window.paginaActualCreditos === 1 ? '#94a3b8' : '#334155'}; border: 1px solid #cbd5e1; border-radius: 6px; cursor: ${window.paginaActualCreditos === 1 ? 'not-allowed' : 'pointer'}; transition: 0.2s;">
                    Anterior
                </button>

                <span style="font-size: 12px; font-weight: bold; color: #475569; background: #f8fafc; padding: 4px 10px; border-radius: 20px; border: 1px solid #e2e8f0;">
                    Pág. ${window.paginaActualCreditos} de ${totalPaginas}
                </span>

                <button onclick="window.cambiarPaginaCreditos(${window.paginaActualCreditos + 1})" ${window.paginaActualCreditos >= totalPaginas ? 'disabled' : ''}
                    style="padding: 6px 12px; font-size: 12px; font-weight: bold; background: ${window.paginaActualCreditos >= totalPaginas ? '#f1f5f9' : 'white'}; color: ${window.paginaActualCreditos >= totalPaginas ? '#94a3b8' : '#334155'}; border: 1px solid #cbd5e1; border-radius: 6px; cursor: ${window.paginaActualCreditos >= totalPaginas ? 'not-allowed' : 'pointer'}; transition: 0.2s;">
                    Siguiente
                </button>
            </div>
        `;

        contenedor.innerHTML = htmlCreditos + paginacionHTML;

    } else {
        if (window.filtroTextoCredito !== '') {
            contenedor.innerHTML = `<p style='text-align: center; color: #94a3b8; padding: 15px 0;'>No se encontraron créditos para "<b>${window.filtroTextoCredito}</b>".</p>`;
        } else {
            contenedor.innerHTML = esCobrador
                ? "<p style='text-align: center; color: #94a3b8;'>Aún no has emitido créditos en tu ruta.</p>"
                : "<p style='text-align: center; color: #94a3b8;'>No hay créditos registrados.</p>";
        }
    }
};

window.cambiarPaginaCreditos = function(nuevaPagina) {
    window.paginaActualCreditos = nuevaPagina;
    window.cargarHistorialCreditos();
};

// ==========================================
// 2. ABRIR EL MODAL DE EDICIÓN (EXCLUSIVO GERENCIA)
// ==========================================
async function abrirModalEdicion(idCredito) {
    if (!esGerenteCreditosAlpha()) {
        alert('🔒 Acceso restringido: solo Gerencia tiene permiso para editar créditos.');
        return;
    }

    const db = getDbCreditos();
    const { data, error } = await db
        .from('creditos')
        .select('id, monto_capital, fecha_emision, cobrador_id')
        .eq('id', idCredito)
        .single();

    if (error) {
        alert('Error al cargar datos: ' + error.message);
        return;
    }

    if (data.cobrador_id !== null) {
        alert('⚠️ Este crédito pertenece a la caja de un cobrador y no puede editarse desde la Bóveda Matriz.');
        return;
    }

    if ((new Date().getTime() - new Date(data.fecha_emision).getTime()) > 86400000) {
        alert('❌ Este crédito ya superó las 24 horas. No es editable.');
        return;
    }

    document.getElementById('edit-id-credito').value = idCredito;
    document.getElementById('edit-monto').value = data.monto_capital;
    document.getElementById('modal-editar-credito').style.display = 'flex';
}

// ==========================================
// 3. GUARDAR LA EDICIÓN EN SUPABASE Y CAJA (EXCLUSIVO GERENCIA)
// ==========================================
async function guardarEdicion() {
    if (!esGerenteCreditosAlpha()) {
        alert('🔒 Acceso restringido: solo Gerencia tiene permiso para modificar montos de créditos.');
        return;
    }

    const db = getDbCreditos();
    const id = document.getElementById('edit-id-credito').value;
    const nuevoMonto = parseFloat(document.getElementById('edit-monto').value);

    if (isNaN(nuevoMonto) || nuevoMonto <= 0) {
        alert('❌ Por favor, ingresa un monto válido.');
        return;
    }

    const { data: creditoOriginal, error: errFetch } = await db
        .from('creditos')
        .select('tasa_interes, monto_capital, caja_id, valor_cuota, cliente_id, cobrador_id')
        .eq('id', id)
        .single();

    if (errFetch || !creditoOriginal) {
        alert('Error al recuperar el crédito: ' + errFetch?.message);
        return;
    }

    if (creditoOriginal.cobrador_id !== null) {
        alert('⚠️ Este crédito pertenece a la caja de un cobrador.');
        return;
    }

    const { data: cliInfo, error: errCli } = await db
        .from('clientes')
        .select('nombres, apellidos, cedula, whatsapp')
        .eq('id', creditoOriginal.cliente_id)
        .single();

    if (errCli || !cliInfo) {
        alert('Error al recuperar datos del cliente: ' + errCli?.message);
        return;
    }

    const inicialN = cliInfo.nombres.charAt(0).toUpperCase();
    const inicialA = cliInfo.apellidos.charAt(0).toUpperCase();
    const ultimos4 = cliInfo.cedula.slice(-4);
    const codigoClienteBancario = `${inicialN}${inicialA}-${ultimos4}`;

    const { data: todosCreditos } = await db
        .from('creditos')
        .select('id')
        .eq('cliente_id', creditoOriginal.cliente_id)
        .order('id', { ascending: true });

    let numeroCredito = 1;
    if (todosCreditos) {
        const index = todosCreditos.findIndex(c => c.id === Number(id));
        if (index !== -1) numeroCredito = index + 1;
    }

    const codigoCifrado = typeof cifrarNumeroCredito === 'function' ? cifrarNumeroCredito(numeroCredito).toUpperCase() : '?';

    const codigoCreditoOficial = `${codigoClienteBancario} | CRE #${numeroCredito} [${codigoCifrado}]`;
    const codigoCreditoSMS = `${codigoClienteBancario} | CRE #${codigoCifrado}`;
    const nombreCompleto = `${cliInfo.nombres.toUpperCase()} ${cliInfo.apellidos.toUpperCase()}`;

    const tasa = parseFloat(creditoOriginal.tasa_interes || 0);
    const capitalAnterior = parseFloat(creditoOriginal.monto_capital || 0);
    const cuotaAnterior = parseFloat(creditoOriginal.valor_cuota || 0);
    const cajaId = creditoOriginal.caja_id;

    const { data: cajaData, error: errCajaCheck } = await db
        .from('cajas_capital')
        .select('nombre_caja, saldo_actual')
        .eq('id', cajaId)
        .single();

    if (errCajaCheck || !cajaData) {
        alert('Error al verificar los fondos en la caja: ' + errCajaCheck?.message);
        return;
    }

    const saldoDisponible = parseFloat(cajaData.saldo_actual || 0);

    if (nuevoMonto > capitalAnterior) {
        const dineroAdicionalRequerido = nuevoMonto - capitalAnterior;
        if (saldoDisponible < dineroAdicionalRequerido) {
            alert(`❌ Operación Cancelada: Fondos insuficientes en [${cajaData.nombre_caja}].`);
            return;
        }
    }

    const nuevoTotalPagar = nuevoMonto + (nuevoMonto * (tasa / 100));
    const totalAnterior = capitalAnterior + (capitalAnterior * (tasa / 100));
    const nuevoValorCuota = totalAnterior > 0 ? (nuevoTotalPagar * cuotaAnterior) / totalAnterior : 0;

    const { error: errCredito } = await db
        .from('creditos')
        .update({
            monto_capital: nuevoMonto,
            total_pagar: nuevoTotalPagar,
            saldo_pendiente: nuevoTotalPagar,
            valor_cuota: nuevoValorCuota
        })
        .eq('id', id);

    if (errCredito) {
        alert('Error al actualizar el crédito: ' + errCredito.message);
        return;
    }

    let conceptoFinal = `DESEMBOLSO: ${codigoCreditoOficial} - ${nombreCompleto}`;
    if (!conceptoFinal.includes('(CORREGIDO)')) { conceptoFinal += ' | 🟡 (CORREGIDO)'; }

    await db
        .from('historial_capital')
        .update({ monto: -nuevoMonto, concepto: conceptoFinal })
        .eq('credito_id', Number(id));

    const nuevoSaldoActual = saldoDisponible + (capitalAnterior - nuevoMonto);
    await db.from('cajas_capital').update({ saldo_actual: nuevoSaldoActual }).eq('id', cajaId);

    document.getElementById('modal-editar-credito').style.display = 'none';

    try {
        const canalElegido = typeof window.elegirCanalComunicacionAlpha === 'function'
            ? await window.elegirCanalComunicacionAlpha({
                titulo: `Notificar modificación — ${codigoCreditoSMS}`,
                subtitulo: `👤 ${nombreCompleto} • $${capitalAnterior.toFixed(2)} ➡️ $${nuevoMonto.toFixed(2)}`,
                conImagen: false
            })
            : 'sms';

        if (canalElegido !== 'ninguno') {
            const { data: credInfo } = await db.from('creditos').select('*').eq('id', id).single();

            if (credInfo && cliInfo.whatsapp) {
                const modalidadNombre = (credInfo.frecuencia_pago || 'Fija').replace(/.*Cobro\s+/i, '').replace('📅', '').trim();
                const fechaHoraTxt = formatearFechaCreditoAlpha(new Date(), ' | ', false);

                const msjModSMS = `=== SISTEMA ALPHA ===\n${fechaHoraTxt}\n\n🆔 Ref: ${codigoCreditoSMS}\n👤 Cliente: ${nombreCompleto}\n\nHola, los datos de tu crédito han sido MODIFICADOS con éxito.\n\n💰 Nuevo Monto: $${nuevoMonto.toFixed(2)}\n💵 Nueva Cuota: $${nuevoValorCuota.toFixed(2)}\n🔄 Modalidad: ${modalidadNombre}\n📊 Total: $${nuevoTotalPagar.toFixed(2)}\n🔢 Cuotas: ${credInfo.num_cuotas}\n👑 Autorizado por: GERENCIA (Administración)\n\nConserva este msj. ¡Gracias!\n🚫 POR FAVOR, NO RESPONDER A ESTE MENSAJE.`;

                const msjModWA = `🏛️ *SISTEMA ALPHA — MODIFICACIÓN DE CONTRATO*\n📅 _${fechaHoraTxt}_\n━━━━━━━━━━━━━━━━━━━━\n🆔 *Ref:* \`${codigoCreditoSMS}\`\n👤 *Cliente:* ${nombreCompleto}\n\n✏️ *ACTUALIZACIÓN DE CONDICIONES DEL CRÉDITO*\nEstimado cliente, le informamos que los datos de su crédito han sido modificados exitosamente:\n\n🔸 *Capital Anterior:* ~$${capitalAnterior.toFixed(2)}~\n✅ *Nuevo Capital:* *$${nuevoMonto.toFixed(2)}*\n💵 *Nueva Cuota:* *$${nuevoValorCuota.toFixed(2)}*\n🔄 *Modalidad:* ${modalidadNombre}\n📊 *Nuevo Total a Pagar:* *$${nuevoTotalPagar.toFixed(2)}*\n🔢 *N° de Cuotas:* ${credInfo.num_cuotas}\n👑 *Autorizado por:* GERENCIA (Administración)\n━━━━━━━━━━━━━━━━━━━━\n📌 _Conserve este comprobante actualizado para su control._\n🙏 ¡Gracias por su confianza!\n\n🚫 _Mensaje automático — Por favor no responder._`;

                if (typeof window.enviarComunicacionAlpha === 'function') {
                    await window.enviarComunicacionAlpha({
                        canal: canalElegido,
                        telefono: cliInfo.whatsapp,
                        nombreCliente: nombreCompleto,
                        mensajeSMS: msjModSMS,
                        mensajeWA: msjModWA,
                        copiaGerenteSMS: true,
                        etiquetaCopiaGerente: '[COPIA EDICIÓN CRÉDITO - GERENCIA]'
                    });
                } else if (typeof enviarSMSAutomatico === 'function') {
                    await enviarSMSAutomatico(cliInfo.whatsapp, msjModSMS);
                }
            } else {
                alert(`✅ ${codigoCreditoOficial} corregido.\n\n⚠️ No se envió notificación porque este cliente no tiene teléfono registrado.`);
            }
        } else if (typeof window.mostrarToastAlpha === 'function') {
            window.mostrarToastAlpha(`✅ ${codigoCreditoOficial} corregido e historial actualizado.`, 'ok');
        } else {
            alert(`✅ ¡Éxito! ${codigoCreditoOficial} corregido e historial actualizado.`);
        }
    } catch (errEnvio) {
        console.error('⚠️ Error en notificación de modificación:', errEnvio);
    }

    cargarHistorialCreditos();
    if (typeof cargarDatosCapital === 'function') cargarDatosCapital();
    if (typeof cargarHistorialCapital === 'function') cargarHistorialCapital();
}

// =========================================================================
// MÓDULO DE SEGURIDAD: ANULACIÓN CON ARCHIVADO CONTABLE (EXCLUSIVO GERENCIA)
// =========================================================================
async function intentarAnularCredito(idCredito, capitalPrestado) {
    if (!esGerenteCreditosAlpha()) {
        alert('🔒 Acceso restringido: solo Gerencia tiene permiso para anular créditos.');
        return;
    }

    const confirmacion = confirm(`⚠️ ATENCIÓN ⚠️\n\n¿Estás seguro de anular el crédito #${idCredito}?\n\nEl sistema devolverá automáticamente los $${capitalPrestado} a su caja de origen y lo enviará al Centro de Depuración.`);
    if (!confirmacion) return;

    const db = getDbCreditos();

    try {
        const { data: credito, error: errorInfo } = await db
            .from('creditos')
            .select('*')
            .eq('id', idCredito)
            .single();

        if (errorInfo) throw errorInfo;

        if (credito.cobrador_id !== null) {
            alert('⚠️ Este crédito pertenece a la caja de un cobrador y no puede devolverse a la Bóveda Matriz desde aquí.');
            return;
        }

        const { data: infoCliente, error: errorCliente } = await db
            .from('clientes')
            .select('nombres, apellidos, cedula, whatsapp')
            .eq('id', credito.cliente_id)
            .single();

        if (errorCliente) throw errorCliente;

        const inicialN = infoCliente.nombres.charAt(0).toUpperCase();
        const inicialA = infoCliente.apellidos.charAt(0).toUpperCase();
        const ultimos4 = infoCliente.cedula.slice(-4);
        const codigoClienteBancario = `${inicialN}${inicialA}-${ultimos4}`;

        const { data: todosCreditos } = await db
            .from('creditos')
            .select('id')
            .eq('cliente_id', credito.cliente_id)
            .order('id', { ascending: true });

        let numeroCredito = 1;
        if (todosCreditos) {
            const index = todosCreditos.findIndex(c => c.id === idCredito);
            if (index !== -1) numeroCredito = index + 1;
        }

        const codigoCifrado = typeof cifrarNumeroCredito === 'function' ? cifrarNumeroCredito(numeroCredito).toUpperCase() : '?';

        const codigoCreditoOficial = `${codigoClienteBancario} | CRE #${numeroCredito} [${codigoCifrado}]`;
        const codigoCreditoSMS = `${codigoClienteBancario} | CRE #${numeroCredito} [${codigoCifrado}]`;
        const nombreCompleto = `${infoCliente.nombres.toUpperCase()} ${infoCliente.apellidos.toUpperCase()}`;

        const textoCaja = credito.forma_entrega ? credito.forma_entrega.toLowerCase() : '';
        let idCajaDestino = credito.caja_id || (textoCaja.includes('banco') ? 2 : 1);

        const { data: cajaData, error: errorCaja } = await db
            .from('cajas_capital')
            .select('saldo_actual')
            .eq('id', idCajaDestino)
            .single();

        if (errorCaja) throw errorCaja;

        const nuevoSaldo = redondearMonedaCredito(parseFloat(cajaData.saldo_actual) + parseFloat(capitalPrestado));

        await db.from('cajas_capital').update({ saldo_actual: nuevoSaldo }).eq('id', idCajaDestino);
        await db.from('historial_capital').insert([{
            caja_id: idCajaDestino,
            monto: capitalPrestado,
            concepto: `🟢 REVERSIÓN: Anulación - ${codigoCreditoOficial} - ${nombreCompleto} (Devolución de capital)`
        }]);

        await db
            .from('creditos')
            .update({ estado: 'inactivo' })
            .eq('id', idCredito);

        const montoStr = parseFloat(capitalPrestado).toFixed(2);
        const canalElegido = typeof window.elegirCanalComunicacionAlpha === 'function'
            ? await window.elegirCanalComunicacionAlpha({
                titulo: 'Notificar Anulación de Crédito',
                subtitulo: `👤 ${nombreCompleto} • Monto $${montoStr}`,
                conImagen: false
            })
            : 'sms';

        if (canalElegido !== 'ninguno') {
            if (infoCliente && infoCliente.whatsapp) {
                const modalidad = (credito.frecuencia_pago || 'Fija').replace(/.*Cobro\s+/i, '').replace('📅', '').trim();
                const fechaHoraTxt = formatearFechaCreditoAlpha(new Date(), ' | ', false);

                const msjAnulacionSMS = `=== SISTEMA ALPHA ===\n${fechaHoraTxt}\n\n🆔 Ref: ${codigoCreditoSMS}\n👤 Cliente: ${nombreCompleto}\n\nHola, tu crédito ha sido ANULADO con éxito.\n\n💰 Monto devuelto: $${montoStr}\n🔄 Modalidad: ${modalidad}\n👑 Autorizado por: GERENCIA (Administración)\n\nEste es tu soporte oficial. ¡Gracias!\n🚫 POR FAVOR, NO RESPONDER A ESTE MENSAJE.`;

                const msjAnulacionWA = `🏛️ *SISTEMA ALPHA — ANULACIÓN DE CRÉDITO*\n📅 _${fechaHoraTxt}_\n━━━━━━━━━━━━━━━━━━━━\n🆔 *Ref:* \`${codigoCreditoSMS}\`\n👤 *Cliente:* ${nombreCompleto}\n\n🚫 *COMPROBANTE OFICIAL DE ANULACIÓN*\nEstimado cliente, le confirmamos que su crédito ha sido *ANULADO* exitosamente en nuestro sistema:\n\n💸 *Monto Anulado:* ~$${montoStr}~\n🔄 *Modalidad:* ${modalidad}\n✅ *Estado Actual:* *ANULADO / SIN SALDO*\n👑 *Autorizado por:* GERENCIA (Administración)\n━━━━━━━━━━━━━━━━━━━━\n🛡️ _Este mensaje es su respaldo oficial de anulación._\n🙏 ¡Gracias por su confianza!\n\n🚫 _Mensaje automático — Por favor no responder._`;

                if (typeof window.enviarComunicacionAlpha === 'function') {
                    await window.enviarComunicacionAlpha({
                        canal: canalElegido,
                        telefono: infoCliente.whatsapp,
                        nombreCliente: nombreCompleto,
                        mensajeSMS: msjAnulacionSMS,
                        mensajeWA: msjAnulacionWA,
                        copiaGerenteSMS: true,
                        etiquetaCopiaGerente: '[ALERTA DE ANULACIÓN DE CRÉDITO - GERENCIA]'
                    });
                } else if (typeof enviarSMSAutomatico === 'function') {
                    await enviarSMSAutomatico(infoCliente.whatsapp, msjAnulacionSMS);
                }
            } else {
                alert(`✅ ${codigoCreditoOficial} enviado al Centro de Depuración.\n\n⚠️ No se envió notificación porque este cliente no tiene teléfono registrado.`);
            }
        } else if (typeof window.mostrarToastAlpha === 'function') {
            window.mostrarToastAlpha(`✅ ${codigoCreditoOficial} anulado y enviado a Depuración.`, 'ok');
        } else {
            alert(`✅ ${codigoCreditoOficial} enviado al Centro de Depuración de forma segura.`);
        }

        cargarHistorialCreditos();
        if (typeof cargarDatosCapital === 'function') cargarDatosCapital();
        if (typeof cargarSaldosEnSelectorCredito === 'function') cargarSaldosEnSelectorCredito();
        if (typeof cargarHistorialCapital === 'function') cargarHistorialCapital();

    } catch (error) {
        console.error('Error al anular:', error);
        alert('Hubo un error al procesar la anulación. Verifica tu conexión.');
    }
}

// ==========================================
// 🚀 MOTOR DE ENVÍO SMS (Vía MacroDroid)
// ==========================================
async function enviarSMSAutomatico(numeroCliente, textoMensaje) {
    let numeroLimpio = numeroCliente.replace(/\D/g, '');
    let mensajeCodificado = encodeURIComponent(textoMensaje);
    const urlWebhook = `https://trigger.macrodroid.com/554f217c-000a-4581-896c-551d96459fb2/sms_credito?numero=${numeroLimpio}&mensaje=${mensajeCodificado}`;

    try {
        await fetch(urlWebhook, {
            method: 'GET',
            mode: 'no-cors'
        });
        console.log('✅ ¡Orden SMS enviada a MacroDroid!');
    } catch (error) {
        console.error('❌ Falló la orden SMS:', error);
    }
}

// =========================================================================
// MÓDULO DE SERVICIO EXTRA: REENVÍO INTELIGENTE (BLINDADO POR ROL)
// =========================================================================
async function reenviarVoucher(idCredito) {
    const db = getDbCreditos();
    const esCobrador = esCobradorCreditosAlpha();
    const firma = obtenerFirmaEmisorCreditosAlpha();

    try {
        const { data: credito, error: errCred } = await db.from('creditos').select('*').eq('id', idCredito).single();
        if (errCred) throw errCred;

        // Candado de pertenencia para cobrador
        if (esCobrador && String(credito.cobrador_id) !== String(firma.cobradorId)) {
            alert('🔒 No tienes permiso para reenviar comprobantes de créditos fuera de tu ruta.');
            return;
        }

        const { data: cliente, error: errCli } = await db.from('clientes').select('*').eq('id', credito.cliente_id).single();
        if (errCli) throw errCli;

        const inicialN = cliente.nombres.charAt(0).toUpperCase();
        const inicialA = cliente.apellidos.charAt(0).toUpperCase();
        const ultimos4 = cliente.cedula.slice(-4);
        const codigoClienteBancario = `${inicialN}${inicialA}-${ultimos4}`;

        const { data: todosCreditos } = await db
            .from('creditos')
            .select('id')
            .eq('cliente_id', cliente.id)
            .order('id', { ascending: true });

        let numeroCredito = 1;
        if (todosCreditos) {
            const index = todosCreditos.findIndex(c => c.id === idCredito);
            if (index !== -1) numeroCredito = index + 1;
        }

        const codigoCifrado = typeof cifrarNumeroCredito === 'function' ? cifrarNumeroCredito(numeroCredito).toUpperCase() : '?';

        const codigoCreditoOficial = `${codigoClienteBancario} | CRE #${numeroCredito} [${codigoCifrado}]`;
        const codigoCreditoSMS = `${codigoClienteBancario} | CRE #${codigoCifrado}`;
        const nombreCompleto = `${cliente.nombres.toUpperCase()} ${cliente.apellidos.toUpperCase()}`;

        const numeroGuardado = cliente.whatsapp || '';
        const numeroEnvio = prompt(`📱 REENVÍO DE RESPALDO (${codigoCreditoOficial})\n\nTeléfono registrado:\nSi cambió de chip, pon el nuevo número aquí:`, numeroGuardado);

        if (!numeroEnvio || numeroEnvio.trim() === '') return;
        const numeroEnvioLimpio = numeroEnvio.trim();

        const canalElegido = typeof window.elegirCanalComunicacionAlpha === 'function'
            ? await window.elegirCanalComunicacionAlpha({
                titulo: `Reenviar Voucher — ${codigoCreditoSMS}`,
                subtitulo: `👤 ${nombreCompleto} • Destino: ${numeroEnvioLimpio}`,
                conImagen: false
            })
            : 'sms';

        if (canalElegido === 'ninguno') return;

        const cobrar = confirm(`💰 TIPO DE REENVÍO\n\n¿Deseas cobrar los $0.50 de penalidad?\n\n🟢 ACEPTAR = Cobrar $0.50 (Perdió el chip)\n🔴 CANCELAR = Envío GRATIS (Fallo de internet)`);

        let etiquetaMensajeSMS = '';

        if (cobrar) {
            if (esCobrador) {
                // Cobrador: suma los $0.50 a su propia bóveda de INTERÉS (cero toque a Efectivo Matriz)
                const { data: cobData, error: errCob } = await db
                    .from('personal')
                    .select('saldo_interes')
                    .eq('id', firma.cobradorId)
                    .single();
                if (errCob) throw errCob;

                const saldoIntAnt = redondearMonedaCredito(cobData.saldo_interes);
                const saldoIntNuevo = redondearMonedaCredito(saldoIntAnt + 0.50);

                await db.from('personal').update({ saldo_interes: saldoIntNuevo }).eq('id', firma.cobradorId);
                await db.from('historial_caja_cobradores').insert([{
                    cobrador_id: firma.cobradorId,
                    boveda: 'INTERES',
                    naturaleza: 'INGRESO',
                    tipo: 'COBRO_REENVIO',
                    metodo_pago: 'EFECTIVO',
                    monto: 0.50,
                    saldo_anterior: saldoIntAnt,
                    saldo_nuevo: saldoIntNuevo,
                    referencia_id: idCredito,
                    concepto: `Penalidad por reenvío de voucher - ${codigoCreditoOficial} - ${nombreCompleto}`,
                    realizado_por: firma.usuarioRegistro
                }]);
            } else {
                // Gerente: flujo original intacto
                const { data: cajaData } = await db.from('cajas_capital').select('saldo_actual').eq('id', 1).single();
                const nuevoSaldoCaja = redondearMonedaCredito(parseFloat(cajaData.saldo_actual) + 0.50);
                await db.from('cajas_capital').update({ saldo_actual: nuevoSaldoCaja }).eq('id', 1);

                await db.from('historial_capital').insert([{
                    caja_id: 1,
                    monto: 0.50,
                    concepto: `🟢 INGRESO: Penalidad por reenvío de voucher - ${codigoCreditoOficial} - ${nombreCompleto}`
                }]);

                if (typeof cargarDatosCapital === 'function') cargarDatosCapital();
                if (typeof cargarHistorialCapital === 'function') cargarHistorialCapital();
            }

            etiquetaMensajeSMS = '[COPIA DE RESPALDO] val 0.50ctv\n';
        }

        const modalidad = (credito.frecuencia_pago || 'Fija').replace(/.*Cobro\s+/i, '').replace('📅', '').trim();
        const fechaHoraTxt = formatearFechaCreditoAlpha(new Date(), ' | ', false);
        const fechaEmisionTexto = credito.fecha_emision
            ? formatearFechaCreditoAlpha(credito.fecha_emision, ' | ', true)
            : 'N/A';

        const moraExtra = parseFloat(credito.monto_mora) || 0;
        let bloqueMoraSMS = '';
        let bloqueMoraWA = '';

        if (moraExtra > 0) {
            const deudaTotal = parseFloat(credito.total_pagar) + moraExtra;
            bloqueMoraSMS = `\n⚠️ Mora: $${moraExtra.toFixed(2)}\n👉 Deuda Total: $${deudaTotal.toFixed(2)}`;
            bloqueMoraWA = `\n⚠️ *Mora Acumulada:* *$${moraExtra.toFixed(2)}*\n👉 *Deuda Total:* *$${deudaTotal.toFixed(2)}*`;
        }

        const capitalStr = parseFloat(credito.monto_capital || 0).toFixed(2);
        const cuotaStr = parseFloat(credito.valor_cuota || 0).toFixed(2);
        const totalStr = parseFloat(credito.total_pagar || 0).toFixed(2);

        const msjReenvioSMS = `=== SISTEMA ALPHA ===\n${etiquetaMensajeSMS}${fechaHoraTxt}\n\n🆔 Ref: ${codigoCreditoSMS}\n👤 Cliente: ${nombreCompleto}\n📅 Emitido: ${fechaEmisionTexto}\n\nHola, aquí tienes el respaldo de tu crédito.\n\n💰 Monto: $${capitalStr}\n💵 Cuota: $${cuotaStr}\n🔄 Modalidad: ${modalidad}\n📊 Total: $${totalStr}\n🔢 Nro Cuotas: ${credito.num_cuotas}${bloqueMoraSMS}\n${firma.icono} Reenviado por: ${firma.etiquetaFirma}\n\nConserva este msj. ¡Gracias!\n🚫 POR FAVOR, NO RESPONDER A ESTE MENSAJE.`;

        const notaCostoWA = cobrar
            ? `💰 *Recargo por reenvío:* $0.50`
            : `🎁 *Envío de cortesía:* Sin costo`;

        const msjReenvioWA = `🏛️ *SISTEMA ALPHA — COPIA DE CONTRATO*\n📅 _Reemitido: ${fechaHoraTxt}_\n━━━━━━━━━━━━━━━━━━━━\n🆔 *Ref:* \`${codigoCreditoSMS}\`\n👤 *Cliente:* ${nombreCompleto}\n🗓️ *Emitido:* ${fechaEmisionTexto}\n\n📄 *RESPALDO OFICIAL DE SU CRÉDITO*\nEstimado cliente, aquí tiene la copia oficial de las condiciones de su crédito:\n\n💰 *Capital:* *$${capitalStr}*\n💵 *Valor de Cuota:* *$${cuotaStr}*\n🔄 *Modalidad:* ${modalidad}\n📊 *Total Contrato:* *$${totalStr}*\n🔢 *N° de Cuotas:* ${credito.num_cuotas}${bloqueMoraWA}\n\n${notaCostoWA}\n${firma.icono} *Reenviado por:* ${firma.etiquetaFirma}\n━━━━━━━━━━━━━━━━━━━━\n📌 _Conserve este comprobante digital para su control._\n🙏 ¡Gracias por su confianza!\n\n🚫 _Mensaje automático — Por favor no responder._`;

        const estadoCobro = cobrar ? 'COBRADO $0.50' : 'GRATIS';

        if (typeof window.enviarComunicacionAlpha === 'function') {
            await window.enviarComunicacionAlpha({
                canal: canalElegido,
                telefono: numeroEnvioLimpio,
                nombreCliente: nombreCompleto,
                mensajeSMS: msjReenvioSMS,
                mensajeWA: msjReenvioWA,
                copiaGerenteSMS: true,
                etiquetaCopiaGerente: `[AVISO REENVÍO ${estadoCobro} - ${firma.etiquetaCopia}]`
            });
        } else if (typeof enviarSMSAutomatico === 'function') {
            await enviarSMSAutomatico(numeroEnvioLimpio, msjReenvioSMS);
            alert(cobrar ? `✅ Copia cobrada ($0.50) y enviada a: ${numeroEnvioLimpio}` : `✅ Mensaje enviado de cortesía (Gratis) a: ${numeroEnvioLimpio}`);
        }

    } catch (error) {
        console.error('Error al reenviar voucher:', error);
        alert('Hubo un error al intentar reenviar el mensaje.');
    }
}

// =========================================================================
// 🔄 SINCRONIZADOR AUTOMÁTICO AL ABRIR EL MÓDULO DE CRÉDITOS SEGÚN ROL
// =========================================================================
window.sincronizarModuloCreditosPorRol = async function() {
    if (!window.sesionAlpha) return;
    aplicarTasaAlAbrirModulo();
    window.paginaActualCreditos = 1;
    await Promise.all([
        cargarClientesDropdown(),
        cargarSaldosEnSelectorCredito(),
        window.cargarHistorialCreditos()
    ]);
};

function enlazarAperturaModuloCreditosAlpha() {
    if (typeof window.cambiarModulo !== 'function' || window.cambiarModulo.__creditosAisladoAlpha) return;
    const prevCambiarModulo = window.cambiarModulo;

    window.cambiarModulo = function(modulo) {
        const res = prevCambiarModulo.apply(this, arguments);
        if (modulo === 'creditos' && window.sesionAlpha && (window.sesionAlpha.rol === 'gerente' || window.sesionAlpha.rol === 'cobrador')) {
            window.sincronizarModuloCreditosPorRol();
        }
        return res;
    };
    window.cambiarModulo.__creditosAisladoAlpha = true;
}

document.addEventListener('DOMContentLoaded', () => {
    setTimeout(async () => {
        enlazarAperturaModuloCreditosAlpha();
        if (window.sesionAlpha) {
            await cargarClientesDropdown();
            await cargarSaldosEnSelectorCredito();
        }
    }, 500);
});

// =========================================================================
// 📄 MOTORES DE REPORTES EXCEL Y PDF (CRÉDITOS ORDENADOS + HISTORIAL MORAS)
// =========================================================================

window.descargarExcelCreditos = async function() {
    try {
        alert('⏳ Generando Excel de Créditos... Por favor, espere.');

        const { data: creditos, error: errCreditos } = await supabaseClient
            .from('creditos')
            .select(`id, monto_capital, total_pagar, valor_cuota, frecuencia_pago, fecha_emision, estado, monto_mora, clientes (nombres, apellidos, cedula)`)
            .eq('estado', 'activo');

        if (errCreditos) throw errCreditos;
        if (!creditos || creditos.length === 0) {
            alert('⚠️ No hay créditos activos para exportar.');
            return;
        }

        const { data: moras, error: errMoras } = await supabaseClient
            .from('historial_moras')
            .select('credito_id, tipo_accion');

        if (errMoras) console.error('Error al cargar moras:', errMoras);

        const mapaMoras = {};
        if (moras) {
            moras.forEach(m => {
                if (!mapaMoras[m.credito_id]) mapaMoras[m.credito_id] = [];
                mapaMoras[m.credito_id].push(m.tipo_accion);
            });
        }

        const filtroElegido = document.getElementById('filtro-mes-reportes') ? document.getElementById('filtro-mes-reportes').value : 'todos';
        let datosAExportar = creditos;

        if (filtroElegido !== 'todos') {
            let mesFiltro, anioFiltro;
            if (filtroElegido === 'actual') {
                mesFiltro = new Date().getMonth();
                anioFiltro = new Date().getFullYear();
            } else {
                const partes = filtroElegido.split('-');
                anioFiltro = parseInt(partes[0]);
                mesFiltro = parseInt(partes[1]);
            }

            datosAExportar = creditos.filter(c => {
                const fStr = c.fecha_emision;
                if (!fStr) return false;
                let f;
                if (typeof fStr === 'string' && fStr.includes('/')) {
                    const p = fStr.split(/[\/\s:]+/);
                    f = new Date(p[2], p[1] - 1, p[0]);
                } else {
                    f = new Date(fStr);
                }
                if (isNaN(f.getTime())) return false;
                return f.getMonth() === mesFiltro && f.getFullYear() === anioFiltro;
            });
        }

        if (datosAExportar.length === 0) {
            alert('⚠️ No se emitieron créditos en el mes seleccionado.');
            return;
        }

        datosAExportar.sort((a, b) => {
            const obtenerTiempo = (fechaStr) => {
                if (!fechaStr) return 0;
                if (typeof fechaStr === 'string' && fechaStr.includes('/')) {
                    const p = fechaStr.split(/[\/\s:]+/);
                    return new Date(p[2], p[1] - 1, p[0]).getTime();
                }
                return new Date(fechaStr).getTime();
            };
            return obtenerTiempo(b.fecha_emision) - obtenerTiempo(a.fecha_emision);
        });

        const datosLimpios = datosAExportar.map(c => {
            let fechaBonita = 'Sin fecha';
            const fStr = c.fecha_emision;
            if (fStr) {
                let f;
                if (typeof fStr === 'string' && fStr.includes('/')) {
                    const p = fStr.split(/[\/\s:]+/);
                    f = new Date(p[2], p[1] - 1, p[0]);
                } else {
                    f = new Date(fStr);
                }
                if (!isNaN(f.getTime())) {
                    const dias = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
                    const meses = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
                    fechaBonita = `${dias[f.getDay()]} ${String(f.getDate()).padStart(2, '0')}/${meses[f.getMonth()]}/${f.getFullYear()}`;
                }
            }

            const cliente = c.clientes || {};
            const nombreCompleto = `${cliente.nombres || ''} ${cliente.apellidos || ''}`.toUpperCase().trim();
            const modalidadLimpia = (c.frecuencia_pago || 'N/A').replace(/📅/g, '').trim();
            const valorMora = parseFloat(c.monto_mora || 0);

            let estadoNovedad = 'Normal';
            if (c.estado === 'congelado') {
                estadoNovedad = '[CONGELADO]';
            } else if (mapaMoras[c.id]) {
                const perdones = mapaMoras[c.id].filter(m => m.includes('Perdón')).length;
                const castigos = mapaMoras[c.id].filter(m => m.includes('Mora')).length;
                if (castigos > 0) estadoNovedad = `[MULTADO: ${castigos}v]`;
                if (perdones > 0) estadoNovedad += ` [PERDONADO]`;
            }

            return {
                'N° Crédito': c.id,
                'Cliente': nombreCompleto,
                'Cédula': cliente.cedula || 'N/A',
                'Fecha Emisión': fechaBonita,
                'Capital ($)': parseFloat(c.monto_capital || 0),
                'Total Pagar ($)': parseFloat(c.total_pagar || 0),
                'Cuota ($)': parseFloat(c.valor_cuota || 0),
                'Mora ($)': valorMora,
                'Estado / Novedad': estadoNovedad,
                'Modalidad': modalidadLimpia
            };
        });

        const hoja = XLSX.utils.json_to_sheet(datosLimpios);
        const libro = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(libro, hoja, 'Créditos Filtrados');

        const anchos = [{ wch: 8 }, { wch: 35 }, { wch: 15 }, { wch: 20 }, { wch: 12 }, { wch: 12 }, { wch: 10 }, { wch: 10 }, { wch: 30 }, { wch: 20 }];
        hoja['!cols'] = anchos;

        XLSX.writeFile(libro, `REPORTE_CREDITOS_${filtroElegido.toUpperCase()}.xlsx`);

    } catch (error) {
        console.error('Error al exportar Excel:', error);
        alert('❌ Error al generar el Excel: ' + error.message);
    }
};

window.generarPDFCreditos = async function() {
    try {
        alert('⏳ Generando PDF de Créditos... Por favor, espere.');

        const { data: creditos, error: errCreditos } = await supabaseClient
            .from('creditos')
            .select(`id, monto_capital, total_pagar, valor_cuota, frecuencia_pago, fecha_emision, estado, monto_mora, clientes (nombres, apellidos, cedula)`)
            .eq('estado', 'activo');

        if (errCreditos) throw errCreditos;
        if (!creditos || creditos.length === 0) {
            alert('⚠️ No hay créditos activos para exportar.');
            return;
        }

        const { data: moras } = await supabaseClient.from('historial_moras').select('credito_id, tipo_accion');
        const mapaMoras = {};
        if (moras) {
            moras.forEach(m => {
                if (!mapaMoras[m.credito_id]) mapaMoras[m.credito_id] = [];
                mapaMoras[m.credito_id].push(m.tipo_accion);
            });
        }

        const filtroElegido = document.getElementById('filtro-mes-reportes') ? document.getElementById('filtro-mes-reportes').value : 'todos';
        let datosAExportar = creditos;
        let tituloPeriodo = 'HISTORIAL COMPLETO DE CRÉDITOS';

        if (filtroElegido !== 'todos') {
            let mesFiltro, anioFiltro;
            if (filtroElegido === 'actual') {
                mesFiltro = new Date().getMonth();
                anioFiltro = new Date().getFullYear();
                tituloPeriodo = `CRÉDITOS EMITIDOS EN EL MES ACTUAL`;
            } else {
                const partes = filtroElegido.split('-');
                anioFiltro = parseInt(partes[0]);
                mesFiltro = parseInt(partes[1]);
                const nombresMeses = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
                tituloPeriodo = `CRÉDITOS EMITIDOS: ${nombresMeses[mesFiltro].toUpperCase()} ${anioFiltro}`;
            }

            datosAExportar = creditos.filter(c => {
                const fStr = c.fecha_emision;
                if (!fStr) return false;
                let f;
                if (typeof fStr === 'string' && fStr.includes('/')) {
                    const p = fStr.split(/[\/\s:]+/);
                    f = new Date(p[2], p[1] - 1, p[0]);
                } else {
                    f = new Date(fStr);
                }
                if (isNaN(f.getTime())) return false;
                return f.getMonth() === mesFiltro && f.getFullYear() === anioFiltro;
            });
        }

        if (datosAExportar.length === 0) {
            alert('⚠️ No se registraron créditos en el mes seleccionado.');
            return;
        }

        datosAExportar.sort((a, b) => {
            const obtenerTiempo = (fechaStr) => {
                if (!fechaStr) return 0;
                if (typeof fechaStr === 'string' && fechaStr.includes('/')) {
                    const p = fechaStr.split(/[\/\s:]+/);
                    return new Date(p[2], p[1] - 1, p[0]).getTime();
                }
                return new Date(fechaStr).getTime();
            };
            return obtenerTiempo(b.fecha_emision) - obtenerTiempo(a.fecha_emision);
        });

        const { jsPDF } = window.jspdf;
        const doc = new jsPDF('landscape');

        doc.setFontSize(18);
        doc.setTextColor(15, 23, 42);
        doc.text(`SISTEMA ALPHA V5 - ${tituloPeriodo}`, 14, 20);

        doc.setFontSize(10);
        doc.setTextColor(100, 116, 139);
        const fechaHoy = new Date().toLocaleString('es-EC');
        doc.text(`Fecha de Auditoría: ${fechaHoy}`, 14, 28);
        doc.text('Estado: CRÉDITOS ACTIVOS (Con auditoría de moras)', 14, 33);

        let sumaCapital = 0; let sumaTotal = 0; let sumaMoraGlobal = 0;

        const filas = datosAExportar.map(c => {
            let fechaBonita = 'Sin fecha';
            const fStr = c.fecha_emision;
            if (fStr) {
                let f;
                if (typeof fStr === 'string' && fStr.includes('/')) {
                    const p = fStr.split(/[\/\s:]+/);
                    f = new Date(p[2], p[1] - 1, p[0]);
                } else {
                    f = new Date(fStr);
                }
                if (!isNaN(f.getTime())) {
                    const dias = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
                    const meses = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
                    fechaBonita = `${dias[f.getDay()]} ${String(f.getDate()).padStart(2, '0')}/${meses[f.getMonth()]}/${f.getFullYear()}`;
                }
            }

            const cliente = c.clientes || {};
            const nombreCompleto = `${cliente.nombres || ''} ${cliente.apellidos || ''}`.toUpperCase().trim();
            const capital = parseFloat(c.monto_capital || 0);
            const total = parseFloat(c.total_pagar || 0);
            const mora = parseFloat(c.monto_mora || 0);

            sumaCapital += capital;
            sumaTotal += total;
            sumaMoraGlobal += mora;

            let estadoNovedad = 'Normal';
            if (c.estado === 'congelado') {
                estadoNovedad = '[ CONGELADO ]';
            } else if (mapaMoras[c.id]) {
                const perdones = mapaMoras[c.id].filter(m => m.includes('Perdón')).length;
                const castigos = mapaMoras[c.id].filter(m => m.includes('Mora')).length;
                if (castigos > 0) estadoNovedad = `[ MULTADO: ${castigos}v ]`;
                if (perdones > 0) estadoNovedad += ` [ PERDONADO ]`;
            }

            return [
                c.id,
                nombreCompleto,
                fechaBonita,
                `$${capital.toFixed(2)}`,
                `$${total.toFixed(2)}`,
                `$${mora.toFixed(2)}`,
                estadoNovedad
            ];
        });

        doc.setFillColor(255, 247, 237); doc.setDrawColor(254, 215, 170); doc.rect(14, 40, 62, 16, 'FD');
        doc.setFontSize(8); doc.setTextColor(154, 52, 18); doc.text('CAPITAL PRESTADO', 17, 46);
        doc.setFontSize(14); doc.setTextColor(194, 65, 12); doc.text(`$${sumaCapital.toFixed(2)}`, 17, 53);

        doc.setFillColor(240, 253, 244); doc.setDrawColor(187, 247, 208); doc.rect(80, 40, 62, 16, 'FD');
        doc.setFontSize(8); doc.setTextColor(22, 101, 52); doc.text('PROYECCIÓN A RECUPERAR', 83, 46);
        doc.setFontSize(14); doc.setTextColor(21, 128, 61); doc.text(`$${sumaTotal.toFixed(2)}`, 83, 53);

        doc.setFillColor(254, 242, 242); doc.setDrawColor(254, 202, 202); doc.rect(146, 40, 62, 16, 'FD');
        doc.setFontSize(8); doc.setTextColor(153, 27, 27); doc.text('MORA TOTAL ACTIVA', 149, 46);
        doc.setFontSize(14); doc.setTextColor(185, 28, 28); doc.text(`$${sumaMoraGlobal.toFixed(2)}`, 149, 53);

        doc.setFillColor(248, 250, 252); doc.setDrawColor(226, 232, 240); doc.rect(212, 40, 62, 16, 'FD');
        doc.setFontSize(8); doc.setTextColor(71, 85, 105); doc.text('CRÉDITOS EMITIDOS', 215, 46);
        doc.setFontSize(14); doc.setTextColor(15, 23, 42); doc.text(`${datosAExportar.length} Operaciones`, 215, 53);

        doc.autoTable({
            startY: 62,
            head: [['N° CRE', 'CLIENTE', 'FECHA EMISIÓN', 'CAPITAL', 'TOTAL', 'MORA', 'NOVEDADES']],
            body: filas,
            theme: 'grid',
            headStyles: { fillColor: [15, 23, 42], fontSize: 8 },
            styles: { fontSize: 8, cellPadding: 3, overflow: 'linebreak' },
            columnStyles: {
                1: { cellWidth: 55 },
                6: { cellWidth: 65 }
            },
            alternateRowStyles: { fillColor: [248, 250, 252] },
            margin: { left: 14, right: 14 },
            didParseCell: function(data) {
                if (data.section === 'body') {
                    if (data.column.index === 5 && data.cell.raw !== '$0.00') {
                        data.cell.styles.textColor = [220, 38, 38];
                        data.cell.styles.fontStyle = 'bold';
                    }
                    if (data.column.index === 6) {
                        const nov = data.cell.raw.toString();
                        if (nov.includes('CONGELADO')) data.cell.styles.textColor = [2, 132, 199];
                        else if (nov.includes('MULTADO')) data.cell.styles.textColor = [220, 38, 38];
                    }
                }
            }
        });

        doc.setFontSize(9); doc.setTextColor(150, 150, 150);
        doc.text('Documento de control interno - Sistema Alpha V5.', 14, (doc.lastAutoTable.finalY || 85) + 10);
        doc.save(`Auditoria_Creditos_${filtroElegido}_${new Date().getTime()}.pdf`);

    } catch (error) {
        console.error('Error al generar PDF:', error);
        alert('❌ Error al generar el documento PDF: ' + error.message);
    }
};