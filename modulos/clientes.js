// =========================================================================
// 👥 SISTEMA ALPHA — MÓDULO DE CLIENTES (AISLAMIENTO POR GAVETA DE COBRADOR)
// =========================================================================

function obtenerSesionClientesAlpha() {
    return window.sesionAlpha || null;
}
function esCobradorActivoAlpha() {
    const sesion = obtenerSesionClientesAlpha();
    return !!(sesion && sesion.rol === 'cobrador' && sesion.id);
}

function obtenerCodigoClienteAlpha(cliente) {
    if (!cliente) return 'CLI-000000';
    const numeroVisible = (cliente.cobrador_id !== null && cliente.cobrador_id !== undefined && cliente.numero_cliente_ruta)
        ? cliente.numero_cliente_ruta
        : cliente.id;
    return 'CLI-' + String(numeroVisible).padStart(6, '0');
}

async function obtenerTelefonoComodinClientes() {
    const numeroGerente = "0939836191";
    const sesion = obtenerSesionClientesAlpha();

    if (!sesion || sesion.rol !== 'cobrador' || !sesion.id) {
        return numeroGerente;
    }

    if (sesion.telefono) {
        return String(sesion.telefono).trim();
    }

    try {
        const { data } = await supabaseClient
            .from('personal')
            .select('telefono')
            .eq('id', sesion.id)
            .maybeSingle();

        const telCobrador = (data?.telefono || '').trim();
        sesion.telefono = telCobrador;
        return telCobrador;
    } catch (e) {
        return '';
    }
}

async function registrarCliente() {
    // Asegurar que la variable de edición exista de forma segura
    const idEditando = typeof idClienteEditando !== 'undefined' ? idClienteEditando : null;
    const sesion = obtenerSesionClientesAlpha();
    const esCobrador = esCobradorActivoAlpha();
    const nombreOperador = esCobrador
        ? `${sesion.nombres || ''} ${sesion.apellidos || ''}`.trim()
        : 'Administrador';

    const clienteEditandoActual = idEditando !== null
        ? listaClientesGlobal.find(c => c.id === idEditando)
        : null;

    // Protección extra: un cobrador jamás puede editar un cliente fuera de su ruta
    if (esCobrador && clienteEditandoActual && clienteEditandoActual.cobrador_id != sesion.id) {
        alert("🔒 Acceso denegado: este cliente no pertenece a tu ruta.");
        return;
    }

    // Gaveta objetivo (NULL = Gerente, ID = Cobrador)
    const cobradorIdObjetivo = esCobrador
        ? sesion.id
        : (clienteEditandoActual ? (clienteEditandoActual.cobrador_id ?? null) : null);

    // -------------------------------------------------------------------------
    // 1. CAPTURA DE ELEMENTOS HTML
    // -------------------------------------------------------------------------
    const inputNombres = document.getElementById('cli-nombres');
    const inputApellidos = document.getElementById('cli-apellidos');
    const inputCedula = document.getElementById('cli-cedula');
    const inputWhatsapp = document.getElementById('cli-whatsapp');
    const inputCorreo = document.getElementById('cli-correo');
    const inputSector = document.getElementById('cli-sector');
    const inputRuta = document.getElementById('cli-ruta');

    // 🔥 CAPTURA DEL CAMPO DE INMUNIDAD
    const selectPerfilMora = document.getElementById('cli-perfil-mora');

    // -------------------------------------------------------------------------
    // 2. LIMPIEZA DE ERRORES
    // -------------------------------------------------------------------------
    inputNombres.classList.remove('campo-error');
    inputApellidos.classList.remove('campo-error');
    inputCedula.classList.remove('campo-error');
    inputWhatsapp.classList.remove('campo-error');
    inputCorreo.classList.remove('campo-error');
    if (inputSector) inputSector.classList.remove('campo-error');
    if (inputRuta) inputRuta.classList.remove('campo-error');

    const nombres = inputNombres.value.trim();
    const apellidos = inputApellidos.value.trim();
    const cedula = inputCedula.value.trim();
    const whatsapp = inputWhatsapp.value.trim();
    const correo = inputCorreo.value.trim();

    const perfil_cobro = selectPerfilMora ? selectPerfilMora.value : 'Normal';

    const garanteSeleccionado = document.getElementById('cli-garante').value;
    const garante_id = garanteSeleccionado ? parseInt(garanteSeleccionado) : null;

    const sector = inputSector ? inputSector.value : '';
    const ruta = inputRuta ? inputRuta.value : '';
    const direccion = document.getElementById('cli-direccion').value.trim();
    const referencia = document.getElementById('cli-referencia').value.trim();
    const tel_referencia = document.getElementById('cli-tel-referencia').value.trim();
    const observaciones = document.getElementById('cli-observaciones').value.trim();
    const nivel = document.getElementById('cli-nivel').value;
    const limite_creditos = parseInt(document.getElementById('cli-limite').value) || 2;

    // -------------------------------------------------------------------------
    // 3. VALIDACIÓN DE CAMPOS VACÍOS
    // -------------------------------------------------------------------------
    let tieneCamposVacios = false;

    if (!nombres) { inputNombres.classList.add('campo-error'); tieneCamposVacios = true; }
    if (!apellidos) { inputApellidos.classList.add('campo-error'); tieneCamposVacios = true; }
    if (!cedula) { inputCedula.classList.add('campo-error'); tieneCamposVacios = true; }
    if (!whatsapp) { inputWhatsapp.classList.add('campo-error'); tieneCamposVacios = true; }
    if (!correo) { inputCorreo.classList.add('campo-error'); tieneCamposVacios = true; }
    if (inputSector && !sector) { inputSector.classList.add('campo-error'); tieneCamposVacios = true; }
    if (inputRuta && !ruta) { inputRuta.classList.add('campo-error'); tieneCamposVacios = true; }

    if (tieneCamposVacios) {
        alert("❌ Error: Nombres, Apellidos, Cédula, WhatsApp, Correo, Sector y Ruta son OBLIGATORIOS.");
        return;
    }

    // -------------------------------------------------------------------------
    // 4. VALIDACIÓN DE CORREO Y CÉDULA
    // -------------------------------------------------------------------------
    const patronCorreo = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!patronCorreo.test(correo)) {
        inputCorreo.classList.add('campo-error');
        alert("⚠️ Error: El formato del correo electrónico ingresado no es válido.");
        return;
    }

    if (cedula.length < 10) {
        inputCedula.classList.add('campo-error');
        alert("⚠️ La cédula ingresada está incompleta. Debe tener al menos 10 dígitos.");
        return;
    }

    if (whatsapp.length !== 10) {
        inputWhatsapp.classList.add('campo-error');
        alert("⚠️ Operación Cancelada: El número de WhatsApp es inválido.\n\nDebe tener exactamente 10 dígitos obligatorios.");
        return;
    }

    // -------------------------------------------------------------------------
    // 5. VALIDACIÓN DE DUPLICADOS (POR GAVETA INDEPENDIENTE)
    // -------------------------------------------------------------------------
    const clientesMismaGaveta = listaClientesGlobal.filter(c =>
        (c.cobrador_id ?? null) === (cobradorIdObjetivo ?? null) && c.id !== idEditando
    );

    const cedulaExiste = clientesMismaGaveta.some(c => c.cedula === cedula);
    if (cedulaExiste) {
        inputCedula.classList.add('campo-error');
        alert("⛔ Error: Este número de Cédula / RUC ya está registrado con otro cliente en esta cartera.");
        return;
    }

    // Número comodín: 0939836191 para Gerente | Teléfono del Cobrador para cada Cobrador
    const numeroGerente = "0939836191";
    const numeroComodin = await obtenerTelefonoComodinClientes();

    const whatsappExiste = clientesMismaGaveta.some(c =>
        c.whatsapp === whatsapp && (!numeroComodin || c.whatsapp !== numeroComodin)
    );
    if (whatsappExiste) {
        inputWhatsapp.classList.add('campo-error');
        alert(
            esCobrador
                ? `⛔ Error: Este número de WhatsApp ya está asignado a otro cliente en tu ruta.\n\n💡 Para clientes de cartilla sin celular, el único número repetible permitido es tu número registrado (${numeroComodin || 'sin número'}).`
                : "⛔ Error: Este número de WhatsApp ya está asignado a otro cliente."
        );
        return;
    }

    const correoExiste = clientesMismaGaveta.some(c => c.correo && c.correo.toLowerCase() === correo.toLowerCase());
    if (correo && correoExiste) {
        inputCorreo.classList.add('campo-error');
        alert("⛔ Error: Este Correo Electrónico ya está registrado con otro cliente en esta cartera.");
        return;
    }

    // -------------------------------------------------------------------------
    // 6. GENERACIÓN DE FECHAS, ARCHIVOS Y CÓDIGO BANCARIO
    // -------------------------------------------------------------------------
    const ahora = new Date();

    const dias = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
    const meses = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
    const nombreDia = dias[ahora.getDay()];
    const diaNum = String(ahora.getDate()).padStart(2, '0');
    const mesNombre = meses[ahora.getMonth()];
    const anio = ahora.getFullYear();
    let horas = ahora.getHours();
    const minutos = String(ahora.getMinutes()).padStart(2, '0');
    const ampm = horas >= 12 ? 'Pm' : 'Am';
    horas = horas % 12 || 12;
    const fechaRegistro = `${nombreDia} ${diaNum}/${mesNombre}/${anio} hora ${horas}:${minutos} ${ampm}`;

    const diaCapitalizado = nombreDia.charAt(0).toUpperCase() + nombreDia.slice(1);
    const anioCorto = String(anio).slice(-2);
    const horaFormateadaSMS = ahora.toLocaleTimeString('es-EC', { hour: '2-digit', minute: '2-digit' });
    const fechaHoraSMS = `${diaCapitalizado} ${diaNum}/${mesNombre}/${anioCorto} | ${horaFormateadaSMS}`;

    const inicialN = nombres.charAt(0).toUpperCase();
    const inicialA = apellidos.charAt(0).toUpperCase();
    const ultimos4 = cedula.slice(-4);
    const codigoUnico = `${inicialN}${inicialA}-${ultimos4}`;
    const nombreCompleto = `${nombres.toUpperCase()} ${apellidos.toUpperCase()}`;

    const inputFotoCliente = document.getElementById('cli-foto-perfil');
    const inputFotoCedula = document.getElementById('cli-foto-cedula');

    let urlFotoCliente = null;
    let urlFotoCedula = null;

    if (clienteEditandoActual) {
        urlFotoCliente = clienteEditandoActual.url_foto_cliente;
        urlFotoCedula = clienteEditandoActual.url_foto_cedula;
    }

    if (inputFotoCliente && inputFotoCliente.files.length > 0) {
        const archivoPerfil = inputFotoCliente.files[0];
        const nombreArchivo = `perfil_${cedula}_${Date.now()}.${archivoPerfil.name.split('.').pop()}`;
        const { error: errorPerfil } = await supabaseClient.storage.from('fotos_clientes').upload(nombreArchivo, archivoPerfil);
        if (errorPerfil) { alert("⚠️ Error foto perfil: " + errorPerfil.message); return; }
        const { data: urlPublica } = supabaseClient.storage.from('fotos_clientes').getPublicUrl(nombreArchivo);
        urlFotoCliente = urlPublica.publicUrl;
    }

    if (inputFotoCedula && inputFotoCedula.files.length > 0) {
        const archivoCedula = inputFotoCedula.files[0];
        const nombreArchivoCed = `cedula_${cedula}_${Date.now()}.${archivoCedula.name.split('.').pop()}`;
        const { error: errorCedula } = await supabaseClient.storage.from('fotos_clientes').upload(nombreArchivoCed, archivoCedula);
        if (errorCedula) { alert("⚠️ Error foto cédula: " + errorCedula.message); return; }
        const { data: urlPublicaCed } = supabaseClient.storage.from('fotos_clientes').getPublicUrl(nombreArchivoCed);
        urlFotoCedula = urlPublicaCed.publicUrl;
    }

    const datosCliente = {
        nombres, apellidos, cedula, whatsapp, correo, sector, ruta, direccion, referencia,
        tel_referencia, observaciones, nivel, limite_creditos, garante_id, perfil_cobro,
        fecha_ingreso: idEditando === null ? fechaRegistro : (clienteEditandoActual?.fecha_ingreso || fechaRegistro),
        usuario_registro: idEditando === null ? nombreOperador : (clienteEditandoActual?.usuario_registro || nombreOperador),
        cobrador_id: cobradorIdObjetivo,
        creado_por_id: idEditando === null ? (esCobrador ? sesion.id : null) : (clienteEditandoActual?.creado_por_id ?? null),
        url_foto_cliente: urlFotoCliente,
        url_foto_cedula: urlFotoCedula
    };

    // -------------------------------------------------------------------------
    // 7. ENVÍO A SUPABASE Y CENTRAL UNIFICADA ALPHA (WHATSAPP / SMS / AMBOS)
    // -------------------------------------------------------------------------
    if (idEditando === null) {
        // ==========================================
        // RUTA 1: CLIENTE NUEVO
        // ==========================================
        const { error } = await supabaseClient.from('clientes').insert([datosCliente]);

        if (error) {
            if (error.code === '23505') {
                alert("⚠️ Supabase rechazó el registro porque aún tiene una restricción única global en la tabla clientes (cédula/correo/teléfono).\n\nAvísale al Gerente para ajustar el índice por cobrador en SQL.");
            } else {
                alert("Error de Registro: " + error.message);
            }
        } else {
            // Solo Gerencia cobra afiliación directo a Caja Matriz (id 1)
            let cobrarAfiliacion = false;
            if (!esCobrador) {
                cobrarAfiliacion = confirm(`💰 COBRO DE AFILIACIÓN\n\n¿Deseas cobrar $1.00 de afiliación por ingresar este cliente al sistema?\n\n🟢 ACEPTAR = Cobrar $1.00\n🔴 CANCELAR = Gratis`);

                if (cobrarAfiliacion) {
                    try {
                        const { data: cajaData } = await supabaseClient.from('cajas_capital').select('saldo_actual').eq('id', 1).single();
                        await supabaseClient.from('cajas_capital').update({ saldo_actual: parseFloat(cajaData.saldo_actual) + 1.00 }).eq('id', 1);

                        await supabaseClient.from('historial_capital').insert([{
                            caja_id: 1, monto: 1.00,
                            concepto: `🟢 INGRESO: Afiliación nuevo cliente - ${codigoUnico} ${nombreCompleto}`
                        }]);

                        if (typeof cargarDatosCapital === 'function') cargarDatosCapital();
                        if (typeof cargarHistorialCapital === 'function') cargarHistorialCapital();
                    } catch (errorCobro) { console.error("Error contable:", errorCobro); }
                }
            }

            // 🪟 VENTANA MODERNA DE 4 BOTONES
            const canalElegido = typeof window.elegirCanalComunicacionAlpha === 'function'
                ? await window.elegirCanalComunicacionAlpha({
                    titulo: `Bienvenida — ${codigoUnico}`,
                    subtitulo: `👤 ${nombreCompleto}${cobrarAfiliacion ? ' • Afiliación $1.00' : ' • Registro de Ruta'}`,
                    conImagen: false
                })
                : 'sms';

            if (canalElegido !== 'ninguno') {
                try {
                    const autorRegistroSMS = esCobrador ? nombreOperador : 'GERENCIA (Administración)';
                    const autorRegistroWA = esCobrador
                        ? `\n🏍️ *Registrado por:* ${nombreOperador}`
                        : `\n👑 *Registrado por:* GERENCIA (Administración)`;

                    const msjBienvenidaSMS = `=== SISTEMA ALPHA ===\n${fechaHoraSMS}\n\n🆔 ${codigoUnico}\n\nHola ${nombreCompleto}, tu registro ha sido exitoso.\nRegistrado por: ${autorRegistroSMS}\n\nA partir de ahora podras acceder a nuestra linea de creditos.\n\nConserva este msj. ¡Gracias!\n🚫 POR FAVOR, NO RESPONDER A ESTE MENSAJE.`;

                    const notaAfilWA = !esCobrador
                        ? (cobrarAfiliacion ? `\n💰 *Afiliación:* $1.00 (Cancelado)` : `\n🎁 *Afiliación:* Cortesía sin costo`)
                        : '';

                    const msjBienvenidaWA = `🏛️ *SISTEMA ALPHA — BIENVENIDO*\n📅 _${fechaHoraSMS}_\n━━━━━━━━━━━━━━━━━━━━\n🆔 *Código Cliente:* \`${codigoUnico}\`\n👤 *Titular:* ${nombreCompleto}\n\n🎉 *¡REGISTRO EXITOSO!*\nLe damos la más cordial bienvenida. Su ficha ya está activa y a partir de ahora puede acceder a nuestra línea de créditos.\n\n⭐ *Categoría:* ${nivel}\n🔢 *Cupo Activo:* Hasta ${limite_creditos} crédito(s)${notaAfilWA}${autorRegistroWA}\n━━━━━━━━━━━━━━━━━━━━\n📌 _Conserve su código de cliente para futuras gestiones._\n🙏 ¡Gracias por su confianza!\n\n🚫 _Mensaje automático — Por favor no responder._`;

                    const etiquetaCopia = esCobrador
                        ? `[COPIA NUEVO - ${nombreOperador}] ${codigoUnico}`
                        : `[COPIA NUEVO - GERENCIA] ${codigoUnico}`;

                    if (typeof window.enviarComunicacionAlpha === 'function') {
                        await window.enviarComunicacionAlpha({
                            canal: canalElegido,
                            telefono: whatsapp,
                            nombreCliente: nombreCompleto,
                            mensajeSMS: msjBienvenidaSMS,
                            mensajeWA: msjBienvenidaWA,
                            copiaGerenteSMS: true,
                            etiquetaCopiaGerente: etiquetaCopia
                        });
                    } else if (typeof enviarSMSAutomatico === 'function') {
                        await enviarSMSAutomatico(whatsapp, msjBienvenidaSMS);
                        if (whatsapp !== numeroGerente) {
                            await enviarSMSAutomatico(numeroGerente, `${etiquetaCopia}\n\n${msjBienvenidaSMS}`);
                        }
                    }
                    } catch (errorEnvio) { console.error("Error envío bienvenida:", errorEnvio); }
                     } else if (typeof window.mostrarToastAlpha === 'function') {
                     window.mostrarToastAlpha(
                    cobrarAfiliacion
                        ? `✅ ${codigoUnico} guardado y $1.00 cobrado.`
                        : `✅ ${codigoUnico} guardado correctamente.`,
                    'ok'
                 );
                    } else {
                 alert(cobrarAfiliacion ? `✅ ¡${codigoUnico} guardado y $1.00 cobrado!` : `✅ ¡${codigoUnico} guardado correctamente!`);
                    }

                    if (typeof limpiarFormularioClientes === 'function') limpiarFormularioClientes();
                    if (typeof cargarClientes === 'function') cargarClientes();
        }

    } else {
        // ==========================================
        // RUTA 2: EDICIÓN DE CLIENTE
        // ==========================================
        const { error } = await supabaseClient.from('clientes').update(datosCliente).eq('id', idEditando);

        if (error) {
            if (error.code === '23505') {
                alert("⚠️ Supabase rechazó la actualización por una restricción única global en la tabla clientes.");
            } else {
                alert("Error al actualizar: " + error.message);
            }
        } else {
            let cobrarEdicion = false;
            if (!esCobrador) {
                cobrarEdicion = confirm(`💰 COBRO POR ACTUALIZACIÓN\n\n¿Deseas cobrar $0.50 por actualizar los datos de este cliente?\n\n🟢 ACEPTAR = Cobrar $0.50\n🔴 CANCELAR = Gratis`);

                if (cobrarEdicion) {
                    try {
                        const { data: cajaData } = await supabaseClient.from('cajas_capital').select('saldo_actual').eq('id', 1).single();
                        await supabaseClient.from('cajas_capital').update({ saldo_actual: parseFloat(cajaData.saldo_actual) + 0.50 }).eq('id', 1);

                        await supabaseClient.from('historial_capital').insert([{
                            caja_id: 1, monto: 0.50,
                            concepto: `🟢 INGRESO: Actualización de datos - ${codigoUnico} ${nombreCompleto}`
                        }]);

                        if (typeof cargarDatosCapital === 'function') cargarDatosCapital();
                        if (typeof cargarHistorialCapital === 'function') cargarHistorialCapital();
                    } catch (errorCobro) { console.error("Error contable:", errorCobro); }
                }
            }

            // 🪟 VENTANA MODERNA DE 4 BOTONES
            const canalElegido = typeof window.elegirCanalComunicacionAlpha === 'function'
                ? await window.elegirCanalComunicacionAlpha({
                    titulo: `Actualización de Datos — ${codigoUnico}`,
                    subtitulo: `👤 ${nombreCompleto}${cobrarEdicion ? ' • Gestión $0.50' : ' • Actualización'}`,
                    conImagen: false
                })
                : 'sms';

            if (canalElegido !== 'ninguno') {
                try {
                    const autorEdicionSMS = esCobrador ? nombreOperador : 'GERENCIA (Administración)';
                    const autorEdicionWA = esCobrador
                        ? `\n🏍️ *Actualizado por:* ${nombreOperador}`
                        : `\n👑 *Actualizado por:* GERENCIA (Administración)`;

                    const msjActualizacionSMS = `=== SISTEMA ALPHA ===\n${fechaHoraSMS}\n\n🆔 ${codigoUnico}\n\nHola ${nombreCompleto}, tus datos han sido actualizados exitosamente en nuestro sistema.\nActualizado por: ${autorEdicionSMS}\n\nConserva este msj. ¡Gracias!\n🚫 POR FAVOR, NO RESPONDER A ESTE MENSAJE.`;

                    const notaCostoWA = !esCobrador
                        ? (cobrarEdicion ? `\n💰 *Cargo por gestión:* $0.50 (Cancelado)` : `\n🎁 *Actualización:* Sin costo`)
                        : '';

                    const msjActualizacionWA = `🏛️ *SISTEMA ALPHA — ACTUALIZACIÓN DE FICHA*\n📅 _${fechaHoraSMS}_\n━━━━━━━━━━━━━━━━━━━━\n🆔 *Código Cliente:* \`${codigoUnico}\`\n👤 *Titular:* ${nombreCompleto}\n\n✏️ *DATOS ACTUALIZADOS EXITOSAMENTE*\nLe confirmamos que la información de su perfil ha sido renovada correctamente en nuestra base de datos.\n\n📍 *Sector / Ruta:* ${sector} (${ruta})\n⭐ *Categoría:* ${nivel}${notaCostoWA}${autorEdicionWA}\n━━━━━━━━━━━━━━━━━━━━\n🛡️ _Su cuenta y documentación se mantienen al día._\n🙏 ¡Gracias por su confianza!\n\n🚫 _Mensaje automático — Por favor no responder._`;

                    const etiquetaCopia = esCobrador
                        ? `[COPIA EDICIÓN - ${nombreOperador}] ${codigoUnico}`
                        : `[COPIA EDICIÓN - GERENCIA] ${codigoUnico}`;

                    if (typeof window.enviarComunicacionAlpha === 'function') {
                        await window.enviarComunicacionAlpha({
                            canal: canalElegido,
                            telefono: whatsapp,
                            nombreCliente: nombreCompleto,
                            mensajeSMS: msjActualizacionSMS,
                            mensajeWA: msjActualizacionWA,
                            copiaGerenteSMS: true,
                            etiquetaCopiaGerente: etiquetaCopia
                        });
                    } else if (typeof enviarSMSAutomatico === 'function') {
                        await enviarSMSAutomatico(whatsapp, msjActualizacionSMS);
                        if (whatsapp !== numeroGerente) {
                            await enviarSMSAutomatico(numeroGerente, `${etiquetaCopia}\n\n${msjActualizacionSMS}`);
                        }
                    }
                } catch (errorEnvio) { console.error("Error envío actualización:", errorEnvio); }
            } else if (typeof window.mostrarToastAlpha === 'function') {
                window.mostrarToastAlpha(
                    cobrarEdicion
                        ? `✅ Datos de ${codigoUnico} actualizados y $0.50 cobrados.`
                        : `✅ Datos de ${codigoUnico} actualizados correctamente.`,
                    'ok'
                );
            } else {
                alert(cobrarEdicion ? `✅ ¡Datos de ${codigoUnico} actualizados y $0.50 cobrados!` : `✅ ¡Datos de ${codigoUnico} actualizados correctamente!`);
            }

            if (typeof limpiarFormularioClientes === 'function') limpiarFormularioClientes();
            if (typeof cargarClientes === 'function') cargarClientes();
        }
    }
}

/* ==========================================================================
4. LOGÍSTICA ADMINISTRATIVA: FUNCIONES DE LA BASE DE DATOS (CON AISLAMIENTO POR ROL)
   ========================================================================== */

async function cargarClientes() {
    const contenedor = document.getElementById('lista-clientes');
    if (contenedor) {
        contenedor.innerHTML = '<p style="text-align:center; color:#64748b; font-size:13px;">Cargando base de datos...</p>';
    }

    const sesion = obtenerSesionClientesAlpha();
    const esCobrador = esCobradorActivoAlpha();

    let consulta = supabaseClient
        .from('clientes')
        .select('*')
        .neq('estado', 'inactivo')
        .order('id', { ascending: false });

    // 🔒 AISLAMIENTO ESTRICTO: El cobrador SOLO descarga su propia gaveta
    if (esCobrador) {
        consulta = consulta.eq('cobrador_id', sesion.id);
    }

    const { data: clientes, error } = await consulta;

    if (error) {
        if (contenedor) {
            contenedor.innerHTML = `<p style="text-align:center; color:red; font-size:13px;">Error: ${error.message}</p>`;
        }
        return;
    }

    listaClientesGlobal = clientes || [];
    paginaActual = 1;

    renderizarLista(listaClientesGlobal);
    actualizarComboGarantes(listaClientesGlobal);
}

function actualizarComboGarantes(clientes) {
    const combo = document.getElementById('cli-garante');
    if (!combo) return;

    combo.innerHTML = '<option value="">🚫 Sin Garante / Cliente Directo</option>';

    clientes.forEach(cliente => {
        const option = document.createElement('option');
        option.value = cliente.id;
        option.text = `👤 ${cliente.nombres.toUpperCase()} ${cliente.apellidos.toUpperCase()} (C.I: ${cliente.cedula})`;
        combo.appendChild(option);
    });
}

function renderizarLista(clientes) {
    const contenedor = document.getElementById('lista-clientes');
    const contenedorPaginacion = document.getElementById('paginacion-clientes');
    if (!contenedor) return;

    contenedor.innerHTML = '';
    if (contenedorPaginacion) {
        contenedorPaginacion.innerHTML = '';
    }

    const esCobrador = esCobradorActivoAlpha();

    if (clientes.length === 0) {
        contenedor.innerHTML = esCobrador
            ? '<p style="text-align:center; color:#64748b; font-size:13px; margin-top:20px; padding:18px; background:#f8fafc; border:1px dashed #cbd5e1; border-radius:8px;">🏍️ Todavía no tienes clientes registrados en tu ruta.<br><small>Usa el formulario de la izquierda para ingresar tu primer cliente.</small></p>'
            : '<p style="text-align:center; color:#64748b; font-size:13px; margin-top:10px;">No hay clientes en el sistema.</p>';
        return;
    }

    const indiceInicio = (paginaActual - 1) * clientesPorPagina;
    const indiceFin = indiceInicio + clientesPorPagina;
    const clientesDeLaPagina = clientes.slice(indiceInicio, indiceFin);

    clientesDeLaPagina.forEach(cliente => {
        const codigoSecuencial = obtenerCodigoClienteAlpha(cliente);
        const iniciales = ((cliente.nombres[0] || '') + (cliente.apellidos[0] || '')).toUpperCase();

        let colorNivel = '#0369a1';
        if (cliente.nivel && cliente.nivel.includes('Oro')) colorNivel = 'var(--verde-exito)';
        if (cliente.nivel && cliente.nivel.includes('Plata')) colorNivel = '#475569';
        if (cliente.nivel && cliente.nivel.includes('Platino')) colorNivel = 'var(--azul-premium)';
        if (cliente.nivel && cliente.nivel.includes('Diamante')) colorNivel = '#7c3aed';

        // Etiqueta visible solo para Gerencia cuando el cliente pertenece a un cobrador
        const badgeDueno = (!esCobrador && cliente.cobrador_id)
            ? `<span style="display:inline-block; margin-top:3px; background:#dcfce7; color:#15803d; padding:2px 8px; border-radius:10px; font-size:10px; font-weight:800;">🏍️ Ruta: ${cliente.usuario_registro || 'Cobrador #' + cliente.cobrador_id}</span>`
            : '';

        const btnEliminarHtml = esCobrador
            ? ''
            : `<button class="btn-accion btn-elim" title="Eliminar de Raíz" onclick="eliminarCliente(${cliente.id})">🗑️</button>`;

        const tarjeta = document.createElement('div');
        tarjeta.className = 'tarjeta-cliente';
        tarjeta.innerHTML = `
            <div class="info-perfil">
                <div class="avatar-letra">${iniciales}</div>
                <div class="detalles-perfil">
                    <h4><span>${codigoSecuencial}</span> - ${cliente.nombres.toUpperCase()} ${cliente.apellidos.toUpperCase()}</h4>
                    <p>C.I: ${cliente.cedula} | ${cliente.ruta}</p>
                    <p style="color: ${colorNivel}; font-weight: 600; font-size: 11px;">${cliente.nivel}</p>
                    ${badgeDueno}
                </div>
            </div>
            <div class="acciones-cliente">
                <button class="btn-accion btn-ver" title="Ver Historial" onclick="verCliente(${cliente.id})">👁️</button>
                <button class="btn-accion btn-edit" title="Editar Datos del Cliente" onclick="prepararEdicion(${cliente.id})">✏️</button>
                <button class="btn-accion btn-credito" title="Crear Crédito" onclick="redirigirACrearCredito(${cliente.id})">💳</button>
                ${btnEliminarHtml}
            </div>
        `;
        contenedor.appendChild(tarjeta);
    });

    const totalPaginas = Math.ceil(clientes.length / clientesPorPagina);
    for (let i = 1; i <= totalPaginas; i++) {
        const boton = document.createElement('button');
        boton.className = 'btn-pagina';
        boton.innerText = i;

        if (i === paginaActual) {
            boton.classList.add('active');
        }

        boton.onclick = function () {
            paginaActual = i;
            renderizarLista(clientes);
        };

        if (contenedorPaginacion) {
            contenedorPaginacion.appendChild(boton);
        }
    }
}

// =========================================================================
// BLOCK 30: ATAJO HACIA MÓDULO CRÉDITO (CONEXIÓN INTEGRADA)
// =========================================================================
function redirigirACrearCredito(clienteId) {
    localStorage.setItem('cliente_para_credito_id', clienteId);

    if (typeof cambiarModulo === 'function') {
        cambiarModulo('creditos');

        setTimeout(() => {
            const selectCliente = document.getElementById('cred-cliente-id');
            if (selectCliente) {
                selectCliente.value = clienteId;
                if (typeof calcularProyeccionCredito === 'function') {
                    calcularProyeccionCredito();
                }
            }
        }, 300);
    } else {
        console.error("La función cambiarModulo no está definida.");
    }
}

function prepararEdicion(id) {
    const cliente = listaClientesGlobal.find(c => c.id === id);
    if (!cliente) return;

    if (esCobradorActivoAlpha() && cliente.cobrador_id != window.sesionAlpha.id) {
        alert("🔒 No tienes permiso para editar este cliente.");
        return;
    }

    idClienteEditando = id;

    document.getElementById('cli-id-auto').value = 'EDITANDO';
    document.getElementById('cli-nombres').value = cliente.nombres;
    document.getElementById('cli-apellidos').value = cliente.apellidos;
    document.getElementById('cli-cedula').value = cliente.cedula;
    document.getElementById('cli-whatsapp').value = cliente.whatsapp;
    document.getElementById('cli-correo').value = cliente.correo || '';
    document.getElementById('cli-garante').value = cliente.garante_id || '';

    const selMora = document.getElementById('cli-perfil-mora');
    if (selMora && cliente.perfil_cobro) selMora.value = cliente.perfil_cobro;

    document.getElementById('cli-sector').value = cliente.sector;
    document.getElementById('cli-ruta').value = cliente.ruta;
    document.getElementById('cli-direccion').value = cliente.direccion || '';
    document.getElementById('cli-referencia').value = cliente.referencia || '';
    document.getElementById('cli-tel-referencia').value = cliente.tel_referencia || '';
    document.getElementById('cli-observaciones').value = cliente.observaciones || '';
    document.getElementById('cli-nivel').value = cliente.nivel;
    document.getElementById('cli-limite').value = cliente.limite_creditos;

    const btn = document.querySelector('.btn-guardar');
    btn.innerText = "💾 ACTUALIZAR DATOS ALPHA";
    btn.style.background = "linear-gradient(135deg, var(--naranja-recargo) 0%, #c2410c 100%)";

    document.querySelector('.seccion-formulario').scrollIntoView({ behavior: 'smooth' });
}

// =========================================================================
// DETECTORES DE ENTRADA: Quitan el color rojo en vivo apenas el usuario escribe
// =========================================================================
document.getElementById('cli-nombres').addEventListener('input', (e) => e.target.classList.remove('campo-error'));
document.getElementById('cli-apellidos').addEventListener('input', (e) => e.target.classList.remove('campo-error'));
document.getElementById('cli-cedula').addEventListener('input', (e) => e.target.classList.remove('campo-error'));
document.getElementById('cli-whatsapp').addEventListener('input', (e) => e.target.classList.remove('campo-error'));
document.getElementById('cli-correo').addEventListener('input', (e) => e.target.classList.remove('campo-error'));
if (document.getElementById('cli-sector')) {
    document.getElementById('cli-sector').addEventListener('change', (e) => e.target.classList.remove('campo-error'));
}
if (document.getElementById('cli-ruta')) {
    document.getElementById('cli-ruta').addEventListener('change', (e) => e.target.classList.remove('campo-error'));
}

function limpiarFormularioClientes() {
    idClienteEditando = null;

    document.getElementById('cli-id-auto').value = 'AUTO';
    document.getElementById('cli-nombres').value = '';
    document.getElementById('cli-apellidos').value = '';
    document.getElementById('cli-cedula').value = '';
    document.getElementById('cli-whatsapp').value = '';
    document.getElementById('cli-correo').value = '';
    document.getElementById('cli-garante').value = '';
    document.getElementById('cli-sector').value = '';
    document.getElementById('cli-ruta').value = '';
    document.getElementById('cli-direccion').value = '';
    document.getElementById('cli-referencia').value = '';
    document.getElementById('cli-tel-referencia').value = '';
    document.getElementById('cli-observaciones').value = '';
    document.getElementById('cli-nivel').value = '🥉 Bronce(Nuevo)';
    document.getElementById('cli-limite').value = '2';

    const selMora = document.getElementById('cli-perfil-mora');
    if (selMora) selMora.value = 'Normal';

    const btn = document.querySelector('.btn-guardar');
    btn.innerText = "💾 REGISTRAR CLIENTE ALPHA";
    btn.style.background = "linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%)";
}

async function eliminarCliente(id) {
    if (esCobradorActivoAlpha()) {
        alert("🔒 Solo Gerencia tiene permiso para eliminar o archivar clientes.");
        return;
    }

    try {
        const { data: creditos, error: errCreditos } = await supabaseClient
            .from('creditos')
            .select('id')
            .eq('cliente_id', id);

        if (errCreditos) {
            alert("⚠️ Error al verificar el historial del cliente: " + errCreditos.message);
            return;
        }

        if (creditos.length === 0) {
            if (confirm("🗑️ Este cliente NO tiene historial de créditos ni deudas.\n\n¿Seguro que deseas ELIMINARLO permanentemente del sistema?")) {
                const { error } = await supabaseClient
                    .from('clientes')
                    .delete()
                    .eq('id', id);

                if (error) throw error;

                if (typeof idClienteEditando !== 'undefined' && idClienteEditando === id) {
                    limpiarFormularioClientes();
                }

                alert("✅ Cliente eliminado definitivamente (Sin impacto contable).");
                cargarClientes();
            }
        } else {
            if (confirm(`📂 Este cliente tiene ${creditos.length} crédito(s) en su historial.\n\nPara proteger los cuadres de tu caja matriz, no se puede destruir su registro.\n\n¿Deseas ARCHIVARLO (Inactivarlo) para que desaparezca de tu lista principal?`)) {
                const { error } = await supabaseClient
                    .from('clientes')
                    .update({ estado: 'inactivo' })
                    .eq('id', id);

                if (error) throw error;

                if (typeof idClienteEditando !== 'undefined' && idClienteEditando === id) {
                    limpiarFormularioClientes();
                }

                alert("✅ Cliente archivado exitosamente. Tu contabilidad está a salvo.");
                cargarClientes();
            }
        }
    } catch (error) {
        console.error("Error en eliminación inteligente:", error);
        alert("❌ Hubo un error al procesar la solicitud: " + error.message);
    }
}

function filtrarClientes() {
    const texto = document.getElementById('input-buscar-cliente').value.toLowerCase();

    const filtrados = listaClientesGlobal.filter(c =>
        c.nombres.toLowerCase().includes(texto) ||
        c.apellidos.toLowerCase().includes(texto) ||
        c.cedula.includes(texto)
    );

    paginaActual = 1;
    renderizarLista(filtrados);
}

function verCliente(id) {
    const cliente = listaClientesGlobal.find(c => c.id === id);
    if (!cliente) return;

    let nombreGarante = "🚫 Sin Garante / Cliente Directo";
    if (cliente.garante_id) {
        const garante = listaClientesGlobal.find(c => c.id === cliente.garante_id);
        if (garante) {
            nombreGarante = `👤 ${garante.nombres.toUpperCase()} ${garante.apellidos.toUpperCase()} (C.I: ${garante.cedula})`;
        }
    }

   const codigoSecuencial = obtenerCodigoClienteAlpha(cliente);

    const cuerpo = document.getElementById('modal-cuerpo-detalles');
    if (cuerpo) {
        cuerpo.style.maxHeight = "70vh";
        cuerpo.style.overflowY = "auto";
        cuerpo.style.paddingRight = "10px";
    }

    const HTMLFotoCliente = cliente.url_foto_cliente
        ? `<div class="detalle-foto-contenedor" style="text-align: center; margin-bottom: 15px;">
             <p style="font-weight: 500; margin-bottom: 5px; color: var(--azul-premium); font-size: 14px;">📸 Foto del Cliente:</p>
             <img src="${cliente.url_foto_cliente}" alt="Foto Perfil" style="width: 100px; height: 100px; border-radius: 50%; border: 3px solid var(--azul-premium); object-fit: cover; box-shadow: 0 4px 6px rgba(0,0,0,0.1);">
           </div>`
        : `<div class="detalle-fila"><span class="detalle-label">📸 Foto Perfil:</span><span class="detalle-valor" style="font-style: italic; color:#94a3b8;">No cargada en sistema</span></div>`;

    const HTMLFotoCedula = cliente.url_foto_cedula
        ? `<div class="detalle-foto-contenedor" style="text-align: center; margin-top: 15px; margin-bottom: 15px; background: #f8fafc; padding: 10px; border-radius: 8px; border: 1px dashed #cbd5e1;">
             <p style="font-weight: 500; margin-bottom: 5px; color: #334155; font-size: 14px;">🪪 Documento de Cédula:</p>
             <img src="${cliente.url_foto_cedula}" alt="Foto Cédula" style="max-width: 100%; max-height: 140px; border-radius: 6px; object-fit: contain; box-shadow: 0 2px 4px rgba(0,0,0,0.05);">
             <br>
             <a href="${cliente.url_foto_cedula}" target="_blank" rel="noopener noreferrer" style="display: inline-block; margin-top: 8px; font-size: 12px; color: #0284c7; text-decoration: none; font-weight: 500;">👁️ Ver en pestaña nueva (Pantalla Completa)</a>
           </div>`
        : `<div class="detalle-fila"><span class="detalle-label">🪪 Foto Cédula:</span><span class="detalle-valor" style="font-style: italic; color:#94a3b8;">No cargada en sistema</span></div>`;

    cuerpo.innerHTML = `
        ${HTMLFotoCliente}

        <div class="detalle-fila"><span class="detalle-label">Código:</span><span class="detalle-valor" style="font-weight:bold; color:var(--azul-premium);">${codigoSecuencial}</span></div>
        <div class="detalle-fila"><span class="detalle-label">Nombres completos:</span><span class="detalle-valor">${cliente.nombres.toUpperCase()} ${cliente.apellidos.toUpperCase()}</span></div>
        <div class="detalle-fila"><span class="detalle-label">Cédula / RUC:</span><span class="detalle-valor">${cliente.cedula}</span></div>
        <div class="detalle-fila"><span class="detalle-label">WhatsApp:</span><span class="detalle-valor">${cliente.whatsapp || 'No registrado'}</span></div>
        <div class="detalle-fila"><span class="detalle-label">Correo:</span><span class="detalle-valor">${cliente.correo || 'No registrado'}</span></div>
        <div class="detalle-fila"><span class="detalle-label">Garante Asociado:</span><span class="detalle-valor" style="color: #0369a1; font-weight: 500;">${nombreGarante}</span></div>
        <div class="detalle-fila"><span class="detalle-label">Sector:</span><span class="detalle-valor">${cliente.sector}</span></div>
        <div class="detalle-fila"><span class="detalle-label">Ruta de Cobro:</span><span class="detalle-valor">${cliente.ruta}</span></div>
        <div class="detalle-fila"><span class="detalle-label">Dirección Exacta:</span><span class="detalle-valor">${cliente.direccion || 'No registrada'}</span></div>
        <div class="detalle-fila"><span class="detalle-label">Referencia Física:</span><span class="detalle-valor">${cliente.referencia || 'No registrada'}</span></div>
        <div class="detalle-fila"><span class="detalle-label">Teléf. Referencia:</span><span class="detalle-valor">${cliente.tel_referencia || 'No registrado'}</span></div>
        <div class="detalle-fila"><span class="detalle-label">Categoría Perfil:</span><span class="detalle-valor">${cliente.nivel}</span></div>
        <div class="detalle-fila"><span class="detalle-label">Observaciones:</span><span class="detalle-valor" style="font-style: italic; color:#64748b;">"${cliente.observaciones || 'Sin observaciones particulares'}"</span></div>
        
        ${HTMLFotoCedula}

        <div class="detalle-fila" style="border-top: 1px solid #e2e8f0; margin-top: 10px; padding-top: 10px;">
            <span class="detalle-label" style="color: #64748b;">📅 Ingresado el:</span>
            <span class="detalle-valor" style="font-weight: 600; color: #64748b;">${cliente.fecha_ingreso || 'Sin fecha registrada'}</span>
        </div>
        <div class="detalle-fila" style="border-bottom: none;">
            <span class="detalle-label" style="color: #64748b;">👤 Por:</span>
            <span class="detalle-valor" style="font-weight: 600; color: #64748b;">${cliente.usuario_registro || 'Administrador'}</span>
        </div>
    `;

    document.getElementById('modal-ver-cliente').classList.add('active');
}

function cerrarModal() {
    document.getElementById('modal-ver-cliente').classList.remove('active');
}

function actualizarLimite() {
    const nivel = document.getElementById('cli-nivel').value;
    const campoLimite = document.getElementById('cli-limite');

    let limite = 2;

    if (nivel === "🥉 Bronce(Nuevo)") {
        limite = 2;
    } else if (nivel === "🥈 Plata(Cumplidor)") {
        limite = 4;
    } else if (nivel === "🥇 Oro(Excelente)") {
        limite = 6;
    } else if (nivel === "💎 Platino(Vip)") {
        limite = 8;
    } else if (nivel === "👑 Diamante(Inversionista)") {
        limite = 15;
    }

    campoLimite.value = limite;
}

// =========================================================================
// 📄 MOTORES DE REPORTES EXCEL Y PDF (CLIENTES CON FILTRO INFALIBLE)
// =========================================================================

function exportarExcelClientes() {
    if (!listaClientesGlobal || listaClientesGlobal.length === 0) {
        alert("⚠️ No hay datos de clientes para exportar en este momento.");
        return;
    }

    const filtroElegido = document.getElementById('filtro-mes-reportes') ? document.getElementById('filtro-mes-reportes').value : 'todos';
    let datosAExportar = listaClientesGlobal;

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

        datosAExportar = listaClientesGlobal.filter(c => {
            if (!c.created_at) return false;
            const f = new Date(c.created_at);
            return f.getMonth() === mesFiltro && f.getFullYear() === anioFiltro;
        });
    }

    if (datosAExportar.length === 0) {
        alert("⚠️ No se registraron clientes nuevos en el mes que seleccionó.");
        return;
    }

    const datosLimpios = datosAExportar.map(c => {
        let nivelLimpio = c.nivel || "Bronce (Nuevo)";
        nivelLimpio = nivelLimpio.replace(/[\uE000-\uF8FF]|\uD83C[\uDC00-\uDFFF]|\uD83D[\uDC00-\uDFFF]|[\u2011-\u26FF]|\uD83E[\uDC00-\uDFFF]/g, "").trim();

        let fechaBonita = 'Sin fecha';
        if (c.created_at) {
            const f = new Date(c.created_at);
            const dias = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
            const meses = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
            const diaSemana = dias[f.getDay()];
            const diaNumero = String(f.getDate()).padStart(2, '0');
            const mesNombre = meses[f.getMonth()];
            const anio = f.getFullYear();

            fechaBonita = `${diaSemana} ${diaNumero}/${mesNombre}/${anio}`;
        }

        return {
          "CÓDIGO": obtenerCodigoClienteAlpha(c),
            "NOMBRES": c.nombres.toUpperCase(),
            "APELLIDOS": c.apellidos.toUpperCase(),
            "CÉDULA / RUC": c.cedula,
            "WHATSAPP": c.whatsapp || 'No registrado',
            "CORREO": c.correo || 'No registrado',
            "SECTOR": c.sector || 'Sin sector',
            "RUTA": c.ruta || 'Sin ruta',
            "CATEGORÍA": nivelLimpio,
            "REGISTRADO POR": c.usuario_registro || 'Administrador',
            "FECHA INGRESO": fechaBonita
        };
    });

    const hoja = XLSX.utils.json_to_sheet(datosLimpios);
    const libro = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(libro, hoja, "Clientes Filtrados");

    const anchos = [
        { wch: 12 },
        { wch: 25 },
        { wch: 25 },
        { wch: 15 },
        { wch: 15 },
        { wch: 25 },
        { wch: 25 },
        { wch: 20 },
        { wch: 20 },
        { wch: 22 },
        { wch: 25 }
    ];
    hoja['!cols'] = anchos;

    XLSX.writeFile(libro, `REPORTE_CLIENTES_${filtroElegido.toUpperCase()}.xlsx`);
}

function generarPdfClientes() {
    if (!listaClientesGlobal || listaClientesGlobal.length === 0) {
        alert("⚠️ No hay datos para generar el PDF.");
        return;
    }

    const filtroElegido = document.getElementById('filtro-mes-reportes') ? document.getElementById('filtro-mes-reportes').value : 'todos';
    let datosAExportar = listaClientesGlobal;
    let tituloPeriodo = "HISTORIAL COMPLETO DE CLIENTES";

    if (filtroElegido !== 'todos') {
        let mesFiltro, anioFiltro;
        if (filtroElegido === 'actual') {
            mesFiltro = new Date().getMonth();
            anioFiltro = new Date().getFullYear();
            tituloPeriodo = `CLIENTES REGISTRADOS EN EL MES ACTUAL`;
        } else {
            const partes = filtroElegido.split('-');
            anioFiltro = parseInt(partes[0]);
            mesFiltro = parseInt(partes[1]);
            const nombresMeses = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
            tituloPeriodo = `NUEVOS CLIENTES: ${nombresMeses[mesFiltro].toUpperCase()} ${anioFiltro}`;
        }

        datosAExportar = listaClientesGlobal.filter(c => {
            if (!c.created_at) return false;
            const f = new Date(c.created_at);
            return f.getMonth() === mesFiltro && f.getFullYear() === anioFiltro;
        });
    }

    if (datosAExportar.length === 0) {
        alert("⚠️ No se registraron clientes nuevos en el mes que seleccionó.");
        return;
    }

    const elementoTemporal = document.createElement('div');
    elementoTemporal.style.padding = '20px';
    elementoTemporal.style.fontFamily = "'Segoe UI', Helvetica, Arial, sans-serif";
    elementoTemporal.style.color = '#334155';

    const fechaHoy = new Date().toLocaleDateString('es-EC', { year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' });
    const totalClientes = datosAExportar.length;
    const excelentes = datosAExportar.filter(c => String(c.nivel).toUpperCase().includes('ORO') || String(c.nivel).toUpperCase().includes('DIAMANTE')).length;

    elementoTemporal.innerHTML = `
        <div style="border-bottom: 3px solid #0284c7; padding-bottom: 15px; margin-bottom: 20px; display: flex; justify-content: space-between; align-items: center;">
            <div>
                <h1 style="margin: 0; color: #0f172a; font-size: 26px; font-weight: 800; letter-spacing: -0.5px;">SISTEMA ALPHA V5</h1>
                <p style="margin: 3px 0 0 0; color: #64748b; font-size: 13px; font-weight: 500;">📋 ${tituloPeriodo}</p>
            </div>
            <div style="text-align: right;">
                <p style="margin: 0; font-size: 11px; color: #64748b;"><b>Generado el:</b> ${fechaHoy}</p>
                <p style="margin: 2px 0 0 0; font-size: 11px; color: #0284c7; font-weight: 600;">Estado: Auditoría Interna</p>
            </div>
        </div>

        <div style="display: flex; gap: 15px; margin-bottom: 25px;">
            <div style="flex: 1; background: #f8fafc; border: 1px solid #e2e8f0; padding: 10px 15px; border-radius: 8px;">
                <span style="font-size: 11px; color: #64748b; font-weight: 600; text-transform: uppercase;">Total Registrados en Periodo</span>
                <h3 style="margin: 5px 0 0 0; font-size: 20px; color: #0f172a; font-weight: 700;">${totalClientes} Clientes</h3>
            </div>
            <div style="flex: 1; background: #f0fdf4; border: 1px solid #bbf7d0; padding: 10px 15px; border-radius: 8px;">
                <span style="font-size: 11px; color: #166534; font-weight: 600; text-transform: uppercase;">Clientes de Alto Rendimiento</span>
                <h3 style="margin: 5px 0 0 0; font-size: 20px; color: #15803d; font-weight: 700;">${excelentes} VIP / Excelentes</h3>
            </div>
        </div>

        <table style="width: 100%; border-collapse: collapse; font-size: 11px; text-align: left;">
            <thead>
                <tr style="background: #0f172a; color: white;">
                    <th style="padding: 8px; border: 1px solid #1e293b;">CÓDIGO</th>
                    <th style="padding: 8px; border: 1px solid #1e293b;">NOMBRES Y APELLIDOS</th>
                    <th style="padding: 8px; border: 1px solid #1e293b;">CÉDULA / RUC</th>
                    <th style="padding: 8px; border: 1px solid #1e293b;">WHATSAPP</th>
                    <th style="padding: 8px; border: 1px solid #1e293b;">SECTOR / RUTA</th>
                    <th style="padding: 8px; border: 1px solid #1e293b;">PERFIL DE CLIENTE</th>
                </tr>
            </thead>
            <tbody>
                ${datosAExportar.map((c, index) => `
                    <tr style="background: ${index % 2 === 0 ? '#ffffff' : '#f8fafc'}; border-bottom: 1px solid #e2e8f0;">
                        <td style="padding: 8px; font-weight: bold; color: #0284c7;">${obtenerCodigoClienteAlpha(c)}</td>
                        <td style="padding: 8px; font-weight: 500; color: #1e293b;">${c.nombres.toUpperCase()} ${c.apellidos.toUpperCase()}</td>
                        <td style="padding: 8px; color: #334155;">${c.cedula}</td>
                        <td style="padding: 8px; color: #334155;">${c.whatsapp || 'No registrado'}</td>
                        <td style="padding: 8px; color: #475569;">${c.sector} (${c.ruta})</td>
                        <td style="padding: 8px; font-weight: 600; color: #0f172a;">${c.nivel || '🥉 Bronce (Nuevo)'}</td>
                    </tr>
                `).join('')}
            </tbody>
        </table>

        <div style="margin-top: 30px; border-top: 1px solid #e2e8f0; padding-top: 10px; text-align: center; font-size: 10px; color: #94a3b8;">
            Este documento es un reporte oficial emitido de forma automatizada por el Sistema de Control de Créditos Alpha V5 enlazado con bases seguras de Supabase.
        </div>
    `;

    const opcionesConfig = {
        margin: 10,
        filename: `REPORTE_CLIENTES_${filtroElegido}.pdf`,
        image: { type: 'jpeg', quality: 0.98 },
        html2canvas: { scale: 2, logging: false, useCORS: true },
        jsPDF: { unit: 'mm', format: 'a4', orientation: 'landscape' }
    };

    html2pdf().set(opcionesConfig).from(elementoTemporal).save();
}

// =========================================================================
// 🔄 RECARGA AUTOMÁTICA FILTRADA AL ABRIR EL MÓDULO REGISTRAR CLIENTES
// =========================================================================
(function engancharRecargaClientesPorRol() {
    const btnClientes = document.querySelector("aside button[onclick*=\"cambiarModulo('clientes')\"]");
    if (btnClientes && !btnClientes.dataset.alphaHookClientes) {
        btnClientes.dataset.alphaHookClientes = '1';
        btnClientes.addEventListener('click', () => {
            if (typeof limpiarFormularioClientes === 'function') limpiarFormularioClientes();
            if (typeof cargarClientes === 'function') cargarClientes();
        });
    }
})();