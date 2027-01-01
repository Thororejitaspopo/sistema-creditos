// =========================================================================
// 💳 MÓDULO MAESTRO DE CRÉDITOS MÓVIL (AISLADO POR GAVETA Y CAJA DE COBRADOR)
// Archivo: modulos_movil/creditos_movil.js
// =========================================================================

window.paginaActualCreditosMovil = 1;
window.itemsPorPaginaCreditosMovil = 3;
window.filtroTextoCreditoMovil = "";
window.filtroCarteraCreditosMovil = 'gerencia'; // Para Gerencia: 'gerencia' | 'rutas' | 'todos'
window.clientesCreditoCacheMovil = [];
window.relojCreditoMovilInterval = null;

function obtenerSesionCreditosMovilAlpha() {
    if (window.sesionAlpha) return window.sesionAlpha;
    try {
        const raw = sessionStorage.getItem('alpha_sesion_activa');
        if (raw) {
            window.sesionAlpha = JSON.parse(raw);
            return window.sesionAlpha;
        }
    } catch (e) {}
    return null;
}

function esCobradorCreditosMovilAlpha() {
    const sesion = obtenerSesionCreditosMovilAlpha();
    return !!(sesion && sesion.rol === 'cobrador' && sesion.id);
}

function cifrarCreMovilSeguro(num) {
    if (typeof cifrarNumeroCreditoMovil === 'function') return cifrarNumeroCreditoMovil(num).toUpperCase();
    if (typeof cifrarNumeroCredito === 'function') return cifrarNumeroCredito(num).toUpperCase();
    return '?';
}

function obtenerIdCreditoVisibleMovil(c) {
    return (c && c.cobrador_id !== null && c.cobrador_id !== undefined && c.numero_credito_ruta)
        ? c.numero_credito_ruta
        : c?.id;
}

async function enviarSMSCreditoMovil(numero, mensaje) {
    if (typeof invocarSMSDesdeMovil === 'function') {
        return await invocarSMSDesdeMovil(numero, mensaje);
    }
    try {
        const numLimpio = String(numero).replace(/\D/g, '');
        const url = `https://trigger.macrodroid.com/554f217c-000a-4581-896c-551d96459fb2/sms_credito?numero=${numLimpio}&mensaje=${encodeURIComponent(mensaje)}`;
        await fetch(url, { method: 'GET', mode: 'no-cors' });
        return true;
    } catch (e) {
        console.error("Error SMS Crédito Móvil:", e);
        return false;
    }
}

// 1. RELOJ EN VIVO
window.iniciarRelojCreditoMovil = function() {
    if (window.relojCreditoMovilInterval) clearInterval(window.relojCreditoMovilInterval);
    const actualizar = () => {
        const el = document.getElementById('cred-fecha-servidor-movil');
        if (!el) return;
        const ahora = new Date();
        const fecha = ahora.toLocaleDateString('es-ES', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
        const hora = ahora.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
        el.innerText = `${fecha.charAt(0).toUpperCase() + fecha.slice(1)}, ${hora}`;
    };
    actualizar();
    window.relojCreditoMovilInterval = setInterval(actualizar, 1000);
};

// 2. CÁLCULO DE PROYECCIÓN EN TIEMPO REAL
window.calcularProyeccionCreditoMovil = function() {
    const inputMonto = document.getElementById('cred-monto-movil');
    const inputTasa = document.getElementById('cred-tasa-interes-movil');
    const inputCuotas = document.getElementById('cred-cuotas-movil');
    if (!inputMonto || !inputTasa || !inputCuotas) return;

    let valLimpio = inputMonto.value.replace(/[^0-9.]/g, '');
    const pts = valLimpio.split('.');
    if (pts.length > 2) valLimpio = pts[0] + '.' + pts.slice(1).join('');
    if (inputMonto.value !== valLimpio) inputMonto.value = valLimpio;

    const monto = parseFloat(valLimpio) || 0;
    const tasa = parseFloat(inputTasa.value) || 0;
    const cuotas = parseInt(inputCuotas.value) || 1;

    const totalInteres = monto * (tasa / 100);
    const totalPagar = monto + totalInteres;
    const valorCuota = cuotas > 0 ? (totalPagar / cuotas) : 0;

    const elCuota = document.getElementById('lbl-cuota-valor-movil');
    const elInt = document.getElementById('lbl-interes-total-movil');
    const elTot = document.getElementById('lbl-pagar-total-movil');
    if (elCuota) elCuota.innerText = `$${valorCuota.toFixed(2)}`;
    if (elInt) elInt.innerText = `$${totalInteres.toFixed(2)}`;
    if (elTot) elTot.innerText = `$${totalPagar.toFixed(2)}`;
};

// 3. CARGAR CLIENTES Y BUSCADOR EN VIVO (AISLADO POR GAVETA)
window.cargarClientesDropdownMovil = async function() {
    const selectCliente = document.getElementById('cred-cliente-id-movil');
    if (!selectCliente) return;
    selectCliente.innerHTML = '<option value="">⏳ Cargando clientes...</option>';

    try {
        const sesion = obtenerSesionCreditosMovilAlpha();
        const esCobrador = esCobradorCreditosMovilAlpha();

        let q = window.supabaseClient
            .from('clientes')
            .select('id, numero_cliente_ruta, cobrador_id, nombres, apellidos')
            .neq('estado', 'inactivo')
            .order('nombres', { ascending: true });

        if (esCobrador) {
            q = q.eq('cobrador_id', sesion.id);
        } else {
            q = q.is('cobrador_id', null);
        }

        const { data: clientes, error } = await q;
        if (error) throw error;

        window.clientesCreditoCacheMovil = clientes || [];
        window.renderizarOpcionesClientesCreditoMovil(window.clientesCreditoCacheMovil);
    } catch (e) {
        selectCliente.innerHTML = '<option value="">⚠️ Error al cargar clientes</option>';
    }
};

window.renderizarOpcionesClientesCreditoMovil = function(lista) {
    const selectCliente = document.getElementById('cred-cliente-id-movil');
    if (!selectCliente) return;
    selectCliente.innerHTML = '<option value="">-- Seleccione un cliente activo --</option>';
    (lista || []).forEach(cli => {
        const numVis = (cli.cobrador_id !== null && cli.cobrador_id !== undefined && cli.numero_cliente_ruta)
            ? cli.numero_cliente_ruta
            : cli.id;
        const opt = document.createElement('option');
        opt.value = cli.id;
        opt.textContent = `🆔 ${numVis} - ${cli.nombres} ${cli.apellidos}`.toUpperCase();
        selectCliente.appendChild(opt);
    });
};

window.filtrarClientesCreditoMovil = function(texto) {
    const termino = (texto || '').toLowerCase().trim();
    if (!termino) {
        window.renderizarOpcionesClientesCreditoMovil(window.clientesCreditoCacheMovil);
        return;
    }
    const filtrados = window.clientesCreditoCacheMovil.filter(c =>
        `${c.numero_cliente_ruta || c.id} ${c.nombres} ${c.apellidos}`.toLowerCase().includes(termino)
    );
    window.renderizarOpcionesClientesCreditoMovil(filtrados);
};

// 4. CARGAR SALDOS DE CAJAS EN VIVO (CAJA PROPIA PARA COBRADOR / MATRIZ PARA GERENTE)
window.cargarSaldosEnSelectorCreditoMovil = async function() {
    const combo = document.getElementById('cred-forma-entrega-movil');
    if (!combo) return;
    const prev = combo.value;
    combo.innerHTML = '<option value="">⏳ Cargando cajas...</option>';

    try {
        const sesion = obtenerSesionCreditosMovilAlpha();
        const esCobrador = esCobradorCreditosMovilAlpha();

        if (esCobrador) {
            const { data: perf, error } = await window.supabaseClient
                .from('personal')
                .select('saldo_caja')
                .eq('id', sesion.id)
                .maybeSingle();
            if (error) throw error;

            const saldoCob = parseFloat(perf?.saldo_caja || 0);
            combo.innerHTML = `<option value="CAJA_COBRADOR" selected>🏍️ Mi Caja Disponible ($${saldoCob.toFixed(2)})</option>`;
            return;
        }

        const { data: cajas, error } = await window.supabaseClient
            .from('cajas_capital')
            .select('id, nombre_caja, saldo_actual')
            .order('id', { ascending: true });
        if (error) throw error;

        combo.innerHTML = '<option value="">-- Seleccione forma de entrega --</option>';
        (cajas || []).forEach(c => {
            combo.insertAdjacentHTML('beforeend', `<option value="${c.id}">${c.nombre_caja} ($${parseFloat(c.saldo_actual).toFixed(2)})</option>`);
        });
        if (prev) combo.value = prev;
    } catch (e) {
        combo.innerHTML = '<option value="">⚠️ Error al cargar cajas</option>';
    }
};

// 5. GUARDAR NUEVO CRÉDITO (AISLADO POR CAJA + CENTRAL UNIFICADA ALPHA)
window.guardarNuevoCreditoMovil = async function() {
    const supa = window.supabaseClient;
    const sesion = obtenerSesionCreditosMovilAlpha();
    const esCobrador = esCobradorCreditosMovilAlpha();
    const nombreOperador = esCobrador
        ? `${sesion.nombres || ''} ${sesion.apellidos || ''}`.trim()
        : 'Administrador (Móvil)';

    const selectorCliente = document.getElementById('cred-cliente-id-movil');
    const clienteId = selectorCliente.value;
    const monto = parseFloat(document.getElementById('cred-monto-movil').value);
    const tasa = parseFloat(document.getElementById('cred-tasa-interes-movil').value);
    const cuotas = parseInt(document.getElementById('cred-cuotas-movil').value);
    const comboEntrega = document.getElementById('cred-forma-entrega-movil');
    const cajaId = comboEntrega.value;
    const comboModalidad = document.getElementById('cred-modalidad-movil');
    const modalidadTextoOrig = comboModalidad.options[comboModalidad.selectedIndex].text;
    const modalidadText = modalidadTextoOrig.toUpperCase();

    if (!clienteId || !monto || isNaN(monto) || !cuotas || !cajaId) {
        alert("⚠️ Por favor, complete todos los campos obligatorios antes de aprobar.");
        return;
    }
    if (monto <= 0) {
        alert("⚠️ El monto del crédito debe ser mayor a cero.");
        return;
    }

    const totalInteres = parseFloat(((monto * tasa) / 100).toFixed(2));
    const totalPagar = parseFloat((monto + totalInteres).toFixed(2));
    const valorCuota = parseFloat((totalPagar / cuotas).toFixed(2));

    // Fecha de vencimiento inicial (Radar)
    let fechaVencimientoCalculada = null;
    if (!modalidadText.includes('DIARIO')) {
        const fNac = new Date();
        if (modalidadText.includes('SEMANAL')) fNac.setDate(fNac.getDate() + 7);
        else if (modalidadText.includes('QUINCENAL')) fNac.setDate(fNac.getDate() + 15);
        else if (modalidadText.includes('MENSUAL')) fNac.setMonth(fNac.getMonth() + 1);
        fechaVencimientoCalculada = fNac.toISOString().split('T')[0];
    }

    try {
        // 1. Verificar pertenencia y límite de créditos del cliente
        const { data: infoCliente, error: errCli } = await supa
            .from('clientes')
            .select('cobrador_id, nivel, limite_creditos, whatsapp, nombres, apellidos, cedula')
            .eq('id', parseInt(clienteId))
            .single();
        if (errCli) throw errCli;

        if (esCobrador && String(infoCliente.cobrador_id) !== String(sesion.id)) {
            alert("🔒 Acceso denegado: este cliente no pertenece a tu ruta.");
            return;
        }
        if (!esCobrador && infoCliente.cobrador_id !== null && infoCliente.cobrador_id !== undefined) {
            alert("⚠️ Este cliente pertenece a la ruta de un cobrador. Usa únicamente tus clientes de Gerencia.");
            return;
        }

        const { data: creditosCliente, error: errCont } = await supa
            .from('creditos')
            .select('id, estado')
            .eq('cliente_id', parseInt(clienteId));
        if (errCont) throw errCont;

        const activos = (creditosCliente || []).filter(c => c.estado === 'activo');
        const limiteMax = parseInt(infoCliente.limite_creditos) || 2;
        if (activos.length >= limiteMax) {
            alert(`❌ Límite de créditos alcanzado.\nNivel: ${infoCliente.nivel || 'Sin Nivel'}\nActivos: ${activos.length} / Máx: ${limiteMax}`);
            return;
        }

        const numeroCredito = (creditosCliente || []).length + 1;
        const codBancario = `${infoCliente.nombres.charAt(0).toUpperCase()}${infoCliente.apellidos.charAt(0).toUpperCase()}-${String(infoCliente.cedula || '0000').slice(-4)}`;
        const codCifrado = cifrarCreMovilSeguro(numeroCredito);
        const codigoOficial = `${codBancario} | CRE #${numeroCredito} [${codCifrado}]`;
        const codigoSMS = `${codBancario} | CRE #${codCifrado}`;
        const nombreCompleto = `${infoCliente.nombres.toUpperCase()} ${infoCliente.apellidos.toUpperCase()}`;

        // 2. Verificar fondos e insertar según rol
        if (esCobrador) {
            const { data: perfCob, error: errPerf } = await supa
                .from('personal')
                .select('saldo_caja')
                .eq('id', sesion.id)
                .single();
            if (errPerf) throw errPerf;

            const saldoAntCob = parseFloat(perfCob.saldo_caja || 0);
            if (monto > saldoAntCob) {
                alert(`❌ Fondos insuficientes en tu caja.\nDisponible: $${saldoAntCob.toFixed(2)}\nSolicita un fondeo a Gerencia.`);
                return;
            }

            const { data: resCred, error: errIns } = await supa.from('creditos').insert([{
                cliente_id: parseInt(clienteId),
                caja_id: null,
                cobrador_id: sesion.id,
                monto_capital: monto,
                tasa_interes: tasa,
                total_interes: totalInteres,
                total_pagar: totalPagar,
                saldo_pendiente: totalPagar,
                num_cuotas: cuotas,
                valor_cuota: valorCuota,
                estado: 'activo',
                usuario_registro: nombreOperador,
                frecuencia_pago: modalidadTextoOrig,
                forma_entrega: `EFECTIVO (CAJA ${nombreOperador.toUpperCase()})`,
                fecha_vencimiento_actual: fechaVencimientoCalculada
            }]).select();
            if (errIns) throw errIns;

            const nuevoSaldoCob = Math.round((saldoAntCob - monto) * 100) / 100;
            const { error: errUpdCob } = await supa
                .from('personal')
                .update({ saldo_caja: nuevoSaldoCob })
                .eq('id', sesion.id);
            if (errUpdCob) throw errUpdCob;

            await supa.from('historial_caja_cobradores').insert([{
                cobrador_id: sesion.id,
                boveda: 'CAPITAL',
                tipo: 'DESEMBOLSO_CREDITO',
                naturaleza: 'EGRESO',
                metodo_pago: 'EFECTIVO',
                monto: monto,
                saldo_anterior: saldoAntCob,
                saldo_nuevo: nuevoSaldoCob,
                concepto: `DESEMBOLSO: ${codigoOficial} - ${nombreCompleto}`,
                realizado_por: nombreOperador
            }]);

            if (typeof window.cargarSaldoCobradorMovil === 'function') {
                window.cargarSaldoCobradorMovil();
            }
        } else {
            const { data: caja, error: errCaja } = await supa
                .from('cajas_capital')
                .select('saldo_actual, nombre_caja')
                .eq('id', parseInt(cajaId))
                .single();
            if (errCaja) throw errCaja;

            if (monto > parseFloat(caja.saldo_actual)) {
                alert(`❌ Fondos insuficientes en [${caja.nombre_caja}].\nDisponible: $${parseFloat(caja.saldo_actual).toFixed(2)}`);
                return;
            }

            const { data: resCred, error: errIns } = await supa.from('creditos').insert([{
                cliente_id: parseInt(clienteId),
                caja_id: parseInt(cajaId),
                cobrador_id: null,
                monto_capital: monto,
                tasa_interes: tasa,
                total_interes: totalInteres,
                total_pagar: totalPagar,
                saldo_pendiente: totalPagar,
                num_cuotas: cuotas,
                valor_cuota: valorCuota,
                estado: 'activo',
                usuario_registro: nombreOperador,
                frecuencia_pago: modalidadTextoOrig,
                forma_entrega: comboEntrega.options[comboEntrega.selectedIndex].text,
                fecha_vencimiento_actual: fechaVencimientoCalculada
            }]).select();
            if (errIns) throw errIns;

            const nuevoCreditoId = resCred && resCred.length > 0 ? resCred[0].id : null;
            const nuevoSaldoCaja = parseFloat(caja.saldo_actual) - monto;
            const { error: errUpd } = await supa
                .from('cajas_capital')
                .update({ saldo_actual: nuevoSaldoCaja })
                .eq('id', parseInt(cajaId));
            if (errUpd) throw errUpd;

            await supa.from('historial_capital').insert([{
                caja_id: parseInt(cajaId),
                credito_id: nuevoCreditoId,
                monto: -monto,
                concepto: `DESEMBOLSO: ${codigoOficial} - ${nombreCompleto}`
            }]);
        }

        // 📡 ENVÍO UNIFICADO DE VOUCHER (WHATSAPP / SMS / AMBOS)
        const canalElegido = typeof window.elegirCanalComunicacionAlpha === 'function'
            ? await window.elegirCanalComunicacionAlpha({
                titulo: `Crédito Aprobado — ${codigoSMS}`,
                subtitulo: `👤 ${nombreCompleto} • Capital $${monto.toFixed(2)}`,
                conImagen: false
            })
            : 'sms';

        if (canalElegido !== 'ninguno') {
            if (infoCliente.whatsapp) {
                const modalidadNombre = modalidadTextoOrig.replace(/.*Cobro\s+/i, "").replace(/📅/g, "").trim();
                const ahora = new Date();
                const dias = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
                const meses = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
                let h = ahora.getHours();
                const m = String(ahora.getMinutes()).padStart(2, '0');
                const ampm = h >= 12 ? 'p.m.' : 'a.m.';
                h = h % 12 || 12;
                const fechaHoraTxt = `${dias[ahora.getDay()]} ${String(ahora.getDate()).padStart(2, '0')}/${meses[ahora.getMonth()]}/${ahora.getFullYear()} | ${String(h).padStart(2, '0')}:${m} ${ampm}`;

                const autorSMS = esCobrador ? `\nAsesor: ${nombreOperador}` : '';
                const autorWA = esCobrador ? `\n🏍️ *Asesor de Ruta:* ${nombreOperador}` : '';

                const msjVoucherSMS = `=== SISTEMA ALPHA ===\n${fechaHoraTxt}\n\n🆔 Ref: ${codigoSMS}\n👤 Cliente: ${nombreCompleto}${autorSMS}\n\n💰 Monto: $${monto.toFixed(2)}\n💵 Cuota: $${valorCuota.toFixed(2)}\n🔄 Modalidad: ${modalidadNombre}\n📊 Total: $${totalPagar.toFixed(2)}\n🔢 Cuotas: ${cuotas}\n\nConserva este msj. ¡Gracias!\n🚫 POR FAVOR, NO RESPONDER A ESTE MENSAJE.`;

                const msjVoucherWA = `🏛️ *SISTEMA ALPHA — CONTRATO APROBADO*\n📅 _${fechaHoraTxt}_\n━━━━━━━━━━━━━━━━━━━━\n🆔 *Ref:* \`${codigoSMS}\`\n👤 *Cliente:* ${nombreCompleto}${autorWA}\n\n🎉 *¡SU CRÉDITO HA SIDO DESEMBOLSADO!*\nEstimado cliente, aquí tiene el respaldo oficial de las condiciones de su contrato:\n\n💰 *Capital Entregado:* *$${monto.toFixed(2)}*\n💵 *Valor de Cuota:* *$${valorCuota.toFixed(2)}*\n🔄 *Modalidad:* ${modalidadNombre}\n📊 *Total a Pagar:* *$${totalPagar.toFixed(2)}*\n🔢 *N° de Cuotas:* ${cuotas}\n━━━━━━━━━━━━━━━━━━━━\n📌 _Conserve este comprobante digital para su control._\n🙏 ¡Gracias por su confianza!\n\n🚫 _Mensaje automático — Por favor no responder._`;

                const etiquetaCopia = esCobrador
                    ? `[COPIA NUEVO CRÉDITO - ${nombreOperador}]`
                    : '[COPIA NUEVO CRÉDITO]';

                if (typeof window.enviarComunicacionAlpha === 'function') {
                    await window.enviarComunicacionAlpha({
                        canal: canalElegido,
                        telefono: infoCliente.whatsapp,
                        nombreCliente: nombreCompleto,
                        mensajeSMS: msjVoucherSMS,
                        mensajeWA: msjVoucherWA,
                        copiaGerenteSMS: true,
                        etiquetaCopiaGerente: etiquetaCopia
                    });
                } else {
                    await enviarSMSCreditoMovil(infoCliente.whatsapp, msjVoucherSMS);
                }
            } else {
                alert(`🚀 ¡${codigoOficial} aprobado!\n\n⚠️ No se envió comprobante porque este cliente no tiene teléfono registrado.`);
            }
        } else if (typeof window.mostrarToastAlpha === 'function') {
            window.mostrarToastAlpha(`🚀 ¡${codigoOficial} aprobado y descontado!`, 'ok');
        } else {
            alert(`🚀 ¡${codigoOficial} aprobado, registrado y descontado con éxito!`);
        }

        // Limpiar formulario y recargar
        const elBusq = document.getElementById('cred-cliente-buscar-movil');
        if (elBusq) elBusq.value = '';
        window.renderizarOpcionesClientesCreditoMovil(window.clientesCreditoCacheMovil);
        document.getElementById('cred-cliente-id-movil').value = '';
        document.getElementById('cred-monto-movil').value = '';
        document.getElementById('cred-cuotas-movil').value = '30';
        if (!esCobrador) document.getElementById('cred-forma-entrega-movil').value = '';
        window.calcularProyeccionCreditoMovil();
        await window.cargarSaldosEnSelectorCreditoMovil();
        await window.cargarHistorialCreditosMovil();

    } catch (e) {
        console.error(e);
        alert("❌ Error al registrar crédito: " + e.message);
    }
};

// 6. BARRA DE CARTERA (SOLO GERENCIA) + HISTORIAL PAGINADO + BUSCADOR
function renderizarBarraCarteraCreditosMovil() {
    const contenedor = document.getElementById('lista-creditos-movil');
    if (!contenedor || !contenedor.parentNode) return;

    const barraExistente = document.getElementById('barra-filtro-cartera-creditos-movil');
    if (esCobradorCreditosMovilAlpha()) {
        if (barraExistente) barraExistente.remove();
        return;
    }

    let barra = barraExistente;
    if (!barra) {
        barra = document.createElement('div');
        barra.id = 'barra-filtro-cartera-creditos-movil';
        barra.style.cssText = 'display:grid; grid-template-columns:repeat(3, 1fr); gap:6px; margin-bottom:10px;';
        contenedor.parentNode.insertBefore(barra, contenedor);
    }

    const modo = window.filtroCarteraCreditosMovil || 'gerencia';
    const estiloBtn = (activo) => activo
        ? 'padding:8px 6px; border:none; border-radius:8px; font-size:11px; font-weight:900; background:#0f172a; color:#ffffff; cursor:pointer;'
        : 'padding:8px 6px; border:1px solid #cbd5e1; border-radius:8px; font-size:11px; font-weight:800; background:#ffffff; color:#475569; cursor:pointer;';

    barra.innerHTML = `
        <button type="button" onclick="cambiarFiltroCarteraCreditosMovil('gerencia')" style="${estiloBtn(modo === 'gerencia')}">👑 Míos</button>
        <button type="button" onclick="cambiarFiltroCarteraCreditosMovil('rutas')" style="${estiloBtn(modo === 'rutas')}">🏍️ Rutas</button>
        <button type="button" onclick="cambiarFiltroCarteraCreditosMovil('todos')" style="${estiloBtn(modo === 'todos')}">🌐 Todos</button>
    `;
}

window.cambiarFiltroCarteraCreditosMovil = function(modo) {
    window.filtroCarteraCreditosMovil = modo || 'gerencia';
    window.paginaActualCreditosMovil = 1;
    window.cargarHistorialCreditosMovil();
};

window.buscarCreditoEnVivoMovil = function() {
    const inp = document.getElementById('buscador-creditos-movil');
    if (inp) {
        window.filtroTextoCreditoMovil = inp.value.trim();
        window.paginaActualCreditosMovil = 1;
        window.cargarHistorialCreditosMovil();
    }
};

window.cambiarPaginaCreditosMovil = function(nuevaPag) {
    window.paginaActualCreditosMovil = nuevaPag;
    window.cargarHistorialCreditosMovil();
};

window.cargarHistorialCreditosMovil = async function() {
    const contenedor = document.getElementById('lista-creditos-movil');
    if (!contenedor) return;

    renderizarBarraCarteraCreditosMovil();
    contenedor.innerHTML = '<div style="text-align:center; padding:15px; color:#94a3b8; font-size:12px;">⏳ Cargando créditos...</div>';

    const supa = window.supabaseClient;
    const sesion = obtenerSesionCreditosMovilAlpha();
    const esCobrador = esCobradorCreditosMovilAlpha();

    const desde = (window.paginaActualCreditosMovil - 1) * window.itemsPorPaginaCreditosMovil;
    const hasta = desde + window.itemsPorPaginaCreditosMovil - 1;

    let consulta = supa
        .from('creditos')
        .select(`id, cobrador_id, numero_credito_ruta, usuario_registro, cliente_id, monto_capital, total_pagar, monto_mora, tasa_interes, fecha_emision, frecuencia_pago, valor_cuota, forma_entrega, num_cuotas, estado, clientes!inner(nombres, apellidos, cedula, estado)`, { count: 'exact' })
        .neq('clientes.estado', 'inactivo')
        .in('estado', ['activo', 'congelado']);

    // 🔒 AISLAMIENTO POR ROL / CARTERA
    if (esCobrador) {
        consulta = consulta.eq('cobrador_id', sesion.id);
    } else if (window.filtroCarteraCreditosMovil === 'gerencia') {
        consulta = consulta.is('cobrador_id', null);
    } else if (window.filtroCarteraCreditosMovil === 'rutas') {
        consulta = consulta.not('cobrador_id', 'is', null);
    }

    if (window.filtroTextoCreditoMovil !== "") {
        consulta = consulta.or(
            `nombres.ilike.%${window.filtroTextoCreditoMovil}%,apellidos.ilike.%${window.filtroTextoCreditoMovil}%,cedula.ilike.%${window.filtroTextoCreditoMovil}%`,
            { foreignTable: 'clientes' }
        );
    }

    const { data, error, count } = await consulta.order('id', { ascending: false }).range(desde, hasta);
    if (error) { contenedor.innerHTML = '<div style="color:#ef4444; text-align:center;">❌ Error al cargar.</div>'; return; }

    if (!data || data.length === 0) {
        contenedor.innerHTML = `<div style="text-align:center; color:#94a3b8; padding:15px; font-size:12px;">${esCobrador ? '🏍️ Aún no tienes créditos activos en tu ruta.' : 'No hay créditos registrados en esta cartera.'}</div>`;
        return;
    }

    const idsVisibles = data.map(c => c.id);
    const pagosPorCred = {};
    const { data: histPagos } = await supa.from('historial_pagos').select('id_credito, abono_total').in('id_credito', idsVisibles);
    (histPagos || []).forEach(p => {
        pagosPorCred[p.id_credito] = (pagosPorCred[p.id_credito] || 0) + parseFloat(p.abono_total || 0);
    });

    const dias = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
    const meses = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

    const procesados = await Promise.all(data.map(async c => {
        const { data: todos } = await supa.from('creditos').select('id').eq('cliente_id', c.cliente_id).order('id', { ascending: true });
        const numCre = todos ? (todos.findIndex(tc => tc.id === c.id) + 1) : 1;
        const codCif = cifrarCreMovilSeguro(numCre);
        const codBanc = `${(c.clientes?.nombres || 'X').charAt(0).toUpperCase()}${(c.clientes?.apellidos || 'X').charAt(0).toUpperCase()}-${(c.clientes?.cedula || '0000').slice(-4)}`;
        c.codigoOficial = `${codBanc} | CRE #${numCre} [${codCif}]`;
        c.totalAbonado = pagosPorCred[c.id] || 0;
        return c;
    }));

    const ahoraMs = new Date().getTime();
    const htmlCards = procesados.map(c => {
        const fObj = new Date(c.fecha_emision);
        const esEditable = !esCobrador && ((ahoraMs - fObj.getTime()) < 86400000);
        let h = fObj.getHours();
        const m = String(fObj.getMinutes()).padStart(2, '0');
        const ampm = h >= 12 ? 'p. m.' : 'a. m.';
        h = h % 12 || 12;
        const fechaTxt = `${dias[fObj.getDay()]}, ${String(fObj.getDate()).padStart(2, '0')}/${meses[fObj.getMonth()]}/${fObj.getFullYear()} | ${String(h).padStart(2, '0')}:${m} ${ampm}`;
        const nombre = `${c.clientes.nombres} ${c.clientes.apellidos}`.toUpperCase();
        const moraExtra = parseFloat(c.monto_mora) || 0;
        const deudaTotal = (parseFloat(c.total_pagar) - c.totalAbonado) + moraExtra;
        const esCong = c.estado === 'congelado';
        const idVisible = obtenerIdCreditoVisibleMovil(c);

        const badgeRuta = (!esCobrador && c.cobrador_id)
            ? `<div style="margin-top:4px;"><span style="background:#dcfce7; color:#15803d; padding:2px 7px; border-radius:8px; font-size:9px; font-weight:800;">🏍️ Ruta: ${c.usuario_registro || ('Cobrador #' + c.cobrador_id)}</span></div>`
            : '';

        return `
        <div style="background:white; border:1px solid #e2e8f0; border-left:5px solid ${esCong ? '#0284c7' : '#10b981'}; border-radius:10px; padding:12px; margin-bottom:10px; box-shadow:0 2px 4px rgba(0,0,0,0.03);">
            <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:6px; margin-bottom:6px;">
                <div>
                    <div style="font-weight:900; font-size:13px; color:#1e293b;">${nombre} ${esCong ? '<span style="background:#e0f2fe; color:#0284c7; padding:2px 5px; border-radius:4px; font-size:9px;">🧊 CONG.</span>' : ''}</div>
                    <span style="display:inline-block; margin-top:3px; color:#0284c7; background:#e0f2fe; padding:2px 6px; border-radius:4px; font-size:10px; font-weight:bold;">🆔 ID:${idVisible} | ${c.codigoOficial}</span>
                    ${badgeRuta}
                </div>
                <div style="display:flex; gap:10px; font-size:16px;">
                    <button onclick="reenviarVoucherMovil(${c.id})" style="border:none; background:none; padding:0; cursor:pointer;" title="Reenviar">📩</button>
                    ${esEditable ? `
                        <button onclick="editarCreditoMovil(${c.id}, ${c.monto_capital})" style="border:none; background:none; padding:0; cursor:pointer;" title="Editar">✏️</button>
                        <button onclick="anularCreditoMovil(${c.id}, ${c.monto_capital})" style="border:none; background:none; padding:0; cursor:pointer;" title="Anular">🚫</button>
                    ` : ''}
                </div>
            </div>
            <div style="font-size:10px; color:#64748b; margin-bottom:8px;">📅 ${fechaTxt}</div>
            <div style="display:grid; grid-template-columns:1fr 1fr; gap:6px; background:#f8fafc; padding:8px; border-radius:6px; font-size:11px; margin-bottom:8px;">
                <div>Capital: <b>$${parseFloat(c.monto_capital).toFixed(2)}</b></div>
                <div>Interés: <b>${c.tasa_interes || 0}%</b></div>
                <div>Cuota: <b>$${parseFloat(c.valor_cuota || 0).toFixed(2)}</b></div>
                <div style="color:#0284c7;">Total: <b>$${parseFloat(c.total_pagar).toFixed(2)}</b></div>
                ${moraExtra > 0 ? `<div style="grid-column:span 2; color:#b91c1c; font-weight:bold;">🚨 Mora: $${moraExtra.toFixed(2)} | Deuda: $${deudaTotal.toFixed(2)}</div>` : ''}
            </div>
            <div style="font-size:10px; color:#475569; border-top:1px dashed #cbd5e1; padding-top:6px;">
                <div>🔄 ${c.frecuencia_pago || 'N/A'}</div>
                <div style="margin-top:3px;">🔢 ${c.num_cuotas || 'N/A'} cuotas</div>
                <div style="margin-top:3px;">💳 ${c.forma_entrega || 'N/A'}</div>
            </div>
        </div>`;
    }).join('');

    const totalPags = Math.ceil((count || 0) / window.itemsPorPaginaCreditosMovil);
    const pagHTML = totalPags > 1 ? `
        <div style="display:flex; justify-content:space-between; align-items:center; margin-top:12px; padding-top:10px; border-top:1px dashed #cbd5e1;">
            <button onclick="cambiarPaginaCreditosMovil(${window.paginaActualCreditosMovil - 1})" ${window.paginaActualCreditosMovil === 1 ? 'disabled' : ''} style="padding:6px 12px; font-size:12px; font-weight:bold; background:white; border:1px solid #cbd5e1; border-radius:6px;">◀ Ant</button>
            <span style="font-size:11px; font-weight:bold; color:#475569;">Pág. ${window.paginaActualCreditosMovil} de ${totalPags}</span>
            <button onclick="cambiarPaginaCreditosMovil(${window.paginaActualCreditosMovil + 1})" ${window.paginaActualCreditosMovil >= totalPags ? 'disabled' : ''} style="padding:6px 12px; font-size:12px; font-weight:bold; background:white; border:1px solid #cbd5e1; border-radius:6px;">Sig ▶</button>
        </div>` : '';

    contenedor.innerHTML = htmlCards + pagHTML;
};

// 7. EDITAR CRÉDITO (SOLO GERENCIA — 24H + RESPALDO CONTABLE POR CAJA)
window.editarCreditoMovil = async function(id, montoActual) {
    if (esCobradorCreditosMovilAlpha()) {
        alert("🔒 Solo Gerencia tiene permiso para editar créditos.");
        return;
    }

    const entrada = prompt(`✏️ EDITAR CRÉDITO #${id}\n\nMonto actual: $${parseFloat(montoActual).toFixed(2)}\nIngrese el nuevo monto de capital:`, montoActual);
    if (!entrada) return;
    const nuevoMonto = parseFloat(entrada);
    if (isNaN(nuevoMonto) || nuevoMonto <= 0) { alert("❌ Monto inválido."); return; }

    try {
        const supa = window.supabaseClient;
        const { data: cred, error: errF } = await supa
            .from('creditos')
            .select('cobrador_id, tasa_interes, monto_capital, caja_id, valor_cuota, cliente_id, fecha_emision, frecuencia_pago, num_cuotas')
            .eq('id', id).single();
        if (errF) throw errF;
        if ((new Date().getTime() - new Date(cred.fecha_emision).getTime()) > 86400000) {
            alert("❌ Superó las 24 horas. No es editable.");
            return;
        }

        const { data: cli } = await supa.from('clientes').select('nombres, apellidos, cedula, whatsapp').eq('id', cred.cliente_id).single();

        const { data: todosCreditos } = await supa.from('creditos').select('id').eq('cliente_id', cred.cliente_id).order('id', { ascending: true });
        let numeroCredito = 1;
        if (todosCreditos) {
            const idx = todosCreditos.findIndex(c => c.id === Number(id));
            if (idx !== -1) numeroCredito = idx + 1;
        }
        const codBancario = `${cli.nombres.charAt(0).toUpperCase()}${cli.apellidos.charAt(0).toUpperCase()}-${String(cli.cedula || '0000').slice(-4)}`;
        const codCifrado = cifrarCreMovilSeguro(numeroCredito);
        const codigoOficial = `${codBancario} | CRE #${numeroCredito} [${codCifrado}]`;
        const codigoSMS = `${codBancario} | CRE #${codCifrado}`;
        const nomComp = `${cli.nombres.toUpperCase()} ${cli.apellidos.toUpperCase()}`;

        const capAnt = parseFloat(cred.monto_capital);
        const diferencia = capAnt - nuevoMonto; // positivo devuelve a caja, negativo descuenta extra

        const tasa = parseFloat(cred.tasa_interes || 0);
        const nuevoInteres = parseFloat((nuevoMonto * (tasa / 100)).toFixed(2));
        const nuevoTotal = parseFloat((nuevoMonto + nuevoInteres).toFixed(2));
        const totalAnt = capAnt + (capAnt * (tasa / 100));
        const nuevaCuota = totalAnt > 0 ? parseFloat(((nuevoTotal * parseFloat(cred.valor_cuota || 0)) / totalAnt).toFixed(2)) : 0;

        if (cred.cobrador_id) {
            // Ajuste sobre caja del cobrador
            const { data: perfCob, error: errCob } = await supa.from('personal').select('saldo_caja').eq('id', cred.cobrador_id).single();
            if (errCob) throw errCob;
            const saldoDispCob = parseFloat(perfCob.saldo_caja || 0);
            if (nuevoMonto > capAnt && saldoDispCob < (nuevoMonto - capAnt)) {
                alert(`❌ Fondos insuficientes en la caja del cobrador ($${saldoDispCob.toFixed(2)}).`);
                return;
            }
            const nuevoSaldoCob = Math.round((saldoDispCob + diferencia) * 100) / 100;

            await supa.from('creditos').update({
                monto_capital: nuevoMonto,
                total_interes: nuevoInteres,
                total_pagar: nuevoTotal,
                saldo_pendiente: nuevoTotal,
                valor_cuota: nuevaCuota
            }).eq('id', id);

            await supa.from('personal').update({ saldo_caja: nuevoSaldoCob }).eq('id', cred.cobrador_id);

            await supa.from('historial_caja_cobradores').insert([{
                cobrador_id: cred.cobrador_id,
                boveda: 'CAPITAL',
                tipo: 'AJUSTE_EDICION_CREDITO',
                naturaleza: diferencia >= 0 ? 'INGRESO' : 'EGRESO',
                metodo_pago: 'EFECTIVO',
                monto: Math.abs(diferencia),
                saldo_anterior: saldoDispCob,
                saldo_nuevo: nuevoSaldoCob,
                concepto: `EDICIÓN CRÉDITO ${codigoOficial} - ${nomComp} ($${capAnt.toFixed(2)} -> $${nuevoMonto.toFixed(2)})`,
                realizado_por: 'GERENCIA (MÓVIL)'
            }]);
        } else {
            // Ajuste sobre caja matriz / banco
            const { data: caja } = await supa.from('cajas_capital').select('nombre_caja, saldo_actual').eq('id', cred.caja_id).single();
            const saldoDisp = parseFloat(caja.saldo_actual);
            if (nuevoMonto > capAnt && saldoDisp < (nuevoMonto - capAnt)) {
                alert(`❌ Fondos insuficientes en [${caja.nombre_caja}].`);
                return;
            }

            await supa.from('creditos').update({
                monto_capital: nuevoMonto,
                total_interes: nuevoInteres,
                total_pagar: nuevoTotal,
                saldo_pendiente: nuevoTotal,
                valor_cuota: nuevaCuota
            }).eq('id', id);

            await supa.from('cajas_capital').update({
                saldo_actual: saldoDisp + diferencia
            }).eq('id', cred.caja_id);

            await supa.from('historial_capital').update({
                monto: -nuevoMonto,
                concepto: `DESEMBOLSO: ${codigoOficial} - ${nomComp} | 🟡 (CORREGIDO)`
            }).eq('credito_id', Number(id));
        }

        // 📡 NOTIFICACIÓN UNIFICADA DE EDICIÓN
        const canalElegido = typeof window.elegirCanalComunicacionAlpha === 'function'
            ? await window.elegirCanalComunicacionAlpha({
                titulo: `Notificar modificación — ${codigoSMS}`,
                subtitulo: `👤 ${nomComp} • $${capAnt.toFixed(2)} ➡️ $${nuevoMonto.toFixed(2)}`,
                conImagen: false
            })
            : 'sms';

        if (canalElegido !== 'ninguno') {
            if (cli.whatsapp) {
                const modalidadNombre = (cred.frecuencia_pago || "Fija").replace(/.*Cobro\s+/i, "").replace(/📅/g, "").trim();
                const ahora = new Date();
                const dias = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
                const meses = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
                let h = ahora.getHours();
                const m = String(ahora.getMinutes()).padStart(2, '0');
                const ampm = h >= 12 ? 'p.m.' : 'a.m.';
                h = h % 12 || 12;
                const fechaHoraTxt = `${dias[ahora.getDay()]} ${String(ahora.getDate()).padStart(2, '0')}/${meses[ahora.getMonth()]}/${ahora.getFullYear()} | ${String(h).padStart(2, '0')}:${m} ${ampm}`;

                const msjModSMS = `=== SISTEMA ALPHA ===\n${fechaHoraTxt}\n\n🆔 Ref: ${codigoSMS}\n👤 Cliente: ${nomComp}\n\nHola, los datos de tu credito han sido MODIFICADOS con exito.\n\n💰 Nuevo Monto: $${nuevoMonto.toFixed(2)}\n💵 Nueva Cuota: $${nuevaCuota.toFixed(2)}\n🔄 Modalidad: ${modalidadNombre}\n📊 Total: $${nuevoTotal.toFixed(2)}\n🔢 Cuotas: ${cred.num_cuotas}\n\nConserva este msj. ¡Gracias!\n🚫 POR FAVOR, NO RESPONDER A ESTE MENSAJE.`;

                const msjModWA = `🏛️ *SISTEMA ALPHA — MODIFICACIÓN DE CONTRATO*\n📅 _${fechaHoraTxt}_\n━━━━━━━━━━━━━━━━━━━━\n🆔 *Ref:* \`${codigoSMS}\`\n👤 *Cliente:* ${nomComp}\n\n✏️ *ACTUALIZACIÓN DE CONDICIONES DEL CRÉDITO*\nEstimado cliente, le informamos que los datos de su crédito han sido modificados exitosamente:\n\n🔸 *Capital Anterior:* ~$${capAnt.toFixed(2)}~\n✅ *Nuevo Capital:* *$${nuevoMonto.toFixed(2)}*\n💵 *Nueva Cuota:* *$${nuevaCuota.toFixed(2)}*\n🔄 *Modalidad:* ${modalidadNombre}\n📊 *Nuevo Total a Pagar:* *$${nuevoTotal.toFixed(2)}*\n🔢 *N° de Cuotas:* ${cred.num_cuotas}\n━━━━━━━━━━━━━━━━━━━━\n📌 _Conserve este comprobante actualizado para su control._\n🙏 ¡Gracias por su confianza!\n\n🚫 _Mensaje automático — Por favor no responder._`;

                if (typeof window.enviarComunicacionAlpha === 'function') {
                    await window.enviarComunicacionAlpha({
                        canal: canalElegido,
                        telefono: cli.whatsapp,
                        nombreCliente: nomComp,
                        mensajeSMS: msjModSMS,
                        mensajeWA: msjModWA,
                        copiaGerenteSMS: true,
                        etiquetaCopiaGerente: '[COPIA EDICIÓN CRÉDITO]'
                    });
                } else {
                    await enviarSMSCreditoMovil(cli.whatsapp, msjModSMS);
                }
            } else {
                alert(`✅ ${codigoOficial} corregido.\n\n⚠️ No se envió notificación porque este cliente no tiene teléfono registrado.`);
            }
        } else if (typeof window.mostrarToastAlpha === 'function') {
            window.mostrarToastAlpha('✅ Crédito corregido y caja ajustada.', 'ok');
        } else {
            alert("✅ Crédito corregido y caja ajustada.");
        }

        await window.cargarSaldosEnSelectorCreditoMovil();
        await window.cargarHistorialCreditosMovil();
    } catch (e) {
        alert("❌ Error al editar: " + e.message);
    }
};

// 8. ANULAR CRÉDITO (SOLO GERENCIA — 24H + DEVOLUCIÓN A CAJA CORRESPONDIENTE)
window.anularCreditoMovil = async function(idCredito, capitalPrestado) {
    if (esCobradorCreditosMovilAlpha()) {
        alert("🔒 Solo Gerencia tiene permiso para anular créditos.");
        return;
    }

    if (!confirm(`⚠️ ¿Anular el crédito #${idCredito}?\nSe devolverán $${capitalPrestado} a la caja de origen.`)) return;

    try {
        const supa = window.supabaseClient;
        const { data: cred } = await supa.from('creditos').select('*').eq('id', idCredito).single();
        const { data: cli } = await supa.from('clientes').select('nombres, apellidos, cedula, whatsapp').eq('id', cred.cliente_id).single();

        const { data: todosCreditos } = await supa.from('creditos').select('id').eq('cliente_id', cred.cliente_id).order('id', { ascending: true });
        let numeroCredito = 1;
        if (todosCreditos) {
            const idx = todosCreditos.findIndex(c => c.id === Number(idCredito));
            if (idx !== -1) numeroCredito = idx + 1;
        }
        const codBancario = `${cli.nombres.charAt(0).toUpperCase()}${cli.apellidos.charAt(0).toUpperCase()}-${String(cli.cedula || '0000').slice(-4)}`;
        const codCifrado = cifrarCreMovilSeguro(numeroCredito);
        const codigoOficial = `${codBancario} | CRE #${numeroCredito} [${codCifrado}]`;
        const codigoSMS = `${codBancario} | CRE #${numeroCredito} [${codCifrado}]`;
        const nomComp = `${cli.nombres.toUpperCase()} ${cli.apellidos.toUpperCase()}`;
        const montoCap = parseFloat(capitalPrestado);

        if (cred.cobrador_id) {
            const { data: perfCob, error: errCob } = await supa.from('personal').select('saldo_caja').eq('id', cred.cobrador_id).single();
            if (errCob) throw errCob;
            const saldoAntCob = parseFloat(perfCob.saldo_caja || 0);
            const nuevoSaldoCob = Math.round((saldoAntCob + montoCap) * 100) / 100;

            await supa.from('personal').update({ saldo_caja: nuevoSaldoCob }).eq('id', cred.cobrador_id);
            await supa.from('historial_caja_cobradores').insert([{
                cobrador_id: cred.cobrador_id,
                boveda: 'CAPITAL',
                tipo: 'REVERSION_ANULACION_CREDITO',
                naturaleza: 'INGRESO',
                metodo_pago: 'EFECTIVO',
                monto: montoCap,
                saldo_anterior: saldoAntCob,
                saldo_nuevo: nuevoSaldoCob,
                concepto: `REVERSIÓN ANULACIÓN - ${codigoOficial} - ${nomComp}`,
                realizado_por: 'GERENCIA (MÓVIL)'
            }]);
        } else {
            const idCaja = cred.caja_id || ((cred.forma_entrega || '').toLowerCase().includes('banco') ? 2 : 1);
            const { data: caja } = await supa.from('cajas_capital').select('saldo_actual').eq('id', idCaja).single();
            await supa.from('cajas_capital').update({ saldo_actual: parseFloat(caja.saldo_actual) + montoCap }).eq('id', idCaja);

            await supa.from('historial_capital').insert([{
                caja_id: idCaja,
                monto: montoCap,
                concepto: `🟢 REVERSIÓN: Anulación - ${codigoOficial} - ${nomComp} (Devolución de capital)`
            }]);
        }

        await supa.from('creditos').update({ estado: 'inactivo' }).eq('id', idCredito);

        const montoStr = montoCap.toFixed(2);
        const canalElegido = typeof window.elegirCanalComunicacionAlpha === 'function'
            ? await window.elegirCanalComunicacionAlpha({
                titulo: 'Notificar Anulación de Crédito',
                subtitulo: `👤 ${nomComp} • Monto $${montoStr}`,
                conImagen: false
            })
            : 'sms';

        if (canalElegido !== 'ninguno') {
            if (cli.whatsapp) {
                const modalidad = (cred.frecuencia_pago || "Fija").replace(/.*Cobro\s+/i, "").replace(/📅/g, "").trim();
                const ahora = new Date();
                const dias = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
                const meses = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
                let h = ahora.getHours();
                const m = String(ahora.getMinutes()).padStart(2, '0');
                const ampm = h >= 12 ? 'p.m.' : 'a.m.';
                h = h % 12 || 12;
                const fechaHoraTxt = `${dias[ahora.getDay()]} ${String(ahora.getDate()).padStart(2, '0')}/${meses[ahora.getMonth()]}/${ahora.getFullYear()} | ${String(h).padStart(2, '0')}:${m} ${ampm}`;

                const msjAnulacionSMS = `=== SISTEMA ALPHA ===\n${fechaHoraTxt}\n\n🆔 Ref: ${codigoSMS}\n👤 Cliente: ${nomComp}\n\nHola, tu credito ha sido ANULADO con exito.\n\n💰 Monto devuelto: $${montoStr}\n🔄 Modalidad: ${modalidad}\n\nEste es tu soporte oficial. ¡Gracias!\n🚫 POR FAVOR, NO RESPONDER A ESTE MENSAJE.`;

                const msjAnulacionWA = `🏛️ *SISTEMA ALPHA — ANULACIÓN DE CRÉDITO*\n📅 _${fechaHoraTxt}_\n━━━━━━━━━━━━━━━━━━━━\n🆔 *Ref:* \`${codigoSMS}\`\n👤 *Cliente:* ${nomComp}\n\n🚫 *COMPROBANTE OFICIAL DE ANULACIÓN*\nEstimado cliente, le confirmamos que su crédito ha sido *ANULADO* exitosamente en nuestro sistema:\n\n💸 *Monto Anulado:* ~$${montoStr}~\n🔄 *Modalidad:* ${modalidad}\n✅ *Estado Actual:* *ANULADO / SIN SALDO*\n━━━━━━━━━━━━━━━━━━━━\n🛡️ _Este mensaje es su respaldo oficial de anulación._\n🙏 ¡Gracias por su confianza!\n\n🚫 _Mensaje automático — Por favor no responder._`;

                if (typeof window.enviarComunicacionAlpha === 'function') {
                    await window.enviarComunicacionAlpha({
                        canal: canalElegido,
                        telefono: cli.whatsapp,
                        nombreCliente: nomComp,
                        mensajeSMS: msjAnulacionSMS,
                        mensajeWA: msjAnulacionWA,
                        copiaGerenteSMS: true,
                        etiquetaCopiaGerente: '[ALERTA DE ANULACIÓN DE CRÉDITO]'
                    });
                } else {
                    await enviarSMSCreditoMovil(cli.whatsapp, msjAnulacionSMS);
                }
            } else {
                alert(`✅ ${codigoOficial} anulado.\n\n⚠️ No se envió notificación porque este cliente no tiene teléfono registrado.`);
            }
        } else if (typeof window.mostrarToastAlpha === 'function') {
            window.mostrarToastAlpha('✅ Crédito anulado y capital devuelto a caja.', 'ok');
        } else {
            alert("✅ Crédito anulado y capital devuelto a caja.");
        }

        await window.cargarSaldosEnSelectorCreditoMovil();
        await window.cargarHistorialCreditosMovil();
    } catch (e) {
        alert("❌ Error al anular: " + e.message);
    }
};

// 9. REENVIAR VOUCHER (AISLADO POR ROL + CENTRAL UNIFICADA ALPHA)
window.reenviarVoucherMovil = async function(idCredito) {
    try {
        const supa = window.supabaseClient;
        const sesion = obtenerSesionCreditosMovilAlpha();
        const esCobrador = esCobradorCreditosMovilAlpha();

        const { data: credito, error: errCred } = await supa.from('creditos').select('*').eq('id', idCredito).single();
        if (errCred) throw errCred;

        if (esCobrador && String(credito.cobrador_id) !== String(sesion.id)) {
            alert("🔒 Acceso denegado: este crédito no pertenece a tu ruta.");
            return;
        }

        const { data: cliente, error: errCli } = await supa.from('clientes').select('*').eq('id', credito.cliente_id).single();
        if (errCli) throw errCli;

        const inicialN = cliente.nombres.charAt(0).toUpperCase();
        const inicialA = cliente.apellidos.charAt(0).toUpperCase();
        const ultimos4 = String(cliente.cedula || '0000').slice(-4);
        const codigoClienteBancario = `${inicialN}${inicialA}-${ultimos4}`;

        const { data: todosCreditos } = await supa
            .from('creditos')
            .select('id')
            .eq('cliente_id', cliente.id)
            .order('id', { ascending: true });

        let numeroCredito = 1;
        if (todosCreditos) {
            const index = todosCreditos.findIndex(c => c.id === idCredito);
            if (index !== -1) numeroCredito = index + 1;
        }

        const codigoCifrado = cifrarCreMovilSeguro(numeroCredito);
        const codigoCreditoOficial = `${codigoClienteBancario} | CRE #${numeroCredito} [${codigoCifrado}]`;
        const codigoCreditoSMS = `${codigoClienteBancario} | CRE #${codigoCifrado}`;
        const nombreCompleto = `${cliente.nombres.toUpperCase()} ${cliente.apellidos.toUpperCase()}`;

        const numeroEnvio = prompt(`📱 REENVÍO DE RESPALDO (${codigoCreditoOficial})\n\nTeléfono registrado:\nSi cambió de chip, pon el nuevo número aquí:`, cliente.whatsapp || "");
        if (!numeroEnvio || numeroEnvio.trim() === "") return;
        const numeroEnvioLimpio = numeroEnvio.trim();

        const canalElegido = typeof window.elegirCanalComunicacionAlpha === 'function'
            ? await window.elegirCanalComunicacionAlpha({
                titulo: `Reenviar Voucher — ${codigoCreditoSMS}`,
                subtitulo: `👤 ${nombreCompleto} • Destino: ${numeroEnvioLimpio}`,
                conImagen: false
            })
            : 'sms';

        if (canalElegido === 'ninguno') return;

        // Solo Gerencia decide cobro de $0.50 en Caja Matriz
        let cobrar = false;
        let etiquetaMensajeSMS = "";
        if (!esCobrador) {
            cobrar = confirm(`💰 TIPO DE REENVÍO\n\n¿Deseas cobrar los $0.50 de penalidad?\n\n🟢 ACEPTAR = Cobrar $0.50 (Perdió el chip)\n🔴 CANCELAR = Envío GRATIS (Fallo de internet)`);
            if (cobrar) {
                const { data: cajaData } = await supa.from('cajas_capital').select('saldo_actual').eq('id', 1).single();
                const nuevoSaldoCaja = parseFloat(cajaData.saldo_actual) + 0.50;
                await supa.from('cajas_capital').update({ saldo_actual: nuevoSaldoCaja }).eq('id', 1);

                await supa.from('historial_capital').insert([{
                    caja_id: 1,
                    monto: 0.50,
                    concepto: `🟢 INGRESO: Penalidad por reenvío de voucher - ${codigoCreditoOficial} - ${nombreCompleto}`
                }]);

                await window.cargarSaldosEnSelectorCreditoMovil();
                etiquetaMensajeSMS = "[COPIA DE RESPALDO] val 0.50ctv\n";
            }
        }

        const modalidad = (credito.frecuencia_pago || "Fija").replace(/.*Cobro\s+/i, "").replace(/📅/g, "").trim();

        const dias = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
        const meses = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

        const ahora = new Date();
        let horasA = ahora.getHours();
        const minutosA = String(ahora.getMinutes()).padStart(2, '0');
        const ampmA = horasA >= 12 ? 'p.m.' : 'a.m.';
        horasA = String(horasA % 12 || 12).padStart(2, '0');
        const fechaHoraTxt = `${dias[ahora.getDay()]} ${String(ahora.getDate()).padStart(2, '0')}/${meses[ahora.getMonth()]}/${ahora.getFullYear()} | ${horasA}:${minutosA} ${ampmA}`;

        let fechaEmisionTexto = "N/A";
        if (credito.fecha_emision) {
            let fEmi = new Date(credito.fecha_emision);
            if (isNaN(fEmi.getTime()) && typeof credito.fecha_emision === 'string') {
                fEmi = new Date(credito.fecha_emision.replace(/-/g, '/').replace('T', ' ').split('.')[0]);
            }
            if (!isNaN(fEmi.getTime())) {
                let hE = fEmi.getHours();
                const mE = String(fEmi.getMinutes()).padStart(2, '0');
                const sE = String(fEmi.getSeconds()).padStart(2, '0');
                const ampmE = hE >= 12 ? 'p.m.' : 'a.m.';
                hE = String(hE % 12 || 12).padStart(2, '0');
                fechaEmisionTexto = `${dias[fEmi.getDay()]} ${String(fEmi.getDate()).padStart(2, '0')}/${meses[fEmi.getMonth()]}/${fEmi.getFullYear()} | ${hE}:${mE}:${sE} ${ampmE}`;
            }
        }

        const moraExtra = parseFloat(credito.monto_mora) || 0;
        let bloqueMoraSMS = "";
        let bloqueMoraWA = "";
        if (moraExtra > 0) {
            const deudaTotal = parseFloat(credito.total_pagar) + moraExtra;
            bloqueMoraSMS = `\n⚠️ Mora: $${moraExtra.toFixed(2)}\n👉 Deuda Total: $${deudaTotal.toFixed(2)}`;
            bloqueMoraWA = `\n⚠️ *Mora Acumulada:* *$${moraExtra.toFixed(2)}*\n👉 *Deuda Total:* *$${deudaTotal.toFixed(2)}*`;
        }

        const capitalStr = parseFloat(credito.monto_capital || 0).toFixed(2);
        const cuotaStr = parseFloat(credito.valor_cuota || 0).toFixed(2);
        const totalStr = parseFloat(credito.total_pagar || 0).toFixed(2);

        const msjReenvioSMS = `=== SISTEMA ALPHA ===\n${etiquetaMensajeSMS}${fechaHoraTxt}\n\n🆔 Ref: ${codigoCreditoSMS}\n👤 Cliente: ${nombreCompleto}\n📅 Emitido: ${fechaEmisionTexto}\n\nHola, aqui tienes el respaldo de tu credito.\n\n💰 Monto: $${capitalStr}\n💵 Cuota: $${cuotaStr}\n🔄 Modalidad: ${modalidad}\n📊 Total: $${totalStr}\n🔢 Nro Cuotas: ${credito.num_cuotas}${bloqueMoraSMS}\n\nConserva este msj. ¡Gracias!\n🚫 POR FAVOR, NO RESPONDER A ESTE MENSAJE.`;

        const notaCostoWA = cobrar
            ? `💰 *Recargo por reenvío:* $0.50`
            : `🎁 *Envío de cortesía:* Sin costo`;

        const msjReenvioWA = `🏛️ *SISTEMA ALPHA — COPIA DE CONTRATO*\n📅 _Reemitido: ${fechaHoraTxt}_\n━━━━━━━━━━━━━━━━━━━━\n🆔 *Ref:* \`${codigoCreditoSMS}\`\n👤 *Cliente:* ${nombreCompleto}\n🗓️ *Emitido:* ${fechaEmisionTexto}\n\n📄 *RESPALDO OFICIAL DE SU CRÉDITO*\nEstimado cliente, aquí tiene la copia oficial de las condiciones de su crédito:\n\n💰 *Capital:* *$${capitalStr}*\n💵 *Valor de Cuota:* *$${cuotaStr}*\n🔄 *Modalidad:* ${modalidad}\n📊 *Total Contrato:* *$${totalStr}*\n🔢 *N° de Cuotas:* ${credito.num_cuotas}${bloqueMoraWA}\n\n${notaCostoWA}\n━━━━━━━━━━━━━━━━━━━━\n📌 _Conserve este comprobante digital para su control._\n🙏 ¡Gracias por su confianza!\n\n🚫 _Mensaje automático — Por favor no responder._`;

        const estadoCobro = cobrar ? "COBRADO $0.50" : "GRATIS";

        if (typeof window.enviarComunicacionAlpha === 'function') {
            await window.enviarComunicacionAlpha({
                canal: canalElegido,
                telefono: numeroEnvioLimpio,
                nombreCliente: nombreCompleto,
                mensajeSMS: msjReenvioSMS,
                mensajeWA: msjReenvioWA,
                copiaGerenteSMS: true,
                etiquetaCopiaGerente: `[AVISO REENVÍO ${estadoCobro}]`
            });
        } else {
            await enviarSMSCreditoMovil(numeroEnvioLimpio, msjReenvioSMS);
            alert(cobrar ? `✅ Copia cobrada ($0.50) y enviada a: ${numeroEnvioLimpio}` : `✅ Mensaje enviado de cortesía (Gratis) a: ${numeroEnvioLimpio}`);
        }
    } catch (e) {
        console.error("Error al reenviar voucher:", e);
        alert("❌ Error al intentar reenviar el mensaje: " + e.message);
    }
};