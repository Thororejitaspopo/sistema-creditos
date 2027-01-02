// =========================================================================
// 👔🏍️ MÓDULO MÓVIL DE PERSONAL (COBRADORES, CAJAS, TRASPASOS Y SUPERVISORES)
// Archivo: modulos_movil/personal_movil.js
// =========================================================================

let cachePersonalMovil = [];
let cacheClientesPersMovil = [];
let cacheCreditosPersMovil = [];
let cacheCajasMatrizMovil = [];
let tabPersonalActivoMovil = 'cobradores'; // 'cobradores' | 'traspasos' | 'supervisores'
let mostrarInactivosCobMovil = false;
let mostrarInactivosSupMovil = false;
let cobradorCajaActivoMovilId = null;
let filtroBovedaModalCajaMovil = 'TODAS';

function getDbPersMovil() {
    return window.supabaseClient || (typeof supabaseClient !== 'undefined' ? supabaseClient : null);
}

function esGerentePersMovil() {
    let sesion = window.sesionAlpha;
    if (!sesion) {
        try {
            const raw = sessionStorage.getItem('alpha_sesion_activa');
            if (raw) sesion = JSON.parse(raw);
        } catch (e) {}
    }
    if (!sesion) return false;
    const rol = String(sesion.rol || '').trim().toLowerCase();
    return ['gerente', 'admin', 'administrador', 'gerencia'].includes(rol);
}

function redondearMonedaPersMovil(val) {
    return Math.round((parseFloat(val) || 0) * 100) / 100;
}

function fmtMonedaPersMovil(val) {
    return '$' + redondearMonedaPersMovil(val).toLocaleString('en-US', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });
}

function escHtmlPersMovil(txt) {
    return String(txt ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function fmtFechaPersMovil(fechaInput, separador = ' ') {
    const f = fechaInput ? new Date(fechaInput) : new Date();
    if (isNaN(f.getTime())) return String(fechaInput || '');
    const dias = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
    const meses = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
    const h24 = f.getHours();
    const sufijo = h24 >= 12 ? 'pm' : 'am';
    const h12 = h24 % 12 || 12;
    return `${dias[f.getDay()]} ${String(f.getDate()).padStart(2, '0')}/${meses[f.getMonth()]}/${String(f.getFullYear()).slice(-2)}${separador}${h12}:${String(f.getMinutes()).padStart(2, '0')} ${sufijo}`;
}

function obtenerUrlLoginAlphaMovil() {
    if (window.location.protocol.startsWith('http') &&
        !window.location.hostname.includes('localhost') &&
        !window.location.hostname.includes('127.0.0.1')) {
        return window.location.origin + window.location.pathname.replace(/(index|movil)\.html$/i, '');
    }
    return 'https://thororejitaspopo.github.io/sistema-creditos/';
}

function generarClaveTempPersMovil() {
    return `ALP-${Math.floor(1000 + Math.random() * 9000)}`;
}

function sugerirUsuarioPersMovil(nombres, apellidos) {
    const limpiar = (txt) => (txt || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, '')
        .trim()
        .split(/\s+/)[0] || '';
    const n = limpiar(nombres);
    const a = limpiar(apellidos);
    if (!n && !a) return '';
    return a ? `${n}.${a}` : n;
}

window.autoUsuarioPersMovil = function(prefijo) {
    const idEdit = document.getElementById(`m-${prefijo}-edit-id`)?.value;
    if (idEdit) return;
    const nom = document.getElementById(`m-${prefijo}-nombres`)?.value || '';
    const ape = document.getElementById(`m-${prefijo}-apellidos`)?.value || '';
    const inp = document.getElementById(`m-${prefijo}-usuario`);
    if (inp && inp.dataset.manual !== '1') {
        inp.value = sugerirUsuarioPersMovil(nom, ape);
    }
};

window.limpiarUsuarioInputPersMovil = function(el) {
    el.dataset.manual = '1';
    el.value = el.value.toLowerCase().replace(/\s+/g, '');
};

window.regenerarClavePersMovil = function(idInput) {
    const el = document.getElementById(idInput);
    if (el) el.value = generarClaveTempPersMovil();
};

// =========================================================================
// 📡 COMUNICACIONES (CREDENCIALES Y COMPROBANTES DE CAJA)
// =========================================================================
async function notificarCredencialesPersMovil({ rol, nombres, apellidos, telefono, usuario, claveTemporal, esReseteo = false }) {
    const nombreCompleto = `${nombres || ''} ${apellidos || ''}`.trim().toUpperCase();
    const rolTexto = rol === 'supervisor' ? 'SUPERVISOR AUDITOR' : 'COBRADOR DE RUTA';
    const urlSistema = obtenerUrlLoginAlphaMovil();

    if (!telefono || telefono.trim() === '') {
        alert(`✅ Usuario ${esReseteo ? 'actualizado' : 'registrado'} correctamente.\n\n⚠️ No tiene teléfono registrado.\n👤 Usuario: ${usuario}\n🔑 Clave temporal: ${claveTemporal}`);
        return;
    }

    const canalElegido = typeof window.elegirCanalComunicacionAlpha === 'function'
        ? await window.elegirCanalComunicacionAlpha({
            titulo: esReseteo ? `Enviar nueva clave (${rolTexto})` : `Enviar acceso — Registro Exitoso`,
            subtitulo: `👤 ${nombreCompleto} • Usuario: ${usuario}`,
            conImagen: false
        })
        : 'ninguno';

    if (canalElegido === 'ninguno') {
        alert(`✅ Datos guardados sin envío.\n\n👤 Usuario: ${usuario}\n🔑 Clave temporal: ${claveTemporal}`);
        return;
    }

    const tituloSMS = esReseteo ? 'RESTABLECIMIENTO DE CLAVE' : 'REGISTRO EXITOSO';
    const msjSMS = `=== SISTEMA ALPHA (${tituloSMS}) ===\n\nBienvenido/a ${nombreCompleto}\nCargo: ${rolTexto}\n\nUsuario: ${usuario}\nClave Temporal: ${claveTemporal}\nEnlace: ${urlSistema}\n\nIMPORTANTE: Al ingresar por primera vez, el sistema le pedira cambiar esta clave temporal y volver a iniciar sesion con su nueva clave.\n\nNO COMPARTA SUS CREDENCIALES.`;

    const tituloWA = esReseteo
        ? '🔑 *SISTEMA ALPHA — NUEVA CLAVE TEMPORAL*'
        : '🎉 *SISTEMA ALPHA — REGISTRO EXITOSO*';
    const introWA = esReseteo
        ? `Hola *${nombreCompleto}*, Gerencia ha restablecido su contraseña de acceso:`
        : `¡Bienvenido/a al equipo, *${nombreCompleto}*! Su cuenta oficial ha sido habilitada en el sistema:`;

    const msjWA = `${tituloWA}\n━━━━━━━━━━━━━━━━━━━━\n${introWA}\n\n👔 *Cargo:* ${rolTexto}\n👤 *Usuario:* \`${usuario}\`\n🔑 *Clave Temporal:* \`${claveTemporal}\`\n🌐 *Acceso:* ${urlSistema}\n━━━━━━━━━━━━━━━━━━━━\n🔒 *PASO OBLIGATORIO DE SEGURIDAD:*\nAl ingresar con su clave temporal, el sistema le pedirá crear su propia clave secreta. Una vez guardada, deberá volver a iniciar sesión con su nueva clave para empezar a trabajar.\n\n🚫 _Mensaje automático de Gerencia — No compartir sus credenciales._`;

    await window.enviarComunicacionAlpha({
        canal: canalElegido,
        telefono: telefono.trim(),
        nombreCliente: nombreCompleto,
        mensajeSMS: msjSMS,
        mensajeWA: msjWA,
        copiaGerenteSMS: true,
        etiquetaCopiaGerente: esReseteo ? `[RESET CLAVE ${rolTexto}]` : `[NUEVO ${rolTexto}]`
    });
}

async function notificarMovCajaPersMovil({ cobrador, boveda, naturaleza, metodoPago, monto, saldoAnterior, saldoNuevo, concepto }) {
    const nombreCob = `${cobrador.nombres || ''} ${cobrador.apellidos || ''}`.trim().toUpperCase();
    const usuarioCob = cobrador.usuario || `ID-${cobrador.id}`;
    const esIngreso = naturaleza === 'INGRESO';
    const bovTxt = boveda === 'INTERES' ? 'Interés / Utilidad' : 'Capital Operativo';

    const accionTxt = esIngreso
        ? (boveda === 'INTERES' ? 'REINGRESO DE INTERÉS / UTILIDAD' : 'ENTREGA / FONDEO DE CAJA')
        : (boveda === 'INTERES' ? 'LIQUIDACIÓN DE INTERÉS / UTILIDAD' : 'RETIRO / LIQUIDACIÓN DE CAJA');

    const tipoCorto = esIngreso
        ? (boveda === 'INTERES' ? 'REINGRESO INTERÉS' : 'ENTREGA / FONDEO')
        : (boveda === 'INTERES' ? 'LIQUIDACIÓN INTERÉS' : 'RETIRO / LIQUIDACIÓN');

    const saludoSMS = esIngreso
        ? (boveda === 'INTERES' ? 'Hola, aquí tienes el respaldo de tu reingreso de utilidad.' : 'Hola, aquí tienes el respaldo de tu entrega de caja.')
        : (boveda === 'INTERES' ? 'Hola, aquí tienes el respaldo de tu liquidación de utilidad.' : 'Hola, aquí tienes el respaldo de tu retiro de caja.');

    const signoMonto = esIngreso ? '+' : '-';
    const iconoNuevoSaldo = esIngreso ? '📈' : '📉';

    if (!cobrador.telefono || String(cobrador.telefono).trim() === '' || typeof window.elegirCanalComunicacionAlpha !== 'function') {
        alert(`✅ Movimiento guardado correctamente.\n💰 ${nombreCob} — Nuevo saldo (${bovTxt}): ${fmtMonedaPersMovil(saldoNuevo)}`);
        return;
    }

    const canalElegido = await window.elegirCanalComunicacionAlpha({
        titulo: `Comprobante de Caja — ${nombreCob}`,
        subtitulo: `${accionTxt} • ${fmtMonedaPersMovil(monto)} (${metodoPago})`,
        conImagen: false
    });

    if (canalElegido === 'ninguno') return;

    const fechaHora = fmtFechaPersMovil(new Date(), ' | ');
    const msjSMS = `=== SISTEMA ALPHA ===\n${fechaHora}\n\n🆔 Usuario: ${usuarioCob}\n🏍️ Cobrador: ${nombreCob}\n\n${saludoSMS}\n\n✅ Tipo: ${tipoCorto}\n📦 Bóveda: ${bovTxt}\n💳 Método: ${metodoPago}\n💰 Monto: ${signoMonto}${fmtMonedaPersMovil(monto)}\n📊 Saldo ant.: ${fmtMonedaPersMovil(saldoAnterior)}\n${iconoNuevoSaldo} Nuevo saldo: ${fmtMonedaPersMovil(saldoNuevo)}\n📝 Detalle: ${concepto}\n👑 Autorizado: GERENCIA (Administración)\n\nConserva este msj. ¡Gracias!\n🚫 POR FAVOR, NO RESPONDER A ESTE MENSAJE.`;

    const msjWA = `🏛️ *SISTEMA ALPHA — COMPROBANTE DE CAJA*\n📅 _${fechaHora}_\n━━━━━━━━━━━━━━━━━━━━\n🆔 *Usuario:* \`${usuarioCob}\`\n🏍️ *Cobrador:* ${nombreCob}\n\n${saludoSMS}\n\n✅ *Tipo:* ${accionTxt}\n📦 *Bóveda:* ${bovTxt}\n💳 *Método:* ${metodoPago}\n💰 *Monto:* *${signoMonto}${fmtMonedaPersMovil(monto)}*\n📊 *Saldo Anterior:* ${fmtMonedaPersMovil(saldoAnterior)}\n${iconoNuevoSaldo} *NUEVO SALDO:* *${fmtMonedaPersMovil(saldoNuevo)}*\n📝 *Detalle:* ${concepto}\n👑 *Autorizado por:* GERENCIA (Administración)\n━━━━━━━━━━━━━━━━━━━━\n📌 _Conserve este comprobante como respaldo de su arqueo de caja._\n🙏 ¡Gracias por su gestión!\n\n🚫 _Mensaje automático — Por favor no responder._`;

    try {
        await window.enviarComunicacionAlpha({
            canal: canalElegido,
            telefono: String(cobrador.telefono).trim(),
            nombreCliente: nombreCob,
            mensajeSMS: msjSMS,
            mensajeWA: msjWA,
            copiaGerenteSMS: true,
            etiquetaCopiaGerente: `[CAJA ${naturaleza} - ${nombreCob}]`
        });
    } catch (e) {
        console.error('Error enviando comprobante móvil:', e);
    }
}

// =========================================================================
// 🔄 SINCRONIZACIÓN DE DATOS DESDE SUPABASE
// =========================================================================
async function sincronizarPersonalMovil() {
    const db = getDbPersMovil();
    if (!db) throw new Error('Base de datos no conectada.');

    const [resPers, resCli, resCred] = await Promise.all([
        db.from('personal').select('*').order('id', { ascending: false }),
        db.from('clientes').select('id, nombres, apellidos, cedula, sector, cobrador_id').order('nombres', { ascending: true }),
        db.from('creditos').select('id, cliente_id, estado, cobrador_id, saldo_pendiente, total_pagar').in('estado', ['activo', 'congelado'])
    ]);

    if (resPers.error) throw resPers.error;
    cachePersonalMovil = resPers.data || [];
    cacheClientesPersMovil = resCli.data || [];
    cacheCreditosPersMovil = resCred.data || [];
}

// =========================================================================
// 📱 PANTALLA PRINCIPAL DEL MÓDULO DE PERSONAL MÓVIL
// =========================================================================
window.abrirModuloPersonalMovil = async function(tabInicial = 'cobradores') {
    if (!esGerentePersMovil()) {
        alert('🔒 Acceso restringido: solo Gerencia puede administrar personal y cajas.');
        return;
    }

    tabPersonalActivoMovil = tabInicial || 'cobradores';
    window.scrollTo(0, 0);

    const vInicio = document.getElementById('vista-inicio');
    const vMod = document.getElementById('vista-modulos');
    if (vInicio) vInicio.style.display = 'none';
    if (!vMod) return;
    vMod.style.display = 'block';

    const estiloInp = 'width:100%; padding:10px 12px; border:1px solid #cbd5e1; border-radius:8px; font-size:13px; color:#0f172a; background:#ffffff; box-sizing:border-box; outline:none;';
    const estiloLbl = 'display:block; font-size:11px; font-weight:800; color:#475569; margin-bottom:4px;';

    vMod.innerHTML = `
        <div style="padding: 16px; padding-bottom: 95px; background-color: var(--fondo); min-height: 100vh;">
            <!-- CABECERA -->
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:14px;">
                <button onclick="abrirModulo('inicio')" style="background:#0f172a; color:white; border:none; padding:8px 12px; border-radius:8px; font-size:12px; font-weight:bold; cursor:pointer;">← Inicio</button>
                <button onclick="refrescarModuloPersonalMovil()" style="background:#0284c7; color:white; border:none; padding:8px 12px; border-radius:8px; font-size:12px; font-weight:bold; cursor:pointer;">🔄 Actualizar</button>
            </div>

            <div style="margin-bottom:14px;">
                <h2 style="margin:0; font-size:20px; color:#0f172a; font-weight:900;">🏍️ Personal y Rutas</h2>
                <div style="color:#64748b; font-size:12px; margin-top:2px;">Control de cobradores, fondeo de cajas, traspasos y auditores.</div>
            </div>

            <!-- PESTAÑAS TÁCTILES -->
            <div style="display:grid; grid-template-columns:repeat(3, 1fr); gap:6px; margin-bottom:16px; background:white; padding:6px; border-radius:12px; border:1px solid #e2e8f0;">
                <button id="tab-pers-m-cobradores" onclick="cambiarTabPersonalMovil('cobradores')" style="padding:9px 4px; border:none; border-radius:8px; font-size:11px; font-weight:900; cursor:pointer;">🏍️ Cobradores</button>
                <button id="tab-pers-m-traspasos" onclick="cambiarTabPersonalMovil('traspasos')" style="padding:9px 4px; border:none; border-radius:8px; font-size:11px; font-weight:900; cursor:pointer;">🔁 Traspasos</button>
                <button id="tab-pers-m-supervisores" onclick="cambiarTabPersonalMovil('supervisores')" style="padding:9px 4px; border:none; border-radius:8px; font-size:11px; font-weight:900; cursor:pointer;">👔 Supervisores</button>
            </div>

            <!-- ===================== SECCIÓN 1: COBRADORES ===================== -->
            <div id="sec-pers-m-cobradores">
                <div style="display:flex; gap:8px; margin-bottom:12px;">
                    <button onclick="toggleFormPersonalMovil('cob')" id="btn-abrir-form-cob-m" style="flex:1; padding:12px; background:linear-gradient(135deg, #059669 0%, #047857 100%); color:white; border:none; border-radius:10px; font-weight:900; font-size:13px; cursor:pointer;">
                        ➕ Nuevo Cobrador
                    </button>
                    <button onclick="alternarInactivosPersMovil('cobrador')" id="btn-inact-cob-m" style="padding:12px 14px; background:#475569; color:white; border:none; border-radius:10px; font-weight:800; font-size:12px; cursor:pointer;">
                        🗂️ Inactivos
                    </button>
                </div>

                <!-- FORMULARIO COBRADOR (PLEGABLE) -->
                <div id="card-form-cob-m" style="display:none; background:white; border:1.5px solid #059669; border-radius:14px; padding:15px; margin-bottom:16px; box-shadow:0 4px 12px rgba(5,150,105,0.1);">
                    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
                        <h3 id="m-cob-form-titulo" style="margin:0; font-size:15px; color:#059669; font-weight:900;">➕ Registrar Nuevo Cobrador</h3>
                        <button onclick="cerrarFormPersonalMovil('cob')" style="background:#f1f5f9; border:none; border-radius:50%; width:28px; height:28px; font-weight:900; color:#475569; cursor:pointer;">✕</button>
                    </div>
                    <input type="hidden" id="m-cob-edit-id" value="">

                    <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-bottom:10px;">
                        <div>
                            <label style="${estiloLbl}">Nombres *</label>
                            <input type="text" id="m-cob-nombres" placeholder="Ej: LUIS" oninput="this.value=this.value.toUpperCase(); autoUsuarioPersMovil('cob');" style="${estiloInp}">
                        </div>
                        <div>
                            <label style="${estiloLbl}">Apellidos *</label>
                            <input type="text" id="m-cob-apellidos" placeholder="Ej: GARCIA" oninput="this.value=this.value.toUpperCase(); autoUsuarioPersMovil('cob');" style="${estiloInp}">
                        </div>
                    </div>

                    <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-bottom:10px;">
                        <div>
                            <label style="${estiloLbl}">Cédula *</label>
                            <input type="tel" id="m-cob-cedula" maxlength="13" placeholder="120XXXXXXX" oninput="this.value=this.value.replace(/[^0-9]/g,'')" style="${estiloInp}">
                        </div>
                        <div>
                            <label style="${estiloLbl}">WhatsApp / SMS *</label>
                            <input type="tel" id="m-cob-telefono" maxlength="10" placeholder="09XXXXXXXX" oninput="this.value=this.value.replace(/[^0-9]/g,'')" style="${estiloInp}">
                        </div>
                    </div>

                    <div style="margin-bottom:10px;">
                        <label style="${estiloLbl}">👔 Supervisor Asignado</label>
                        <select id="m-cob-supervisor-id" style="${estiloInp} background:#f8fafc;">
                            <option value="">-- Directo a Gerencia --</option>
                        </select>
                    </div>

                    <div style="margin-bottom:10px;">
                        <label style="${estiloLbl}">Usuario de Acceso *</label>
                        <input type="text" id="m-cob-usuario" placeholder="Ej: luis.garcia" oninput="limpiarUsuarioInputPersMovil(this)" style="${estiloInp} font-weight:800;">
                    </div>

                    <div id="m-cob-caja-clave" style="margin-bottom:14px;">
                        <label style="${estiloLbl}">🔑 Clave Temporal (Primer Ingreso) *</label>
                        <div style="display:flex; gap:8px;">
                            <input type="text" id="m-cob-clave" style="${estiloInp} border:2px solid #059669; background:#ecfdf5; color:#047857; font-weight:900;">
                            <button type="button" onclick="regenerarClavePersMovil('m-cob-clave')" style="padding:10px 14px; background:#e2e8f0; border:1px solid #cbd5e1; border-radius:8px; font-weight:bold; cursor:pointer;">🎲</button>
                        </div>
                    </div>

                    <div style="display:flex; gap:8px;">
                        <button onclick="guardarPersonalMovil('cobrador')" id="m-cob-btn-guardar" style="flex:1; padding:12px; background:#059669; color:white; border:none; border-radius:10px; font-weight:900; font-size:13px; cursor:pointer;">💾 Guardar y Enviar Acceso</button>
                        <button onclick="cerrarFormPersonalMovil('cob')" style="padding:12px 14px; background:#64748b; color:white; border:none; border-radius:10px; font-weight:bold; font-size:12px; cursor:pointer;">Cancelar</button>
                    </div>
                </div>

                <!-- RESUMEN Y LISTA COBRADORES -->
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
                    <span id="m-cob-lista-titulo" style="font-size:12px; font-weight:900; color:#475569; text-transform:uppercase;">📋 Cobradores Activos</span>
                    <span id="m-cob-contador" style="background:#dcfce7; color:#15803d; padding:3px 10px; border-radius:12px; font-size:11px; font-weight:900;">0</span>
                </div>
                <div id="m-cob-lista-contenedor">
                    <div style="text-align:center; padding:25px; color:#94a3b8; font-size:13px;">⏳ Cargando cobradores...</div>
                </div>
            </div>

            <!-- ===================== SECCIÓN 2: TRASPASOS ===================== -->
            <div id="sec-pers-m-traspasos" style="display:none;">
                <div style="background:white; border:1px solid #cbd5e1; border-top:4px solid #f59e0b; border-radius:14px; padding:15px; margin-bottom:16px;">
                    <h3 style="margin:0 0 6px 0; font-size:15px; color:#0f172a; font-weight:900;">🔁 Asignar o Traspasar Cartera</h3>
                    <p style="margin:0 0 14px 0; font-size:11px; color:#64748b;">Ceda clientes puntuales a un cobrador, recupérelos a Gerencia o transfiera una ruta completa.</p>

                    <div style="margin-bottom:10px;">
                        <label style="${estiloLbl}">1. Cartera de Origen *</label>
                        <select id="m-trasp-origen" onchange="actualizarClientesOrigenTraspMovil()" style="${estiloInp} background:#f8fafc; font-weight:800;">
                            <option value="GERENTE">👑 Cartera Privada (Gerente)</option>
                        </select>
                    </div>
                    <div style="margin-bottom:10px;">
                        <label style="${estiloLbl}">2. Cliente o Ruta a Traspasar *</label>
                        <select id="m-trasp-cliente" style="${estiloInp} font-weight:700;">
                            <option value="">-- Seleccione --</option>
                        </select>
                    </div>
                    <div style="margin-bottom:10px;">
                        <label style="${estiloLbl}">3. Cartera de Destino *</label>
                        <select id="m-trasp-destino" style="${estiloInp} background:#f0fdf4; font-weight:800;">
                            <option value="">-- Seleccione destino --</option>
                        </select>
                    </div>
                    <div style="margin-bottom:14px;">
                        <label style="${estiloLbl}">Motivo / Observación</label>
                        <input type="text" id="m-trasp-motivo" placeholder="Ej: Asignación inicial / Vacaciones" style="${estiloInp}">
                    </div>
                    <button onclick="ejecutarTraspasoCarteraMovil()" style="width:100%; padding:13px; background:#d97706; color:white; border:none; border-radius:10px; font-weight:900; font-size:13px; cursor:pointer;">
                        🔁 EJECUTAR TRASPASO OFICIAL
                    </button>
                </div>

                <div style="background:white; border:1px solid #e2e8f0; border-radius:14px; padding:14px;">
                    <div style="font-size:12px; font-weight:900; color:#475569; text-transform:uppercase; margin-bottom:10px;">📜 Últimos Traspasos</div>
                    <div id="m-trasp-historial" style="display:flex; flex-direction:column; gap:8px;">
                        <div style="color:#94a3b8; font-size:12px; text-align:center;">Cargando...</div>
                    </div>
                </div>
            </div>

            <!-- ===================== SECCIÓN 3: SUPERVISORES ===================== -->
            <div id="sec-pers-m-supervisores" style="display:none;">
                <div style="display:flex; gap:8px; margin-bottom:12px;">
                    <button onclick="toggleFormPersonalMovil('sup')" id="btn-abrir-form-sup-m" style="flex:1; padding:12px; background:linear-gradient(135deg, #0284c7 0%, #0369a1 100%); color:white; border:none; border-radius:10px; font-weight:900; font-size:13px; cursor:pointer;">
                        ➕ Nuevo Supervisor
                    </button>
                    <button onclick="alternarInactivosPersMovil('supervisor')" id="btn-inact-sup-m" style="padding:12px 14px; background:#475569; color:white; border:none; border-radius:10px; font-weight:800; font-size:12px; cursor:pointer;">
                        🗂️ Inactivos
                    </button>
                </div>

                <!-- FORMULARIO SUPERVISOR (PLEGABLE) -->
                <div id="card-form-sup-m" style="display:none; background:white; border:1.5px solid #0284c7; border-radius:14px; padding:15px; margin-bottom:16px;">
                    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
                        <h3 id="m-sup-form-titulo" style="margin:0; font-size:15px; color:#0284c7; font-weight:900;">➕ Registrar Nuevo Supervisor</h3>
                        <button onclick="cerrarFormPersonalMovil('sup')" style="background:#f1f5f9; border:none; border-radius:50%; width:28px; height:28px; font-weight:900; color:#475569; cursor:pointer;">✕</button>
                    </div>
                    <input type="hidden" id="m-sup-edit-id" value="">

                    <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-bottom:10px;">
                        <div>
                            <label style="${estiloLbl}">Nombres *</label>
                            <input type="text" id="m-sup-nombres" placeholder="Ej: CARLOS" oninput="this.value=this.value.toUpperCase(); autoUsuarioPersMovil('sup');" style="${estiloInp}">
                        </div>
                        <div>
                            <label style="${estiloLbl}">Apellidos *</label>
                            <input type="text" id="m-sup-apellidos" placeholder="Ej: MENDOZA" oninput="this.value=this.value.toUpperCase(); autoUsuarioPersMovil('sup');" style="${estiloInp}">
                        </div>
                    </div>

                    <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-bottom:10px;">
                        <div>
                            <label style="${estiloLbl}">Cédula *</label>
                            <input type="tel" id="m-sup-cedula" maxlength="13" placeholder="120XXXXXXX" oninput="this.value=this.value.replace(/[^0-9]/g,'')" style="${estiloInp}">
                        </div>
                        <div>
                            <label style="${estiloLbl}">WhatsApp / SMS *</label>
                            <input type="tel" id="m-sup-telefono" maxlength="10" placeholder="09XXXXXXXX" oninput="this.value=this.value.replace(/[^0-9]/g,'')" style="${estiloInp}">
                        </div>
                    </div>

                    <div style="margin-bottom:10px;">
                        <label style="${estiloLbl}">Usuario de Acceso *</label>
                        <input type="text" id="m-sup-usuario" placeholder="Ej: carlos.mendoza" oninput="limpiarUsuarioInputPersMovil(this)" style="${estiloInp} font-weight:800;">
                    </div>

                    <div id="m-sup-caja-clave" style="margin-bottom:14px;">
                        <label style="${estiloLbl}">🔑 Clave Temporal *</label>
                        <div style="display:flex; gap:8px;">
                            <input type="text" id="m-sup-clave" style="${estiloInp} border:2px solid #0284c7; background:#f0f9ff; color:#0369a1; font-weight:900;">
                            <button type="button" onclick="regenerarClavePersMovil('m-sup-clave')" style="padding:10px 14px; background:#e2e8f0; border:1px solid #cbd5e1; border-radius:8px; font-weight:bold; cursor:pointer;">🎲</button>
                        </div>
                    </div>

                    <div style="display:flex; gap:8px;">
                        <button onclick="guardarPersonalMovil('supervisor')" id="m-sup-btn-guardar" style="flex:1; padding:12px; background:#0284c7; color:white; border:none; border-radius:10px; font-weight:900; font-size:13px; cursor:pointer;">💾 Guardar y Enviar Acceso</button>
                        <button onclick="cerrarFormPersonalMovil('sup')" style="padding:12px 14px; background:#64748b; color:white; border:none; border-radius:10px; font-weight:bold; font-size:12px; cursor:pointer;">Cancelar</button>
                    </div>
                </div>

                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
                    <span id="m-sup-lista-titulo" style="font-size:12px; font-weight:900; color:#475569; text-transform:uppercase;">📋 Supervisores Activos</span>
                    <span id="m-sup-contador" style="background:#e0f2fe; color:#0369a1; padding:3px 10px; border-radius:12px; font-size:11px; font-weight:900;">0</span>
                </div>
                <div id="m-sup-lista-contenedor">
                    <div style="text-align:center; padding:25px; color:#94a3b8; font-size:13px;">⏳ Cargando supervisores...</div>
                </div>
            </div>
        </div>
    `;

    window.regenerarClavePersMovil('m-cob-clave');
    window.regenerarClavePersMovil('m-sup-clave');
    window.cambiarTabPersonalMovil(tabPersonalActivoMovil);
    await window.refrescarModuloPersonalMovil();
};

window.cambiarTabPersonalMovil = function(tab) {
    tabPersonalActivoMovil = tab;
    ['cobradores', 'traspasos', 'supervisores'].forEach(t => {
        const sec = document.getElementById(`sec-pers-m-${t}`);
        const btn = document.getElementById(`tab-pers-m-${t}`);
        const act = t === tab;
        if (sec) sec.style.display = act ? 'block' : 'none';
        if (btn) {
            btn.style.background = act ? '#0f172a' : 'transparent';
            btn.style.color = act ? '#ffffff' : '#475569';
        }
    });
    if (tab === 'traspasos') cargarBitacoraTraspasosMovil();
};

window.refrescarModuloPersonalMovil = async function() {
    try {
        await sincronizarPersonalMovil();
        poblarSelectSupParaCobMovil();
        renderListaCobradoresMovil();
        renderListaSupervisoresMovil();
        poblarSelectoresTraspMovil();
        if (tabPersonalActivoMovil === 'traspasos') await cargarBitacoraTraspasosMovil();
    } catch (e) {
        alert('❌ Error cargando personal: ' + e.message);
    }
};

window.toggleFormPersonalMovil = function(p) {
    const card = document.getElementById(`card-form-${p}-m`);
    if (!card) return;
    if (card.style.display === 'block') {
        window.cerrarFormPersonalMovil(p);
    } else {
        limpiarFormPersMovil(p === 'sup' ? 'supervisor' : 'cobrador');
        card.style.display = 'block';
        card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
};

window.cerrarFormPersonalMovil = function(p) {
    const card = document.getElementById(`card-form-${p}-m`);
    if (card) card.style.display = 'none';
    limpiarFormPersMovil(p === 'sup' ? 'supervisor' : 'cobrador');
};

function poblarSelectSupParaCobMovil() {
    const sel = document.getElementById('m-cob-supervisor-id');
    if (!sel) return;
    const val = sel.value;
    const sups = cachePersonalMovil.filter(p => p.rol === 'supervisor' && p.estado === 'activo');
    sel.innerHTML = '<option value="">-- Directo a Gerencia --</option>';
    sups.forEach(s => {
        sel.insertAdjacentHTML('beforeend', `<option value="${s.id}">👔 ${escHtmlPersMovil(s.nombres)} ${escHtmlPersMovil(s.apellidos)}</option>`);
    });
    if (val) sel.value = val;
}

// =========================================================================
// 🏍️ RENDERIZADO DE TARJETAS DE COBRADORES Y SUPERVISORES
// =========================================================================
function renderListaCobradoresMovil() {
    const cont = document.getElementById('m-cob-lista-contenedor');
    const lblCont = document.getElementById('m-cob-contador');
    const lblTit = document.getElementById('m-cob-lista-titulo');
    const btnIn = document.getElementById('btn-inact-cob-m');
    if (!cont) return;

    const estadoBusc = mostrarInactivosCobMovil ? 'inactivo' : 'activo';
    if (lblTit) lblTit.innerText = mostrarInactivosCobMovil ? '🗂️ Cobradores Inactivos' : '📋 Cobradores Activos';
    if (btnIn) btnIn.innerText = mostrarInactivosCobMovil ? '🏍️ Activos' : '🗂️ Inactivos';

    const lista = cachePersonalMovil.filter(p => p.rol === 'cobrador' && p.estado === estadoBusc);
    if (lblCont) lblCont.innerText = `${lista.length}`;

    if (lista.length === 0) {
        cont.innerHTML = `<div style="text-align:center; padding:25px; background:white; border:1px dashed #cbd5e1; border-radius:12px; color:#94a3b8; font-size:13px;">No hay cobradores ${estadoBusc}s.</div>`;
        return;
    }

    cont.innerHTML = lista.map(cob => {
        const sup = cachePersonalMovil.find(s => s.id == cob.supervisor_id);
        const nombreSup = sup ? `${sup.nombres} ${sup.apellidos}` : 'Gerencia';
        const clientesRuta = cacheClientesPersMovil.filter(c => c.cobrador_id == cob.id);
        const creditosRuta = cacheCreditosPersMovil.filter(cr => cr.cobrador_id == cob.id);

        const badgeClave = cob.debe_cambiar_clave
            ? `<span style="background:#fef3c7; color:#b45309; padding:2px 7px; border-radius:10px; font-size:10px; font-weight:800;">🔒 Temp: ${escHtmlPersMovil(cob.clave)}</span>`
            : `<span style="background:#dcfce7; color:#15803d; padding:2px 7px; border-radius:10px; font-size:10px; font-weight:800;">✅ Clave Propia</span>`;

        const botones = cob.estado === 'activo'
            ? `
                <button onclick="abrirModalCajaCobradorMovil(${cob.id})" style="grid-column:span 2; padding:10px; background:#0f172a; color:#4ade80; border:none; border-radius:8px; font-size:12px; font-weight:900; cursor:pointer;">💰 CAJA / FONDEAR / LIQUIDAR</button>
                <button onclick="verRutaCobradorMovil(${cob.id})" style="padding:8px; background:#ecfdf5; color:#047857; border:1px solid #a7f3d0; border-radius:8px; font-size:11px; font-weight:800; cursor:pointer;">👁️ Ver Ruta</button>
                <button onclick="editarPersonalMovil(${cob.id}, 'cobrador')" style="padding:8px; background:#e0f2fe; color:#0369a1; border:1px solid #bae6fd; border-radius:8px; font-size:11px; font-weight:800; cursor:pointer;">✏️ Editar</button>
                <button onclick="resetClavePersonalMovil(${cob.id})" style="padding:8px; background:#fef3c7; color:#b45309; border:1px solid #fde68a; border-radius:8px; font-size:11px; font-weight:800; cursor:pointer;">🔑 Reset Clave</button>
                <button onclick="cambiarEstadoPersonalMovil(${cob.id}, 'inactivo', 'cobrador')" style="padding:8px; background:#fee2e2; color:#b91c1c; border:1px solid #fecaca; border-radius:8px; font-size:11px; font-weight:800; cursor:pointer;">🚫 Dar Baja</button>
              `
            : `
                <button onclick="abrirModalCajaCobradorMovil(${cob.id})" style="padding:10px; background:#0f172a; color:#fbbf24; border:none; border-radius:8px; font-size:11px; font-weight:900; cursor:pointer;">💰 Liquidar Caja</button>
                <button onclick="cambiarEstadoPersonalMovil(${cob.id}, 'activo', 'cobrador')" style="padding:10px; background:#10b981; color:white; border:none; border-radius:8px; font-size:11px; font-weight:900; cursor:pointer;">♻️ Reactivar</button>
              `;

        return `
            <div style="background:white; border:1px solid #e2e8f0; border-left:5px solid ${cob.estado === 'activo' ? '#059669' : '#94a3b8'}; border-radius:14px; padding:14px; margin-bottom:12px; box-shadow:0 2px 6px rgba(15,23,42,0.04);">
                <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:6px; margin-bottom:6px;">
                    <div>
                        <div style="font-size:15px; font-weight:900; color:#0f172a;">🏍️ ${escHtmlPersMovil(cob.nombres)} ${escHtmlPersMovil(cob.apellidos)}</div>
                        <div style="font-size:11px; color:#64748b; margin-top:2px;">👤 <b style="color:#059669;">${escHtmlPersMovil(cob.usuario)}</b> • 📱 ${escHtmlPersMovil(cob.telefono || 'S/N')}</div>
                        <div style="font-size:10px; color:#64748b;">🪪 ${escHtmlPersMovil(cob.cedula)} • 👔 ${escHtmlPersMovil(nombreSup)}</div>
                    </div>
                    <div style="flex-shrink:0;">${badgeClave}</div>
                </div>

                <!-- SALDOS EN VIVO -->
                <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px; margin:10px 0;">
                    <div style="background:#0f172a; padding:10px; border-radius:10px; border-left:3px solid #10b981;">
                        <div style="font-size:9px; color:#94a3b8; font-weight:800; text-transform:uppercase;">💵 Caja Disponible</div>
                        <div style="font-size:16px; font-weight:900; color:#4ade80; margin-top:2px;">${fmtMonedaPersMovil(cob.saldo_caja)}</div>
                    </div>
                    <div style="background:#0f172a; padding:10px; border-radius:10px; border-left:3px solid #f59e0b;">
                        <div style="font-size:9px; color:#94a3b8; font-weight:800; text-transform:uppercase;">📈 Interés Ruta</div>
                        <div style="font-size:16px; font-weight:900; color:#fbbf24; margin-top:2px;">${fmtMonedaPersMovil(cob.saldo_interes)}</div>
                    </div>
                </div>

                <div style="display:flex; gap:6px; flex-wrap:wrap; margin-bottom:10px; font-size:11px;">
                    <span style="background:#eff6ff; color:#1d4ed8; padding:3px 8px; border-radius:6px; font-weight:800;">👥 ${clientesRuta.length} Clientes</span>
                    <span style="background:#fef2f2; color:#b91c1c; padding:3px 8px; border-radius:6px; font-weight:800;">💳 ${creditosRuta.length} Créd. Activos</span>
                </div>

                <div id="m-detalle-ruta-cob-${cob.id}" style="display:none; background:#f8fafc; border:1px dashed #94a3b8; border-radius:8px; padding:10px; margin-bottom:10px; font-size:11px;"></div>

                <div style="display:grid; grid-template-columns:1fr 1fr; gap:6px;">
                    ${botones}
                </div>
            </div>
        `;
    }).join('');
}

window.verRutaCobradorMovil = function(cobradorId) {
    const caja = document.getElementById(`m-detalle-ruta-cob-${cobradorId}`);
    if (!caja) return;
    if (caja.style.display === 'block') { caja.style.display = 'none'; return; }

    const cliRuta = cacheClientesPersMovil.filter(c => c.cobrador_id == cobradorId);
    if (cliRuta.length === 0) {
        caja.innerHTML = '<span style="color:#64748b;">Sin clientes asignados en esta ruta aún.</span>';
    } else {
        caja.innerHTML = `<div style="font-weight:900; color:#0f172a; margin-bottom:6px;">Clientes en ruta (${cliRuta.length}):</div>` +
            cliRuta.map(c => {
                const nCred = cacheCreditosPersMovil.filter(cr => cr.cliente_id == c.id).length;
                return `<div style="display:flex; justify-content:space-between; padding:4px 0; border-bottom:1px solid #e2e8f0; gap:6px;">
                    <span>👤 ${escHtmlPersMovil(c.nombres)} ${escHtmlPersMovil(c.apellidos)}</span>
                    <span style="color:#dc2626; font-weight:800; white-space:nowrap;">${nCred} créd.</span>
                </div>`;
            }).join('');
    }
    caja.style.display = 'block';
};

function renderListaSupervisoresMovil() {
    const cont = document.getElementById('m-sup-lista-contenedor');
    const lblCont = document.getElementById('m-sup-contador');
    const lblTit = document.getElementById('m-sup-lista-titulo');
    const btnIn = document.getElementById('btn-inact-sup-m');
    if (!cont) return;

    const estadoBusc = mostrarInactivosSupMovil ? 'inactivo' : 'activo';
    if (lblTit) lblTit.innerText = mostrarInactivosSupMovil ? '🗂️ Supervisores Inactivos' : '📋 Supervisores Activos';
    if (btnIn) btnIn.innerText = mostrarInactivosSupMovil ? '👔 Activos' : '🗂️ Inactivos';

    const lista = cachePersonalMovil.filter(p => p.rol === 'supervisor' && p.estado === estadoBusc);
    if (lblCont) lblCont.innerText = `${lista.length}`;

    if (lista.length === 0) {
        cont.innerHTML = `<div style="text-align:center; padding:25px; background:white; border:1px dashed #cbd5e1; border-radius:12px; color:#94a3b8; font-size:13px;">No hay supervisores ${estadoBusc}s.</div>`;
        return;
    }

    cont.innerHTML = lista.map(sup => {
        const cobs = cachePersonalMovil.filter(c => c.rol === 'cobrador' && c.estado === 'activo' && c.supervisor_id == sup.id);
        const nombresCobs = cobs.length > 0 ? cobs.map(c => `${c.nombres} ${c.apellidos}`).join(', ') : 'Sin cobradores asignados';
        const badgeClave = sup.debe_cambiar_clave
            ? `<span style="background:#fef3c7; color:#b45309; padding:2px 7px; border-radius:10px; font-size:10px; font-weight:800;">🔒 Temp: ${escHtmlPersMovil(sup.clave)}</span>`
            : `<span style="background:#dcfce7; color:#15803d; padding:2px 7px; border-radius:10px; font-size:10px; font-weight:800;">✅ Clave Propia</span>`;

        const botones = sup.estado === 'activo'
            ? `
                <button onclick="editarPersonalMovil(${sup.id}, 'supervisor')" style="padding:8px; background:#e0f2fe; color:#0369a1; border:1px solid #bae6fd; border-radius:8px; font-size:11px; font-weight:800; cursor:pointer;">✏️ Editar</button>
                <button onclick="resetClavePersonalMovil(${sup.id})" style="padding:8px; background:#fef3c7; color:#b45309; border:1px solid #fde68a; border-radius:8px; font-size:11px; font-weight:800; cursor:pointer;">🔑 Reset</button>
                <button onclick="cambiarEstadoPersonalMovil(${sup.id}, 'inactivo', 'supervisor')" style="padding:8px; background:#fee2e2; color:#b91c1c; border:1px solid #fecaca; border-radius:8px; font-size:11px; font-weight:800; cursor:pointer;">🚫 Baja</button>
              `
            : `<button onclick="cambiarEstadoPersonalMovil(${sup.id}, 'activo', 'supervisor')" style="grid-column:span 3; padding:10px; background:#10b981; color:white; border:none; border-radius:8px; font-size:12px; font-weight:900; cursor:pointer;">♻️ Reactivar Supervisor</button>`;

        return `
            <div style="background:white; border:1px solid #e2e8f0; border-left:5px solid ${sup.estado === 'activo' ? '#0284c7' : '#94a3b8'}; border-radius:14px; padding:14px; margin-bottom:12px;">
                <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:6px; margin-bottom:8px;">
                    <div>
                        <div style="font-size:15px; font-weight:900; color:#0f172a;">👔 ${escHtmlPersMovil(sup.nombres)} ${escHtmlPersMovil(sup.apellidos)}</div>
                        <div style="font-size:11px; color:#64748b; margin-top:2px;">👤 <b style="color:#0284c7;">${escHtmlPersMovil(sup.usuario)}</b> • 📱 ${escHtmlPersMovil(sup.telefono || 'S/N')}</div>
                    </div>
                    <div>${badgeClave}</div>
                </div>
                <div style="background:#f8fafc; border:1px dashed #cbd5e1; border-radius:8px; padding:8px; font-size:11px; color:#334155; margin-bottom:10px;">
                    🏍️ <b>A cargo (${cobs.length}):</b> ${escHtmlPersMovil(nombresCobs)}
                </div>
                <div style="display:grid; grid-template-columns:repeat(3, 1fr); gap:6px;">
                    ${botones}
                </div>
            </div>
        `;
    }).join('');
}

// =========================================================================
// 💾 CRUD PERSONAL (CREAR, EDITAR, RESET CLAVE, BAJA / REACTIVAR)
// =========================================================================
function limpiarFormPersMovil(rol) {
    const p = rol === 'supervisor' ? 'sup' : 'cob';
    const setV = (id, v) => { const el = document.getElementById(id); if (el) el.value = v; };
    setV(`m-${p}-edit-id`, '');
    setV(`m-${p}-nombres`, '');
    setV(`m-${p}-apellidos`, '');
    setV(`m-${p}-cedula`, '');
    setV(`m-${p}-telefono`, '');
    const inpUser = document.getElementById(`m-${p}-usuario`);
    if (inpUser) { inpUser.value = ''; inpUser.dataset.manual = ''; }
    if (rol === 'cobrador') setV('m-cob-supervisor-id', '');

    const cajaCl = document.getElementById(`m-${p}-caja-clave`);
    if (cajaCl) cajaCl.style.display = 'block';
    window.regenerarClavePersMovil(`m-${p}-clave`);
    const tit = document.getElementById(`m-${p}-form-titulo`);
    if (tit) tit.innerText = rol === 'supervisor' ? '➕ Registrar Nuevo Supervisor' : '➕ Registrar Nuevo Cobrador';
    const btn = document.getElementById(`m-${p}-btn-guardar`);
    if (btn) btn.innerText = '💾 Guardar y Enviar Acceso';
}

window.editarPersonalMovil = function(id, rol) {
    const persona = cachePersonalMovil.find(x => x.id == id);
    if (!persona) return;
    const p = rol === 'supervisor' ? 'sup' : 'cob';
    const card = document.getElementById(`card-form-${p}-m`);
    if (card) card.style.display = 'block';

    document.getElementById(`m-${p}-edit-id`).value = persona.id;
    document.getElementById(`m-${p}-nombres`).value = persona.nombres || '';
    document.getElementById(`m-${p}-apellidos`).value = persona.apellidos || '';
    document.getElementById(`m-${p}-cedula`).value = persona.cedula || '';
    document.getElementById(`m-${p}-telefono`).value = persona.telefono || '';

    const inpUser = document.getElementById(`m-${p}-usuario`);
    inpUser.value = persona.usuario || '';
    inpUser.dataset.manual = '1';

    if (rol === 'cobrador') document.getElementById('m-cob-supervisor-id').value = persona.supervisor_id || '';
    document.getElementById(`m-${p}-caja-clave`).style.display = 'none';
    document.getElementById(`m-${p}-form-titulo`).innerText = `✏️ Editando: ${persona.nombres} ${persona.apellidos}`;
    document.getElementById(`m-${p}-btn-guardar`).innerText = '💾 Guardar Cambios';

    if (card) card.scrollIntoView({ behavior: 'smooth', block: 'start' });
};

window.guardarPersonalMovil = async function(rol) {
    if (!esGerentePersMovil()) return;
    const p = rol === 'supervisor' ? 'sup' : 'cob';
    const editId = document.getElementById(`m-${p}-edit-id`).value.trim();
    const nombres = document.getElementById(`m-${p}-nombres`).value.trim().toUpperCase();
    const apellidos = document.getElementById(`m-${p}-apellidos`).value.trim().toUpperCase();
    const cedula = document.getElementById(`m-${p}-cedula`).value.trim();
    const telefono = document.getElementById(`m-${p}-telefono`).value.trim();
    const usuario = document.getElementById(`m-${p}-usuario`).value.trim().toLowerCase();
    const clave = document.getElementById(`m-${p}-clave`).value.trim();
    const supervisorId = rol === 'cobrador' ? (document.getElementById('m-cob-supervisor-id').value || null) : null;

    if (!nombres || !apellidos || !cedula || !usuario) {
        alert('⚠️ Complete Nombres, Apellidos, Cédula y Usuario.');
        return;
    }
    if (!editId && clave.length < 4) {
        alert('⚠️ La clave temporal debe tener al menos 4 caracteres.');
        return;
    }

    const db = getDbPersMovil();
    try {
        if (editId) {
            const payload = { nombres, apellidos, cedula, telefono, usuario };
            if (rol === 'cobrador') payload.supervisor_id = supervisorId ? parseInt(supervisorId, 10) : null;
            const { error } = await db.from('personal').update(payload).eq('id', parseInt(editId, 10));
            if (error) {
                if (error.code === '23505') throw new Error('Ya existe otro usuario con esa Cédula o ese Usuario.');
                throw error;
            }
            alert('✅ Datos actualizados correctamente.');
            window.cerrarFormPersonalMovil(p);
        } else {
            const { error } = await db.from('personal').insert([{
                nombres, apellidos, cedula, telefono, usuario, clave,
                debe_cambiar_clave: true, rol,
                supervisor_id: supervisorId ? parseInt(supervisorId, 10) : null,
                estado: 'activo'
            }]);
            if (error) {
                if (error.code === '23505') throw new Error('Ya existe un registro con esa Cédula o ese Usuario.');
                throw error;
            }
            window.cerrarFormPersonalMovil(p);
            await notificarCredencialesPersMovil({ rol, nombres, apellidos, telefono, usuario, claveTemporal: clave, esReseteo: false });
        }
        await window.refrescarModuloPersonalMovil();
    } catch (e) {
        alert('❌ Error al guardar: ' + e.message);
    }
};

window.resetClavePersonalMovil = async function(id) {
    const persona = cachePersonalMovil.find(x => x.id == id);
    if (!persona) return;
    const nuevaClave = prompt(
        `🔑 RESTABLECER CLAVE TEMPORAL\n\nUsuario: ${persona.nombres} ${persona.apellidos} (${persona.usuario})\n\nConfirme o escriba la nueva clave temporal:`,
        generarClaveTempPersMovil()
    );
    if (!nuevaClave || nuevaClave.trim().length < 4) return;

    try {
        const db = getDbPersMovil();
        const { error } = await db.from('personal').update({ clave: nuevaClave.trim(), debe_cambiar_clave: true }).eq('id', persona.id);
        if (error) throw error;
        await notificarCredencialesPersMovil({
            rol: persona.rol, nombres: persona.nombres, apellidos: persona.apellidos,
            telefono: persona.telefono, usuario: persona.usuario, claveTemporal: nuevaClave.trim(), esReseteo: true
        });
        await window.refrescarModuloPersonalMovil();
    } catch (e) {
        alert('❌ Error al restablecer clave: ' + e.message);
    }
};

window.cambiarEstadoPersonalMovil = async function(id, nuevoEstado, rol) {
    const persona = cachePersonalMovil.find(x => x.id == id);
    if (!persona) return;

    if (nuevoEstado === 'inactivo' && rol === 'cobrador') {
        const activos = cacheCreditosPersMovil.filter(cr => cr.cobrador_id == id).length;
        const sCaja = redondearMonedaPersMovil(persona.saldo_caja);
        const sInt = redondearMonedaPersMovil(persona.saldo_interes);
        let extra = '';
        if (activos > 0) extra += `\n\n⚠️ Tiene ${activos} crédito(s) activo(s). Recuerde traspasar su ruta.`;
        if (sCaja > 0 || sInt > 0) extra += `\n\n💰 Saldo pendiente en caja: Capital ${fmtMonedaPersMovil(sCaja)} | Interés ${fmtMonedaPersMovil(sInt)}.`;
        if (!confirm(`¿Dar de baja a ${persona.nombres} ${persona.apellidos}? Ya no podrá ingresar.${extra}`)) return;
    } else if (nuevoEstado === 'inactivo') {
        if (!confirm(`¿Dar de baja al supervisor ${persona.nombres} ${persona.apellidos}?`)) return;
    }

    try {
        const db = getDbPersMovil();
        if (nuevoEstado === 'inactivo' && rol === 'supervisor') {
            await db.from('personal').update({ supervisor_id: null }).eq('supervisor_id', id);
        }
        const { error } = await db.from('personal').update({ estado: nuevoEstado }).eq('id', id);
        if (error) throw error;
        await window.refrescarModuloPersonalMovil();
    } catch (e) {
        alert('❌ Error cambiando estado: ' + e.message);
    }
};

window.alternarInactivosPersMovil = function(rol) {
    if (rol === 'supervisor') {
        mostrarInactivosSupMovil = !mostrarInactivosSupMovil;
        renderListaSupervisoresMovil();
    } else {
        mostrarInactivosCobMovil = !mostrarInactivosCobMovil;
        renderListaCobradoresMovil();
    }
};

// =========================================================================
// 🔁 TRASPASO DE CARTERA EN MÓVIL
// =========================================================================
function poblarSelectoresTraspMovil() {
    const selOr = document.getElementById('m-trasp-origen');
    const selDe = document.getElementById('m-trasp-destino');
    if (!selOr || !selDe) return;

    const todosCob = cachePersonalMovil.filter(p => p.rol === 'cobrador');
    const activosCob = todosCob.filter(p => p.estado === 'activo');

    selOr.innerHTML = '<option value="GERENTE">👑 Cartera Privada (Gerente)</option>';
    todosCob.forEach(c => {
        selOr.insertAdjacentHTML('beforeend', `<option value="${c.id}">🏍️ ${escHtmlPersMovil(c.nombres)} ${escHtmlPersMovil(c.apellidos)}${c.estado === 'inactivo' ? ' [INACTIVO]' : ''}</option>`);
    });

    selDe.innerHTML = '<option value="">-- Seleccione destino --</option><option value="GERENTE">👑 Devolver a Gerencia</option>';
    activosCob.forEach(c => {
        selDe.insertAdjacentHTML('beforeend', `<option value="${c.id}">🏍️ ${escHtmlPersMovil(c.nombres)} ${escHtmlPersMovil(c.apellidos)}</option>`);
    });

    window.actualizarClientesOrigenTraspMovil();
}

window.actualizarClientesOrigenTraspMovil = function() {
    const origen = document.getElementById('m-trasp-origen')?.value;
    const selCli = document.getElementById('m-trasp-cliente');
    if (!selCli) return;

    const filtrados = origen === 'GERENTE'
        ? cacheClientesPersMovil.filter(c => !c.cobrador_id)
        : cacheClientesPersMovil.filter(c => c.cobrador_id == origen);

    selCli.innerHTML = '<option value="">-- Seleccione cliente --</option>';
    if (origen !== 'GERENTE' && filtrados.length > 0) {
        selCli.insertAdjacentHTML('beforeend', `<option value="TODOS">📦 TODA LA RUTA COMPLETA (${filtrados.length} clientes)</option>`);
    }
    filtrados.forEach(cli => {
        const nCr = cacheCreditosPersMovil.filter(cr => cr.cliente_id == cli.id).length;
        selCli.insertAdjacentHTML('beforeend', `<option value="${cli.id}">👤 ${escHtmlPersMovil(cli.nombres)} ${escHtmlPersMovil(cli.apellidos)}${nCr > 0 ? ` [${nCr} créd.]` : ''}</option>`);
    });
};

window.ejecutarTraspasoCarteraMovil = async function() {
    const origen = document.getElementById('m-trasp-origen').value;
    const seleccion = document.getElementById('m-trasp-cliente').value;
    const destino = document.getElementById('m-trasp-destino').value;
    const motivo = document.getElementById('m-trasp-motivo').value.trim();

    if (!seleccion) { alert('⚠️ Seleccione un cliente o ruta.'); return; }
    if (!destino) { alert('⚠️ Seleccione destino.'); return; }
    if (origen === destino) { alert('⚠️ Origen y destino no pueden ser iguales.'); return; }

    const nuevoCobId = destino === 'GERENTE' ? null : parseInt(destino, 10);
    const antCobId = origen === 'GERENTE' ? null : parseInt(origen, 10);
    const db = getDbPersMovil();

    const nomDest = destino === 'GERENTE'
        ? 'CARTERA PRIVADA (GERENTE)'
        : (() => {
            const p = cachePersonalMovil.find(x => x.id == destino);
            return p ? `${p.nombres} ${p.apellidos}` : 'COBRADOR';
        })();

    try {
        if (seleccion === 'TODOS') {
            const cliOr = cacheClientesPersMovil.filter(c => c.cobrador_id == antCobId);
            if (!confirm(`⚠️ TRASPASO MASIVO\n\nSe moverán ${cliOr.length} cliente(s) y sus créditos activos hacia:\n👉 ${nomDest}\n\n¿Confirmar?`)) return;

            const { error: e1 } = await db.from('clientes').update({ cobrador_id: nuevoCobId }).eq('cobrador_id', antCobId);
            if (e1) throw e1;
            const { error: e2 } = await db.from('creditos').update({ cobrador_id: nuevoCobId }).eq('cobrador_id', antCobId).in('estado', ['activo', 'congelado']);
            if (e2) throw e2;

            await db.from('historial_traspasos_cartera').insert([{
                cliente_id: null, credito_id: null,
                cobrador_anterior_id: antCobId, cobrador_nuevo_id: nuevoCobId,
                motivo: `[TRASPASO MASIVO: ${cliOr.length} clientes] ${motivo || 'Reasignación móvil'}`,
                realizado_por: 'GERENTE (MÓVIL)'
            }]);
            alert(`✅ Ruta traspasada (${cliOr.length} clientes ➡️ ${nomDest}).`);
        } else {
            const clienteId = parseInt(seleccion, 10);
            const cli = cacheClientesPersMovil.find(c => c.id == clienteId);
            const nomCli = cli ? `${cli.nombres} ${cli.apellidos}` : `Cliente #${clienteId}`;
            if (!confirm(`¿Traspasar a ${nomCli} y sus créditos activos hacia ${nomDest}?`)) return;

            const { error: e1 } = await db.from('clientes').update({ cobrador_id: nuevoCobId }).eq('id', clienteId);
            if (e1) throw e1;
            const { error: e2 } = await db.from('creditos').update({ cobrador_id: nuevoCobId }).eq('cliente_id', clienteId).in('estado', ['activo', 'congelado']);
            if (e2) throw e2;

            await db.from('historial_traspasos_cartera').insert([{
                cliente_id: clienteId, credito_id: null,
                cobrador_anterior_id: antCobId, cobrador_nuevo_id: nuevoCobId,
                motivo: motivo || 'Asignación de cartera (Móvil)',
                realizado_por: 'GERENTE (MÓVIL)'
            }]);
            alert(`✅ ${nomCli} fue asignado a ${nomDest}.`);
        }

        document.getElementById('m-trasp-motivo').value = '';
        await window.refrescarModuloPersonalMovil();
        await cargarBitacoraTraspasosMovil();
    } catch (e) {
        alert('❌ Error al traspasar: ' + e.message);
    }
};

async function cargarBitacoraTraspasosMovil() {
    const cont = document.getElementById('m-trasp-historial');
    if (!cont) return;
    try {
        const db = getDbPersMovil();
        const { data, error } = await db.from('historial_traspasos_cartera').select('*').order('fecha_traspaso', { ascending: false }).limit(10);
        if (error) throw error;
        if (!data || data.length === 0) {
            cont.innerHTML = '<div style="color:#94a3b8; font-size:12px; text-align:center;">Sin traspasos registrados todavía.</div>';
            return;
        }
        const nomDe = (id) => {
            if (!id) return '👑 Gerencia';
            const p = cachePersonalMovil.find(x => x.id == id);
            return p ? `🏍️ ${p.nombres} ${p.apellidos}` : `ID #${id}`;
        };
        cont.innerHTML = data.map(h => {
            const cli = h.cliente_id ? cacheClientesPersMovil.find(c => c.id == h.cliente_id) : null;
            const suj = cli ? `👤 ${cli.nombres} ${cli.apellidos}` : '📦 Cartera';
            return `
                <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:8px; padding:9px 10px; font-size:11px;">
                    <div style="font-weight:800; color:#0f172a;">${escHtmlPersMovil(suj)}</div>
                    <div style="color:#334155; margin-top:2px;">${escHtmlPersMovil(nomDe(h.cobrador_anterior_id))} ➡️ <b>${escHtmlPersMovil(nomDe(h.cobrador_nuevo_id))}</b></div>
                    <div style="color:#64748b; font-size:10px; margin-top:2px;">📅 ${fmtFechaPersMovil(h.fecha_traspaso)} • ${escHtmlPersMovil(h.motivo || 'Sin motivo')}</div>
                </div>
            `;
        }).join('');
    } catch (e) {
        cont.innerHTML = `<div style="color:#ef4444; font-size:11px;">❌ ${escHtmlPersMovil(e.message)}</div>`;
    }
}

// =========================================================================
// 💰 MODAL MÓVIL: CAJA EXCLUSIVA DE COBRADOR (FONDEO / RETIRO / LIQUIDACIÓN)
// =========================================================================
window.abrirModalCajaCobradorMovil = async function(cobradorId) {
    if (!esGerentePersMovil()) {
        alert('🔒 Solo Gerencia puede administrar cajas de cobradores.');
        return;
    }

    cobradorCajaActivoMovilId = cobradorId;
    filtroBovedaModalCajaMovil = 'TODAS';

    const modalId = 'modal-caja-cobrador-movil';
    document.getElementById(modalId)?.remove();

    const estInp = 'width:100%; padding:10px; border:1px solid #cbd5e1; border-radius:8px; font-size:13px; background:white; box-sizing:border-box;';
    const estLbl = 'display:block; font-size:11px; font-weight:800; color:#475569; margin-bottom:4px;';

    document.body.insertAdjacentHTML('beforeend', `
        <div id="${modalId}" style="position:fixed; inset:0; background:rgba(15,23,42,0.84); z-index:10060; display:flex; justify-content:center; align-items:flex-end; padding:0; box-sizing:border-box;">
            <div style="background:#f8fafc; width:100%; max-width:560px; max-height:94vh; border-radius:18px 18px 0 0; overflow:hidden; display:flex; flex-direction:column; box-shadow:0 -10px 35px rgba(0,0,0,0.4);">
                <div style="background:#0f172a; color:white; padding:15px 16px; display:flex; justify-content:space-between; align-items:center; border-bottom:3px solid #10b981;">
                    <div style="min-width:0;">
                        <div id="mc-cob-titulo" style="font-size:15px; font-weight:900; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">💰 Cargando caja...</div>
                        <div id="mc-cob-sub" style="font-size:11px; color:#94a3b8; margin-top:2px;">Control exclusivo de Gerencia</div>
                    </div>
                    <button onclick="document.getElementById('${modalId}').remove(); cobradorCajaActivoMovilId=null;" style="background:#334155; color:white; border:none; border-radius:50%; width:32px; height:32px; font-weight:900; cursor:pointer; flex-shrink:0;">✕</button>
                </div>

                <div style="padding:14px; overflow-y:auto; flex:1;">
                    <!-- SALDOS -->
                    <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-bottom:14px;">
                        <div style="background:#0f172a; color:white; padding:12px; border-radius:10px; border-left:4px solid #10b981;">
                            <div style="font-size:9px; color:#94a3b8; font-weight:800; text-transform:uppercase;">💵 Capital Disponible</div>
                            <div id="mc-saldo-cap" style="font-size:20px; font-weight:900; color:#4ade80; margin-top:2px;">$0.00</div>
                            <div id="mc-desg-cap" style="font-size:9px; color:#cbd5e1; margin-top:4px;">Efec: $0 • Transf: $0</div>
                        </div>
                        <div style="background:#0f172a; color:white; padding:12px; border-radius:10px; border-left:4px solid #f59e0b;">
                            <div style="font-size:9px; color:#94a3b8; font-weight:800; text-transform:uppercase;">📈 Interés Acum.</div>
                            <div id="mc-saldo-int" style="font-size:20px; font-weight:900; color:#fbbf24; margin-top:2px;">$0.00</div>
                            <div id="mc-desg-int" style="font-size:9px; color:#cbd5e1; margin-top:4px;">Efec: $0 • Transf: $0</div>
                        </div>
                    </div>

                    <!-- FORMULARIO MOVIMIENTO -->
                    <div style="background:white; border:1px solid #cbd5e1; border-radius:12px; padding:14px; margin-bottom:14px;">
                        <div style="font-size:13px; font-weight:900; color:#0f172a; margin-bottom:10px;">📝 Registrar Movimiento</div>

                        <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-bottom:10px;">
                            <div>
                                <label style="${estLbl}">Bóveda *</label>
                                <select id="mc-boveda" onchange="actualizarControlesCajaMovil()" style="${estInp} background:#f8fafc; font-weight:800;">
                                    <option value="CAPITAL">💵 CAPITAL</option>
                                    <option value="INTERES">📈 INTERÉS</option>
                                </select>
                            </div>
                            <div>
                                <label style="${estLbl}">Operación *</label>
                                <select id="mc-naturaleza" onchange="actualizarControlesCajaMovil()" style="${estInp} background:#f8fafc; font-weight:800;">
                                    <option value="INGRESO">➕ ENTREGAR</option>
                                    <option value="EGRESO">➖ RETIRAR</option>
                                </select>
                            </div>
                        </div>

                        <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-bottom:10px;">
                            <div>
                                <label style="${estLbl}">Método *</label>
                                <select id="mc-metodo" style="${estInp} font-weight:700;">
                                    <option value="EFECTIVO">💵 EFECTIVO</option>
                                    <option value="TRANSFERENCIA">🏦 TRANSFERENCIA</option>
                                </select>
                            </div>
                            <div>
                                <label style="${estLbl}">Monto ($) *</label>
                                <input type="number" id="mc-monto" step="0.01" min="0.01" placeholder="0.00" style="${estInp} border:2px solid #0284c7; font-size:15px; font-weight:900;">
                            </div>
                        </div>

                        <div style="margin-bottom:10px;">
                            <label id="mc-lbl-origen" style="${estLbl}">¿De dónde sale el fondo?</label>
                            <select id="mc-origen" style="${estInp} background:#f0f9ff; font-weight:700;">
                                <option value="EXTERNO">🌐 Fondeo / Ajuste Externo (NO toca Bóveda Matriz)</option>
                            </select>
                            <small id="mc-nota-origen" style="display:block; margin-top:3px; font-size:10px; color:#64748b;">Si elige una caja/banco de Módulo Capital, se cruza automáticamente.</small>
                        </div>

                        <div style="margin-bottom:12px;">
                            <label style="${estLbl}">Concepto / Detalle *</label>
                            <input type="text" id="mc-concepto" placeholder="Ej: Fondo inicial efectivo en oficina" style="${estInp}">
                        </div>

                        <button type="button" id="mc-btn-ejecutar" onclick="ejecutarMovCajaCobradorMovil()" style="width:100%; padding:13px; background:#059669; color:white; border:none; border-radius:10px; font-weight:900; font-size:13px; cursor:pointer;">
                            💚 Registrar Entrega / Fondeo
                        </button>
                    </div>

                    <!-- HISTORIAL -->
                    <div style="background:white; border:1px solid #cbd5e1; border-radius:12px; padding:14px;">
                        <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:10px; flex-wrap:wrap;">
                            <span style="font-size:12px; font-weight:900; color:#0f172a;">📜 Movimientos</span>
                            <div style="display:flex; gap:5px;">
                                <button id="mc-f-TODAS" onclick="filtrarHistCajaMovil('TODAS')" style="padding:4px 8px; border-radius:6px; border:1px solid #cbd5e1; background:#0f172a; color:white; font-size:10px; font-weight:800; cursor:pointer;">Todas</button>
                                <button id="mc-f-CAPITAL" onclick="filtrarHistCajaMovil('CAPITAL')" style="padding:4px 8px; border-radius:6px; border:1px solid #cbd5e1; background:white; color:#334155; font-size:10px; font-weight:800; cursor:pointer;">💵 Cap.</button>
                                <button id="mc-f-INTERES" onclick="filtrarHistCajaMovil('INTERES')" style="padding:4px 8px; border-radius:6px; border:1px solid #cbd5e1; background:white; color:#334155; font-size:10px; font-weight:800; cursor:pointer;">📈 Int.</button>
                            </div>
                        </div>
                        <div id="mc-historial" style="display:flex; flex-direction:column; gap:8px;">
                            <div style="text-align:center; padding:15px; color:#94a3b8; font-size:12px;">⏳ Consultando...</div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    `);

    try {
        const db = getDbPersMovil();
        const { data: cob, error } = await db.from('personal').select('id, nombres, apellidos, usuario, telefono, estado, saldo_caja, saldo_interes').eq('id', cobradorId).single();
        if (error) throw error;

        document.getElementById('mc-cob-titulo').innerText = `💰 ${cob.nombres} ${cob.apellidos}`;
        document.getElementById('mc-cob-sub').innerText = `@${cob.usuario} • Tel: ${cob.telefono || 'S/N'} • ${cob.estado.toUpperCase()}`;
        document.getElementById('mc-saldo-cap').innerText = fmtMonedaPersMovil(cob.saldo_caja);
        document.getElementById('mc-saldo-int').innerText = fmtMonedaPersMovil(cob.saldo_interes);

        await cargarCajasMatrizMovil();
        window.actualizarControlesCajaMovil();
        await cargarHistorialCajaMovil(cobradorId, 'TODAS');
    } catch (e) {
        alert('❌ Error al abrir caja: ' + e.message);
        document.getElementById(modalId)?.remove();
    }
};

async function cargarCajasMatrizMovil() {
    const sel = document.getElementById('mc-origen');
    if (!sel) return;
    sel.innerHTML = '<option value="EXTERNO">🌐 Fondeo / Ajuste Externo (NO toca Bóveda Matriz)</option>';
    try {
        const { data, error } = await getDbPersMovil().from('cajas_capital').select('*').order('id', { ascending: true });
        if (error) throw error;
        cacheCajasMatrizMovil = data || [];
        cacheCajasMatrizMovil.forEach(c => {
            const nom = c.nombre || c.nombre_caja || c.descripcion || c.banco || (c.id === 1 ? 'Efectivo Matriz' : `Caja #${c.id}`);
            sel.insertAdjacentHTML('beforeend', `<option value="${c.id}">🏛️ ${escHtmlPersMovil(nom)} (${fmtMonedaPersMovil(c.saldo_actual)})</option>`);
        });
    } catch (e) {
        cacheCajasMatrizMovil = [];
    }
}

window.actualizarControlesCajaMovil = function() {
    const boveda = document.getElementById('mc-boveda')?.value || 'CAPITAL';
    const nat = document.getElementById('mc-naturaleza')?.value || 'INGRESO';
    const selOr = document.getElementById('mc-origen');
    const lblOr = document.getElementById('mc-lbl-origen');
    const notaOr = document.getElementById('mc-nota-origen');
    const btn = document.getElementById('mc-btn-ejecutar');

    if (boveda === 'INTERES') {
        selOr.value = 'EXTERNO';
        selOr.disabled = true;
        selOr.style.background = '#fef3c7';
        lblOr.innerText = 'Cruce con Módulo Capital (Deshabilitado para Interés)';
        notaOr.innerText = 'Los movimientos de utilidad se manejan separados de cajas_capital.';
    } else {
        selOr.disabled = false;
        selOr.style.background = '#f0f9ff';
        lblOr.innerText = nat === 'INGRESO' ? '¿De dónde sale el fondo que entregas?' : '¿A dónde ingresa el capital que retiras?';
        notaOr.innerText = nat === 'INGRESO'
            ? 'Si eliges una caja/banco, se descuenta allá y se suma al cobrador.'
            : 'Si eliges una caja/banco, se resta al cobrador y regresa allá.';
    }

    if (btn) {
        if (nat === 'INGRESO') {
            btn.innerText = boveda === 'CAPITAL' ? '💚 Registrar Entrega / Fondeo' : '🟡 Registrar Reingreso Interés';
            btn.style.background = boveda === 'CAPITAL' ? '#059669' : '#d97706';
        } else {
            btn.innerText = boveda === 'CAPITAL' ? '🔴 Registrar Retiro / Liquidación' : '🔴 Liquidar Interés';
            btn.style.background = '#dc2626';
        }
    }
};

window.filtrarHistCajaMovil = async function(filtro) {
    filtroBovedaModalCajaMovil = filtro;
    ['TODAS', 'CAPITAL', 'INTERES'].forEach(f => {
        const b = document.getElementById(`mc-f-${f}`);
        if (!b) return;
        b.style.background = f === filtro ? '#0f172a' : 'white';
        b.style.color = f === filtro ? 'white' : '#334155';
    });
    if (cobradorCajaActivoMovilId) await cargarHistorialCajaMovil(cobradorCajaActivoMovilId, filtro);
};

async function cargarHistorialCajaMovil(cobradorId, filtro = 'TODAS') {
    const cont = document.getElementById('mc-historial');
    if (!cont) return;
    try {
        const { data, error } = await getDbPersMovil()
            .from('historial_caja_cobradores')
            .select('*')
            .eq('cobrador_id', cobradorId)
            .order('created_at', { ascending: false });
        if (error) throw error;

        const todos = data || [];
        const calc = { CAPITAL: { EFECTIVO: 0, TRANSFERENCIA: 0 }, INTERES: { EFECTIVO: 0, TRANSFERENCIA: 0 } };
        todos.forEach(m => {
            const b = m.boveda === 'INTERES' ? 'INTERES' : 'CAPITAL';
            const mp = m.metodo_pago === 'TRANSFERENCIA' ? 'TRANSFERENCIA' : 'EFECTIVO';
            const sig = m.naturaleza === 'INGRESO' ? 1 : -1;
            calc[b][mp] = redondearMonedaPersMovil(calc[b][mp] + sig * parseFloat(m.monto || 0));
        });

        const dc = document.getElementById('mc-desg-cap');
        const di = document.getElementById('mc-desg-int');
        if (dc) dc.innerText = `Efec: ${fmtMonedaPersMovil(calc.CAPITAL.EFECTIVO)} • Tr: ${fmtMonedaPersMovil(calc.CAPITAL.TRANSFERENCIA)}`;
        if (di) di.innerText = `Efec: ${fmtMonedaPersMovil(calc.INTERES.EFECTIVO)} • Tr: ${fmtMonedaPersMovil(calc.INTERES.TRANSFERENCIA)}`;

        const lista = filtro === 'TODAS' ? todos : todos.filter(m => m.boveda === filtro);
        if (lista.length === 0) {
            cont.innerHTML = '<div style="text-align:center; padding:16px; color:#94a3b8; font-size:12px;">Sin movimientos en esta vista.</div>';
            return;
        }

        cont.innerHTML = lista.slice(0, 35).map(m => {
            const esIng = m.naturaleza === 'INGRESO';
            const bBov = m.boveda === 'INTERES'
                ? '<span style="background:#fef3c7; color:#b45309; padding:1px 6px; border-radius:6px; font-size:9px; font-weight:800;">INTERÉS</span>'
                : '<span style="background:#dcfce7; color:#15803d; padding:1px 6px; border-radius:6px; font-size:9px; font-weight:800;">CAPITAL</span>';
            const bMet = m.metodo_pago === 'TRANSFERENCIA'
                ? '<span style="background:#dbeafe; color:#1d4ed8; padding:1px 6px; border-radius:6px; font-size:9px; font-weight:800;">TRANSF</span>'
                : '<span style="background:#f1f5f9; color:#334155; padding:1px 6px; border-radius:6px; font-size:9px; font-weight:800;">EFEC</span>';

            return `
                <div style="background:#f8fafc; border:1px solid #e2e8f0; border-left:4px solid ${esIng ? '#10b981' : '#ef4444'}; border-radius:8px; padding:9px 10px; display:flex; justify-content:space-between; align-items:center; gap:8px;">
                    <div style="min-width:0;">
                        <div style="display:flex; gap:4px; flex-wrap:wrap; margin-bottom:2px;">${bBov} ${bMet}</div>
                        <div style="font-size:11px; color:#0f172a; font-weight:700; word-break:break-word;">${escHtmlPersMovil(m.concepto || m.tipo)}</div>
                        <div style="font-size:10px; color:#64748b; margin-top:2px;">📅 ${fmtFechaPersMovil(m.created_at)}</div>
                    </div>
                    <div style="text-align:right; flex-shrink:0;">
                        <div style="font-size:14px; font-weight:900; color:${esIng ? '#15803d' : '#b91c1c'};">${esIng ? '+' : '-'}${fmtMonedaPersMovil(m.monto)}</div>
                        <div style="font-size:9px; color:#64748b;">${fmtMonedaPersMovil(m.saldo_anterior)} → <b>${fmtMonedaPersMovil(m.saldo_nuevo)}</b></div>
                    </div>
                </div>
            `;
        }).join('');
    } catch (e) {
        cont.innerHTML = `<div style="color:#ef4444; font-size:11px;">❌ ${escHtmlPersMovil(e.message)}</div>`;
    }
}

window.ejecutarMovCajaCobradorMovil = async function() {
    if (!esGerentePersMovil() || !cobradorCajaActivoMovilId) return;

    const cobradorId = cobradorCajaActivoMovilId;
    const boveda = document.getElementById('mc-boveda').value;
    const naturaleza = document.getElementById('mc-naturaleza').value;
    const metodoPago = document.getElementById('mc-metodo').value;
    const montoRaw = parseFloat(document.getElementById('mc-monto').value);
    const monto = redondearMonedaPersMovil(montoRaw);
    const origenSel = boveda === 'INTERES' ? 'EXTERNO' : document.getElementById('mc-origen').value;
    const concepto = document.getElementById('mc-concepto').value.trim();

    if (!Number.isFinite(montoRaw) || monto <= 0) { alert('⚠️ Ingrese un monto mayor a $0.00.'); return; }
    if (!concepto) { alert('⚠️ Escriba el concepto o detalle de auditoría.'); return; }

    const btn = document.getElementById('mc-btn-ejecutar');
    if (btn) btn.disabled = true;

    const db = getDbPersMovil();
    const campoSaldo = boveda === 'CAPITAL' ? 'saldo_caja' : 'saldo_interes';

    try {
        const { data: cob, error: errCob } = await db.from('personal').select('id, nombres, apellidos, telefono, usuario, saldo_caja, saldo_interes').eq('id', cobradorId).single();
        if (errCob) throw errCob;

        const nombreCob = `${cob.nombres} ${cob.apellidos}`.trim().toUpperCase();
        const saldoAnt = redondearMonedaPersMovil(cob[campoSaldo]);
        if (naturaleza === 'EGRESO' && monto > saldoAnt) {
            alert(`⛔ Saldo insuficiente: ${nombreCob} solo tiene ${fmtMonedaPersMovil(saldoAnt)} en ${boveda}.`);
            return;
        }

        const saldoNuevo = redondearMonedaPersMovil(naturaleza === 'INGRESO' ? saldoAnt + monto : saldoAnt - monto);

        let cajaMat = null, cajaMatId = null, saldoMatAnt = 0, saldoMatNuevo = 0;
        let origenTxt = boveda === 'INTERES' ? 'Registro Independiente (Interés)' : (naturaleza === 'INGRESO' ? 'Fondeo Externo' : 'Liquidación Externa');

        if (boveda === 'CAPITAL' && origenSel !== 'EXTERNO') {
            cajaMatId = parseInt(origenSel, 10);
            const { data: cFresh, error: eMat } = await db.from('cajas_capital').select('*').eq('id', cajaMatId).single();
            if (eMat) throw eMat;
            cajaMat = cFresh;
            const nomCaja = cFresh.nombre || cFresh.nombre_caja || cFresh.descripcion || cFresh.banco || (cFresh.id === 1 ? 'Efectivo Matriz' : `Caja #${cFresh.id}`);
            saldoMatAnt = redondearMonedaPersMovil(cFresh.saldo_actual);
            if (naturaleza === 'INGRESO') {
                if (monto > saldoMatAnt) {
                    alert(`⛔ Fondos insuficientes en ${nomCaja} (${fmtMonedaPersMovil(saldoMatAnt)}).`);
                    return;
                }
                saldoMatNuevo = redondearMonedaPersMovil(saldoMatAnt - monto);
            } else {
                saldoMatNuevo = redondearMonedaPersMovil(saldoMatAnt + monto);
            }
            origenTxt = `${nomCaja} (#${cajaMatId})`;
        }

        const accionTxt = naturaleza === 'INGRESO' ? 'ENTREGAR / FONDEAR' : 'RETIRAR / LIQUIDAR';
        const resumenCruce = cajaMat ? `\n🏛️ Cruce Capital: ${origenTxt} (${fmtMonedaPersMovil(saldoMatAnt)} → ${fmtMonedaPersMovil(saldoMatNuevo)})` : `\n🌐 Sin cruce en Módulo Capital`;

        if (!confirm(`💰 CONFIRMAR MOVIMIENTO\n\n🏍️ ${nombreCob}\n📦 ${boveda} • ${accionTxt} (${metodoPago})\n💵 Monto: ${fmtMonedaPersMovil(monto)}\n📊 Saldo: ${fmtMonedaPersMovil(saldoAnt)} → ${fmtMonedaPersMovil(saldoNuevo)}${resumenCruce}\n📝 ${concepto}\n\n¿Aplicar movimiento oficial?`)) return;

        // 1. Actualizar personal
        const { error: eUpd } = await db.from('personal').update({ [campoSaldo]: saldoNuevo }).eq('id', cobradorId);
        if (eUpd) throw eUpd;

        // 2. Insertar bitácora (rollback si falla)
        const tipoOp = naturaleza === 'INGRESO' ? 'FONDEO_GERENCIA' : (boveda === 'INTERES' ? 'LIQUIDACION_CIERRE' : 'RETIRO_GERENCIA');
        const { data: histIns, error: eHist } = await db.from('historial_caja_cobradores').insert([{
            cobrador_id: cobradorId, boveda, naturaleza, tipo: tipoOp, metodo_pago: metodoPago,
            monto, saldo_anterior: saldoAnt, saldo_nuevo: saldoNuevo, origen_gerencia: origenTxt,
            referencia_id: cajaMatId, concepto, realizado_por: 'GERENCIA (Móvil)'
        }]).select('id').single();

        if (eHist) {
            await db.from('personal').update({ [campoSaldo]: saldoAnt }).eq('id', cobradorId);
            throw eHist;
        }

        // 3. Cruce con cajas_capital (rollback total si falla)
        if (boveda === 'CAPITAL' && cajaMat) {
            const { error: eUpdMat } = await db.from('cajas_capital').update({ saldo_actual: saldoMatNuevo }).eq('id', cajaMatId);
            if (eUpdMat) {
                if (histIns?.id) await db.from('historial_caja_cobradores').delete().eq('id', histIns.id);
                await db.from('personal').update({ [campoSaldo]: saldoAnt }).eq('id', cobradorId);
                throw eUpdMat;
            }
            const montoMat = naturaleza === 'INGRESO' ? -monto : monto;
            const concMat = naturaleza === 'INGRESO'
                ? `🔴 EGRESO: Fondeo caja cobrador (${nombreCob}) - ${concepto}`
                : `🟢 INGRESO: Retiro/liquidación caja cobrador (${nombreCob}) - ${concepto}`;
            await db.from('historial_capital').insert([{ caja_id: cajaMatId, monto: montoMat, concepto: concMat }]);
        }

        document.getElementById('mc-monto').value = '';
        document.getElementById('mc-concepto').value = '';
        document.getElementById('mc-saldo-cap').innerText = fmtMonedaPersMovil(boveda === 'CAPITAL' ? saldoNuevo : cob.saldo_caja);
        document.getElementById('mc-saldo-int').innerText = fmtMonedaPersMovil(boveda === 'INTERES' ? saldoNuevo : cob.saldo_interes);

        await Promise.all([
            window.refrescarModuloPersonalMovil(),
            cargarCajasMatrizMovil(),
            cargarHistorialCajaMovil(cobradorId, filtroBovedaModalCajaMovil)
        ]);

        await notificarMovCajaPersMovil({
            cobrador: cob, boveda, naturaleza, metodoPago, monto,
            saldoAnterior: saldoAnt, saldoNuevo, concepto
        });
    } catch (e) {
        alert('❌ Error al aplicar movimiento: ' + e.message);
    } finally {
        if (btn) btn.disabled = false;
    }
};