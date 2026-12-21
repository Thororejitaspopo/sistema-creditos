// =========================================================================
// 👔🏍️ SISTEMA ALPHA — MÓDULO DE PERSONAL (SUPERVISORES, COBRADORES Y CARTERA)
// =========================================================================

let cachePersonalAlpha = [];
let cacheClientesPersonal = [];
let cacheCreditosActivosPersonal = [];
let mostrarInactivosSup = false;
let mostrarInactivosCob = false;

function getDbPersonal() {
    return window.supabaseClient || supabaseClient;
}

function obtenerUrlSistemaAlpha() {
    if (window.location.protocol.startsWith('http') &&
        !window.location.hostname.includes('localhost') &&
        !window.location.hostname.includes('127.0.0.1')) {
        return window.location.origin + window.location.pathname.replace(/index\.html$/i, '');
    }
    return 'https://thororejitaspopo.github.io/sistema-creditos/';
}

function generarClaveTemporalAlpha() {
    const num = Math.floor(1000 + Math.random() * 9000);
    return `ALP-${num}`;
}

function sugerirUsuarioAlpha(nombres, apellidos) {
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

function autoCompletarUsuario(prefijo) {
    const idEdit = document.getElementById(`${prefijo}-edit-id`)?.value;
    if (idEdit) return; // En edición no sobreescribimos el usuario existente
    const nom = document.getElementById(`${prefijo}-nombres`)?.value || '';
    const ape = document.getElementById(`${prefijo}-apellidos`)?.value || '';
    const inpUser = document.getElementById(`${prefijo}-usuario`);
    if (inpUser && inpUser.dataset.manual !== '1') {
        inpUser.value = sugerirUsuarioAlpha(nom, ape);
    }
}

function regenerarClaveInput(idInput) {
    const el = document.getElementById(idInput);
    if (el) el.value = generarClaveTemporalAlpha();
}

// =========================================================================
// 📡 ENVÍO DE CREDENCIALES POR LA CENTRAL ALPHA (WHATSAPP / SMS / AMBOS)
// =========================================================================
async function notificarCredencialesPersonal({ rol, nombres, apellidos, telefono, usuario, claveTemporal, esReseteo = false }) {
    const nombreCompleto = `${nombres || ''} ${apellidos || ''}`.trim().toUpperCase();
    const rolTexto = rol === 'supervisor' ? 'SUPERVISOR AUDITOR' : 'COBRADOR DE RUTA';
    const urlSistema = obtenerUrlSistemaAlpha();

    if (!telefono || telefono.trim() === '') {
        alert(`✅ Usuario ${esReseteo ? 'actualizado' : 'registrado'} correctamente.\n\n⚠️ No se envió aviso porque no tiene teléfono registrado.\n👤 Usuario: ${usuario}\n🔑 Clave temporal: ${claveTemporal}`);
        return;
    }

    const canalElegido = typeof window.elegirCanalComunicacionAlpha === 'function'
        ? await window.elegirCanalComunicacionAlpha({
            titulo: esReseteo ? `Enviar nueva clave temporal (${rolTexto})` : `Enviar acceso — Registro Exitoso`,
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

// =========================================================================
// 🔄 CARGA DE DATOS COMPARTIDOS DESDE SUPABASE
// =========================================================================
async function sincronizarDatosPersonalAlpha() {
    const db = getDbPersonal();

    const [resPers, resCli, resCred] = await Promise.all([
        db.from('personal').select('*').order('id', { ascending: false }),
        db.from('clientes').select('id, nombres, apellidos, cedula, sector, cobrador_id').order('nombres', { ascending: true }),
        db.from('creditos').select('id, cliente_id, estado, cobrador_id, saldo_pendiente, total_pagar').in('estado', ['activo', 'congelado'])
    ]);

    if (resPers.error) throw resPers.error;
    cachePersonalAlpha = resPers.data || [];
    cacheClientesPersonal = resCli.data || [];
    cacheCreditosActivosPersonal = resCred.data || [];
}

// =========================================================================
// 👔 MÓDULO 1: SUPERVISORES (AUDITORES)
// =========================================================================
window.cargarModuloSupervisores = async function() {
    const cont = document.getElementById('mod-supervisores');
    if (!cont) return;

    if (!document.getElementById('sup-layout-principal')) {
        cont.innerHTML = `
            <div id="sup-layout-principal" style="padding: 20px; background: #f8fafc; border-radius: 12px;">
                <div style="margin-bottom: 22px; border-bottom: 2px solid #e2e8f0; padding-bottom: 15px; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 10px;">
                    <div>
                        <h2 style="color: #0f172a; margin: 0; font-size: 22px; font-weight: 800;">👔 Control de Personal Supervisor (Auditores)</h2>
                        <p style="color: #64748b; margin: 5px 0 0 0; font-size: 14px;">Los supervisores auditan rutas, cobranzas y aprueban los cierres diarios de sus cobradores asignados.</p>
                    </div>
                    <div style="display: flex; gap: 10px;">
                        <button onclick="alternarInactivosPersonal('supervisor')" id="btn-toggle-inactivos-sup" style="padding: 10px 15px; background: #475569; color: white; border: none; border-radius: 8px; font-weight: bold; font-size: 13px; cursor: pointer;">
                            🗂️ Ver Inactivos
                        </button>
                        <button onclick="cargarModuloSupervisores()" style="padding: 10px 15px; background: #0f172a; color: white; border: none; border-radius: 8px; font-weight: bold; font-size: 13px; cursor: pointer;">
                            🔄 Actualizar
                        </button>
                    </div>
                </div>

                <div style="display: flex; gap: 25px; align-items: flex-start; flex-wrap: wrap;">
                    <!-- Formulario Supervisor -->
                    <div style="flex: 1; min-width: 320px; max-width: 440px; background: white; border: 1px solid #e2e8f0; padding: 22px; border-radius: 10px; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.05);">
                        <h3 id="sup-form-titulo" style="margin: 0 0 15px 0; color: #0284c7; font-size: 16px;">➕ Registrar Nuevo Supervisor</h3>
                        <input type="hidden" id="sup-edit-id" value="">

                        <div style="display: flex; gap: 10px; margin-bottom: 12px;">
                            <div style="flex: 1;">
                                <label style="display: block; font-size: 12px; font-weight: bold; color: #475569; margin-bottom: 4px;">Nombres *</label>
                                <input type="text" id="sup-nombres" placeholder="Ej: CARLOS" oninput="this.value=this.value.toUpperCase(); autoCompletarUsuario('sup');" style="width: 100%; padding: 10px; border: 1px solid #cbd5e1; border-radius: 6px; box-sizing: border-box;">
                            </div>
                            <div style="flex: 1;">
                                <label style="display: block; font-size: 12px; font-weight: bold; color: #475569; margin-bottom: 4px;">Apellidos *</label>
                                <input type="text" id="sup-apellidos" placeholder="Ej: MENDOZA" oninput="this.value=this.value.toUpperCase(); autoCompletarUsuario('sup');" style="width: 100%; padding: 10px; border: 1px solid #cbd5e1; border-radius: 6px; box-sizing: border-box;">
                            </div>
                        </div>

                        <div style="display: flex; gap: 10px; margin-bottom: 12px;">
                            <div style="flex: 1;">
                                <label style="display: block; font-size: 12px; font-weight: bold; color: #475569; margin-bottom: 4px;">Cédula *</label>
                                <input type="text" id="sup-cedula" maxlength="13" placeholder="120XXXXXXX" oninput="this.value=this.value.replace(/[^0-9]/g,'')" style="width: 100%; padding: 10px; border: 1px solid #cbd5e1; border-radius: 6px; box-sizing: border-box;">
                            </div>
                            <div style="flex: 1;">
                                <label style="display: block; font-size: 12px; font-weight: bold; color: #475569; margin-bottom: 4px;">WhatsApp / SMS *</label>
                                <input type="text" id="sup-telefono" maxlength="10" placeholder="09XXXXXXXX" oninput="this.value=this.value.replace(/[^0-9]/g,'')" style="width: 100%; padding: 10px; border: 1px solid #cbd5e1; border-radius: 6px; box-sizing: border-box;">
                            </div>
                        </div>

                        <div style="margin-bottom: 12px;">
                            <label style="display: block; font-size: 12px; font-weight: bold; color: #475569; margin-bottom: 4px;">Usuario de Acceso *</label>
                            <input type="text" id="sup-usuario" placeholder="Ej: carlos.mendoza" oninput="this.dataset.manual='1'; this.value=this.value.toLowerCase().replace(/\\s+/g,'');" style="width: 100%; padding: 10px; border: 1px solid #cbd5e1; border-radius: 6px; box-sizing: border-box; font-weight: bold; color: #0f172a;">
                        </div>

                        <div id="sup-caja-clave" style="margin-bottom: 18px;">
                            <label style="display: block; font-size: 12px; font-weight: bold; color: #475569; margin-bottom: 4px;">🔑 Clave Temporal (Primer Ingreso) *</label>
                            <div style="display: flex; gap: 8px;">
                                <input type="text" id="sup-clave" style="flex: 1; padding: 10px; border: 2px solid #0284c7; border-radius: 6px; font-weight: 900; color: #0369a1; background: #f0f9ff; box-sizing: border-box;">
                                <button type="button" onclick="regenerarClaveInput('sup-clave')" title="Generar otra clave" style="padding: 10px 14px; background: #e2e8f0; border: 1px solid #cbd5e1; border-radius: 6px; cursor: pointer; font-weight: bold;">🎲</button>
                            </div>
                            <small style="color: #64748b; font-size: 11px;">El sistema obligará al supervisor a cambiarla apenas ingrese.</small>
                        </div>

                        <div style="display: flex; gap: 10px;">
                            <button onclick="guardarPersonalAlpha('supervisor')" id="sup-btn-guardar" style="flex: 1; padding: 12px; background: #0284c7; color: white; border: none; border-radius: 8px; font-weight: 900; font-size: 14px; cursor: pointer;">
                                💾 Guardar y Enviar Acceso
                            </button>
                            <button onclick="limpiarFormPersonal('supervisor')" id="sup-btn-cancelar" style="display: none; padding: 12px 15px; background: #64748b; color: white; border: none; border-radius: 8px; font-weight: bold; cursor: pointer;">
                                Cancelar
                            </button>
                        </div>
                    </div>

                    <!-- Lista Supervisores -->
                    <div style="flex: 1.5; min-width: 340px; background: white; border: 1px solid #e2e8f0; padding: 22px; border-radius: 10px; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.05);">
                        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 15px; border-bottom: 1px solid #f1f5f9; padding-bottom: 10px;">
                            <h3 id="sup-lista-titulo" style="margin: 0; color: #0f172a; font-size: 16px;">📋 Supervisores Activos</h3>
                            <span id="sup-contador" style="background: #e0f2fe; color: #0369a1; padding: 4px 12px; border-radius: 20px; font-size: 12px; font-weight: 900;">0</span>
                        </div>
                        <div id="sup-lista-contenedor" style="display: flex; flex-direction: column; gap: 12px;">
                            <div style="text-align: center; color: #94a3b8; padding: 25px;">⏳ Cargando supervisores...</div>
                        </div>
                    </div>
                </div>
            </div>
        `;
        regenerarClaveInput('sup-clave');
    }

    try {
        await sincronizarDatosPersonalAlpha();
        renderizarListaSupervisores();
    } catch (err) {
        alert('❌ Error cargando supervisores: ' + err.message);
    }
};

function renderizarListaSupervisores() {
    const cont = document.getElementById('sup-lista-contenedor');
    const lblCont = document.getElementById('sup-contador');
    const lblTit = document.getElementById('sup-lista-titulo');
    const btnToggle = document.getElementById('btn-toggle-inactivos-sup');
    if (!cont) return;

    const estadoBuscado = mostrarInactivosSup ? 'inactivo' : 'activo';
    if (lblTit) lblTit.innerText = mostrarInactivosSup ? '🗂️ Supervisores Inactivos' : '📋 Supervisores Activos';
    if (btnToggle) btnToggle.innerText = mostrarInactivosSup ? '👔 Ver Activos' : '🗂️ Ver Inactivos';

    const lista = cachePersonalAlpha.filter(p => p.rol === 'supervisor' && p.estado === estadoBuscado);
    if (lblCont) lblCont.innerText = `${lista.length} Registrado(s)`;

    if (lista.length === 0) {
        cont.innerHTML = `<div style="text-align: center; color: #94a3b8; padding: 30px; background: #f8fafc; border-radius: 8px; border: 1px dashed #cbd5e1;">No hay supervisores ${estadoBuscado}s en este momento.</div>`;
        return;
    }

    cont.innerHTML = lista.map(sup => {
        const cobradoresACargo = cachePersonalAlpha.filter(c => c.rol === 'cobrador' && c.estado === 'activo' && c.supervisor_id == sup.id);
        const badgeClave = sup.debe_cambiar_clave
            ? `<span style="background: #fef3c7; color: #b45309; padding: 2px 8px; border-radius: 12px; font-size: 11px; font-weight: bold;">🔒 Clave Temporal (${sup.clave})</span>`
            : `<span style="background: #dcfce7; color: #15803d; padding: 2px 8px; border-radius: 12px; font-size: 11px; font-weight: bold;">✅ Clave Personal Activa</span>`;

        const nombresCobs = cobradoresACargo.length > 0
            ? cobradoresACargo.map(c => `${c.nombres} ${c.apellidos}`).join(', ')
            : 'Sin cobradores asignados aún';

        const botones = sup.estado === 'activo'
            ? `
                <button onclick="editarPersonalAlpha(${sup.id}, 'supervisor')" style="padding: 6px 10px; background: #e0f2fe; color: #0369a1; border: 1px solid #bae6fd; border-radius: 6px; font-size: 12px; font-weight: bold; cursor: pointer;">✏️ Editar</button>
                <button onclick="resetearClavePersonalAlpha(${sup.id})" style="padding: 6px 10px; background: #fef3c7; color: #b45309; border: 1px solid #fde68a; border-radius: 6px; font-size: 12px; font-weight: bold; cursor: pointer;">🔑 Reset Clave</button>
                <button onclick="cambiarEstadoPersonalAlpha(${sup.id}, 'inactivo', 'supervisor')" style="padding: 6px 10px; background: #fee2e2; color: #b91c1c; border: 1px solid #fecaca; border-radius: 6px; font-size: 12px; font-weight: bold; cursor: pointer;">🚫 Baja</button>
              `
            : `
                <button onclick="cambiarEstadoPersonalAlpha(${sup.id}, 'activo', 'supervisor')" style="padding: 6px 12px; background: #10b981; color: white; border: none; border-radius: 6px; font-size: 12px; font-weight: bold; cursor: pointer;">♻️ Reactivar</button>
              `;

        return `
            <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-left: 5px solid ${sup.estado === 'activo' ? '#0284c7' : '#94a3b8'}; padding: 15px; border-radius: 8px;">
                <div style="display: flex; justify-content: space-between; align-items: flex-start; flex-wrap: wrap; gap: 8px;">
                    <div>
                        <div style="font-size: 16px; font-weight: 900; color: #0f172a;">👔 ${sup.nombres} ${sup.apellidos}</div>
                        <div style="font-size: 12px; color: #475569; margin-top: 3px;">
                            🪪 Cédula: <strong>${sup.cedula}</strong> &nbsp;|&nbsp; 📱 Tel: <strong>${sup.telefono || 'S/N'}</strong> &nbsp;|&nbsp; 👤 Usuario: <strong style="color: #0284c7;">${sup.usuario}</strong>
                        </div>
                    </div>
                    <div>${badgeClave}</div>
                </div>
                <div style="margin-top: 10px; padding: 8px 10px; background: white; border: 1px dashed #cbd5e1; border-radius: 6px; font-size: 12px; color: #334155;">
                    🏍️ <strong>Cobradores a cargo (${cobradoresACargo.length}):</strong> ${nombresCobs}
                </div>
                <div style="margin-top: 12px; display: flex; gap: 8px; flex-wrap: wrap;">
                    ${botones}
                </div>
            </div>
        `;
    }).join('');
}

// =========================================================================
// 🏍️ MÓDULO 2: COBRADORES Y TRASPASO DE CARTERA
// =========================================================================
window.cargarModuloCobradores = async function() {
    const cont = document.getElementById('mod-cobradores');
    if (!cont) return;

    if (!document.getElementById('cob-layout-principal')) {
        cont.innerHTML = `
            <div id="cob-layout-principal" style="padding: 20px; background: #f8fafc; border-radius: 12px;">
                <div style="margin-bottom: 22px; border-bottom: 2px solid #e2e8f0; padding-bottom: 15px; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 10px;">
                    <div>
                        <h2 style="color: #0f172a; margin: 0; font-size: 22px; font-weight: 800;">🏍️ Control de Cobradores y Asignación de Carteras</h2>
                        <p style="color: #64748b; margin: 5px 0 0 0; font-size: 14px;">Cada cobrador solo opera su ruta asignada. Sus clientes de Gerencia permanecen 100% privados.</p>
                    </div>
                    <div style="display: flex; gap: 10px;">
                        <button onclick="alternarInactivosPersonal('cobrador')" id="btn-toggle-inactivos-cob" style="padding: 10px 15px; background: #475569; color: white; border: none; border-radius: 8px; font-weight: bold; font-size: 13px; cursor: pointer;">
                            🗂️ Ver Inactivos
                        </button>
                        <button onclick="cargarModuloCobradores()" style="padding: 10px 15px; background: #0f172a; color: white; border: none; border-radius: 8px; font-weight: bold; font-size: 13px; cursor: pointer;">
                            🔄 Actualizar
                        </button>
                    </div>
                </div>

                <!-- FILA SUPERIOR: REGISTRO + LISTA DE COBRADORES -->
                <div style="display: flex; gap: 25px; align-items: flex-start; flex-wrap: wrap; margin-bottom: 28px;">
                    <!-- Formulario Cobrador -->
                    <div style="flex: 1; min-width: 320px; max-width: 440px; background: white; border: 1px solid #e2e8f0; padding: 22px; border-radius: 10px; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.05);">
                        <h3 id="cob-form-titulo" style="margin: 0 0 15px 0; color: #059669; font-size: 16px;">➕ Registrar Nuevo Cobrador</h3>
                        <input type="hidden" id="cob-edit-id" value="">

                        <div style="display: flex; gap: 10px; margin-bottom: 12px;">
                            <div style="flex: 1;">
                                <label style="display: block; font-size: 12px; font-weight: bold; color: #475569; margin-bottom: 4px;">Nombres *</label>
                                <input type="text" id="cob-nombres" placeholder="Ej: LUIS" oninput="this.value=this.value.toUpperCase(); autoCompletarUsuario('cob');" style="width: 100%; padding: 10px; border: 1px solid #cbd5e1; border-radius: 6px; box-sizing: border-box;">
                            </div>
                            <div style="flex: 1;">
                                <label style="display: block; font-size: 12px; font-weight: bold; color: #475569; margin-bottom: 4px;">Apellidos *</label>
                                <input type="text" id="cob-apellidos" placeholder="Ej: GARCIA" oninput="this.value=this.value.toUpperCase(); autoCompletarUsuario('cob');" style="width: 100%; padding: 10px; border: 1px solid #cbd5e1; border-radius: 6px; box-sizing: border-box;">
                            </div>
                        </div>

                        <div style="display: flex; gap: 10px; margin-bottom: 12px;">
                            <div style="flex: 1;">
                                <label style="display: block; font-size: 12px; font-weight: bold; color: #475569; margin-bottom: 4px;">Cédula *</label>
                                <input type="text" id="cob-cedula" maxlength="13" placeholder="120XXXXXXX" oninput="this.value=this.value.replace(/[^0-9]/g,'')" style="width: 100%; padding: 10px; border: 1px solid #cbd5e1; border-radius: 6px; box-sizing: border-box;">
                            </div>
                            <div style="flex: 1;">
                                <label style="display: block; font-size: 12px; font-weight: bold; color: #475569; margin-bottom: 4px;">WhatsApp / SMS *</label>
                                <input type="text" id="cob-telefono" maxlength="10" placeholder="09XXXXXXXX" oninput="this.value=this.value.replace(/[^0-9]/g,'')" style="width: 100%; padding: 10px; border: 1px solid #cbd5e1; border-radius: 6px; box-sizing: border-box;">
                            </div>
                        </div>

                        <div style="margin-bottom: 12px;">
                            <label style="display: block; font-size: 12px; font-weight: bold; color: #475569; margin-bottom: 4px;">👔 Supervisor Asignado (Auditor)</label>
                            <select id="cob-supervisor-id" style="width: 100%; padding: 10px; border: 1px solid #cbd5e1; border-radius: 6px; background: white; box-sizing: border-box;">
                                <option value="">-- Sin supervisor asignado (Reporta directo a Gerencia) --</option>
                            </select>
                        </div>

                        <div style="margin-bottom: 12px;">
                            <label style="display: block; font-size: 12px; font-weight: bold; color: #475569; margin-bottom: 4px;">Usuario de Acceso *</label>
                            <input type="text" id="cob-usuario" placeholder="Ej: luis.garcia" oninput="this.dataset.manual='1'; this.value=this.value.toLowerCase().replace(/\\s+/g,'');" style="width: 100%; padding: 10px; border: 1px solid #cbd5e1; border-radius: 6px; box-sizing: border-box; font-weight: bold; color: #0f172a;">
                        </div>

                        <div id="cob-caja-clave" style="margin-bottom: 18px;">
                            <label style="display: block; font-size: 12px; font-weight: bold; color: #475569; margin-bottom: 4px;">🔑 Clave Temporal (Primer Ingreso) *</label>
                            <div style="display: flex; gap: 8px;">
                                <input type="text" id="cob-clave" style="flex: 1; padding: 10px; border: 2px solid #059669; border-radius: 6px; font-weight: 900; color: #047857; background: #ecfdf5; box-sizing: border-box;">
                                <button type="button" onclick="regenerarClaveInput('cob-clave')" title="Generar otra clave" style="padding: 10px 14px; background: #e2e8f0; border: 1px solid #cbd5e1; border-radius: 6px; cursor: pointer; font-weight: bold;">🎲</button>
                            </div>
                            <small style="color: #64748b; font-size: 11px;">Al ingresar por primera vez deberá crear su propia clave y volver a iniciar sesión.</small>
                        </div>

                        <div style="display: flex; gap: 10px;">
                            <button onclick="guardarPersonalAlpha('cobrador')" id="cob-btn-guardar" style="flex: 1; padding: 12px; background: #059669; color: white; border: none; border-radius: 8px; font-weight: 900; font-size: 14px; cursor: pointer;">
                                💾 Guardar y Enviar Acceso
                            </button>
                            <button onclick="limpiarFormPersonal('cobrador')" id="cob-btn-cancelar" style="display: none; padding: 12px 15px; background: #64748b; color: white; border: none; border-radius: 8px; font-weight: bold; cursor: pointer;">
                                Cancelar
                            </button>
                        </div>
                    </div>

                    <!-- Lista Cobradores -->
                    <div style="flex: 1.5; min-width: 340px; background: white; border: 1px solid #e2e8f0; padding: 22px; border-radius: 10px; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.05);">
                        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 15px; border-bottom: 1px solid #f1f5f9; padding-bottom: 10px;">
                            <h3 id="cob-lista-titulo" style="margin: 0; color: #0f172a; font-size: 16px;">📋 Cobradores Activos</h3>
                            <span id="cob-contador" style="background: #dcfce7; color: #15803d; padding: 4px 12px; border-radius: 20px; font-size: 12px; font-weight: 900;">0</span>
                        </div>
                        <div id="cob-lista-contenedor" style="display: flex; flex-direction: column; gap: 12px;">
                            <div style="text-align: center; color: #94a3b8; padding: 25px;">⏳ Cargando cobradores...</div>
                        </div>
                    </div>
                </div>

                <!-- FILA INFERIOR: CENTRO DE ASIGNACIÓN Y TRASPASO DE CARTERA -->
                <div style="background: white; border: 1px solid #cbd5e1; border-top: 5px solid #f59e0b; padding: 22px; border-radius: 10px; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.05);">
                    <h3 style="margin: 0 0 6px 0; color: #0f172a; font-size: 17px;">🔁 Asignar o Traspasar Cartera de Clientes</h3>
                    <p style="margin: 0 0 18px 0; font-size: 13px; color: #64748b;">Ceda clientes puntuales desde su cartera privada a un cobrador, recupérelos a Gerencia, o transfiera una ruta completa entre cobradores con respaldo en auditoría.</p>

                    <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 15px; margin-bottom: 15px;">
                        <div>
                            <label style="display: block; font-size: 12px; font-weight: bold; color: #475569; margin-bottom: 5px;">1. Cartera de Origen *</label>
                            <select id="trasp-origen" onchange="actualizarClientesOrigenTraspaso()" style="width: 100%; padding: 10px; border: 1px solid #cbd5e1; border-radius: 6px; background: #f8fafc; font-weight: bold;">
                                <option value="GERENTE">👑 Cartera Privada (Gerente)</option>
                            </select>
                        </div>

                        <div>
                            <label style="display: block; font-size: 12px; font-weight: bold; color: #475569; margin-bottom: 5px;">2. ¿Qué desea traspasar? *</label>
                            <select id="trasp-cliente" style="width: 100%; padding: 10px; border: 1px solid #cbd5e1; border-radius: 6px; background: white;">
                                <option value="">-- Seleccione un cliente --</option>
                            </select>
                        </div>

                        <div>
                            <label style="display: block; font-size: 12px; font-weight: bold; color: #475569; margin-bottom: 5px;">3. Cartera de Destino *</label>
                            <select id="trasp-destino" style="width: 100%; padding: 10px; border: 1px solid #cbd5e1; border-radius: 6px; background: #f0fdf4; font-weight: bold;">
                                <option value="">-- Seleccione destino --</option>
                            </select>
                        </div>
                    </div>

                    <div style="display: flex; gap: 12px; flex-wrap: wrap; align-items: flex-end;">
                        <div style="flex: 2; min-width: 240px;">
                            <label style="display: block; font-size: 12px; font-weight: bold; color: #475569; margin-bottom: 5px;">Motivo / Observación de Auditoría</label>
                            <input type="text" id="trasp-motivo" placeholder="Ej: Asignación inicial de ruta / Vacaciones del cobrador" style="width: 100%; padding: 10px; border: 1px solid #cbd5e1; border-radius: 6px; box-sizing: border-box;">
                        </div>
                        <button onclick="ejecutarTraspasoCarteraAlpha()" style="padding: 11px 22px; background: #d97706; color: white; border: none; border-radius: 8px; font-weight: 900; font-size: 14px; cursor: pointer; white-space: nowrap;">
                            🔁 Ejecutar Traspaso Oficial
                        </button>
                    </div>

                    <div style="margin-top: 20px; border-top: 1px dashed #cbd5e1; padding-top: 15px;">
                        <h4 style="margin: 0 0 10px 0; font-size: 13px; color: #475569; text-transform: uppercase;">📜 Últimos Traspasos Registrados</h4>
                        <div id="trasp-historial-lista" style="display: flex; flex-direction: column; gap: 8px; max-height: 220px; overflow-y: auto;">
                            <div style="color: #94a3b8; font-size: 12px;">Cargando bitácora...</div>
                        </div>
                    </div>
                </div>
            </div>
        `;
        regenerarClaveInput('cob-clave');
    }

    try {
        await sincronizarDatosPersonalAlpha();
        poblarSelectorSupervisoresParaCobrador();
        renderizarListaCobradores();
        poblarSelectoresTraspaso();
        await cargarBitacoraTraspasosAlpha();
    } catch (err) {
        alert('❌ Error cargando cobradores: ' + err.message);
    }
};

function poblarSelectorSupervisoresParaCobrador() {
    const sel = document.getElementById('cob-supervisor-id');
    if (!sel) return;
    const valorActual = sel.value;
    const supervisores = cachePersonalAlpha.filter(p => p.rol === 'supervisor' && p.estado === 'activo');
    sel.innerHTML = '<option value="">-- Sin supervisor asignado (Reporta directo a Gerencia) --</option>';
    supervisores.forEach(s => {
        sel.innerHTML += `<option value="${s.id}">👔 ${s.nombres} ${s.apellidos} (${s.usuario})</option>`;
    });
    if (valorActual) sel.value = valorActual;
}

function renderizarListaCobradores() {
    const cont = document.getElementById('cob-lista-contenedor');
    const lblCont = document.getElementById('cob-contador');
    const lblTit = document.getElementById('cob-lista-titulo');
    const btnToggle = document.getElementById('btn-toggle-inactivos-cob');
    if (!cont) return;

    const estadoBuscado = mostrarInactivosCob ? 'inactivo' : 'activo';
    if (lblTit) lblTit.innerText = mostrarInactivosCob ? '🗂️ Cobradores Inactivos' : '📋 Cobradores Activos';
    if (btnToggle) btnToggle.innerText = mostrarInactivosCob ? '🏍️ Ver Activos' : '🗂️ Ver Inactivos';

    const lista = cachePersonalAlpha.filter(p => p.rol === 'cobrador' && p.estado === estadoBuscado);
    if (lblCont) lblCont.innerText = `${lista.length} Registrado(s)`;

    if (lista.length === 0) {
        cont.innerHTML = `<div style="text-align: center; color: #94a3b8; padding: 30px; background: #f8fafc; border-radius: 8px; border: 1px dashed #cbd5e1;">No hay cobradores ${estadoBuscado}s en este momento.</div>`;
        return;
    }

    cont.innerHTML = lista.map(cob => {
        const sup = cachePersonalAlpha.find(s => s.id == cob.supervisor_id);
        const nombreSup = sup ? `${sup.nombres} ${sup.apellidos}` : 'Directo a Gerencia';

        const clientesRuta = cacheClientesPersonal.filter(c => c.cobrador_id == cob.id);
        const creditosRuta = cacheCreditosActivosPersonal.filter(cr => cr.cobrador_id == cob.id);

        const badgeClave = cob.debe_cambiar_clave
            ? `<span style="background: #fef3c7; color: #b45309; padding: 2px 8px; border-radius: 12px; font-size: 11px; font-weight: bold;">🔒 Clave Temporal (${cob.clave})</span>`
            : `<span style="background: #dcfce7; color: #15803d; padding: 2px 8px; border-radius: 12px; font-size: 11px; font-weight: bold;">✅ Clave Personal Activa</span>`;

        const botones = cob.estado === 'activo'
            ? `
                <button onclick="verRutaCobradorAlpha(${cob.id})" style="padding: 6px 10px; background: #ecfdf5; color: #047857; border: 1px solid #a7f3d0; border-radius: 6px; font-size: 12px; font-weight: bold; cursor: pointer;">👁️ Ver Ruta</button>
                <button onclick="editarPersonalAlpha(${cob.id}, 'cobrador')" style="padding: 6px 10px; background: #e0f2fe; color: #0369a1; border: 1px solid #bae6fd; border-radius: 6px; font-size: 12px; font-weight: bold; cursor: pointer;">✏️ Editar</button>
                <button onclick="resetearClavePersonalAlpha(${cob.id})" style="padding: 6px 10px; background: #fef3c7; color: #b45309; border: 1px solid #fde68a; border-radius: 6px; font-size: 12px; font-weight: bold; cursor: pointer;">🔑 Reset Clave</button>
                <button onclick="cambiarEstadoPersonalAlpha(${cob.id}, 'inactivo', 'cobrador')" style="padding: 6px 10px; background: #fee2e2; color: #b91c1c; border: 1px solid #fecaca; border-radius: 6px; font-size: 12px; font-weight: bold; cursor: pointer;">🚫 Baja</button>
              `
            : `
                <button onclick="cambiarEstadoPersonalAlpha(${cob.id}, 'activo', 'cobrador')" style="padding: 6px 12px; background: #10b981; color: white; border: none; border-radius: 6px; font-size: 12px; font-weight: bold; cursor: pointer;">♻️ Reactivar</button>
              `;

        return `
            <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-left: 5px solid ${cob.estado === 'activo' ? '#059669' : '#94a3b8'}; padding: 15px; border-radius: 8px;">
                <div style="display: flex; justify-content: space-between; align-items: flex-start; flex-wrap: wrap; gap: 8px;">
                    <div>
                        <div style="font-size: 16px; font-weight: 900; color: #0f172a;">🏍️ ${cob.nombres} ${cob.apellidos}</div>
                        <div style="font-size: 12px; color: #475569; margin-top: 3px;">
                            🪪 Cédula: <strong>${cob.cedula}</strong> &nbsp;|&nbsp; 📱 Tel: <strong>${cob.telefono || 'S/N'}</strong> &nbsp;|&nbsp; 👤 Usuario: <strong style="color: #059669;">${cob.usuario}</strong>
                        </div>
                    </div>
                    <div>${badgeClave}</div>
                </div>

                <div style="margin-top: 10px; display: flex; gap: 10px; flex-wrap: wrap; font-size: 12px;">
                    <span style="background: white; border: 1px solid #e2e8f0; padding: 4px 10px; border-radius: 6px; color: #334155;">👔 Supervisor: <strong>${nombreSup}</strong></span>
                    <span style="background: #eff6ff; border: 1px solid #bfdbfe; padding: 4px 10px; border-radius: 6px; color: #1d4ed8;">👥 Clientes: <strong>${clientesRuta.length}</strong></span>
                    <span style="background: #fef2f2; border: 1px solid #fecaca; padding: 4px 10px; border-radius: 6px; color: #b91c1c;">💳 Créditos Activos: <strong>${creditosRuta.length}</strong></span>
                </div>

                <div id="detalle-ruta-cob-${cob.id}" style="display: none; margin-top: 10px; background: white; border: 1px dashed #94a3b8; border-radius: 6px; padding: 10px; font-size: 12px;"></div>

                <div style="margin-top: 12px; display: flex; gap: 8px; flex-wrap: wrap;">
                    ${botones}
                </div>
            </div>
        `;
    }).join('');
}

window.verRutaCobradorAlpha = function(cobradorId) {
    const caja = document.getElementById(`detalle-ruta-cob-${cobradorId}`);
    if (!caja) return;

    if (caja.style.display === 'block') {
        caja.style.display = 'none';
        return;
    }

    const clientesRuta = cacheClientesPersonal.filter(c => c.cobrador_id == cobradorId);
    if (clientesRuta.length === 0) {
        caja.innerHTML = '<span style="color: #64748b;">Este cobrador todavía no tiene clientes asignados en su ruta.</span>';
    } else {
        caja.innerHTML = `<strong style="display:block; margin-bottom:6px; color:#0f172a;">Clientes en esta ruta (${clientesRuta.length}):</strong>` +
            clientesRuta.map(cli => {
                const creds = cacheCreditosActivosPersonal.filter(cr => cr.cliente_id == cli.id).length;
                return `<div style="padding: 4px 0; border-bottom: 1px solid #f1f5f9; display: flex; justify-content: space-between;">
                    <span>👤 ${cli.nombres} ${cli.apellidos} (${cli.cedula})</span>
                    <span style="color: #dc2626; font-weight: bold;">${creds} crédito(s) activo(s)</span>
                </div>`;
            }).join('');
    }
    caja.style.display = 'block';
};

// =========================================================================
// 💾 GUARDAR, EDITAR, RESETEAR CLAVE Y CAMBIAR ESTADO (AMBOS ROLES)
// =========================================================================
window.guardarPersonalAlpha = async function(rol) {
    const p = rol === 'supervisor' ? 'sup' : 'cob';
    const editId = document.getElementById(`${p}-edit-id`).value.trim();
    const nombres = document.getElementById(`${p}-nombres`).value.trim().toUpperCase();
    const apellidos = document.getElementById(`${p}-apellidos`).value.trim().toUpperCase();
    const cedula = document.getElementById(`${p}-cedula`).value.trim();
    const telefono = document.getElementById(`${p}-telefono`).value.trim();
    const usuario = document.getElementById(`${p}-usuario`).value.trim().toLowerCase();
    const clave = document.getElementById(`${p}-clave`).value.trim();
    const supervisorId = rol === 'cobrador' ? (document.getElementById('cob-supervisor-id').value || null) : null;

    if (!nombres || !apellidos || !cedula || !usuario) {
        alert('⚠️ Complete Nombres, Apellidos, Cédula y Usuario.');
        return;
    }

    if (!editId && clave.length < 4) {
        alert('⚠️ La clave temporal debe tener al menos 4 caracteres.');
        return;
    }

    const db = getDbPersonal();

    try {
        if (editId) {
            const payload = { nombres, apellidos, cedula, telefono, usuario };
            if (rol === 'cobrador') payload.supervisor_id = supervisorId ? parseInt(supervisorId) : null;

            const { error } = await db.from('personal').update(payload).eq('id', parseInt(editId));
            if (error) {
                if (error.code === '23505') throw new Error('Ya existe otro usuario con esa Cédula o ese nombre de Usuario.');
                throw error;
            }

            alert('✅ Datos actualizados correctamente.');
            limpiarFormPersonal(rol);
        } else {
            const payload = {
                nombres,
                apellidos,
                cedula,
                telefono,
                usuario,
                clave,
                debe_cambiar_clave: true,
                rol,
                supervisor_id: supervisorId ? parseInt(supervisorId) : null,
                estado: 'activo'
            };

            const { error } = await db.from('personal').insert([payload]);
            if (error) {
                if (error.code === '23505') throw new Error('Ya existe un registro con esa Cédula o ese Usuario.');
                throw error;
            }

            limpiarFormPersonal(rol);
            await notificarCredencialesPersonal({
                rol,
                nombres,
                apellidos,
                telefono,
                usuario,
                claveTemporal: clave,
                esReseteo: false
            });
        }

        await sincronizarDatosPersonalAlpha();
        if (rol === 'supervisor') renderizarListaSupervisores();
        else {
            poblarSelectorSupervisoresParaCobrador();
            renderizarListaCobradores();
            poblarSelectoresTraspaso();
        }
    } catch (err) {
        alert('❌ Error al guardar: ' + err.message);
    }
};

window.editarPersonalAlpha = function(id, rol) {
    const persona = cachePersonalAlpha.find(x => x.id == id);
    if (!persona) return;
    const p = rol === 'supervisor' ? 'sup' : 'cob';

    document.getElementById(`${p}-edit-id`).value = persona.id;
    document.getElementById(`${p}-nombres`).value = persona.nombres || '';
    document.getElementById(`${p}-apellidos`).value = persona.apellidos || '';
    document.getElementById(`${p}-cedula`).value = persona.cedula || '';
    document.getElementById(`${p}-telefono`).value = persona.telefono || '';

    const inpUser = document.getElementById(`${p}-usuario`);
    inpUser.value = persona.usuario || '';
    inpUser.dataset.manual = '1';

    if (rol === 'cobrador') {
        document.getElementById('cob-supervisor-id').value = persona.supervisor_id || '';
    }

    document.getElementById(`${p}-caja-clave`).style.display = 'none';
    document.getElementById(`${p}-form-titulo`).innerText = `✏️ Editando: ${persona.nombres} ${persona.apellidos}`;
    document.getElementById(`${p}-btn-guardar`).innerText = '💾 Guardar Cambios';
    document.getElementById(`${p}-btn-cancelar`).style.display = 'inline-block';
};

window.limpiarFormPersonal = function(rol) {
    const p = rol === 'supervisor' ? 'sup' : 'cob';
    document.getElementById(`${p}-edit-id`).value = '';
    document.getElementById(`${p}-nombres`).value = '';
    document.getElementById(`${p}-apellidos`).value = '';
    document.getElementById(`${p}-cedula`).value = '';
    document.getElementById(`${p}-telefono`).value = '';

    const inpUser = document.getElementById(`${p}-usuario`);
    inpUser.value = '';
    inpUser.dataset.manual = '';

    if (rol === 'cobrador') document.getElementById('cob-supervisor-id').value = '';

    document.getElementById(`${p}-caja-clave`).style.display = 'block';
    regenerarClaveInput(`${p}-clave`);
    document.getElementById(`${p}-form-titulo`).innerText = rol === 'supervisor' ? '➕ Registrar Nuevo Supervisor' : '➕ Registrar Nuevo Cobrador';
    document.getElementById(`${p}-btn-guardar`).innerText = '💾 Guardar y Enviar Acceso';
    document.getElementById(`${p}-btn-cancelar`).style.display = 'none';
};

window.resetearClavePersonalAlpha = async function(id) {
    const persona = cachePersonalAlpha.find(x => x.id == id);
    if (!persona) return;

    const nuevaSugerida = generarClaveTemporalAlpha();
    const nuevaClave = prompt(
        `🔑 RESTABLECER CLAVE TEMPORAL\n\nUsuario: ${persona.nombres} ${persona.apellidos} (${persona.usuario})\n\nConfirme o escriba la nueva clave temporal:`,
        nuevaSugerida
    );

    if (!nuevaClave || nuevaClave.trim().length < 4) return;

    try {
        const db = getDbPersonal();
        const { error } = await db
            .from('personal')
            .update({ clave: nuevaClave.trim(), debe_cambiar_clave: true })
            .eq('id', persona.id);

        if (error) throw error;

        await notificarCredencialesPersonal({
            rol: persona.rol,
            nombres: persona.nombres,
            apellidos: persona.apellidos,
            telefono: persona.telefono,
            usuario: persona.usuario,
            claveTemporal: nuevaClave.trim(),
            esReseteo: true
        });

        await sincronizarDatosPersonalAlpha();
        if (persona.rol === 'supervisor') renderizarListaSupervisores();
        else renderizarListaCobradores();
    } catch (err) {
        alert('❌ Error al restablecer la clave: ' + err.message);
    }
};

window.cambiarEstadoPersonalAlpha = async function(id, nuevoEstado, rol) {
    const persona = cachePersonalAlpha.find(x => x.id == id);
    if (!persona) return;

    if (nuevoEstado === 'inactivo' && rol === 'cobrador') {
        const activos = cacheCreditosActivosPersonal.filter(cr => cr.cobrador_id == id).length;
        const avisoExtra = activos > 0
            ? `\n\n⚠️ ATENCIÓN: Este cobrador aún tiene ${activos} crédito(s) activo(s) en su ruta. Recuerde traspasar su cartera abajo para que otro cobrador continúe cobrando.`
            : '';
        if (!confirm(`¿Desea dar de baja a ${persona.nombres} ${persona.apellidos}? Ya no podrá ingresar al sistema.${avisoExtra}`)) return;
    } else if (nuevoEstado === 'inactivo') {
        if (!confirm(`¿Desea dar de baja al supervisor ${persona.nombres} ${persona.apellidos}? Sus cobradores quedarán reportando directo a Gerencia.`)) return;
    }

    try {
        const db = getDbPersonal();
        if (nuevoEstado === 'inactivo' && rol === 'supervisor') {
            await db.from('personal').update({ supervisor_id: null }).eq('supervisor_id', id);
        }

        const { error } = await db.from('personal').update({ estado: nuevoEstado }).eq('id', id);
        if (error) throw error;

        await sincronizarDatosPersonalAlpha();
        if (rol === 'supervisor') renderizarListaSupervisores();
        else {
            renderizarListaCobradores();
            poblarSelectoresTraspaso();
        }
    } catch (err) {
        alert('❌ Error cambiando estado: ' + err.message);
    }
};

window.alternarInactivosPersonal = function(rol) {
    if (rol === 'supervisor') {
        mostrarInactivosSup = !mostrarInactivosSup;
        renderizarListaSupervisores();
    } else {
        mostrarInactivosCob = !mostrarInactivosCob;
        renderizarListaCobradores();
    }
};

// =========================================================================
// 🔁 MOTOR DE TRASPASO Y ASIGNACIÓN DE CARTERA
// =========================================================================
function poblarSelectoresTraspaso() {
    const selOrigen = document.getElementById('trasp-origen');
    const selDestino = document.getElementById('trasp-destino');
    if (!selOrigen || !selDestino) return;

    const cobradoresTodos = cachePersonalAlpha.filter(p => p.rol === 'cobrador');
    const cobradoresActivos = cobradoresTodos.filter(p => p.estado === 'activo');

    selOrigen.innerHTML = '<option value="GERENTE">👑 Cartera Privada (Gerente)</option>';
    cobradoresTodos.forEach(c => {
        const tag = c.estado === 'inactivo' ? ' [INACTIVO]' : '';
        selOrigen.innerHTML += `<option value="${c.id}">🏍️ ${c.nombres} ${c.apellidos}${tag}</option>`;
    });

    selDestino.innerHTML = '<option value="">-- Seleccione destino --</option>';
    selDestino.innerHTML += '<option value="GERENTE">👑 Devolver a Cartera Privada (Gerente)</option>';
    cobradoresActivos.forEach(c => {
        selDestino.innerHTML += `<option value="${c.id}">🏍️ ${c.nombres} ${c.apellidos}</option>`;
    });

    actualizarClientesOrigenTraspaso();
}

window.actualizarClientesOrigenTraspaso = function() {
    const origen = document.getElementById('trasp-origen')?.value;
    const selCli = document.getElementById('trasp-cliente');
    if (!selCli) return;

    const clientesFiltrados = origen === 'GERENTE'
        ? cacheClientesPersonal.filter(c => !c.cobrador_id)
        : cacheClientesPersonal.filter(c => c.cobrador_id == origen);

    selCli.innerHTML = '<option value="">-- Seleccione un cliente --</option>';

    // Solo permitimos traspaso masivo cuando el origen es un cobrador (protege la cartera privada del Gerente)
    if (origen !== 'GERENTE' && clientesFiltrados.length > 0) {
        selCli.innerHTML += `<option value="TODOS">📦 TODA LA RUTA COMPLETA (${clientesFiltrados.length} clientes)</option>`;
    }

    clientesFiltrados.forEach(cli => {
        const cantCred = cacheCreditosActivosPersonal.filter(cr => cr.cliente_id == cli.id).length;
        const txtCred = cantCred > 0 ? ` — [${cantCred} créd. activo(s)]` : '';
        selCli.innerHTML += `<option value="${cli.id}">👤 ${cli.nombres} ${cli.apellidos} (${cli.cedula})${txtCred}</option>`;
    });
};

window.ejecutarTraspasoCarteraAlpha = async function() {
    const origen = document.getElementById('trasp-origen').value;
    const seleccion = document.getElementById('trasp-cliente').value;
    const destino = document.getElementById('trasp-destino').value;
    const motivo = document.getElementById('trasp-motivo').value.trim();

    if (!seleccion) {
        alert('⚠️ Seleccione un cliente o la ruta completa a traspasar.');
        return;
    }
    if (!destino) {
        alert('⚠️ Seleccione la cartera de destino.');
        return;
    }
    if (origen === destino) {
        alert('⚠️ El origen y el destino no pueden ser el mismo.');
        return;
    }

    const nuevoCobradorId = destino === 'GERENTE' ? null : parseInt(destino);
    const anteriorCobradorId = origen === 'GERENTE' ? null : parseInt(origen);
    const db = getDbPersonal();

    const nombreDestino = destino === 'GERENTE'
        ? 'CARTERA PRIVADA (GERENTE)'
        : (() => {
            const p = cachePersonalAlpha.find(x => x.id == destino);
            return p ? `${p.nombres} ${p.apellidos}` : 'COBRADOR';
        })();

    try {
        if (seleccion === 'TODOS') {
            const clientesOrigen = cacheClientesPersonal.filter(c => c.cobrador_id == anteriorCobradorId);
            if (!confirm(`⚠️ TRASPASO MASIVO DE RUTA\n\nSe moverán ${clientesOrigen.length} cliente(s) y todos sus créditos activos hacia:\n👉 ${nombreDestino}\n\n¿Confirmar traspaso oficial?`)) return;

            const { error: errCli } = await db
                .from('clientes')
                .update({ cobrador_id: nuevoCobradorId })
                .eq('cobrador_id', anteriorCobradorId);
            if (errCli) throw errCli;

            const { error: errCred } = await db
                .from('creditos')
                .update({ cobrador_id: nuevoCobradorId })
                .eq('cobrador_id', anteriorCobradorId)
                .in('estado', ['activo', 'congelado']);
            if (errCred) throw errCred;

            await db.from('historial_traspasos_cartera').insert([{
                cliente_id: null,
                credito_id: null,
                cobrador_anterior_id: anteriorCobradorId,
                cobrador_nuevo_id: nuevoCobradorId,
                motivo: `[TRASPASO MASIVO: ${clientesOrigen.length} clientes] ${motivo || 'Reasignación de ruta'}`,
                realizado_por: 'GERENTE'
            }]);

            alert(`✅ Ruta traspasada exitosamente (${clientesOrigen.length} clientes ahora pertenecen a ${nombreDestino}).`);
        } else {
            const clienteId = parseInt(seleccion);
            const cli = cacheClientesPersonal.find(c => c.id == clienteId);
            const nomCli = cli ? `${cli.nombres} ${cli.apellidos}` : `Cliente #${clienteId}`;

            if (!confirm(`¿Confirmar traspaso de ${nomCli} y sus créditos activos hacia ${nombreDestino}?`)) return;

            const { error: errCli } = await db
                .from('clientes')
                .update({ cobrador_id: nuevoCobradorId })
                .eq('id', clienteId);
            if (errCli) throw errCli;

            const { error: errCred } = await db
                .from('creditos')
                .update({ cobrador_id: nuevoCobradorId })
                .eq('cliente_id', clienteId)
                .in('estado', ['activo', 'congelado']);
            if (errCred) throw errCred;

            await db.from('historial_traspasos_cartera').insert([{
                cliente_id: clienteId,
                credito_id: null,
                cobrador_anterior_id: anteriorCobradorId,
                cobrador_nuevo_id: nuevoCobradorId,
                motivo: motivo || 'Asignación de cartera',
                realizado_por: 'GERENTE'
            }]);

            alert(`✅ ${nomCli} fue asignado correctamente a ${nombreDestino}.`);
        }

        document.getElementById('trasp-motivo').value = '';
        await sincronizarDatosPersonalAlpha();
        renderizarListaCobradores();
        poblarSelectoresTraspaso();
        await cargarBitacoraTraspasosAlpha();
    } catch (err) {
        alert('❌ Error al ejecutar traspaso: ' + err.message);
    }
};

async function cargarBitacoraTraspasosAlpha() {
    const cont = document.getElementById('trasp-historial-lista');
    if (!cont) return;

    try {
        const db = getDbPersonal();
        const { data, error } = await db
            .from('historial_traspasos_cartera')
            .select('*')
            .order('fecha_traspaso', { ascending: false })
            .limit(10);

        if (error) throw error;

        if (!data || data.length === 0) {
            cont.innerHTML = '<div style="color: #94a3b8; font-size: 12px;">Aún no se han realizado traspasos de cartera.</div>';
            return;
        }

        const nombreDe = (id) => {
            if (!id) return '👑 Gerencia';
            const p = cachePersonalAlpha.find(x => x.id == id);
            return p ? `🏍️ ${p.nombres} ${p.apellidos}` : `ID #${id}`;
        };

        cont.innerHTML = data.map(h => {
            const f = new Date(h.fecha_traspaso).toLocaleString('es-EC', { dateStyle: 'short', timeStyle: 'short' });
            const cli = h.cliente_id ? cacheClientesPersonal.find(c => c.id == h.cliente_id) : null;
            const sujeto = cli ? `👤 ${cli.nombres} ${cli.apellidos}` : '📦 Cartera';
            return `
                <div style="background: #f8fafc; border: 1px solid #e2e8f0; padding: 8px 12px; border-radius: 6px; font-size: 12px; display: flex; justify-content: space-between; flex-wrap: wrap; gap: 6px;">
                    <div><strong>${sujeto}</strong>: ${nombreDe(h.cobrador_anterior_id)} ➡️ <strong>${nombreDe(h.cobrador_nuevo_id)}</strong> <span style="color:#64748b;">(${h.motivo || 'Sin motivo'})</span></div>
                    <span style="color: #94a3b8;">📅 ${f}</span>
                </div>
            `;
        }).join('');
    } catch (err) {
        cont.innerHTML = `<div style="color: #ef4444; font-size: 12px;">Error cargando bitácora: ${err.message}</div>`;
    }
}