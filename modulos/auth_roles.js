// =========================================================================
// 🔒 SISTEMA ALPHA — LOGIN, CLAVE TEMPORAL, MENÚS BLINDADOS Y DASHBOARD POR ROL
// =========================================================================

window.sesionAlpha = null;
let usuarioPendienteCambioClave = null;

const MODULOS_PERMITIDOS_POR_ROL = {
    gerente: null, // Acceso total sin restricciones
    cobrador: ['inicio', 'clientes', 'creditos', 'pagos', 'gastos', 'cierre'],
    supervisor: ['inicio', 'cierre', 'reportes', 'gestion_mora']
};

function getDbAuth() {
    return window.supabaseClient || supabaseClient;
}

function formatearMonedaAuth(val) {
    const num = Math.round((parseFloat(val) || 0) * 100) / 100;
    return '$' + num.toLocaleString('en-US', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });
}

function escaparHtmlAuth(texto) {
    return String(texto ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function formatearFechaAuthAlpha(fechaInput, incluirHora = true) {
    const f = fechaInput ? new Date(fechaInput) : new Date();
    if (isNaN(f.getTime())) return String(fechaInput || '');
    const dias = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
    const meses = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
    const diaSem = dias[f.getDay()];
    const diaNum = String(f.getDate()).padStart(2, '0');
    const mesTxt = meses[f.getMonth()];
    const anio2 = String(f.getFullYear()).slice(-2);
    if (!incluirHora) return `${diaSem} ${diaNum}/${mesTxt}/${anio2}`;
    const horas24 = f.getHours();
    const sufijo = horas24 >= 12 ? 'pm' : 'am';
    const hora12 = horas24 % 12 || 12;
    const min = String(f.getMinutes()).padStart(2, '0');
    return `${diaSem} ${diaNum}/${mesTxt}/${anio2} ${hora12}:${min} ${sufijo}`;
}

// =========================================================================
// 🎨 ESTILO CON MÁXIMA PRIORIDAD (!important) PARA GANARLE A styles.css
// =========================================================================
function inyectarEstilosRolesAlpha() {
    if (document.getElementById('alpha-estilos-roles')) return;
    const style = document.createElement('style');
    style.id = 'alpha-estilos-roles';
    style.textContent = `
        .alpha-oculto-rol {
            display: none !important;
            visibility: hidden !important;
        }
    `;
    document.head.appendChild(style);
}

// =========================================================================
// 🧱 PREPARAR PANTALLA DE LOGIN Y TARJETA DE CAMBIO OBLIGATORIO DE CLAVE
// =========================================================================
function prepararInterfazSeguridadAlpha() {
    inyectarEstilosRolesAlpha();

    const pantalla = document.getElementById('pantalla-seguridad');
    const inputUsuario = document.getElementById('login-email');
    const inputPass = document.getElementById('login-password');
    const msgError = document.getElementById('login-error');

    if (!pantalla || !inputUsuario || !inputPass) return;

    inputUsuario.type = 'text';
    inputUsuario.placeholder = 'correo@empresa.com o usuario';
    inputUsuario.autocomplete = 'username';

    const tarjetaLogin = inputUsuario.parentElement?.parentElement;
    if (tarjetaLogin && !tarjetaLogin.id) {
        tarjetaLogin.id = 'tarjeta-login-alpha';
    }

    if (tarjetaLogin && !document.getElementById('login-exito')) {
        const divExito = document.createElement('div');
        divExito.id = 'login-exito';
        divExito.style.cssText = 'display: none; background: rgba(16, 185, 129, 0.15); border: 1px solid #10b981; color: #6ee7b7; font-size: 13px; text-align: center; padding: 10px 12px; border-radius: 6px; margin-bottom: 18px; font-weight: bold; line-height: 1.4;';
        tarjetaLogin.insertBefore(divExito, tarjetaLogin.firstChild);
    }

    if (!document.getElementById('tarjeta-cambio-clave-alpha')) {
        const tarjetaCambio = document.createElement('div');
        tarjetaCambio.id = 'tarjeta-cambio-clave-alpha';
        tarjetaCambio.style.cssText = 'display: none; background: #1e293b; padding: 35px; border-radius: 12px; width: 100%; max-width: 370px; box-shadow: 0 10px 25px rgba(0,0,0,0.5); border: 2px solid #f59e0b; box-sizing: border-box;';

        tarjetaCambio.innerHTML = `
            <div style="text-align: center; margin-bottom: 20px;">
                <div style="font-size: 32px; margin-bottom: 6px;">🔐</div>
                <h2 style="color: #fbbf24; margin: 0; font-size: 18px; font-weight: 900; text-transform: uppercase;">Cambio de Clave Obligatorio</h2>
                <p id="cambio-clave-saludo" style="color: #cbd5e1; font-size: 13px; margin: 8px 0 0 0; line-height: 1.4;">
                    Ingresaste con una clave temporal. Crea tu propia clave secreta para activar tu cuenta.
                </p>
            </div>

            <div style="margin-bottom: 15px;">
                <label style="color: #94a3b8; font-size: 12px; font-weight: bold; margin-bottom: 6px; display: block;">NUEVA CONTRASEÑA (Mín. 4 caracteres)</label>
                <input type="password" id="nueva-clave-1" placeholder="Escribe tu nueva clave" style="width: 100%; padding: 12px 15px; border-radius: 6px; border: 1px solid #475569; background: #0f172a; color: white; font-size: 15px; box-sizing: border-box; outline: none;">
            </div>

            <div style="margin-bottom: 20px;">
                <label style="color: #94a3b8; font-size: 12px; font-weight: bold; margin-bottom: 6px; display: block;">CONFIRMAR NUEVA CONTRASEÑA</label>
                <input type="password" id="nueva-clave-2" placeholder="Repite tu nueva clave" style="width: 100%; padding: 12px 15px; border-radius: 6px; border: 1px solid #475569; background: #0f172a; color: white; font-size: 15px; box-sizing: border-box; outline: none;">
            </div>

            <button id="btn-guardar-nueva-clave" onclick="guardarNuevaClaveObligatoriaAlpha()" style="width: 100%; background: #f59e0b; color: #0f172a; font-weight: 900; font-size: 14px; padding: 14px; border: none; border-radius: 6px; cursor: pointer; text-transform: uppercase;">
                🔒 Guardar Nueva Clave y Salir
            </button>

            <button onclick="cancelarCambioClaveAlpha()" style="width: 100%; margin-top: 10px; background: transparent; color: #94a3b8; font-weight: bold; font-size: 12px; padding: 8px; border: 1px solid #334155; border-radius: 6px; cursor: pointer;">
                ← Volver al inicio de sesión
            </button>

            <div id="cambio-clave-error" style="color: #f87171; font-size: 13px; text-align: center; margin-top: 14px; font-weight: bold; display: none;"></div>
        `;

        pantalla.appendChild(tarjetaCambio);
    }

    const dispararConEnter = (e) => {
        if (e.key === 'Enter') window.iniciarSesionAlpha();
    };
    inputUsuario.addEventListener('keydown', dispararConEnter);
    inputPass.addEventListener('keydown', dispararConEnter);

    if (msgError) msgError.style.display = 'none';
}

// =========================================================================
// 🚀 MOTOR DE INICIO DE SESIÓN DUAL (GERENTE + PERSONAL)
// =========================================================================
window.iniciarSesionAlpha = async function() {
    const inputUsuario = document.getElementById('login-email');
    const inputPass = document.getElementById('login-password');
    const msgError = document.getElementById('login-error');
    const msgExito = document.getElementById('login-exito');
    const tarjetaLogin = document.getElementById('tarjeta-login-alpha') || inputUsuario?.parentElement?.parentElement;
    const btnAutenticar = tarjetaLogin?.querySelector('button');

    const usuarioRaw = (inputUsuario?.value || '').trim();
    const passwordInput = (inputPass?.value || '').trim();

    if (!usuarioRaw || !passwordInput) {
        msgError.innerText = '⚠️ Ingrese su usuario/correo y contraseña.';
        msgError.style.display = 'block';
        return;
    }

    msgError.style.display = 'none';
    if (msgExito) msgExito.style.display = 'none';

    const textoOriginal = btnAutenticar ? btnAutenticar.innerText : 'Autenticar';
    if (btnAutenticar) {
        btnAutenticar.innerText = '⏳ VERIFICANDO...';
        btnAutenticar.disabled = true;
        btnAutenticar.style.opacity = '0.7';
    }

    let redirigiendo = false;
    const db = getDbAuth();

    try {
        // RUTA 1: GERENTE (SUPABASE AUTH INTOCABLE)
        if (usuarioRaw.includes('@')) {
            const { data, error } = await db.auth.signInWithPassword({
                email: usuarioRaw,
                password: passwordInput
            });

            if (error) throw new Error('Credenciales incorrectas.');

            const correo = (data.user.email || '').toLowerCase();
            const sesionGerente = {
                rol: 'gerente',
                id: null,
                nombres: 'ADMINISTRADOR',
                apellidos: '',
                usuario: correo,
                supervisor_id: null
            };
            window.sesionAlpha = sesionGerente;
            sessionStorage.setItem('alpha_sesion_activa', JSON.stringify(sesionGerente));

            if (correo === 'patron1@alpha.com') {
                redirigiendo = true;
                if (btnAutenticar) btnAutenticar.innerText = '🚀 ABRIENDO APP MÓVIL...';
                window.location.replace('movil.html');
                return;
            }

            aplicarPermisosInterfazAlpha(sesionGerente);
            desbloquearPantallaPrincipalAlpha();
            return;
        }

        // RUTA 2: SUPERVISOR O COBRADOR
        const usuarioLimpio = usuarioRaw.toLowerCase();
        const { data: persona, error: errPers } = await db
            .from('personal')
            .select('*')
            .eq('usuario', usuarioLimpio)
            .maybeSingle();

        if (errPers) throw errPers;

        if (!persona || persona.clave !== passwordInput) {
            throw new Error('Usuario o contraseña incorrectos.');
        }

        if (persona.estado !== 'activo') {
            throw new Error('Tu cuenta se encuentra INACTIVA. Contacta con Gerencia.');
        }

        // CANDADO DE CLAVE TEMPORAL
        if (persona.debe_cambiar_clave === true) {
            usuarioPendienteCambioClave = persona;
            const rolTxt = persona.rol === 'supervisor' ? 'Supervisor Auditor' : 'Cobrador';
            const lblSaludo = document.getElementById('cambio-clave-saludo');
            if (lblSaludo) {
                lblSaludo.innerHTML = `Hola <strong>${persona.nombres} ${persona.apellidos}</strong> (${rolTxt}).<br>Debes reemplazar tu clave temporal antes de poder trabajar.`;
            }

            if (tarjetaLogin) tarjetaLogin.style.display = 'none';
            const tarjetaCambio = document.getElementById('tarjeta-cambio-clave-alpha');
            if (tarjetaCambio) tarjetaCambio.style.display = 'block';
            document.getElementById('nueva-clave-1').value = '';
            document.getElementById('nueva-clave-2').value = '';
            document.getElementById('cambio-clave-error').style.display = 'none';
            document.getElementById('nueva-clave-1').focus();
            return;
        }

        const sesionPersonal = {
            rol: persona.rol,
            id: persona.id,
            nombres: persona.nombres,
            apellidos: persona.apellidos,
            usuario: persona.usuario,
            supervisor_id: persona.supervisor_id
        };

        window.sesionAlpha = sesionPersonal;
        sessionStorage.setItem('alpha_sesion_activa', JSON.stringify(sesionPersonal));

        aplicarPermisosInterfazAlpha(sesionPersonal);
        desbloquearPantallaPrincipalAlpha();
        await cargarDashboardAisladoPorRol(sesionPersonal);

    } catch (error) {
        console.error('Alerta de Seguridad:', error.message);
        msgError.innerText = '❌ ' + (error.message || 'Credenciales incorrectas o error de conexión.');
        msgError.style.display = 'block';
    } finally {
        if (!redirigiendo && btnAutenticar) {
            btnAutenticar.innerText = textoOriginal;
            btnAutenticar.disabled = false;
            btnAutenticar.style.opacity = '1';
        }
    }
};

// =========================================================================
// 🔑 CAMBIO OBLIGATORIO DE CLAVE Y EXPULSIÓN AL LOGIN
// =========================================================================
window.guardarNuevaClaveObligatoriaAlpha = async function() {
    if (!usuarioPendienteCambioClave) return;

    const clave1 = (document.getElementById('nueva-clave-1')?.value || '').trim();
    const clave2 = (document.getElementById('nueva-clave-2')?.value || '').trim();
    const msgErr = document.getElementById('cambio-clave-error');
    const btnGuardar = document.getElementById('btn-guardar-nueva-clave');

    msgErr.style.display = 'none';

    if (clave1.length < 4) {
        msgErr.innerText = '⚠️ La nueva clave debe tener al menos 4 caracteres.';
        msgErr.style.display = 'block';
        return;
    }

    if (clave1 === usuarioPendienteCambioClave.clave) {
        msgErr.innerText = '⚠️ La nueva clave debe ser diferente a la clave temporal.';
        msgErr.style.display = 'block';
        return;
    }

    if (clave1 !== clave2) {
        msgErr.innerText = '⚠️ Las dos contraseñas no coinciden. Revisa e intenta de nuevo.';
        msgErr.style.display = 'block';
        return;
    }

    const txtOrig = btnGuardar.innerText;
    btnGuardar.innerText = '⏳ GUARDANDO...';
    btnGuardar.disabled = true;

    try {
        const db = getDbAuth();
        const { error } = await db
            .from('personal')
            .update({ clave: clave1, debe_cambiar_clave: false })
            .eq('id', usuarioPendienteCambioClave.id);

        if (error) throw error;

        usuarioPendienteCambioClave = null;
        window.sesionAlpha = null;
        sessionStorage.removeItem('alpha_sesion_activa');

        document.getElementById('tarjeta-cambio-clave-alpha').style.display = 'none';
        const tarjetaLogin = document.getElementById('tarjeta-login-alpha');
        if (tarjetaLogin) tarjetaLogin.style.display = 'block';

        document.getElementById('login-email').value = '';
        document.getElementById('login-password').value = '';
        document.getElementById('login-error').style.display = 'none';

        const msgExito = document.getElementById('login-exito');
        if (msgExito) {
            msgExito.innerText = '✅ ¡Clave actualizada! Por seguridad, ingresa ahora tu usuario y tu nueva contraseña para comenzar a trabajar.';
            msgExito.style.display = 'block';
        }

        document.getElementById('login-email').focus();
    } catch (err) {
        msgErr.innerText = '❌ Error al actualizar clave: ' + err.message;
        msgErr.style.display = 'block';
    } finally {
        btnGuardar.innerText = txtOrig;
        btnGuardar.disabled = false;
    }
};

window.cancelarCambioClaveAlpha = function() {
    usuarioPendienteCambioClave = null;
    document.getElementById('tarjeta-cambio-clave-alpha').style.display = 'none';
    const tarjetaLogin = document.getElementById('tarjeta-login-alpha');
    if (tarjetaLogin) tarjetaLogin.style.display = 'block';
    document.getElementById('login-password').value = '';
};

// =========================================================================
// 🛡️ BLINDAJE DE MENÚS (CON !important), CABECERA Y BOTÓN SALIR
// =========================================================================
function desbloquearPantallaPrincipalAlpha() {
    const pantalla = document.getElementById('pantalla-seguridad');
    if (pantalla) pantalla.style.display = 'none';
    document.body.style.overflow = 'auto';

    if (typeof window.cambiarModulo === 'function') {
        window.cambiarModulo('inicio');
    }

    // Solo el Gerente ejecuta la ruta global de toda la empresa
    if (window.sesionAlpha?.rol === 'gerente' && typeof window.cargarRutaCobroDia === 'function') {
        window.cargarRutaCobroDia();
    }

    // Reafirmar cabecera después de cambiarModulo('inicio')
    actualizarCabeceraPorRol(window.sesionAlpha);
}

function actualizarCabeceraPorRol(sesion) {
    if (!sesion) return;
    const tituloPanel = document.getElementById('titulo-panel');
    const subtituloPanel = document.getElementById('subtitulo-panel');
    const nombreFull = `${sesion.nombres || ''} ${sesion.apellidos || ''}`.trim();

    if (sesion.rol === 'supervisor') {
        if (tituloPanel) tituloPanel.innerText = `👔 Supervisor Auditor — ${nombreFull}`;
        if (subtituloPanel) subtituloPanel.innerText = 'Panel de auditoría: seguimiento exclusivo de tus cobradores asignados y cierres de caja.';
    } else if (sesion.rol === 'cobrador') {
        if (tituloPanel) tituloPanel.innerText = `🏍️ Cobrador de Ruta — ${nombreFull}`;
        if (subtituloPanel) subtituloPanel.innerText = 'Panel operativo: gestión exclusiva de tu cartera y cobros del día.';
    }
}

function aplicarPermisosInterfazAlpha(sesion) {
    const rol = sesion?.rol || 'gerente';
    const permitidos = MODULOS_PERMITIDOS_POR_ROL[rol];

    // 1. Ocultar botones del menú izquierdo usando clase con !important
    const botonesMenu = document.querySelectorAll('aside .menu-nav .btn-menu');
    botonesMenu.forEach(btn => {
        if (!permitidos) {
            btn.classList.remove('alpha-oculto-rol');
            return;
        }
        const onclickTxt = btn.getAttribute('onclick') || '';
        const match = onclickTxt.match(/cambiarModulo\(['"]([^'"]+)['"]\)/);
        const modNombre = match ? match[1] : '';

        if (permitidos.includes(modNombre)) {
            btn.classList.remove('alpha-oculto-rol');
        } else {
            btn.classList.add('alpha-oculto-rol');
        }
    });

    // 2. Ocultar categorías vacías
    const elementosNav = Array.from(document.querySelectorAll('aside .menu-nav > *'));
    elementosNav.forEach((el, idx) => {
        if (!el.classList.contains('menu-categoria')) return;
        let tieneHijoVisible = false;
        for (let i = idx + 1; i < elementosNav.length; i++) {
            if (elementosNav[i].classList.contains('menu-categoria')) break;
            if (elementosNav[i].classList.contains('btn-menu') && !elementosNav[i].classList.contains('alpha-oculto-rol')) {
                tieneHijoVisible = true;
                break;
            }
        }
        el.classList.toggle('alpha-oculto-rol', !tieneHijoVisible);
    });

    // 3. Ocultar Tasa Base para no-gerentes
    const cajaTasa = document.querySelector('aside .config-rapida');
    if (cajaTasa) cajaTasa.classList.toggle('alpha-oculto-rol', rol !== 'gerente');

    // 4. Ocultar el Dashboard Privado del Gerente cuando entra Supervisor o Cobrador
    const dashGerente = document.querySelector('#mod-inicio > .contenedor-sistema-alpha');
    if (dashGerente) {
        dashGerente.classList.toggle('alpha-oculto-rol', rol !== 'gerente');
    }

    const dashAisladoExistente = document.getElementById('dashboard-rol-aislado');
    if (rol === 'gerente' && dashAisladoExistente) {
        dashAisladoExistente.remove();
    }

    // 5. Cabecera y botones de Cerrar Sesión (lateral + superior)
    actualizarCabeceraPorRol(sesion);
    renderizarPanelSesionLateral(sesion);
    renderizarBotonSalirSuperior(sesion);
}

function renderizarBotonSalirSuperior(sesion) {
    const headerMain = document.querySelector('.header-main');
    if (!headerMain) return;

    headerMain.style.display = 'flex';
    headerMain.style.justifyContent = 'space-between';
    headerMain.style.alignItems = 'center';
    headerMain.style.flexWrap = 'wrap';
    headerMain.style.gap = '12px';

    if (!document.getElementById('header-textos-alpha')) {
        const h1 = document.getElementById('titulo-panel');
        const p = document.getElementById('subtitulo-panel');
        const wrap = document.createElement('div');
        wrap.id = 'header-textos-alpha';
        if (h1) wrap.appendChild(h1);
        if (p) wrap.appendChild(p);
        headerMain.prepend(wrap);
    }

    let badgeTop = document.getElementById('header-sesion-badge-alpha');
    if (!badgeTop) {
        badgeTop = document.createElement('div');
        badgeTop.id = 'header-sesion-badge-alpha';
        badgeTop.style.cssText = 'display: flex; align-items: center; gap: 10px;';
        headerMain.appendChild(badgeTop);
    }

    const etiqueta = sesion.rol === 'gerente' ? '👑 GERENTE' : sesion.rol === 'supervisor' ? '👔 SUPERVISOR' : '🏍️ COBRADOR';
    const colorBg = sesion.rol === 'gerente' ? '#fef3c7' : sesion.rol === 'supervisor' ? '#e0f2fe' : '#dcfce7';
    const colorTxt = sesion.rol === 'gerente' ? '#b45309' : sesion.rol === 'supervisor' ? '#0369a1' : '#15803d';

    badgeTop.innerHTML = `
        <span style="background: ${colorBg}; color: ${colorTxt}; padding: 6px 12px; border-radius: 20px; font-size: 12px; font-weight: 900;">
            ${etiqueta}: ${sesion.usuario}
        </span>
        <button onclick="cerrarSesionAlpha()" style="padding: 8px 14px; background: #ef4444; color: white; border: none; border-radius: 8px; font-weight: bold; font-size: 12px; cursor: pointer;">
            🚪 Cerrar Sesión
        </button>
    `;
}

function renderizarPanelSesionLateral(sesion) {
    const aside = document.querySelector('aside');
    if (!aside) return;

    let cajaSesion = document.getElementById('panel-sesion-usuario-alpha');
    if (!cajaSesion) {
        cajaSesion = document.createElement('div');
        cajaSesion.id = 'panel-sesion-usuario-alpha';
        cajaSesion.style.cssText = 'margin-top: 12px; padding: 12px; background: rgba(15, 23, 42, 0.85); border: 1px solid #334155; border-radius: 8px; color: #e2e8f0; font-size: 12px;';
        aside.appendChild(cajaSesion);
    }

    const etiquetaRol = sesion.rol === 'gerente' ? '👑 GERENTE' : sesion.rol === 'supervisor' ? '👔 SUPERVISOR AUDITOR' : '🏍️ COBRADOR';
    const colorRol = sesion.rol === 'gerente' ? '#fbbf24' : sesion.rol === 'supervisor' ? '#38bdf8' : '#34d399';
    const nombreMostrar = `${sesion.nombres || ''} ${sesion.apellidos || ''}`.trim();

    cajaSesion.innerHTML = `
        <div style="font-size: 10px; font-weight: 900; color: ${colorRol}; letter-spacing: 0.5px;">${etiquetaRol}</div>
        <div style="font-weight: bold; color: white; margin: 3px 0 10px 0; word-break: break-word;">${nombreMostrar}</div>
        <button onclick="cerrarSesionAlpha()" style="width: 100%; padding: 8px; background: #ef4444; color: white; border: none; border-radius: 6px; font-weight: bold; font-size: 12px; cursor: pointer;">
            🚪 Cerrar Sesión
        </button>
    `;
}

// =========================================================================
// 📊 DASHBOARD 100% AISLADO PARA COBRADOR Y SUPERVISOR (CERO DATOS DEL GERENTE)
// =========================================================================
async function cargarDashboardAisladoPorRol(sesion) {
    if (!sesion || sesion.rol === 'gerente') return;

    const modInicio = document.getElementById('mod-inicio');
    if (!modInicio) return;

    let cont = document.getElementById('dashboard-rol-aislado');
    if (!cont) {
        cont = document.createElement('div');
        cont.id = 'dashboard-rol-aislado';
        cont.style.cssText = 'padding: 20px; background: #f8fafc; min-height: 85vh;';
        modInicio.appendChild(cont);
    }

    cont.innerHTML = `<div style="text-align: center; padding: 40px; color: #64748b; font-weight: bold;">⏳ Cargando tu panel personal...</div>`;

    const fechaHoyTexto = formatearFechaAuthAlpha(new Date(), false);
    const fechaHoyISO = new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD local
    const db = getDbAuth();

    try {
        if (sesion.rol === 'cobrador') {
            const [resPerfil, resCajaHist, resCli, resCred, resPagos] = await Promise.all([
                db.from('personal').select('saldo_caja, saldo_interes').eq('id', sesion.id).maybeSingle(),
                db.from('historial_caja_cobradores').select('*').eq('cobrador_id', sesion.id).order('created_at', { ascending: false }).limit(15),
                db.from('clientes').select('id, nombres, apellidos, cedula, sector').eq('cobrador_id', sesion.id),
                db.from('creditos').select('*').eq('cobrador_id', sesion.id).in('estado', ['activo', 'congelado']),
                db.from('historial_pagos').select('*').eq('cobrador_id', sesion.id)
            ]);

            const saldoCajaDisponible = parseFloat(resPerfil.data?.saldo_caja || 0) || 0;
            const saldoInteresRuta = parseFloat(resPerfil.data?.saldo_interes || 0) || 0;
            const historialCaja = resCajaHist.data || [];

            const misClientes = resCli.data || [];
            const misCreditos = resCred.data || [];
            const misPagosHoy = (resPagos.data || []).filter(p => {
                const rawF = p.fecha_pago || p.fecha || p.created_at || '';
                return rawF && new Date(rawF).toLocaleDateString('en-CA') === fechaHoyISO;
            });

            const metaHoy = misCreditos.reduce((s, c) => s + (parseFloat(c.valor_cuota) || 0), 0);
            const saldoCartera = misCreditos.reduce((s, c) => s + (parseFloat(c.saldo_pendiente) || 0), 0);
          const recaudadoHoy = misPagosHoy.reduce((s, p) => s + (parseFloat(p.abono_total ?? p.monto_pagado ?? p.monto ?? p.valor ?? 0) || 0), 0);

            const filasRuta = misCreditos.length === 0
                ? `<div style="text-align: center; padding: 30px; color: #64748b; background: #f8fafc; border-radius: 8px; border: 1px dashed #cbd5e1;">
                        ${misClientes.length === 0
                            ? '🏍️ Todavía no tienes clientes asignados en tu ruta.<br><small>Puedes registrar nuevos clientes en tu ruta o esperar a que Gerencia te asigne cartera.</small>'
                            : `🏍️ Tienes <strong>${misClientes.length} cliente(s)</strong> en tu ruta, pero todavía no tienes créditos activos.<br><small>Puedes emitir un crédito nuevo utilizando tu caja disponible.</small>`}
                   </div>`
                : misCreditos.map(cr => {
                    const cli = misClientes.find(x => x.id == cr.cliente_id);
                    const nom = cli ? `${cli.nombres} ${cli.apellidos}` : `Cliente #${cr.cliente_id}`;
                    return `
                        <div style="display: flex; justify-content: space-between; align-items: center; padding: 12px 15px; background: #f8fafc; border: 1px solid #e2e8f0; border-left: 4px solid #059669; border-radius: 8px;">
                            <div>
                                <div style="font-weight: 900; color: #0f172a;">👤 ${escaparHtmlAuth(nom)}</div>
                                <div style="font-size: 12px; color: #64748b;">Crédito #${cr.id} • Cuota: ${formatearMonedaAuth(cr.valor_cuota)}</div>
                            </div>
                            <div style="text-align: right;">
                                <div style="font-size: 11px; color: #64748b;">Saldo Pendiente</div>
                                <div style="font-weight: 900; color: #dc2626; font-size: 15px;">${formatearMonedaAuth(cr.saldo_pendiente)}</div>
                            </div>
                        </div>
                    `;
                }).join('');

            const filasMovCaja = historialCaja.length === 0
                ? `<div style="text-align: center; padding: 22px; color: #64748b; background: #f8fafc; border-radius: 8px; border: 1px dashed #cbd5e1; font-size: 13px;">
                        Aún no tienes movimientos registrados en tu caja.
                   </div>`
                : historialCaja.map(m => {
                    const esIngreso = m.naturaleza === 'INGRESO';
                    const colorMonto = esIngreso ? '#15803d' : '#b91c1c';
                    const signoTxt = esIngreso ? '+' : '-';
                    const badgeBov = m.boveda === 'INTERES'
                        ? '<span style="background:#fef3c7; color:#b45309; padding:2px 7px; border-radius:8px; font-size:10px; font-weight:800;">INTERÉS</span>'
                        : '<span style="background:#dcfce7; color:#15803d; padding:2px 7px; border-radius:8px; font-size:10px; font-weight:800;">CAPITAL</span>';
                    const badgeMet = m.metodo_pago === 'TRANSFERENCIA'
                        ? '<span style="background:#dbeafe; color:#1d4ed8; padding:2px 7px; border-radius:8px; font-size:10px; font-weight:800;">TRANSFERENCIA</span>'
                        : '<span style="background:#f1f5f9; color:#334155; padding:2px 7px; border-radius:8px; font-size:10px; font-weight:800;">EFECTIVO</span>';
                    const fechaFmt = formatearFechaAuthAlpha(m.created_at, true);

                    return `
                        <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px; padding: 10px 14px; background: #f8fafc; border: 1px solid #e2e8f0; border-left: 4px solid ${esIngreso ? '#10b981' : '#ef4444'}; border-radius: 8px;">
                            <div style="flex: 1; min-width: 210px;">
                                <div style="display: flex; align-items: center; gap: 6px; flex-wrap: wrap; margin-bottom: 3px;">
                                    ${badgeBov} ${badgeMet}
                                    <strong style="font-size: 12px; color: #0f172a;">${escaparHtmlAuth(m.tipo || '')}</strong>
                                </div>
                                <div style="font-size: 12px; color: #334155;">${escaparHtmlAuth(m.concepto || 'Movimiento de caja')}</div>
                                <div style="font-size: 11px; color: #64748b; margin-top: 2px;">📅 ${fechaFmt} • 👤 ${escaparHtmlAuth(m.realizado_por || 'GERENCIA')}</div>
                            </div>
                            <div style="text-align: right; min-width: 120px;">
                                <div style="font-size: 15px; font-weight: 900; color: ${colorMonto};">${signoTxt}${formatearMonedaAuth(m.monto)}</div>
                                <div style="font-size: 10px; color: #64748b;">${formatearMonedaAuth(m.saldo_anterior)} → <strong>${formatearMonedaAuth(m.saldo_nuevo)}</strong></div>
                            </div>
                        </div>
                    `;
                }).join('');

            cont.innerHTML = `
                <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 15px; background: white; padding: 22px 25px; border-radius: 12px; box-shadow: 0 4px 6px rgba(0,0,0,0.05); margin-bottom: 20px; border-left: 8px solid #059669;">
                    <div>
                        <h1 style="margin: 0; color: #0f172a; font-size: 24px; font-weight: 900;">¡Buena ruta, ${escaparHtmlAuth(sesion.nombres)}! 🏍️</h1>
                        <p style="margin: 5px 0 0 0; color: #64748b; font-size: 14px;">${fechaHoyTexto}</p>
                    </div>
                    <div style="display: flex; align-items: center; gap: 10px; flex-wrap: wrap;">
                        <span style="background: #fef08a; color: #854d0e; padding: 8px 16px; border-radius: 20px; font-weight: bold; font-size: 14px; border: 1px dashed #ca8a04;">
                            🎯 Mi Meta de Cobro Hoy: <strong>${formatearMonedaAuth(metaHoy)}</strong>
                        </span>
                        <button onclick="cargarDashboardAisladoPorRol(window.sesionAlpha)" style="padding: 8px 14px; background: #0f172a; color: white; border: none; border-radius: 8px; font-size: 12px; font-weight: bold; cursor: pointer;">
                            🔄 Actualizar
                        </button>
                    </div>
                </div>

                <!-- BÓVEDA PERSONAL DEL COBRADOR (SOLO LECTURA — FONDEADA POR GERENCIA) -->
                <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 16px; margin-bottom: 20px;">
                    <div style="background: linear-gradient(135deg, #0f172a, #1e293b); color: white; padding: 20px 22px; border-radius: 12px; border-left: 6px solid #10b981; box-shadow: 0 6px 14px rgba(15,23,42,0.18);">
                        <div style="display: flex; justify-content: space-between; align-items: center; gap: 8px; flex-wrap: wrap;">
                            <span style="font-size: 11px; font-weight: 800; color: #94a3b8; text-transform: uppercase; letter-spacing: 0.5px;">💵 Mi Caja Disponible (Para Prestar)</span>
                            <span style="background: rgba(16,185,129,0.18); color: #6ee7b7; border: 1px solid rgba(16,185,129,0.4); padding: 2px 8px; border-radius: 12px; font-size: 10px; font-weight: 800;">🔒 Solo lectura</span>
                        </div>
                        <div style="font-size: 32px; font-weight: 900; color: #4ade80; margin-top: 8px;">${formatearMonedaAuth(saldoCajaDisponible)}</div>
                        <div style="font-size: 11px; color: #cbd5e1; margin-top: 6px;">Fondo asignado y controlado exclusivamente por Gerencia.</div>
                    </div>

                    <div style="background: linear-gradient(135deg, #0f172a, #1e293b); color: white; padding: 20px 22px; border-radius: 12px; border-left: 6px solid #f59e0b; box-shadow: 0 6px 14px rgba(15,23,42,0.18);">
                        <div style="display: flex; justify-content: space-between; align-items: center; gap: 8px; flex-wrap: wrap;">
                            <span style="font-size: 11px; font-weight: 800; color: #94a3b8; text-transform: uppercase; letter-spacing: 0.5px;">📈 Interés / Utilidad de Mi Ruta</span>
                            <span style="background: rgba(245,158,11,0.18); color: #fcd34d; border: 1px solid rgba(245,158,11,0.4); padding: 2px 8px; border-radius: 12px; font-size: 10px; font-weight: 800;">🔒 Solo lectura</span>
                        </div>
                        <div style="font-size: 32px; font-weight: 900; color: #fbbf24; margin-top: 8px;">${formatearMonedaAuth(saldoInteresRuta)}</div>
                        <div style="font-size: 11px; color: #cbd5e1; margin-top: 6px;">Ganancia acumulada separada del capital para rendición de caja.</div>
                    </div>
                </div>

                <div style="display: flex; gap: 18px; margin-bottom: 22px; flex-wrap: wrap;">
                    <button onclick="cambiarModulo('creditos')" style="flex: 1; min-width: 220px; padding: 16px; background: linear-gradient(135deg, #0284c7, #0369a1); color: white; border: none; border-radius: 10px; font-weight: 900; font-size: 15px; cursor: pointer;">
                        ➕ NUEVO CRÉDITO EN MI RUTA
                    </button>
                    <button onclick="cambiarModulo('pagos')" style="flex: 1; min-width: 220px; padding: 16px; background: linear-gradient(135deg, #10b981, #059669); color: white; border: none; border-radius: 10px; font-weight: 900; font-size: 15px; cursor: pointer;">
                        💰 REGISTRAR PAGO DE MI RUTA
                    </button>
                </div>

                <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 16px; margin-bottom: 22px;">
                    <div style="background: white; padding: 20px; border-radius: 12px; border-bottom: 5px solid #0284c7; box-shadow: 0 4px 6px rgba(0,0,0,0.05);">
                        <div style="color: #64748b; font-size: 12px; font-weight: 900; text-transform: uppercase;">👥 Mis Clientes</div>
                        <div style="font-size: 28px; font-weight: 900; color: #1e293b; margin-top: 6px;">${misClientes.length}</div>
                    </div>
                    <div style="background: white; padding: 20px; border-radius: 12px; border-bottom: 5px solid #f59e0b; box-shadow: 0 4px 6px rgba(0,0,0,0.05);">
                        <div style="color: #64748b; font-size: 12px; font-weight: 900; text-transform: uppercase;">💳 Mis Créditos Activos</div>
                        <div style="font-size: 28px; font-weight: 900; color: #1e293b; margin-top: 6px;">${misCreditos.length}</div>
                    </div>
                    <div style="background: white; padding: 20px; border-radius: 12px; border-bottom: 5px solid #10b981; box-shadow: 0 4px 6px rgba(0,0,0,0.05);">
                        <div style="color: #64748b; font-size: 12px; font-weight: 900; text-transform: uppercase;">💵 Recaudado Hoy (Mío)</div>
                        <div style="font-size: 28px; font-weight: 900; color: #059669; margin-top: 6px;">${formatearMonedaAuth(recaudadoHoy)}</div>
                    </div>
                    <div style="background: white; padding: 20px; border-radius: 12px; border-bottom: 5px solid #8b5cf6; box-shadow: 0 4px 6px rgba(0,0,0,0.05);">
                        <div style="color: #64748b; font-size: 12px; font-weight: 900; text-transform: uppercase;">💼 Saldo en Mi Ruta</div>
                        <div style="font-size: 28px; font-weight: 900; color: #1e293b; margin-top: 6px;">${formatearMonedaAuth(saldoCartera)}</div>
                    </div>
                </div>

                <div style="background: white; border: 1px solid #a7f3d0; border-top: 5px solid #059669; border-radius: 12px; padding: 20px; box-shadow: 0 4px 6px rgba(0,0,0,0.05); margin-bottom: 22px;">
                    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 15px;">
                        <h3 style="margin: 0; color: #047857; font-size: 16px;">🗺️ Mi Cartera Activa de Cobro</h3>
                        <span style="background: #d1fae5; color: #059669; padding: 4px 12px; border-radius: 12px; font-size: 12px; font-weight: bold;">${misCreditos.length} Crédito(s)</span>
                    </div>
                    <div style="display: flex; flex-direction: column; gap: 10px;">
                        ${filasRuta}
                    </div>
                </div>

                <!-- BITÁCORA DE CAJA DEL COBRADOR (SOLO LECTURA) -->
                <div style="background: white; border: 1px solid #cbd5e1; border-top: 5px solid #0f172a; border-radius: 12px; padding: 20px; box-shadow: 0 4px 6px rgba(0,0,0,0.05);">
                    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 15px; flex-wrap: wrap; gap: 8px;">
                        <h3 style="margin: 0; color: #0f172a; font-size: 16px;">📜 Últimos Movimientos de Mi Caja</h3>
                        <span style="background: #f1f5f9; color: #475569; padding: 4px 12px; border-radius: 12px; font-size: 12px; font-weight: bold;">${historialCaja.length} Reciente(s)</span>
                    </div>
                    <div style="display: flex; flex-direction: column; gap: 8px;">
                        ${filasMovCaja}
                    </div>
                </div>
            `;
            return;
        }

        // SUPERVISOR AUDITOR: SOLO SUS COBRADORES ASIGNADOS
        const { data: misCobradores } = await db
            .from('personal')
            .select('id, nombres, apellidos, telefono, usuario, estado, saldo_caja, saldo_interes')
            .eq('rol', 'cobrador')
            .eq('supervisor_id', sesion.id)
            .eq('estado', 'activo');

        const listaCobs = misCobradores || [];
        const idsCobs = listaCobs.map(c => c.id);

        let clientesEq = [];
        let creditosEq = [];
        let pagosEqHoy = [];

        if (idsCobs.length > 0) {
            const [resCli, resCred, resPagos] = await Promise.all([
                db.from('clientes').select('id, cobrador_id').in('cobrador_id', idsCobs),
                db.from('creditos').select('id, cobrador_id, valor_cuota, saldo_pendiente, estado').in('cobrador_id', idsCobs).in('estado', ['activo', 'congelado']),
                db.from('historial_pagos').select('*').in('cobrador_id', idsCobs)
            ]);
            clientesEq = resCli.data || [];
            creditosEq = resCred.data || [];
            pagosEqHoy = (resPagos.data || []).filter(p => {
                const rawF = p.fecha_pago || p.fecha || p.created_at || '';
                return rawF && new Date(rawF).toLocaleDateString('en-CA') === fechaHoyISO;
            });
        }

        const metaEquipoHoy = creditosEq.reduce((s, c) => s + (parseFloat(c.valor_cuota) || 0), 0);
       const recaudadoEquipoHoy = pagosEqHoy.reduce((s, p) => s + (parseFloat(p.abono_total ?? p.monto_pagado ?? p.monto ?? p.valor ?? 0) || 0), 0);

        const tarjetasCobs = listaCobs.length === 0
            ? `<div style="text-align: center; padding: 30px; color: #64748b; background: #f8fafc; border-radius: 8px; border: 1px dashed #cbd5e1;">
                    👔 Aún no tienes cobradores asignados por Gerencia.
               </div>`
            : listaCobs.map(cob => {
                const nCli = clientesEq.filter(c => c.cobrador_id == cob.id).length;
                const credsCob = creditosEq.filter(cr => cr.cobrador_id == cob.id);
                const recCob = pagosEqHoy
                    .filter(p => p.cobrador_id == cob.id)
                   .reduce((s, p) => s + (parseFloat(p.abono_total ?? p.monto_pagado ?? p.monto ?? p.valor ?? 0) || 0), 0);
                const metaCob = credsCob.reduce((s, c) => s + (parseFloat(c.valor_cuota) || 0), 0);

                return `
                    <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 10px; padding: 14px 16px; background: #f8fafc; border: 1px solid #e2e8f0; border-left: 5px solid #0284c7; border-radius: 8px;">
                        <div>
                            <div style="font-weight: 900; color: #0f172a; font-size: 15px;">🏍️ ${escaparHtmlAuth(cob.nombres)} ${escaparHtmlAuth(cob.apellidos)}</div>
                            <div style="font-size: 12px; color: #64748b;">Usuario: <strong>${escaparHtmlAuth(cob.usuario)}</strong> • Tel: ${escaparHtmlAuth(cob.telefono || 'S/N')}</div>
                        </div>
                        <div style="display: flex; gap: 8px; flex-wrap: wrap; font-size: 12px;">
                            <span style="background: #0f172a; color: #4ade80; padding: 5px 10px; border-radius: 6px; font-weight: bold;">💵 Caja: ${formatearMonedaAuth(cob.saldo_caja)}</span>
                            <span style="background: #0f172a; color: #fbbf24; padding: 5px 10px; border-radius: 6px; font-weight: bold;">📈 Interés: ${formatearMonedaAuth(cob.saldo_interes)}</span>
                            <span style="background: white; border: 1px solid #cbd5e1; padding: 5px 10px; border-radius: 6px;">👥 Clientes: <strong>${nCli}</strong></span>
                            <span style="background: #eff6ff; border: 1px solid #bfdbfe; padding: 5px 10px; border-radius: 6px; color: #1d4ed8;">💳 Activos: <strong>${credsCob.length}</strong></span>
                            <span style="background: #fef9c3; border: 1px solid #fde047; padding: 5px 10px; border-radius: 6px; color: #854d0e;">🎯 Meta: <strong>${formatearMonedaAuth(metaCob)}</strong></span>
                            <span style="background: #dcfce7; border: 1px solid #86efac; padding: 5px 10px; border-radius: 6px; color: #15803d;">💵 Hoy: <strong>${formatearMonedaAuth(recCob)}</strong></span>
                        </div>
                    </div>
                `;
            }).join('');

        cont.innerHTML = `
            <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 15px; background: white; padding: 22px 25px; border-radius: 12px; box-shadow: 0 4px 6px rgba(0,0,0,0.05); margin-bottom: 22px; border-left: 8px solid #0284c7;">
                <div>
                    <h1 style="margin: 0; color: #0f172a; font-size: 24px; font-weight: 900;">¡Bienvenido, Supervisor ${escaparHtmlAuth(sesion.nombres)}! 👔</h1>
                    <p style="margin: 5px 0 0 0; color: #64748b; font-size: 14px;">${fechaHoyTexto}</p>
                </div>
                <span style="background: #e0f2fe; color: #0369a1; padding: 8px 16px; border-radius: 20px; font-weight: bold; font-size: 13px; border: 1px solid #7dd3fc;">
                    🛡️ Auditoría de Equipo • Meta Hoy: <strong>${formatearMonedaAuth(metaEquipoHoy)}</strong>
                </span>
            </div>

            <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 16px; margin-bottom: 22px;">
                <div style="background: white; padding: 20px; border-radius: 12px; border-bottom: 5px solid #0284c7; box-shadow: 0 4px 6px rgba(0,0,0,0.05);">
                    <div style="color: #64748b; font-size: 12px; font-weight: 900; text-transform: uppercase;">🏍️ Cobradores a Cargo</div>
                    <div style="font-size: 28px; font-weight: 900; color: #1e293b; margin-top: 6px;">${listaCobs.length}</div>
                </div>
                <div style="background: white; padding: 20px; border-radius: 12px; border-bottom: 5px solid #6366f1; box-shadow: 0 4px 6px rgba(0,0,0,0.05);">
                    <div style="color: #64748b; font-size: 12px; font-weight: 900; text-transform: uppercase;">👥 Clientes Supervisados</div>
                    <div style="font-size: 28px; font-weight: 900; color: #1e293b; margin-top: 6px;">${clientesEq.length}</div>
                </div>
                <div style="background: white; padding: 20px; border-radius: 12px; border-bottom: 5px solid #f59e0b; box-shadow: 0 4px 6px rgba(0,0,0,0.05);">
                    <div style="color: #64748b; font-size: 12px; font-weight: 900; text-transform: uppercase;">💳 Créditos Activos (Equipo)</div>
                    <div style="font-size: 28px; font-weight: 900; color: #1e293b; margin-top: 6px;">${creditosEq.length}</div>
                </div>
                <div style="background: white; padding: 20px; border-radius: 12px; border-bottom: 5px solid #10b981; box-shadow: 0 4px 6px rgba(0,0,0,0.05);">
                    <div style="color: #64748b; font-size: 12px; font-weight: 900; text-transform: uppercase;">💵 Recaudado Hoy (Equipo)</div>
                    <div style="font-size: 28px; font-weight: 900; color: #059669; margin-top: 6px;">${formatearMonedaAuth(recaudadoEquipoHoy)}</div>
                </div>
            </div>

            <div style="background: white; border: 1px solid #bae6fd; border-top: 5px solid #0284c7; border-radius: 12px; padding: 20px; box-shadow: 0 4px 6px rgba(0,0,0,0.05);">
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 15px;">
                    <h3 style="margin: 0; color: #0369a1; font-size: 16px;">📋 Estado en Vivo de Tus Cobradores</h3>
                    <button onclick="cargarDashboardAisladoPorRol(window.sesionAlpha)" style="padding: 6px 12px; background: #0f172a; color: white; border: none; border-radius: 6px; font-size: 12px; font-weight: bold; cursor: pointer;">🔄 Actualizar</button>
                </div>
                <div style="display: flex; flex-direction: column; gap: 10px;">
                    ${tarjetasCobs}
                </div>
            </div>
        `;
    } catch (err) {
        cont.innerHTML = `<div style="padding: 20px; color: #b91c1c; background: #fee2e2; border-radius: 8px;">❌ Error cargando panel del rol: ${escaparHtmlAuth(err.message)}</div>`;
    }
}
window.cargarDashboardAisladoPorRol = cargarDashboardAisladoPorRol;

window.cerrarSesionAlpha = async function() {
    if (!confirm('¿Deseas cerrar tu sesión actual y salir al inicio de sesión?')) return;

    window.sesionAlpha = null;
    sessionStorage.removeItem('alpha_sesion_activa');

    try {
        const db = getDbAuth();
        if (db?.auth) await db.auth.signOut();
    } catch (e) {}

    window.location.reload();
};

// =========================================================================
// 🔒 CANDADO SOBRE cambiarModulo + PROTECCIÓN DE CABECERA
// =========================================================================
function protegerCambioModuloPorRol() {
    if (typeof window.cambiarModulo !== 'function' || window.cambiarModulo.__protegidoAlpha) return;
    const originalCambiarModulo = window.cambiarModulo;

    window.cambiarModulo = function(modulo) {
        const rol = window.sesionAlpha?.rol;
        const permitidos = rol ? MODULOS_PERMITIDOS_POR_ROL[rol] : null;
        if (permitidos && !permitidos.includes(modulo)) {
            alert('🔒 Acceso restringido: tu perfil no tiene permisos para este módulo.');
            return;
        }
        const resultado = originalCambiarModulo.apply(this, arguments);

        if (window.sesionAlpha && window.sesionAlpha.rol !== 'gerente') {
            actualizarCabeceraPorRol(window.sesionAlpha);
            if (modulo === 'inicio') {
                cargarDashboardAisladoPorRol(window.sesionAlpha);
            }
        }
        return resultado;
    };
    window.cambiarModulo.__protegidoAlpha = true;
}

prepararInterfazSeguridadAlpha();
protegerCambioModuloPorRol();