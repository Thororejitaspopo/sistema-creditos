// =========================================================================
// 👤 MÓDULO MÓVIL DE PERFIL Y SEGURIDAD (GERENTE, SUPERVISOR Y COBRADOR)
// Archivo: modulos_movil/perfil_movil.js
// =========================================================================

function getDbPerfilMovil() {
    return window.supabaseClient || (typeof supabaseClient !== 'undefined' ? supabaseClient : null);
}

function getSesionPerfilMovil() {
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

function escHtmlPerfilMovil(txt) {
    return String(txt ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function fmtMonedaPerfilMovil(val) {
    return '$' + (Math.round((parseFloat(val) || 0) * 100) / 100).toLocaleString('en-US', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });
}

window.toggleVerClavePerfilMovil = function(idInput, btn) {
    const inp = document.getElementById(idInput);
    if (!inp) return;
    const oculto = inp.type === 'password';
    inp.type = oculto ? 'text' : 'password';
    if (btn) btn.innerText = oculto ? '🙈' : '👁️';
};

// =========================================================================
// 📱 VISTA PRINCIPAL DE PERFIL
// =========================================================================
window.abrirModuloPerfilMovil = async function() {
    const sesion = getSesionPerfilMovil();
    const vInicio = document.getElementById('vista-inicio');
    const vMod = document.getElementById('vista-modulos');
    if (!sesion || !vMod) return;

    window.scrollTo(0, 0);
    if (vInicio) vInicio.style.display = 'none';
    vMod.style.display = 'block';

    const rol = String(sesion.rol || 'gerente').trim().toLowerCase();
    const configRol = rol === 'cobrador'
        ? { icono: '🏍️', titulo: 'Cobrador de Ruta', gradiente: 'linear-gradient(135deg, #064e3b 0%, #059669 100%)', badgeBg: '#dcfce7', badgeTxt: '#166534' }
        : rol === 'supervisor'
            ? { icono: '👔', titulo: 'Supervisor Auditor', gradiente: 'linear-gradient(135deg, #0c4a6e 0%, #0284c7 100%)', badgeBg: '#e0f2fe', badgeTxt: '#0369a1' }
            : { icono: '👑', titulo: 'Gerencia / Administración', gradiente: 'linear-gradient(135deg, #0f172a 0%, #1e3a8a 100%)', badgeBg: '#fef3c7', badgeTxt: '#92400e' };

    const nombreInicial = `${sesion.nombres || ''} ${sesion.apellidos || ''}`.trim() || 'Usuario Alpha';
    const estInp = 'width:100%; padding:11px 40px 11px 12px; border:1px solid #cbd5e1; border-radius:9px; font-size:13px; color:#0f172a; background:#f8fafc; box-sizing:border-box; outline:none;';
    const estLbl = 'display:block; font-size:11px; font-weight:800; color:#475569; margin-bottom:4px;';

    vMod.innerHTML = `
        <div style="padding:16px; padding-bottom:100px; background:var(--fondo); min-height:100vh;">
            <!-- BARRA SUPERIOR -->
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:14px;">
                <button onclick="abrirModulo('inicio')" style="background:#0f172a; color:white; border:none; padding:8px 12px; border-radius:8px; font-size:12px; font-weight:bold; cursor:pointer;">← Inicio</button>
                <button onclick="abrirModuloPerfilMovil()" style="background:#0284c7; color:white; border:none; padding:8px 12px; border-radius:8px; font-size:12px; font-weight:bold; cursor:pointer;">🔄 Actualizar</button>
            </div>

            <!-- TARJETA CABECERA DE PERFIL -->
            <div style="background:${configRol.gradiente}; color:white; border-radius:16px; padding:18px; margin-bottom:16px; box-shadow:0 6px 18px rgba(15,23,42,0.18);">
                <div style="display:flex; align-items:center; gap:14px;">
                    <div style="width:56px; height:56px; border-radius:50%; background:rgba(255,255,255,0.18); border:2px solid rgba(255,255,255,0.4); display:flex; align-items:center; justify-content:center; font-size:28px; flex-shrink:0;">
                        ${configRol.icono}
                    </div>
                    <div style="min-width:0;">
                        <div id="perf-nombre-completo" style="font-size:18px; font-weight:900; line-height:1.2; word-break:break-word;">${escHtmlPerfilMovil(nombreInicial.toUpperCase())}</div>
                        <div style="margin-top:5px; display:flex; flex-wrap:wrap; gap:6px; align-items:center;">
                            <span style="background:${configRol.badgeBg}; color:${configRol.badgeTxt}; padding:2px 9px; border-radius:12px; font-size:10px; font-weight:900;">${configRol.titulo}</span>
                            <span id="perf-usuario-tag" style="font-size:11px; color:#e2e8f0; font-weight:700;">@${escHtmlPerfilMovil(sesion.usuario || '')}</span>
                        </div>
                    </div>
                </div>
            </div>

            <!-- BLOQUE DE DATOS Y RESUMEN EN VIVO -->
            <div id="perf-bloque-info" style="background:white; border:1px solid #e2e8f0; border-radius:14px; padding:15px; margin-bottom:16px; box-shadow:0 2px 6px rgba(15,23,42,0.04);">
                <div style="text-align:center; padding:14px; color:#94a3b8; font-size:12px;">⏳ Consultando ficha en vivo...</div>
            </div>

            <!-- BLOQUE DE CAMBIO DE CONTRASEÑA -->
            <div style="background:white; border:1px solid #e2e8f0; border-top:4px solid #0284c7; border-radius:14px; padding:16px; margin-bottom:16px; box-shadow:0 2px 6px rgba(15,23,42,0.04);">
                <div style="font-size:14px; font-weight:900; color:#0f172a; margin-bottom:4px;">🔑 Seguridad y Contraseña</div>
                <div style="font-size:11px; color:#64748b; margin-bottom:14px;">
                    ${rol === 'gerente'
                        ? 'Actualiza la contraseña de tu cuenta de Gerencia (mínimo 6 caracteres).'
                        : 'Cambia tu clave personal cuando lo necesites (mínimo 4 caracteres).'}
                </div>

                ${rol !== 'gerente' ? `
                    <div style="margin-bottom:10px;">
                        <label style="${estLbl}">Contraseña Actual *</label>
                        <div style="position:relative;">
                            <input type="password" id="perf-clave-actual" placeholder="Escribe tu clave actual" style="${estInp}">
                            <button type="button" onclick="toggleVerClavePerfilMovil('perf-clave-actual', this)" style="position:absolute; right:8px; top:50%; transform:translateY(-50%); background:none; border:none; font-size:16px; cursor:pointer;">👁️</button>
                        </div>
                    </div>
                ` : ''}

                <div style="margin-bottom:10px;">
                    <label style="${estLbl}">Nueva Contraseña *</label>
                    <div style="position:relative;">
                        <input type="password" id="perf-clave-nueva" placeholder="Escribe tu nueva clave" style="${estInp}">
                        <button type="button" onclick="toggleVerClavePerfilMovil('perf-clave-nueva', this)" style="position:absolute; right:8px; top:50%; transform:translateY(-50%); background:none; border:none; font-size:16px; cursor:pointer;">👁️</button>
                    </div>
                </div>

                <div style="margin-bottom:14px;">
                    <label style="${estLbl}">Confirmar Nueva Contraseña *</label>
                    <div style="position:relative;">
                        <input type="password" id="perf-clave-confirmar" placeholder="Repite tu nueva clave" style="${estInp}">
                        <button type="button" onclick="toggleVerClavePerfilMovil('perf-clave-confirmar', this)" style="position:absolute; right:8px; top:50%; transform:translateY(-50%); background:none; border:none; font-size:16px; cursor:pointer;">👁️</button>
                    </div>
                </div>

                <button id="btn-guardar-clave-perfil-movil" onclick="guardarNuevaClavePerfilMovil()" style="width:100%; padding:13px; background:#0284c7; color:white; border:none; border-radius:10px; font-weight:900; font-size:13px; cursor:pointer;">
                    🔒 ACTUALIZAR MI CONTRASEÑA
                </button>
            </div>

            <!-- ACCIONES DE SESIÓN -->
            <div style="display:flex; flex-direction:column; gap:10px;">
                ${rol === 'gerente' ? `
                    <button onclick="window.location.href='index.html'" style="width:100%; padding:13px; background:#0f172a; color:white; border:none; border-radius:12px; font-weight:800; font-size:13px; cursor:pointer;">
                        💻 Abrir Versión Escritorio (PC)
                    </button>
                ` : ''}
                <button onclick="cerrarSesionMovilAlpha()" style="width:100%; padding:13px; background:#fee2e2; color:#b91c1c; border:1px solid #fecaca; border-radius:12px; font-weight:900; font-size:13px; cursor:pointer;">
                    🚪 Cerrar Sesión Segura
                </button>
            </div>

            <div style="text-align:center; margin-top:18px; font-size:11px; color:#94a3b8;">
                Sistema Alpha V6 • Sesión protegida por rol
            </div>
        </div>
    `;

    await cargarDatosFichaPerfilMovil(sesion, rol);
};

async function cargarDatosFichaPerfilMovil(sesion, rol) {
    const cont = document.getElementById('perf-bloque-info');
    if (!cont) return;

    const db = getDbPerfilMovil();
    if (!db) {
        cont.innerHTML = '<div style="color:#ef4444; font-size:12px;">❌ Base de datos no conectada.</div>';
        return;
    }

    try {
        // 1. PERFIL DE GERENCIA
        if (rol === 'gerente') {
            const [resPers, resCliPriv, resCredPriv] = await Promise.all([
                db.from('personal').select('id, rol, estado'),
                db.from('clientes').select('id').is('cobrador_id', null).neq('estado', 'inactivo'),
                db.from('creditos').select('id').is('cobrador_id', null).in('estado', ['activo', 'congelado'])
            ]);

            const personal = resPers.data || [];
            const cobsAct = personal.filter(p => p.rol === 'cobrador' && p.estado === 'activo').length;
            const supsAct = personal.filter(p => p.rol === 'supervisor' && p.estado === 'activo').length;

            cont.innerHTML = `
                <div style="font-size:12px; font-weight:900; color:#0f172a; text-transform:uppercase; margin-bottom:10px; border-bottom:1px solid #f1f5f9; padding-bottom:8px;">
                    👑 Información de Administración
                </div>
                <div style="display:flex; flex-direction:column; gap:7px; font-size:12px; color:#334155; margin-bottom:12px;">
                    <div style="display:flex; justify-content:space-between;"><span>📧 Cuenta:</span><b>${escHtmlPerfilMovil(sesion.usuario || 'patron1@alpha.com')}</b></div>
                    <div style="display:flex; justify-content:space-between;"><span>🛡️ Nivel de Acceso:</span><b style="color:#059669;">Control Total (Global)</b></div>
                </div>
                <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px;">
                    <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:10px; padding:10px; text-align:center;">
                        <div style="font-size:10px; color:#64748b; font-weight:800;">🏍️ COBRADORES ACTIVOS</div>
                        <div style="font-size:20px; font-weight:900; color:#059669; margin-top:2px;">${cobsAct}</div>
                    </div>
                    <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:10px; padding:10px; text-align:center;">
                        <div style="font-size:10px; color:#64748b; font-weight:800;">👔 SUPERVISORES</div>
                        <div style="font-size:20px; font-weight:900; color:#0284c7; margin-top:2px;">${supsAct}</div>
                    </div>
                    <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:10px; padding:10px; text-align:center;">
                        <div style="font-size:10px; color:#64748b; font-weight:800;">👑 MIS CLIENTES PRIV.</div>
                        <div style="font-size:20px; font-weight:900; color:#0f172a; margin-top:2px;">${(resCliPriv.data || []).length}</div>
                    </div>
                    <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:10px; padding:10px; text-align:center;">
                        <div style="font-size:10px; color:#64748b; font-weight:800;">💳 CRÉD. PRIVADOS</div>
                        <div style="font-size:20px; font-weight:900; color:#b45309; margin-top:2px;">${(resCredPriv.data || []).length}</div>
                    </div>
                </div>
            `;
            return;
        }

        // 2. PERFIL DE COBRADOR O SUPERVISOR (TABLA personal)
        const { data: persona, error } = await db
            .from('personal')
            .select('id, nombres, apellidos, cedula, telefono, usuario, rol, estado, supervisor_id, saldo_caja, saldo_interes')
            .eq('id', sesion.id)
            .single();

        if (error) throw error;

        const elNom = document.getElementById('perf-nombre-completo');
        if (elNom) elNom.innerText = `${persona.nombres || ''} ${persona.apellidos || ''}`.trim().toUpperCase();

        let bloqueExtra = '';

        if (rol === 'cobrador') {
            const [resSup, resCli, resCred] = await Promise.all([
                persona.supervisor_id
                    ? db.from('personal').select('nombres, apellidos, telefono').eq('id', persona.supervisor_id).maybeSingle()
                    : Promise.resolve({ data: null }),
                db.from('clientes').select('id').eq('cobrador_id', persona.id).neq('estado', 'inactivo'),
                db.from('creditos').select('id').eq('cobrador_id', persona.id).in('estado', ['activo', 'congelado'])
            ]);

            const sup = resSup.data;
            const supTexto = sup
                ? `👔 ${sup.nombres} ${sup.apellidos}${sup.telefono ? ` (${sup.telefono})` : ''}`
                : '👑 Reporta directo a Gerencia';

            bloqueExtra = `
                <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-top:12px;">
                    <div style="background:#0f172a; color:white; padding:10px; border-radius:10px; border-left:4px solid #10b981;">
                        <div style="font-size:9px; color:#94a3b8; font-weight:800;">💵 CAJA DISPONIBLE</div>
                        <div style="font-size:17px; font-weight:900; color:#4ade80; margin-top:2px;">${fmtMonedaPerfilMovil(persona.saldo_caja)}</div>
                    </div>
                    <div style="background:#0f172a; color:white; padding:10px; border-radius:10px; border-left:4px solid #f59e0b;">
                        <div style="font-size:9px; color:#94a3b8; font-weight:800;">📈 INTERÉS EN RUTA</div>
                        <div style="font-size:17px; font-weight:900; color:#fbbf24; margin-top:2px;">${fmtMonedaPerfilMovil(persona.saldo_interes)}</div>
                    </div>
                </div>
                <div style="margin-top:10px; background:#f8fafc; border:1px dashed #cbd5e1; border-radius:10px; padding:10px; font-size:12px; color:#334155;">
                    <div style="margin-bottom:4px;"><b>Supervisor asignado:</b> ${escHtmlPerfilMovil(supTexto)}</div>
                    <div>👥 <b>${(resCli.data || []).length}</b> clientes en ruta &nbsp;•&nbsp; 💳 <b>${(resCred.data || []).length}</b> créditos activos</div>
                </div>
            `;
        } else if (rol === 'supervisor') {
            const { data: equipo } = await db
                .from('personal')
                .select('nombres, apellidos, usuario, estado')
                .eq('rol', 'cobrador')
                .eq('supervisor_id', persona.id)
                .order('nombres', { ascending: true });

            const listaEq = equipo || [];
            const txtEq = listaEq.length === 0
                ? '<span style="color:#64748b;">Aún no tienes cobradores asignados.</span>'
                : listaEq.map(c => `<div style="padding:4px 0; border-bottom:1px solid #e2e8f0; display:flex; justify-content:space-between;"><span>🏍️ ${escHtmlPerfilMovil(c.nombres)} ${escHtmlPerfilMovil(c.apellidos)}</span><span style="font-size:10px; font-weight:800; color:${c.estado === 'activo' ? '#059669' : '#94a3b8'};">${String(c.estado || '').toUpperCase()}</span></div>`).join('');

            bloqueExtra = `
                <div style="margin-top:12px; background:#f8fafc; border:1px dashed #cbd5e1; border-radius:10px; padding:10px; font-size:12px; color:#334155;">
                    <div style="font-weight:900; color:#0f172a; margin-bottom:6px;">🏍️ Cobradores bajo tu auditoría (${listaEq.length}):</div>
                    ${txtEq}
                </div>
            `;
        }

        cont.innerHTML = `
            <div style="font-size:12px; font-weight:900; color:#0f172a; text-transform:uppercase; margin-bottom:10px; border-bottom:1px solid #f1f5f9; padding-bottom:8px;">
                🪪 Mis Datos Oficiales
            </div>
            <div style="display:flex; flex-direction:column; gap:7px; font-size:12px; color:#334155;">
                <div style="display:flex; justify-content:space-between;"><span>🪪 Cédula:</span><b>${escHtmlPerfilMovil(persona.cedula || 'N/A')}</b></div>
                <div style="display:flex; justify-content:space-between;"><span>📱 Teléfono:</span><b>${escHtmlPerfilMovil(persona.telefono || 'Sin registrar')}</b></div>
                <div style="display:flex; justify-content:space-between;"><span>👤 Usuario:</span><b style="color:#0284c7;">${escHtmlPerfilMovil(persona.usuario || '')}</b></div>
                <div style="display:flex; justify-content:space-between;"><span>📌 Estado:</span><b style="color:${persona.estado === 'activo' ? '#059669' : '#dc2626'};">${String(persona.estado || 'activo').toUpperCase()}</b></div>
            </div>
            ${bloqueExtra}
            <div style="margin-top:10px; font-size:10px; color:#94a3b8;">
                ℹ️ Si necesitas corregir tu teléfono o datos personales, solicítalo a Gerencia.
            </div>
        `;
    } catch (e) {
        cont.innerHTML = `<div style="color:#ef4444; font-size:12px;">❌ Error cargando perfil: ${escHtmlPerfilMovil(e.message)}</div>`;
    }
}

// =========================================================================
// 🔐 CAMBIO DE CONTRASEÑA (GERENTE AUTH + PERSONAL TABLA)
// =========================================================================
window.guardarNuevaClavePerfilMovil = async function() {
    const sesion = getSesionPerfilMovil();
    const db = getDbPerfilMovil();
    if (!sesion || !db) return;

    const rol = String(sesion.rol || 'gerente').trim().toLowerCase();
    const inpActual = document.getElementById('perf-clave-actual');
    const inpNueva = document.getElementById('perf-clave-nueva');
    const inpConf = document.getElementById('perf-clave-confirmar');
    const btn = document.getElementById('btn-guardar-clave-perfil-movil');

    const actual = inpActual ? inpActual.value.trim() : '';
    const nueva = inpNueva ? inpNueva.value.trim() : '';
    const confirmar = inpConf ? inpConf.value.trim() : '';

    if (rol !== 'gerente' && !actual) {
        alert('⚠️ Ingresa tu contraseña actual para verificar tu identidad.');
        return;
    }

    const minLen = rol === 'gerente' ? 6 : 4;
    if (nueva.length < minLen) {
        alert(`⚠️ La nueva contraseña debe tener al menos ${minLen} caracteres.`);
        return;
    }
    if (nueva !== confirmar) {
        alert('⚠️ La nueva contraseña y la confirmación no coinciden.');
        return;
    }
    if (rol !== 'gerente' && nueva === actual) {
        alert('⚠️ La nueva contraseña debe ser diferente a la actual.');
        return;
    }

    if (btn) {
        btn.disabled = true;
        btn.innerText = '⏳ ACTUALIZANDO...';
    }

    try {
        if (rol === 'gerente') {
            if (!db.auth) throw new Error('Servicio de autenticación no disponible.');
            const { error } = await db.auth.updateUser({ password: nueva });
            if (error) throw error;
        } else {
            const { data: row, error: errBusq } = await db
                .from('personal')
                .select('id, clave')
                .eq('id', sesion.id)
                .single();
            if (errBusq) throw errBusq;

            if (String(row.clave || '') !== actual) {
                alert('❌ La contraseña actual es incorrecta.');
                return;
            }

            const { error: errUpd } = await db
                .from('personal')
                .update({ clave: nueva, debe_cambiar_clave: false })
                .eq('id', sesion.id);
            if (errUpd) throw errUpd;
        }

        if (inpActual) inpActual.value = '';
        if (inpNueva) inpNueva.value = '';
        if (inpConf) inpConf.value = '';

        alert('✅ ¡Contraseña actualizada con éxito! Usa tu nueva clave en tu próximo inicio de sesión.');
    } catch (e) {
        alert('❌ No se pudo actualizar la contraseña: ' + e.message);
    } finally {
        if (btn) {
            btn.disabled = false;
            btn.innerText = '🔒 ACTUALIZAR MI CONTRASEÑA';
        }
    }
};