// =========================================================================
// 📝 MÓDULO UNIFICADO DE SOLICITUDES A GERENCIA (MÓVIL + PC)
// Archivo: modulos/solicitudes.js
// =========================================================================

window.cacheClientesSolCobrador = [];
window.cacheCreditosSolCobrador = [];
window.cacheBuzonGerenciaAlpha = [];
window.tabBuzonGerenciaAlpha = 'PENDIENTE';

function getDbSolicitudesAlpha() {
    return window.supabaseClient || (typeof supabaseClient !== 'undefined' ? supabaseClient : null);
}

function getSesionSolicitudesAlpha() {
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

function escHtmlSolAlpha(txt) {
    return String(txt ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

function obtenerSaludoPorHoraAlpha() {
    const h = new Date().getHours();
    if (h < 12) return 'Buenos días';
    if (h < 19) return 'Buenas tardes';
    return 'Buenas noches';
}

function formatearFechaSolAlpha(iso) {
    if (!iso) return '';
    const f = new Date(iso);
    if (isNaN(f.getTime())) return String(iso);
    const dias = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
    const meses = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
    let h = f.getHours();
    const ampm = h >= 12 ? 'pm' : 'am';
    h = h % 12 || 12;
    return `${dias[f.getDay()]} ${String(f.getDate()).padStart(2, '0')}/${meses[f.getMonth()]}/${String(f.getFullYear()).slice(-2)} ${h}:${String(f.getMinutes()).padStart(2, '0')} ${ampm}`;
}

function etiquetaTipoSolicitudAlpha(tipo) {
    if (tipo === 'ERROR_PAGO') return { txt: '✏️ CORRECCIÓN DE PAGO', bg: '#fef3c7', col: '#92400e' };
    if (tipo === 'ERROR_CREDITO') return { txt: '💳 ERROR EN CRÉDITO', bg: '#fee2e2', col: '#991b1b' };
    if (tipo === 'PERMISO_AUSENCIA') return { txt: '📅 PERMISO / AUSENCIA', bg: '#e0f2fe', col: '#075985' };
    return { txt: '📝 SOLICITUD', bg: '#f1f5f9', col: '#334155' };
}

// =========================================================================
// 🏍️ 1. VISTA DEL COBRADOR (MÓVIL): REDACTOR FORMAL + HISTORIAL
// =========================================================================
window.abrirModuloSolicitudesCobradorMovil = async function() {
    const sesion = getSesionSolicitudesAlpha();
    if (!sesion || sesion.rol !== 'cobrador') {
        window.abrirBuzonSolicitudesGerencia();
        return;
    }

    window.scrollTo(0, 0);
    const vInicio = document.getElementById('vista-inicio');
    const vMod = document.getElementById('vista-modulos');
    if (vInicio) vInicio.style.display = 'none';
    if (!vMod) return;
    vMod.style.display = 'block';

    const estiloLbl = 'display:block; font-size:11px; font-weight:800; color:#475569; margin-bottom:5px;';
    const estiloInp = 'width:100%; padding:11px 12px; border:1px solid #cbd5e1; border-radius:8px; font-size:13px; color:#0f172a; background:#ffffff; box-sizing:border-box; outline:none;';
    const hoyISO = new Date().toLocaleDateString('en-CA');

    vMod.innerHTML = `
        <div style="padding: 16px; padding-bottom: 95px; background-color: var(--fondo); min-height: 100vh;">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:14px;">
                <button onclick="abrirModulo('inicio')" style="background:#0f172a; color:white; border:none; padding:8px 12px; border-radius:8px; font-size:12px; font-weight:bold; cursor:pointer;">← Inicio</button>
                <button onclick="cargarMisSolicitudesCobradorAlpha()" style="background:#0284c7; color:white; border:none; padding:8px 12px; border-radius:8px; font-size:12px; font-weight:bold; cursor:pointer;">🔄 Actualizar</button>
            </div>

            <div style="margin-bottom:14px;">
                <h2 style="margin:0; font-size:20px; color:#0f172a; font-weight:900;">📝 Solicitudes a Gerencia</h2>
                <div style="color:#64748b; font-size:12px; margin-top:2px;">Reporta correcciones o solicita permisos con respaldo formal.</div>
            </div>

            <!-- FORMULARIO DE SOLICITUD -->
            <div style="background:white; border:1px solid #e2e8f0; border-radius:14px; padding:16px; margin-bottom:16px; box-shadow:0 2px 8px rgba(15,23,42,0.04);">
                <div style="margin-bottom:12px;">
                    <label style="${estiloLbl}">1. Tipo de Solicitud *</label>
                    <select id="sol-tipo-movil" onchange="actualizarCamposSolicitudAlpha()" style="${estiloInp} background:#f8fafc; font-weight:800; border:1.5px solid #0284c7;">
                        <option value="ERROR_PAGO">✏️ Corrección de Pago / Abono mal digitado</option>
                        <option value="ERROR_CREDITO">💳 Corrección o Anulación de Crédito</option>
                        <option value="PERMISO_AUSENCIA">📅 Permiso / Ausencia de Ruta</option>
                    </select>
                </div>

                <!-- BLOQUE A: ERROR DE PAGO -->
                <div id="sol-bloque-pago">
                    <div style="margin-bottom:12px;">
                        <label style="${estiloLbl}">Cliente afectado (Mi Ruta) *</label>
                        <select id="sol-pago-cliente" onchange="actualizarVistaPreviaCartaAlpha()" style="${estiloInp} background:#f8fafc; font-weight:700;">
                            <option value="">⏳ Cargando tus clientes...</option>
                        </select>
                    </div>
                    <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px; margin-bottom:12px;">
                        <div>
                            <label style="${estiloLbl}">Digitado por error ($)*</label>
                            <input type="number" step="0.01" id="sol-monto-erroneo" oninput="actualizarVistaPreviaCartaAlpha()" placeholder="Ej: 5.00" style="${estiloInp} border-color:#fca5a5; font-weight:900; color:#dc2626;">
                        </div>
                        <div>
                            <label style="${estiloLbl}">Valor correcto ($)*</label>
                            <input type="number" step="0.01" id="sol-monto-correcto" oninput="actualizarVistaPreviaCartaAlpha()" placeholder="Ej: 4.00" style="${estiloInp} border-color:#86efac; font-weight:900; color:#059669;">
                        </div>
                    </div>
                </div>

                <!-- BLOQUE B: ERROR DE CRÉDITO -->
                <div id="sol-bloque-credito" style="display:none;">
                    <div style="margin-bottom:12px;">
                        <label style="${estiloLbl}">Crédito involucrado (Mi Ruta) *</label>
                        <select id="sol-cred-select" onchange="actualizarVistaPreviaCartaAlpha()" style="${estiloInp} background:#f8fafc; font-weight:700;">
                            <option value="">⏳ Cargando tus créditos...</option>
                        </select>
                    </div>
                    <div style="margin-bottom:12px;">
                        <label style="${estiloLbl}">Acción solicitada *</label>
                        <select id="sol-cred-accion" onchange="actualizarVistaPreviaCartaAlpha()" style="${estiloInp} background:#f8fafc; font-weight:700;">
                            <option value="Corregir el monto o condiciones del crédito">✏️ Corregir monto o condiciones</option>
                            <option value="Anular el crédito registrado por error">🚫 Anular el crédito por error</option>
                        </select>
                    </div>
                </div>

                <!-- BLOQUE C: PERMISO / AUSENCIA -->
                <div id="sol-bloque-permiso" style="display:none;">
                    <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px; margin-bottom:12px;">
                        <div>
                            <label style="${estiloLbl}">Fecha desde *</label>
                            <input type="date" id="sol-fecha-desde" value="${hoyISO}" onchange="actualizarVistaPreviaCartaAlpha()" style="${estiloInp}">
                        </div>
                        <div>
                            <label style="${estiloLbl}">Fecha hasta</label>
                            <input type="date" id="sol-fecha-hasta" value="${hoyISO}" onchange="actualizarVistaPreviaCartaAlpha()" style="${estiloInp}">
                        </div>
                    </div>
                    <div style="margin-bottom:12px;">
                        <label style="${estiloLbl}">Cobertura de la Ruta *</label>
                        <select id="sol-tipo-cobertura" onchange="actualizarCamposSolicitudAlpha()" style="${estiloInp} background:#f8fafc; font-weight:700;">
                            <option value="ADMINISTRADOR">👑 Dejar a disposición del Administrador</option>
                            <option value="SUPLENTE">👤 Proponer un suplente de confianza</option>
                        </select>
                    </div>
                    <div id="sol-datos-suplente" style="display:none; background:#f8fafc; border:1px dashed #94a3b8; border-radius:8px; padding:10px; margin-bottom:12px;">
                        <div style="margin-bottom:8px;">
                            <label style="${estiloLbl}">Nombre completo del suplente *</label>
                            <input type="text" id="sol-suplente-nombre" oninput="actualizarVistaPreviaCartaAlpha()" placeholder="Ej: Carlos Mendoza" style="${estiloInp}">
                        </div>
                        <div>
                            <label style="${estiloLbl}">Teléfono del suplente *</label>
                            <input type="tel" id="sol-suplente-tel" oninput="actualizarVistaPreviaCartaAlpha()" placeholder="Ej: 099XXXXXXX" style="${estiloInp}">
                        </div>
                    </div>
                </div>

                <!-- DETALLE ADICIONAL -->
                <div style="margin-bottom:14px;">
                    <label id="sol-lbl-detalle" style="${estiloLbl}">Detalle / Motivo adicional (opcional)</label>
                    <textarea id="sol-detalle-extra" rows="2" oninput="actualizarVistaPreviaCartaAlpha()" placeholder="Ej: Me equivoqué al digitar el abono de hoy." style="${estiloInp} resize:vertical;"></textarea>
                </div>

                <!-- VISTA PREVIA DE CARTA FORMAL -->
                <div style="background:#f8fafc; border:1px solid #cbd5e1; border-left:4px solid #0f172a; border-radius:10px; padding:12px; margin-bottom:14px;">
                    <div style="font-size:10px; font-weight:900; color:#0f172a; text-transform:uppercase; margin-bottom:6px; letter-spacing:0.4px;">📄 Vista Previa del Escrito Oficial</div>
                    <div id="sol-vista-previa-carta" style="font-size:12px; color:#334155; white-space:pre-line; line-height:1.5;"></div>
                </div>

                <button id="btn-enviar-solicitud-alpha" onclick="enviarSolicitudCobradorAlpha()" style="width:100%; padding:15px; background:linear-gradient(135deg, #0284c7 0%, #0369a1 100%); color:white; border:none; border-radius:10px; font-weight:900; font-size:14px; box-shadow:0 4px 10px rgba(2,132,199,0.28); cursor:pointer;">
                    📤 ENVIAR SOLICITUD A GERENCIA
                </button>
            </div>

            <!-- HISTORIAL DE MIS SOLICITUDES -->
            <div style="background:white; border:1px solid #e2e8f0; border-radius:14px; padding:16px; box-shadow:0 2px 8px rgba(15,23,42,0.04);">
                <div style="font-size:12px; font-weight:900; color:#2563eb; text-transform:uppercase; border-bottom:1px solid #f1f5f9; padding-bottom:10px; margin-bottom:12px;">
                    📜 MIS SOLICITUDES ENVIADAS
                </div>
                <div id="lista-mis-solicitudes-alpha">
                    <div style="text-align:center; padding:15px; color:#94a3b8; font-size:12px;">⏳ Cargando historial...</div>
                </div>
            </div>
        </div>
    `;

    await cargarDatosFormularioSolicitudesAlpha();
    window.actualizarCamposSolicitudAlpha();
    await window.cargarMisSolicitudesCobradorAlpha();
};

async function cargarDatosFormularioSolicitudesAlpha() {
    const db = getDbSolicitudesAlpha();
    const sesion = getSesionSolicitudesAlpha();
    if (!db || !sesion?.id) return;

    try {
        const [resCli, resCred] = await Promise.all([
            db.from('clientes').select('id, nombres, apellidos, cedula').eq('cobrador_id', sesion.id).neq('estado', 'inactivo').order('nombres', { ascending: true }),
            db.from('creditos').select('id, numero_credito_ruta, monto_capital, total_pagar, cliente_id, clientes(nombres, apellidos)').eq('cobrador_id', sesion.id).in('estado', ['activo', 'congelado']).order('id', { ascending: false })
        ]);

        window.cacheClientesSolCobrador = resCli.data || [];
        window.cacheCreditosSolCobrador = resCred.data || [];

        const selCli = document.getElementById('sol-pago-cliente');
        if (selCli) {
            selCli.innerHTML = '<option value="">-- Seleccione el cliente --</option>';
            window.cacheClientesSolCobrador.forEach(c => {
                const nom = `${c.nombres || ''} ${c.apellidos || ''}`.trim().toUpperCase();
                selCli.insertAdjacentHTML('beforeend', `<option value="${c.id}" data-nombre="${escHtmlSolAlpha(nom)}">👤 ${escHtmlSolAlpha(nom)}</option>`);
            });
        }

        const selCred = document.getElementById('sol-cred-select');
        if (selCred) {
            selCred.innerHTML = '<option value="">-- Seleccione el crédito --</option>';
            window.cacheCreditosSolCobrador.forEach(cr => {
                const nom = `${cr.clientes?.nombres || ''} ${cr.clientes?.apellidos || ''}`.trim().toUpperCase();
                const idVis = cr.numero_credito_ruta || cr.id;
                const txt = `CRÉDITO #${idVis} — ${nom} ($${parseFloat(cr.monto_capital || 0).toFixed(2)})`;
                selCred.insertAdjacentHTML('beforeend', `<option value="${cr.id}" data-cliente-id="${cr.cliente_id}" data-cliente-nombre="${escHtmlSolAlpha(nom)}" data-texto="${escHtmlSolAlpha(txt)}">${escHtmlSolAlpha(txt)}</option>`);
            });
        }
    } catch (e) {
        console.error('Error cargando datos de solicitudes:', e);
    }
}

window.actualizarCamposSolicitudAlpha = function() {
    const tipo = document.getElementById('sol-tipo-movil')?.value || 'ERROR_PAGO';
    const bPago = document.getElementById('sol-bloque-pago');
    const bCred = document.getElementById('sol-bloque-credito');
    const bPerm = document.getElementById('sol-bloque-permiso');
    const bSup = document.getElementById('sol-datos-suplente');
    const lblDet = document.getElementById('sol-lbl-detalle');
    const txtDet = document.getElementById('sol-detalle-extra');

    if (bPago) bPago.style.display = tipo === 'ERROR_PAGO' ? 'block' : 'none';
    if (bCred) bCred.style.display = tipo === 'ERROR_CREDITO' ? 'block' : 'none';
    if (bPerm) bPerm.style.display = tipo === 'PERMISO_AUSENCIA' ? 'block' : 'none';

    if (tipo === 'PERMISO_AUSENCIA') {
        const cob = document.getElementById('sol-tipo-cobertura')?.value || 'ADMINISTRADOR';
        if (bSup) bSup.style.display = cob === 'SUPLENTE' ? 'block' : 'none';
        if (lblDet) lblDet.innerText = 'Motivo del permiso *';
        if (txtDet) txtDet.placeholder = 'Ej: Motivo familiar o diligencia personal este fin de semana.';
    } else if (tipo === 'ERROR_CREDITO') {
        if (lblDet) lblDet.innerText = 'Explique el error cometido *';
        if (txtDet) txtDet.placeholder = 'Ej: Ingresé $100 por error cuando el cliente solo pidió $80.';
    } else {
        if (lblDet) lblDet.innerText = 'Observación adicional (opcional)';
        if (txtDet) txtDet.placeholder = 'Ej: Pago realizado hoy en efectivo, me equivoqué de número.';
    }

    window.actualizarVistaPreviaCartaAlpha();
};

function construirCartaFormalSolicitudAlpha() {
    const sesion = getSesionSolicitudesAlpha();
    const nombreCob = `${sesion?.nombres || ''} ${sesion?.apellidos || ''}`.trim().toUpperCase() || 'COBRADOR';
    const saludo = obtenerSaludoPorHoraAlpha();
    const tipo = document.getElementById('sol-tipo-movil')?.value || 'ERROR_PAGO';
    const detalle = (document.getElementById('sol-detalle-extra')?.value || '').trim();

    if (tipo === 'ERROR_PAGO') {
        const sel = document.getElementById('sol-pago-cliente');
        const cliNom = sel?.selectedOptions?.[0]?.getAttribute('data-nombre') || '[SELECCIONE CLIENTE]';
        const mErr = parseFloat(document.getElementById('sol-monto-erroneo')?.value);
        const mCor = parseFloat(document.getElementById('sol-monto-correcto')?.value);
        const txtErr = isNaN(mErr) ? '$0.00' : `$${mErr.toFixed(2)}`;
        const txtCor = isNaN(mCor) ? '$0.00' : `$${mCor.toFixed(2)}`;
        const lineaExtra = detalle ? `\n• Detalle: ${detalle}` : '';

        return `${saludo}, Sr. Administrador.\n\nMe dirijo a usted muy comedidamente para informar y reconocer que, por un error involuntario al registrar un cobro en mi ruta, ingresé un monto equivocado al cliente ${cliNom}.\n\n• Valor ingresado por error: ${txtErr}\n• Valor real correcto: ${txtCor}${lineaExtra}\n\nPor tal motivo, solicito respetuosamente su revisión y apoyo desde Administración para realizar la corrección correspondiente en el sistema, asumiendo plena responsabilidad por este error.\n\nAgradeciendo de antemano su atención,\n\nAtentamente,\n${nombreCob}\nCobrador de Ruta — Sistema Alpha`;
    }

    if (tipo === 'ERROR_CREDITO') {
        const sel = document.getElementById('sol-cred-select');
        const credTxt = sel?.selectedOptions?.[0]?.getAttribute('data-texto') || '[SELECCIONE CRÉDITO]';
        const accion = document.getElementById('sol-cred-accion')?.value || 'Corregir crédito';
        const lineaDet = detalle || '[Indique el detalle del error]';

        return `${saludo}, Sr. Administrador.\n\nMe dirijo a usted muy comedidamente para informar y reconocer que cometí un error involuntario al registrar un crédito en mi ruta:\n\n• Contrato involucrado: ${credTxt}\n• Gestión solicitada: ${accion}\n• Explicación del error: ${lineaDet}\n\nSolicito respetuosamente su revisión e intervención desde Administración para regularizar dicho registro.\n\nAgradeciendo su comprensión y respaldo,\n\nAtentamente,\n${nombreCob}\nCobrador de Ruta — Sistema Alpha`;
    }

    // PERMISO_AUSENCIA
    const fDesde = document.getElementById('sol-fecha-desde')?.value || '[FECHA]';
    const fHasta = document.getElementById('sol-fecha-hasta')?.value || fDesde;
    const rangoFechas = fDesde === fHasta ? fDesde : `del ${fDesde} al ${fHasta}`;
    const cobertura = document.getElementById('sol-tipo-cobertura')?.value || 'ADMINISTRADOR';
    const supNom = (document.getElementById('sol-suplente-nombre')?.value || '').trim().toUpperCase();
    const supTel = (document.getElementById('sol-suplente-tel')?.value || '').trim();
    const motivoTxt = detalle || '[Indique el motivo del permiso]';

    const textoCob = cobertura === 'SUPLENTE'
        ? `Propongo como suplente a ${supNom || '[NOMBRE SUPLENTE]'} (Tel: ${supTel || '[TELÉFONO]'}), sujeto a su aprobación.`
        : `Dejo mi ruta a entera disposición del Administrador para que usted decida cubrirla ese día o disponer lo pertinente.`;

    return `${saludo}, Sr. Administrador.\n\nMe dirijo a usted muy comedidamente y con la debida anticipación para solicitar un permiso de ausencia en mi ruta de cobro:\n\n• Fecha(s) solicitada(s): ${rangoFechas}\n• Motivo: ${motivoTxt}\n• Cobertura de ruta: ${textoCob}\n\nQuedo atento a su autorización e indicaciones para dejar la ruta en orden.\n\nAtentamente,\n${nombreCob}\nCobrador de Ruta — Sistema Alpha`;
}

window.actualizarVistaPreviaCartaAlpha = function() {
    const el = document.getElementById('sol-vista-previa-carta');
    if (el) el.innerText = construirCartaFormalSolicitudAlpha();
};

window.enviarSolicitudCobradorAlpha = async function() {
    const db = getDbSolicitudesAlpha();
    const sesion = getSesionSolicitudesAlpha();
    if (!db || !sesion?.id) { alert('❌ Sesión no válida.'); return; }

    const tipo = document.getElementById('sol-tipo-movil')?.value || 'ERROR_PAGO';
    const detalle = (document.getElementById('sol-detalle-extra')?.value || '').trim();
    const carta = construirCartaFormalSolicitudAlpha();

    const payload = {
        cobrador_id: sesion.id,
        cobrador_nombre: `${sesion.nombres || ''} ${sesion.apellidos || ''}`.trim().toUpperCase(),
        cobrador_usuario: sesion.usuario || '',
        tipo,
        detalle_adicional: detalle || null,
        carta_formal: carta,
        estado: 'PENDIENTE'
    };

    if (tipo === 'ERROR_PAGO') {
        const sel = document.getElementById('sol-pago-cliente');
        const mErr = parseFloat(document.getElementById('sol-monto-erroneo')?.value);
        const mCor = parseFloat(document.getElementById('sol-monto-correcto')?.value);
        if (!sel?.value) { alert('⚠️ Selecciona el cliente al que le digitaste mal el abono.'); return; }
        if (isNaN(mErr) || mErr < 0 || isNaN(mCor) || mCor < 0) { alert('⚠️ Ingresa el valor digitado por error y el valor correcto.'); return; }
        payload.cliente_id = parseInt(sel.value, 10);
        payload.cliente_nombre = sel.selectedOptions[0].getAttribute('data-nombre') || '';
        payload.monto_erroneo = mErr;
        payload.monto_correcto = mCor;
    } else if (tipo === 'ERROR_CREDITO') {
        const sel = document.getElementById('sol-cred-select');
        if (!sel?.value) { alert('⚠️ Selecciona el crédito involucrado.'); return; }
        if (!detalle) { alert('⚠️ Explica brevemente cuál fue el error cometido en el crédito.'); return; }
        payload.credito_id = parseInt(sel.value, 10);
        payload.cliente_id = parseInt(sel.selectedOptions[0].getAttribute('data-cliente-id'), 10) || null;
        payload.cliente_nombre = sel.selectedOptions[0].getAttribute('data-cliente-nombre') || '';
    } else if (tipo === 'PERMISO_AUSENCIA') {
        const fDesde = document.getElementById('sol-fecha-desde')?.value;
        const fHasta = document.getElementById('sol-fecha-hasta')?.value || fDesde;
        const cobertura = document.getElementById('sol-tipo-cobertura')?.value || 'ADMINISTRADOR';
        const supNom = (document.getElementById('sol-suplente-nombre')?.value || '').trim();
        const supTel = (document.getElementById('sol-suplente-tel')?.value || '').trim();
        if (!fDesde) { alert('⚠️ Indica la fecha en la que necesitas ausentarte.'); return; }
        if (!detalle) { alert('⚠️ Indica el motivo de tu solicitud de permiso.'); return; }
        if (cobertura === 'SUPLENTE' && (!supNom || !supTel)) {
            alert('⚠️ Escribe el nombre y teléfono del suplente propuesto.');
            return;
        }
        payload.fecha_inicio = fDesde;
        payload.fecha_fin = fHasta;
        payload.tipo_cobertura = cobertura;
        payload.suplente_nombre = cobertura === 'SUPLENTE' ? supNom.toUpperCase() : null;
        payload.suplente_telefono = cobertura === 'SUPLENTE' ? supTel : null;
    }

    if (!confirm('¿Confirmas enviar esta solicitud formal al Administrador?')) return;

    const btn = document.getElementById('btn-enviar-solicitud-alpha');
    const txtOrig = btn ? btn.innerText : '';
    if (btn) { btn.innerText = '⏳ ENVIANDO...'; btn.disabled = true; }

    try {
        const { error } = await db.from('solicitudes_personal').insert([payload]);
        if (error) throw error;

        alert('✅ ¡Solicitud enviada! El Administrador recibirá la notificación en su celular y PC.');

        ['sol-monto-erroneo', 'sol-monto-correcto', 'sol-detalle-extra', 'sol-suplente-nombre', 'sol-suplente-tel'].forEach(id => {
            const el = document.getElementById(id);
            if (el) el.value = '';
        });
        window.actualizarVistaPreviaCartaAlpha();
        await window.cargarMisSolicitudesCobradorAlpha();
    } catch (e) {
        alert('❌ Error al enviar solicitud: ' + e.message);
    } finally {
        if (btn) { btn.innerText = txtOrig; btn.disabled = false; }
    }
};

window.cargarMisSolicitudesCobradorAlpha = async function() {
    const cont = document.getElementById('lista-mis-solicitudes-alpha');
    const db = getDbSolicitudesAlpha();
    const sesion = getSesionSolicitudesAlpha();
    if (!cont || !db || !sesion?.id) return;

    try {
        const { data, error } = await db
            .from('solicitudes_personal')
            .select('*')
            .eq('cobrador_id', sesion.id)
            .order('created_at', { ascending: false })
            .limit(20);
        if (error) throw error;

        if (!data || data.length === 0) {
            cont.innerHTML = '<div style="text-align:center; padding:18px; color:#94a3b8; font-size:12px;">Aún no has enviado solicitudes a Gerencia.</div>';
            return;
        }

        cont.innerHTML = data.map(s => {
            const tip = etiquetaTipoSolicitudAlpha(s.tipo);
            const est = s.estado === 'APROBADA'
                ? { txt: '✅ APROBADA / ATENDIDA', bg: '#dcfce7', col: '#166534', bor: '#10b981' }
                : s.estado === 'RECHAZADA'
                    ? { txt: '❌ RECHAZADA', bg: '#fee2e2', col: '#991b1b', bor: '#ef4444' }
                    : { txt: '🟡 PENDIENTE', bg: '#fef9c3', col: '#854d0e', bor: '#f59e0b' };

            const bloqueResp = s.respuesta_gerencia
                ? `<div style="margin-top:8px; background:#eff6ff; border:1px solid #bfdbfe; border-radius:6px; padding:8px 10px; font-size:11px; color:#1e3a8a;">
                        <strong>👑 Respuesta de Gerencia:</strong> ${escHtmlSolAlpha(s.respuesta_gerencia)}
                   </div>`
                : '';

            return `
                <div style="background:#f8fafc; border:1px solid #e2e8f0; border-left:4px solid ${est.bor}; border-radius:10px; padding:12px; margin-bottom:10px;">
                    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px; margin-bottom:6px;">
                        <span style="background:${tip.bg}; color:${tip.col}; padding:2px 7px; border-radius:6px; font-size:10px; font-weight:900;">${tip.txt}</span>
                        <span style="background:${est.bg}; color:${est.col}; padding:2px 8px; border-radius:12px; font-size:10px; font-weight:900;">${est.txt}</span>
                    </div>
                    <div style="font-size:10px; color:#64748b; margin-bottom:6px;">📅 ${formatearFechaSolAlpha(s.created_at)}</div>
                    <div style="font-size:11px; color:#334155; background:white; border:1px dashed #cbd5e1; border-radius:6px; padding:8px; white-space:pre-line; line-height:1.45;">${escHtmlSolAlpha(s.carta_formal)}</div>
                    ${bloqueResp}
                </div>
            `;
        }).join('');
    } catch (e) {
        cont.innerHTML = `<div style="color:#ef4444; font-size:12px; text-align:center;">❌ ${escHtmlSolAlpha(e.message)}</div>`;
    }
};

// =========================================================================
// 👑 2. BUZÓN DE GERENCIA (FUNCIONA EN PC Y EN MÓVIL DESDE LA CAMPANITA 🔔)
// =========================================================================
window.abrirBuzonSolicitudesGerencia = async function() {
    const sesion = getSesionSolicitudesAlpha();
    if (sesion && sesion.rol === 'cobrador') {
        if (typeof window.abrirModuloSolicitudesCobradorMovil === 'function') {
            window.abrirModuloSolicitudesCobradorMovil();
        }
        return;
    }

    const modalId = 'modal-buzon-solicitudes-gerencia';
    document.getElementById(modalId)?.remove();

    document.body.insertAdjacentHTML('beforeend', `
        <div id="${modalId}" style="position:fixed; top:0; left:0; width:100%; height:100%; background:rgba(15,23,42,0.82); z-index:10050; display:flex; justify-content:center; align-items:center; padding:12px; box-sizing:border-box;">
            <div style="background:#f8fafc; width:100%; max-width:650px; max-height:90vh; border-radius:16px; overflow:hidden; display:flex; flex-direction:column; box-shadow:0 15px 40px rgba(0,0,0,0.4);">
                <div style="background:linear-gradient(135deg, #0f172a 0%, #0284c7 100%); color:white; padding:15px 18px; display:flex; justify-content:space-between; align-items:center;">
                    <div>
                        <div style="font-size:16px; font-weight:900;">🔔 Buzón de Solicitudes del Personal</div>
                        <div style="font-size:11px; color:#bae6fd;">Correcciones reconocidas y permisos de cobradores</div>
                    </div>
                    <button onclick="document.getElementById('${modalId}').remove()" style="background:#ef4444; color:white; border:none; border-radius:50%; width:32px; height:32px; font-weight:900; font-size:14px; cursor:pointer;">✕</button>
                </div>

                <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px; padding:12px 14px; background:white; border-bottom:1px solid #e2e8f0;">
                    <button id="tab-buzon-pendientes" onclick="cambiarTabBuzonSolicitudesAlpha('PENDIENTE')" style="padding:9px; border:none; border-radius:8px; font-size:12px; font-weight:900; cursor:pointer; background:#0f172a; color:white;">🟡 Pendientes</button>
                    <button id="tab-buzon-historial" onclick="cambiarTabBuzonSolicitudesAlpha('ATENDIDAS')" style="padding:9px; border:1px solid #cbd5e1; border-radius:8px; font-size:12px; font-weight:800; cursor:pointer; background:white; color:#475569;">📂 Atendidas</button>
                </div>

                <div id="contenido-buzon-solicitudes-gerencia" style="padding:14px; overflow-y:auto; flex:1;">
                    <div style="text-align:center; padding:30px; color:#64748b; font-size:13px;">⏳ Cargando solicitudes...</div>
                </div>
            </div>
        </div>
    `);

    await window.cargarBuzonSolicitudesGerenciaAlpha();
};

window.cambiarTabBuzonSolicitudesAlpha = function(tab) {
    window.tabBuzonGerenciaAlpha = tab;
    const bPend = document.getElementById('tab-buzon-pendientes');
    const bHist = document.getElementById('tab-buzon-historial');
    if (bPend && bHist) {
        const esP = tab === 'PENDIENTE';
        bPend.style.background = esP ? '#0f172a' : 'white';
        bPend.style.color = esP ? 'white' : '#475569';
        bPend.style.border = esP ? 'none' : '1px solid #cbd5e1';
        bHist.style.background = esP ? 'white' : '#0f172a';
        bHist.style.color = esP ? '#475569' : 'white';
        bHist.style.border = esP ? '1px solid #cbd5e1' : 'none';
    }
    renderizarBuzonSolicitudesGerenciaAlpha();
};

window.cargarBuzonSolicitudesGerenciaAlpha = async function() {
    const db = getDbSolicitudesAlpha();
    const cont = document.getElementById('contenido-buzon-solicitudes-gerencia');
    if (!db || !cont) return;

    try {
        const { data, error } = await db
            .from('solicitudes_personal')
            .select('*')
            .order('created_at', { ascending: false })
            .limit(60);
        if (error) throw error;

        window.cacheBuzonGerenciaAlpha = data || [];
        const nPend = window.cacheBuzonGerenciaAlpha.filter(x => x.estado === 'PENDIENTE').length;
        const nAtend = window.cacheBuzonGerenciaAlpha.length - nPend;

        const bPend = document.getElementById('tab-buzon-pendientes');
        const bHist = document.getElementById('tab-buzon-historial');
        if (bPend) bPend.innerText = `🟡 Pendientes (${nPend})`;
        if (bHist) bHist.innerText = `📂 Atendidas (${nAtend})`;

        renderizarBuzonSolicitudesGerenciaAlpha();
        window.actualizarContadorSolicitudesAlpha();
    } catch (e) {
        cont.innerHTML = `<div style="color:#dc2626; padding:20px; text-align:center;">❌ Error: ${escHtmlSolAlpha(e.message)}</div>`;
    }
};

function renderizarBuzonSolicitudesGerenciaAlpha() {
    const cont = document.getElementById('contenido-buzon-solicitudes-gerencia');
    if (!cont) return;

    const esPend = window.tabBuzonGerenciaAlpha === 'PENDIENTE';
    const lista = (window.cacheBuzonGerenciaAlpha || []).filter(s =>
        esPend ? s.estado === 'PENDIENTE' : s.estado !== 'PENDIENTE'
    );

    if (lista.length === 0) {
        cont.innerHTML = `<div style="text-align:center; padding:35px 15px; color:#64748b; font-size:13px;">${esPend ? '✅ ¡Todo al día! No tienes solicitudes pendientes.' : 'Aún no hay solicitudes atendidas en el historial.'}</div>`;
        return;
    }

    cont.innerHTML = lista.map(s => {
        const tip = etiquetaTipoSolicitudAlpha(s.tipo);
        let resumenRapido = '';
        if (s.tipo === 'ERROR_PAGO') {
            resumenRapido = `<div style="background:#fffbeb; border:1px solid #fde68a; border-radius:6px; padding:7px 10px; font-size:11px; margin-bottom:8px; color:#78350f;">
                👤 <b>${escHtmlSolAlpha(s.cliente_nombre || '')}</b> • Digitó: <b style="color:#dc2626;">$${parseFloat(s.monto_erroneo || 0).toFixed(2)}</b> ➡️ Correcto: <b style="color:#059669;">$${parseFloat(s.monto_correcto || 0).toFixed(2)}</b>
            </div>`;
        } else if (s.tipo === 'PERMISO_AUSENCIA') {
            const cobTxt = s.tipo_cobertura === 'SUPLENTE'
                ? `Suplente: ${escHtmlSolAlpha(s.suplente_nombre || '')} (${escHtmlSolAlpha(s.suplente_telefono || '')})`
                : 'A disposición del Administrador';
            resumenRapido = `<div style="background:#eff6ff; border:1px solid #bfdbfe; border-radius:6px; padding:7px 10px; font-size:11px; margin-bottom:8px; color:#1e3a8a;">
                📅 <b>${escHtmlSolAlpha(s.fecha_inicio || '')}${s.fecha_fin && s.fecha_fin !== s.fecha_inicio ? ' al ' + escHtmlSolAlpha(s.fecha_fin) : ''}</b> • ${cobTxt}
            </div>`;
        }

        const bloqueAccion = esPend
            ? `<div style="margin-top:10px; padding-top:10px; border-top:1px dashed #cbd5e1;">
                    <input type="text" id="resp-sol-${s.id}" placeholder="Respuesta breve al cobrador (opcional)..." style="width:100%; padding:9px 10px; border:1px solid #cbd5e1; border-radius:8px; font-size:12px; margin-bottom:8px; box-sizing:border-box;">
                    <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px;">
                        <button onclick="resolverSolicitudGerenciaAlpha(${s.id}, 'APROBADA')" style="padding:10px; background:#10b981; color:white; border:none; border-radius:8px; font-weight:900; font-size:12px; cursor:pointer;">✅ Aprobar / Atendida</button>
                        <button onclick="resolverSolicitudGerenciaAlpha(${s.id}, 'RECHAZADA')" style="padding:10px; background:#ef4444; color:white; border:none; border-radius:8px; font-weight:900; font-size:12px; cursor:pointer;">❌ Rechazar</button>
                    </div>
               </div>`
            : `<div style="margin-top:8px; padding:8px 10px; border-radius:6px; font-size:11px; background:${s.estado === 'APROBADA' ? '#dcfce7' : '#fee2e2'}; color:${s.estado === 'APROBADA' ? '#166534' : '#991b1b'}; font-weight:bold;">
                    ${s.estado === 'APROBADA' ? '✅ APROBADA / ATENDIDA' : '❌ RECHAZADA'} (${formatearFechaSolAlpha(s.atendido_at)})
                    ${s.respuesta_gerencia ? `<div style="font-weight:normal; margin-top:3px;">💬 ${escHtmlSolAlpha(s.respuesta_gerencia)}</div>` : ''}
               </div>`;

        return `
            <div style="background:white; border:1px solid #e2e8f0; border-left:5px solid ${esPend ? '#f59e0b' : (s.estado === 'APROBADA' ? '#10b981' : '#ef4444')}; border-radius:12px; padding:14px; margin-bottom:12px; box-shadow:0 2px 6px rgba(15,23,42,0.05);">
                <div style="display:flex; justify-content:space-between; align-items:flex-start; flex-wrap:wrap; gap:6px; margin-bottom:8px;">
                    <div>
                        <div style="font-weight:900; font-size:14px; color:#0f172a;">🏍️ ${escHtmlSolAlpha(s.cobrador_nombre)}</div>
                        <div style="font-size:10px; color:#64748b;">📅 ${formatearFechaSolAlpha(s.created_at)} • @${escHtmlSolAlpha(s.cobrador_usuario || '')}</div>
                    </div>
                    <span style="background:${tip.bg}; color:${tip.col}; padding:3px 8px; border-radius:6px; font-size:10px; font-weight:900;">${tip.txt}</span>
                </div>
                ${resumenRapido}
                <div style="background:#f8fafc; border:1px dashed #cbd5e1; border-radius:8px; padding:10px; font-size:12px; color:#1e293b; white-space:pre-line; line-height:1.5;">${escHtmlSolAlpha(s.carta_formal)}</div>
                ${bloqueAccion}
            </div>
        `;
    }).join('');
}

window.resolverSolicitudGerenciaAlpha = async function(idSolicitud, nuevoEstado) {
    const db = getDbSolicitudesAlpha();
    if (!db) return;
    const resp = (document.getElementById(`resp-sol-${idSolicitud}`)?.value || '').trim();
    const accionTxt = nuevoEstado === 'APROBADA' ? 'APROBAR / MARCAR ATENDIDA' : 'RECHAZAR';
    if (!confirm(`¿Confirmas ${accionTxt} esta solicitud?`)) return;

    try {
        const { error } = await db
            .from('solicitudes_personal')
            .update({
                estado: nuevoEstado,
                respuesta_gerencia: resp || (nuevoEstado === 'APROBADA' ? 'Atendido y revisado por Gerencia.' : 'Solicitud no aprobada por Gerencia.'),
                atendido_at: new Date().toISOString()
            })
            .eq('id', idSolicitud);
        if (error) throw error;

        await window.cargarBuzonSolicitudesGerenciaAlpha();
    } catch (e) {
        alert('❌ Error al actualizar solicitud: ' + e.message);
    }
};

// =========================================================================
// 🔔 3. MONITOR AUTOMÁTICO DE CAMPANITA (PC + MÓVIL EN VIVO)
// =========================================================================
function inyectarBotonCampanaPCAlpha() {
    const badgeTop = document.getElementById('header-sesion-badge-alpha');
    const sesion = getSesionSolicitudesAlpha();
    if (!badgeTop || !sesion || sesion.rol !== 'gerente') return;
    if (document.getElementById('btn-campana-solicitudes-pc')) return;

    const btn = document.createElement('button');
    btn.id = 'btn-campana-solicitudes-pc';
    btn.type = 'button';
    btn.onclick = () => window.abrirBuzonSolicitudesGerencia();
    btn.style.cssText = 'position:relative; padding:8px 13px; background:#0f172a; color:white; border:none; border-radius:8px; font-weight:bold; font-size:12px; cursor:pointer; display:inline-flex; align-items:center; gap:6px;';
    btn.innerHTML = `🔔 Solicitudes <span id="badge-campana-solicitudes-pc" style="display:none; background:#ef4444; color:white; padding:1px 6px; border-radius:12px; font-size:10px; font-weight:900;">0</span>`;

    badgeTop.insertBefore(btn, badgeTop.firstChild);
}

window.actualizarContadorSolicitudesAlpha = async function() {
    const db = getDbSolicitudesAlpha();
    const sesion = getSesionSolicitudesAlpha();
    if (!db || !sesion || sesion.rol !== 'gerente') return;

    inyectarBotonCampanaPCAlpha();

    try {
        const { count, error } = await db
            .from('solicitudes_personal')
            .select('id', { count: 'exact', head: true })
            .eq('estado', 'PENDIENTE');
        if (error) return;

        const total = count || 0;
        const bMovil = document.getElementById('badge-campana-solicitudes-movil');
        const bPC = document.getElementById('badge-campana-solicitudes-pc');

        [bMovil, bPC].forEach(el => {
            if (!el) return;
            el.innerText = total > 99 ? '99+' : String(total);
            el.style.display = total > 0 ? 'inline-flex' : 'none';
        });
    } catch (e) {}
};

(function iniciarMonitorSolicitudesAlpha() {
    setInterval(() => {
        const sesion = getSesionSolicitudesAlpha();
        if (sesion && sesion.rol === 'gerente') {
            inyectarBotonCampanaPCAlpha();
        }
    }, 2500);

    setTimeout(() => window.actualizarContadorSolicitudesAlpha(), 1800);
    setInterval(() => window.actualizarContadorSolicitudesAlpha(), 45000);
})();

// =========================================================================
// 💻 4. VISTA DE SOLICITUDES PARA COBRADOR EN PC (BOTÓN BAJO CIERRE DE CAJA)
// =========================================================================
window.abrirModuloSolicitudesCobradorPC = async function() {
    const sesion = getSesionSolicitudesAlpha();
    if (!sesion || sesion.rol !== 'cobrador') {
        window.abrirBuzonSolicitudesGerencia();
        return;
    }

    const modalId = 'modal-solicitudes-cobrador-pc';
    document.getElementById(modalId)?.remove();

    const estiloLbl = 'display:block; font-size:11px; font-weight:800; color:#475569; margin-bottom:5px;';
    const estiloInp = 'width:100%; padding:10px 12px; border:1px solid #cbd5e1; border-radius:8px; font-size:13px; color:#0f172a; background:#ffffff; box-sizing:border-box; outline:none;';
    const hoyISO = new Date().toLocaleDateString('en-CA');

    document.body.insertAdjacentHTML('beforeend', `
        <div id="${modalId}" style="position:fixed; top:0; left:0; width:100%; height:100%; background:rgba(15,23,42,0.82); z-index:10050; display:flex; justify-content:center; align-items:center; padding:18px; box-sizing:border-box;">
            <div style="background:#f8fafc; width:100%; max-width:980px; max-height:92vh; border-radius:16px; overflow:hidden; display:flex; flex-direction:column; box-shadow:0 20px 50px rgba(0,0,0,0.4);">
                <div style="background:linear-gradient(135deg, #0f172a 0%, #0284c7 100%); color:white; padding:16px 20px; display:flex; justify-content:space-between; align-items:center;">
                    <div>
                        <div style="font-size:18px; font-weight:900;">📝 Solicitudes a Gerencia (PC)</div>
                        <div style="font-size:12px; color:#bae6fd;">Reporta correcciones o solicita permisos con respaldo escrito formal</div>
                    </div>
                    <div style="display:flex; gap:8px; align-items:center;">
                        <button onclick="cargarMisSolicitudesCobradorAlpha()" style="background:rgba(255,255,255,0.18); color:white; border:1px solid rgba(255,255,255,0.3); padding:7px 12px; border-radius:8px; font-size:12px; font-weight:bold; cursor:pointer;">🔄 Actualizar</button>
                        <button onclick="document.getElementById('${modalId}').remove()" style="background:#ef4444; color:white; border:none; border-radius:50%; width:32px; height:32px; font-weight:900; font-size:14px; cursor:pointer;">✕</button>
                    </div>
                </div>

                <div style="padding:18px; overflow-y:auto; display:grid; grid-template-columns:repeat(auto-fit, minmax(340px, 1fr)); gap:16px; align-items:start;">
                    <!-- COLUMNA IZQUIERDA: FORMULARIO + CARTA -->
                    <div style="background:white; border:1px solid #e2e8f0; border-radius:14px; padding:16px; box-shadow:0 2px 8px rgba(15,23,42,0.04);">
                        <div style="margin-bottom:12px;">
                            <label style="${estiloLbl}">1. Tipo de Solicitud *</label>
                            <select id="sol-tipo-movil" onchange="actualizarCamposSolicitudAlpha()" style="${estiloInp} background:#f8fafc; font-weight:800; border:1.5px solid #0284c7;">
                                <option value="ERROR_PAGO">✏️ Corrección de Pago / Abono mal digitado</option>
                                <option value="ERROR_CREDITO">💳 Corrección o Anulación de Crédito</option>
                                <option value="PERMISO_AUSENCIA">📅 Permiso / Ausencia de Ruta</option>
                            </select>
                        </div>

                        <div id="sol-bloque-pago">
                            <div style="margin-bottom:12px;">
                                <label style="${estiloLbl}">Cliente afectado (Mi Ruta) *</label>
                                <select id="sol-pago-cliente" onchange="actualizarVistaPreviaCartaAlpha()" style="${estiloInp} background:#f8fafc; font-weight:700;">
                                    <option value="">⏳ Cargando tus clientes...</option>
                                </select>
                            </div>
                            <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px; margin-bottom:12px;">
                                <div>
                                    <label style="${estiloLbl}">Digitado por error ($)*</label>
                                    <input type="number" step="0.01" id="sol-monto-erroneo" oninput="actualizarVistaPreviaCartaAlpha()" placeholder="Ej: 5.00" style="${estiloInp} border-color:#fca5a5; font-weight:900; color:#dc2626;">
                                </div>
                                <div>
                                    <label style="${estiloLbl}">Valor correcto ($)*</label>
                                    <input type="number" step="0.01" id="sol-monto-correcto" oninput="actualizarVistaPreviaCartaAlpha()" placeholder="Ej: 4.00" style="${estiloInp} border-color:#86efac; font-weight:900; color:#059669;">
                                </div>
                            </div>
                        </div>

                        <div id="sol-bloque-credito" style="display:none;">
                            <div style="margin-bottom:12px;">
                                <label style="${estiloLbl}">Crédito involucrado (Mi Ruta) *</label>
                                <select id="sol-cred-select" onchange="actualizarVistaPreviaCartaAlpha()" style="${estiloInp} background:#f8fafc; font-weight:700;">
                                    <option value="">⏳ Cargando tus créditos...</option>
                                </select>
                            </div>
                            <div style="margin-bottom:12px;">
                                <label style="${estiloLbl}">Acción solicitada *</label>
                                <select id="sol-cred-accion" onchange="actualizarVistaPreviaCartaAlpha()" style="${estiloInp} background:#f8fafc; font-weight:700;">
                                    <option value="Corregir el monto o condiciones del crédito">✏️ Corregir monto o condiciones</option>
                                    <option value="Anular el crédito registrado por error">🚫 Anular el crédito por error</option>
                                </select>
                            </div>
                        </div>

                        <div id="sol-bloque-permiso" style="display:none;">
                            <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px; margin-bottom:12px;">
                                <div>
                                    <label style="${estiloLbl}">Fecha desde *</label>
                                    <input type="date" id="sol-fecha-desde" value="${hoyISO}" onchange="actualizarVistaPreviaCartaAlpha()" style="${estiloInp}">
                                </div>
                                <div>
                                    <label style="${estiloLbl}">Fecha hasta</label>
                                    <input type="date" id="sol-fecha-hasta" value="${hoyISO}" onchange="actualizarVistaPreviaCartaAlpha()" style="${estiloInp}">
                                </div>
                            </div>
                            <div style="margin-bottom:12px;">
                                <label style="${estiloLbl}">Cobertura de la Ruta *</label>
                                <select id="sol-tipo-cobertura" onchange="actualizarCamposSolicitudAlpha()" style="${estiloInp} background:#f8fafc; font-weight:700;">
                                    <option value="ADMINISTRADOR">👑 Dejar a disposición del Administrador</option>
                                    <option value="SUPLENTE">👤 Proponer un suplente de confianza</option>
                                </select>
                            </div>
                            <div id="sol-datos-suplente" style="display:none; background:#f8fafc; border:1px dashed #94a3b8; border-radius:8px; padding:10px; margin-bottom:12px;">
                                <div style="margin-bottom:8px;">
                                    <label style="${estiloLbl}">Nombre completo del suplente *</label>
                                    <input type="text" id="sol-suplente-nombre" oninput="actualizarVistaPreviaCartaAlpha()" placeholder="Ej: Carlos Mendoza" style="${estiloInp}">
                                </div>
                                <div>
                                    <label style="${estiloLbl}">Teléfono del suplente *</label>
                                    <input type="tel" id="sol-suplente-tel" oninput="actualizarVistaPreviaCartaAlpha()" placeholder="Ej: 099XXXXXXX" style="${estiloInp}">
                                </div>
                            </div>
                        </div>

                        <div style="margin-bottom:12px;">
                            <label id="sol-lbl-detalle" style="${estiloLbl}">Observación adicional (opcional)</label>
                            <textarea id="sol-detalle-extra" rows="2" oninput="actualizarVistaPreviaCartaAlpha()" placeholder="Ej: Me equivoqué al digitar el abono de hoy." style="${estiloInp} resize:vertical;"></textarea>
                        </div>

                        <div style="background:#f8fafc; border:1px solid #cbd5e1; border-left:4px solid #0f172a; border-radius:10px; padding:12px; margin-bottom:14px;">
                            <div style="font-size:10px; font-weight:900; color:#0f172a; text-transform:uppercase; margin-bottom:6px;">📄 Vista Previa del Escrito Oficial</div>
                            <div id="sol-vista-previa-carta" style="font-size:12px; color:#334155; white-space:pre-line; line-height:1.5;"></div>
                        </div>

                        <button id="btn-enviar-solicitud-alpha" onclick="enviarSolicitudCobradorAlpha()" style="width:100%; padding:14px; background:linear-gradient(135deg, #0284c7 0%, #0369a1 100%); color:white; border:none; border-radius:10px; font-weight:900; font-size:14px; cursor:pointer;">
                            📤 ENVIAR SOLICITUD A GERENCIA
                        </button>
                    </div>

                    <!-- COLUMNA DERECHA: HISTORIAL -->
                    <div style="background:white; border:1px solid #e2e8f0; border-radius:14px; padding:16px; box-shadow:0 2px 8px rgba(15,23,42,0.04);">
                        <div style="font-size:12px; font-weight:900; color:#2563eb; text-transform:uppercase; border-bottom:1px solid #f1f5f9; padding-bottom:10px; margin-bottom:12px;">
                            📜 MIS SOLICITUDES ENVIADAS
                        </div>
                        <div id="lista-mis-solicitudes-alpha" style="max-height:540px; overflow-y:auto;">
                            <div style="text-align:center; padding:15px; color:#94a3b8; font-size:12px;">⏳ Cargando historial...</div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    `);

    await cargarDatosFormularioSolicitudesAlpha();
    window.actualizarCamposSolicitudAlpha();
    await window.cargarMisSolicitudesCobradorAlpha();
};
function inyectarMenuSolicitudesCobradorPCAlpha() {
    // Solo corre en PC (index.html), nunca en movil.html
    if (document.getElementById('vista-inicio')) return;

    const sesion = getSesionSolicitudesAlpha();
    const existente = document.getElementById('menu-solicitudes-cobrador-pc');

    if (!sesion || sesion.rol !== 'cobrador') {
        if (existente) existente.remove();
        return;
    }
    if (existente) return;

    // 1. Buscar SOLO el botón visible "Cierre de Caja" dentro de la barra lateral izquierda
    const todos = Array.from(document.querySelectorAll('a, button, li, div, span'));
    const visiblesSidebar = todos.filter(el => {
        if (el.id === 'menu-solicitudes-cobrador-pc') return false;
        if (el.offsetParent === null) return false;
        const rect = el.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0 || rect.left > 240) return false;
        const txt = (el.textContent || '').replace(/\s+/g, ' ').trim();
        return txt.length > 0 && txt.length <= 28 && /cierre de caja/i.test(txt);
    });

    if (visiblesSidebar.length === 0) return;

    // Tomar el elemento más interno (el botón real, nunca el contenedor del logo)
    const hoja = visiblesSidebar[visiblesSidebar.length - 1];
    const clickeable = hoja.closest('a, button, [onclick], li');
    const itemCierre = (clickeable && (clickeable.textContent || '').replace(/\s+/g, ' ').trim().length <= 32)
        ? clickeable
        : hoja;

    if (!itemCierre || !itemCierre.parentNode) return;

    // 2. Copiar medidas exactas de "Cierre de Caja" y crear botón nuevo limpio
    const est = window.getComputedStyle(itemCierre);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.setAttribute('onclick', 'abrirModuloSolicitudesCobradorPC()');
    btn.style.cssText = `
        width: 100%;
        display: flex;
        align-items: center;
        gap: 10px;
        padding: ${est.padding || '10px 14px'};
        margin: ${est.margin || '4px 0'};
        background: transparent;
        border: none;
        border-radius: ${est.borderRadius || '8px'};
        color: #cbd5e1;
        font-family: ${est.fontFamily || 'inherit'};
        font-size: ${est.fontSize || '14px'};
        font-weight: ${est.fontWeight || '500'};
        text-align: left;
        cursor: pointer;
        box-sizing: border-box;
        transition: background 0.15s ease, color 0.15s ease;
    `;
    btn.innerHTML = `<span style="font-size:15px;">📝</span><span style="color:inherit;">Solicitudes a Gerencia</span>`;

    btn.addEventListener('mouseenter', () => {
        btn.style.background = 'rgba(255,255,255,0.08)';
        btn.style.color = '#ffffff';
    });
    btn.addEventListener('mouseleave', () => {
        btn.style.background = 'transparent';
        btn.style.color = '#cbd5e1';
    });

    // 3. Insertar justo debajo de "Cierre de Caja"
    if (itemCierre.parentElement && itemCierre.parentElement.tagName === 'LI') {
        const li = document.createElement('li');
        li.id = 'menu-solicitudes-cobrador-pc';
        li.style.listStyle = 'none';
        li.appendChild(btn);
        itemCierre.parentElement.parentNode.insertBefore(li, itemCierre.parentElement.nextSibling);
    } else {
        btn.id = 'menu-solicitudes-cobrador-pc';
        itemCierre.parentNode.insertBefore(btn, itemCierre.nextSibling);
    }
}

setTimeout(inyectarMenuSolicitudesCobradorPCAlpha, 600);
setInterval(inyectarMenuSolicitudesCobradorPCAlpha, 1800);