/* ==========================================================================
1. CREDENCIALES CONFIGURADAS DE ACCESO A TU BASE DE DATOS SUPABASE
   ========================================================================== */
const SUPABASE_URL = "https://mxsvrxmwxgrgqrcanwwt.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_0irYiV3D_rlOKayPYXHeIg_kdn5Kb1t";

window.supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// =========================================================================
// 🔒 FILTRO DE SEGURIDAD OBLIGATORIO (EL GUARDIA)
// =========================================================================
async function verificarSeguridad() {
    try {
        const sesionRaw = sessionStorage.getItem('alpha_sesion_activa');
        if (sesionRaw) {
            const sesionGuardada = JSON.parse(sesionRaw);
            if (sesionGuardada && (sesionGuardada.rol === 'cobrador' || sesionGuardada.rol === 'supervisor') && sesionGuardada.id) {
                window.sesionAlpha = sesionGuardada;
                return;
            }
        }
    } catch (e) {}

    const { data, error } = await window.supabaseClient.auth.getSession();

    if (!data.session) {
        if (!window.location.href.includes("index.html")) {
            console.warn("Acceso denegado: Usuario no autenticado.");
            window.location.replace("index.html");
        }
    }
}
verificarSeguridad();

/* ==========================================================================
2. VARIABLES DE CONTROL DE ESTADO GLOBAL
   ========================================================================== */
let listaClientesGlobal = [];
let idClienteEditando = null;
let paginaActual = 1;
const clientesPorPagina = 10;

// =========================================================================
// 🔐 MOTOR CRIPTOGRÁFICO ALPHA: TRADUCTOR DE NÚMEROS A LETRAS
// =========================================================================
function cifrarNumeroCredito(numero) {
    if (!numero && numero !== 0) return 'p';

    const numStr = numero.toString();
    let codigoOculto = '';

    const diccionario = {
        '1': 'h', '2': 'y', '3': 'r', '4': 'v', '5': 't',
        '6': 'n', '7': 'g', '8': 'j', '9': 'ñ', '0': 'p'
    };

    for (let i = 0; i < numStr.length; i++) {
        const digito = numStr[i];
        codigoOculto += diccionario[digito] || digito;
    }

    return codigoOculto;
}

let tasaBaseSistema = 20;
let paginaActualHistorial = 1;
const filasPorPaginaHistorial = 10;

/* ==========================================================================
3. ARRANCADORES AUTOMÁTICOS AL INICIAR LA HOJA
   ========================================================================== */
document.addEventListener('DOMContentLoaded', () => {
    cargarClientes();
});

/* ==========================================================================
5. LÓGICA DE CONTROL DE LA INTERFAZ (NAVIGATION INTERNA)
   ========================================================================== */
function cambiarModulo(idModulo) {
    if (idModulo === 'pagos') window.vinoDesdeRuta = false;
    document.querySelectorAll('.modulo-contenido').forEach(mod => mod.classList.remove('active'));
    document.querySelectorAll('.btn-menu').forEach(btn => btn.classList.remove('active'));

    const moduloDestino = document.getElementById(`mod-${idModulo}`);
    if (moduloDestino) {
        moduloDestino.classList.add('active');
    }

    if (window.event && window.event.currentTarget) {
        window.event.currentTarget.classList.add('active');
    }

    const titulos = {
        'inicio': ['Bienvenido, Administrator', 'Resumen general del estado de tu negocio.'],
        'consultar': ['Matriz de Consulta Rápida', 'Búsqueda instantánea de clientes y saldos.'],
        'clientes': ['Gestión de Clientes', 'Fichas técnicas y registro de usuarios.'],
        'creditos': ['Colocación de Créditos', 'Control de préstamos activos y tablas de cuotas.'],
        'pagos': ['Módulo de Recaudación', 'Ingreso de cobros y abonos diarios.'],
        'gastos': ['Gastos de Operación', 'Salidas de caja por conceptos administrativos.'],
        'capital': ['Bóveda de Capital', 'Monitoreo estricto del capital base recuperado.'],
        'interes': ['Bóveda de Utilidades', 'Acumulado neto de ganancias y moras ganadas.'],
        'cierre': ['Cuadre General', 'Verificación del efectivo físico disponible.'],
        'supervisores': ['Panel de Supervisión', 'Asignación y revisión de cuentas asignadas.'],
        'cobradores': ['Rutas de Cobranza', 'Rendimiento y dinero en posesión de los cobradores.'],
        'reportes': ['Reportes Ejecutivos', 'Métricas avanzadas de crecimiento financiero.'],
        'eliminar': ['Auditoría Estricta', 'Eliminación controlada de transacciones erróneas.'],
        'gestion_mora': ['⚖️ Control de Cartera y Mora', 'Administración de créditos, penalizaciones y convenios.']
    };

    if (titulos[idModulo]) {
        document.getElementById('titulo-panel').innerText = titulos[idModulo][0];
        document.getElementById('subtitulo-panel').innerText = titulos[idModulo][1];
    }

    if (idModulo === 'creditos') {
        if (typeof aplicarTasaAlAbrirModulo === 'function') aplicarTasaAlAbrirModulo();
        if (typeof cargarClientesDropdown === 'function') cargarClientesDropdown();
        if (typeof cargarHistorialCreditos === 'function') cargarHistorialCreditos();
    }

    if (idModulo === 'capital') {
        if (typeof inicializarModuloCapital === 'function') inicializarModuloCapital();
    }

    if (idModulo === 'gestion_mora') {
        if (typeof cargarTablaGestionMora === 'function') cargarTablaGestionMora();
    }
}
window.cambiarModulo = cambiarModulo;

// =========================================================================
// 🤖 ROBOT DEL DASHBOARD (KPIs PRIVADOS + RADAR DE ALERTAS GERENCIA / RUTAS)
// =========================================================================
window.tabAlertasActivoDash = 'gerencia';
window.cambiarTabAlertasDash = function(modo) {
    window.tabAlertasActivoDash = modo === 'rutas' ? 'rutas' : 'gerencia';
    const pGerencia = document.getElementById('panel-alertas-gerencia');
    const pRutas = document.getElementById('panel-alertas-rutas');
    const bGerencia = document.getElementById('btn-tab-alertas-gerencia');
    const bRutas = document.getElementById('btn-tab-alertas-rutas');
    const wrapFiltroCob = document.getElementById('wrap-filtro-cobrador-rutas');
    if (!pGerencia || !pRutas) return;

    const esRutas = window.tabAlertasActivoDash === 'rutas';
    pGerencia.style.display = esRutas ? 'none' : 'block';
    pRutas.style.display = esRutas ? 'block' : 'none';
    if (wrapFiltroCob) wrapFiltroCob.style.display = esRutas ? 'block' : 'none';

    if (bGerencia) {
        bGerencia.style.background = esRutas ? '#f1f5f9' : '#0f172a';
        bGerencia.style.color = esRutas ? '#475569' : '#ffffff';
    }
    if (bRutas) {
        bRutas.style.background = esRutas ? '#dc2626' : '#fef2f2';
        bRutas.style.color = esRutas ? '#ffffff' : '#991b1b';
    }

    if (typeof window.filtrarAlertasDash === 'function') {
        window.filtrarAlertasDash();
    }
};

window.despertarRobotDashboard = async function() {
    if (window.sesionAlpha && window.sesionAlpha.rol === 'cobrador') return;

    try {
        const opcionesFecha = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
        const fechaHoy = new Date();
        let fechaString = fechaHoy.toLocaleDateString('es-ES', opcionesFecha);
        const txtFecha = document.getElementById('dash-fecha');
        if (txtFecha) txtFecha.innerText = fechaString.charAt(0).toUpperCase() + fechaString.slice(1);

        const { data: cajas } = await supabaseClient.from('cajas_capital').select('saldo_actual');
        if (cajas && cajas.length > 0) {
            let capitalTotalGeneral = 0;
            cajas.forEach(caja => capitalTotalGeneral += parseFloat(caja.saldo_actual || 0));
            if (document.getElementById('dash-caja')) document.getElementById('dash-caja').innerText = `$${capitalTotalGeneral.toFixed(2)}`;
        }

        // Mapa de cobradores para etiquetar y filtrar entre los 30+
        const { data: listaPersonal } = await supabaseClient.from('personal').select('*');
        const mapCobradores = {};
        (listaPersonal || []).forEach(p => {
            const nom = p.nombre_completo || `${p.nombres || ''} ${p.apellidos || ''}`.trim() || p.nombre || p.usuario || 'COBRADOR';
            mapCobradores[p.id] = nom.toUpperCase();
        });

        // Historial para calcular CRE # local por gaveta
        const { data: historialTodos } = await supabaseClient
            .from('creditos')
            .select('id, cliente_id, cobrador_id')
            .order('id', { ascending: true });

        const mapNumCreditoLocal = {};
        if (historialTodos) {
            const conteoPorCliente = {};
            historialTodos.forEach(c => {
                const clave = `${c.cobrador_id || 'G'}_${c.cliente_id}`;
                conteoPorCliente[clave] = (conteoPorCliente[clave] || 0) + 1;
                mapNumCreditoLocal[c.id] = conteoPorCliente[clave];
            });
        }

        // Descargamos créditos activos/congelados y los separamos en dos mundos: Gerencia vs Rutas
        const { data: todosCreditos } = await supabaseClient
            .from('creditos')
            .select('id, numero_credito_ruta, cobrador_id, monto_capital, total_pagar, monto_mora, valor_cuota, total_interes, estado, fecha_emision, num_cuotas, frecuencia_pago, clientes(nombres, apellidos, cedula, perfil_cobro), historial_pagos(abono_total), fecha_vencimiento_actual')
            .in('estado', ['activo', 'congelado']);

        let gananciaProyectada = 0;
        let cuentasCongeladas = 0;
        let metaHoy = 0;
        let deudaTotalEsperada = 0;
        let abonoGlobal = 0;
        let alertasGerencia = [];
        let alertasRutas = [];

        (todosCreditos || []).forEach(c => {
            const esDeCobrador = c.cobrador_id !== null && c.cobrador_id !== undefined && c.cobrador_id !== '';

            const capitalPrestado = parseFloat(c.monto_capital || 0);
            const moraActual = parseFloat(c.monto_mora || 0);
            const deudaTotalReal = parseFloat(c.total_pagar || 0) + moraActual;
            const pagos = c.historial_pagos || [];
            const totalAbonado = pagos.reduce((sum, pago) => sum + (parseFloat(pago.abono_total) || 0), 0);

            let saldoPendiente = deudaTotalReal - totalAbonado;
            if (saldoPendiente < 0) saldoPendiente = 0;

            // 🔒 KPIs SUPERIORES: SOLO CARTERA PRIVADA DE GERENCIA
            if (!esDeCobrador) {
                if (c.estado === 'congelado') cuentasCongeladas++;
                if (c.estado === 'activo') metaHoy += parseFloat(c.valor_cuota || 0);
                gananciaProyectada += parseFloat(c.total_interes || 0);
                deudaTotalEsperada += deudaTotalReal;
                abonoGlobal += totalAbonado;
            }

            if (c.estado === 'activo') {
                const fechaEmision = c.fecha_emision ? new Date(c.fecha_emision) : new Date();
                const numeroCuotas = parseInt(c.num_cuotas) || 30;
                const frecuencia = (c.frecuencia_pago || '').toLowerCase();

                let multiplicador = 1;
                if (frecuencia.includes('semanal')) multiplicador = 7;
                else if (frecuencia.includes('quincenal')) multiplicador = 15;
                else if (frecuencia.includes('mensual')) multiplicador = 30;

                const diasTotalesCredito = numeroCuotas * multiplicador;
                let fechaVencimientoAbsoluto = new Date(fechaEmision.getFullYear(), fechaEmision.getMonth(), fechaEmision.getDate());
                fechaVencimientoAbsoluto.setDate(fechaVencimientoAbsoluto.getDate() + diasTotalesCredito);

                let fechaVence;
                const esDiario = frecuencia.includes('diario') || frecuencia.includes('diaria');
                const esMensualUnico = frecuencia.includes('mensual') && numeroCuotas === 1;

                if (esDiario || esMensualUnico) {
                    if (c.fecha_vencimiento_actual) {
                        const partes = c.fecha_vencimiento_actual.split('-');
                        fechaVence = new Date(partes[0], partes[1] - 1, partes[2]);
                    } else {
                        fechaVence = fechaVencimientoAbsoluto;
                    }
                } else {
                    fechaVence = fechaVencimientoAbsoluto;
                    if (c.fecha_vencimiento_actual) {
                        const partes = c.fecha_vencimiento_actual.split('-');
                        const fActual = new Date(partes[0], partes[1] - 1, partes[2]);
                        if (fActual > fechaVencimientoAbsoluto) fechaVence = fActual;
                    }
                }

                const hoyLimpiado = new Date(fechaHoy.getFullYear(), fechaHoy.getMonth(), fechaHoy.getDate());
                const venceLimpiado = new Date(fechaVence.getFullYear(), fechaVence.getMonth(), fechaVence.getDate());
                const diferenciaDias = Math.round((venceLimpiado.getTime() - hoyLimpiado.getTime()) / (1000 * 3600 * 24));

                if (diferenciaDias < 0) {
                    const inicialN = c.clientes?.nombres ? c.clientes.nombres.charAt(0).toUpperCase() : '';
                    const inicialA = c.clientes?.apellidos ? c.clientes.apellidos.charAt(0).toUpperCase() : '';
                    const ultimos4 = c.clientes?.cedula ? c.clientes.cedula.slice(-4) : '0000';
                    const refBancaria = `${inicialN}${inicialA}-${ultimos4}`;

                    const numLocal = mapNumCreditoLocal[c.id] || 1;
                    const creCifrado = typeof cifrarNumeroCredito === 'function' ? cifrarNumeroCredito(numLocal).toUpperCase() : '';
                    const etiquetaCRE = creCifrado ? `CRE #${numLocal} [${creCifrado}]` : `CRE #${numLocal}`;

                    let emisionTxt = fechaEmision.toLocaleDateString('es-ES', opcionesFecha);
                    emisionTxt = emisionTxt.charAt(0).toUpperCase() + emisionTxt.slice(1);
                    let venceTxt = fechaVence.toLocaleDateString('es-ES', opcionesFecha);
                    venceTxt = venceTxt.charAt(0).toUpperCase() + venceTxt.slice(1);

                    const itemAlerta = {
                        idCredito: c.id,
                        idCreditoVisible: (esDeCobrador && c.numero_credito_ruta) ? c.numero_credito_ruta : c.id,
                        cobradorId: esDeCobrador ? String(c.cobrador_id) : 'gerencia',
                        nombreCobrador: esDeCobrador ? (mapCobradores[c.cobrador_id] || 'COBRADOR') : null,
                        refBancaria: refBancaria,
                        etiquetaCRE: etiquetaCRE,
                        nombre: `${c.clientes?.nombres || ''} ${c.clientes?.apellidos || ''}`.trim().toUpperCase(),
                        capital: capitalPrestado,
                        cuotas: numeroCuotas,
                        frecuenciaTxt: c.frecuencia_pago ? c.frecuencia_pago.replace(/Cobro/i, '').trim() : 'Diario',
                        saldo: saldoPendiente,
                        abonado: totalAbonado,
                        mora: moraActual,
                        emisionTxt: emisionTxt,
                        venceTxt: venceTxt,
                        diasAtraso: Math.abs(diferenciaDias),
                        esHoy: diferenciaDias === 0,
                        perfil: c.clientes?.perfil_cobro || 'Normal'
                    };

                    if (esDeCobrador) alertasRutas.push(itemAlerta);
                    else alertasGerencia.push(itemAlerta);
                }
            }
        });

        const capitalEnLaCalle = Math.max(0, deudaTotalEsperada - abonoGlobal);

        if (document.getElementById('dash-capital-calle')) document.getElementById('dash-capital-calle').innerText = `$${capitalEnLaCalle.toFixed(2)}`;
        if (document.getElementById('dash-congeladas')) document.getElementById('dash-congeladas').innerText = cuentasCongeladas;
        if (document.getElementById('dash-ganancia')) document.getElementById('dash-ganancia').innerText = `$${gananciaProyectada.toFixed(2)}`;
        if (document.getElementById('dash-meta-hoy')) document.getElementById('dash-meta-hoy').innerText = `$${metaHoy.toFixed(2)}`;

        if (document.getElementById('contador-alertas')) {
            document.getElementById('contador-alertas').innerText = alertasRutas.length > 0
                ? `${alertasGerencia.length} Míos • ${alertasRutas.length} Rutas`
                : `${alertasGerencia.length} Vencido(s)`;
        }

        alertasGerencia.sort((a, b) => b.diasAtraso - a.diasAtraso);
        alertasRutas.sort((a, b) => b.diasAtraso - a.diasAtraso);

        const construirTarjetaAlerta = (alerta) => {
            const colorBorde = alerta.esHoy ? '#eab308' : '#ef4444';
            const titulo = alerta.esHoy ? '¡VENCE HOY!' : `VENCIDO HACE ${alerta.diasAtraso} DÍAS`;
            const badgePerfil = alerta.perfil === 'Social'
                ? `<span style="background: #dcfce7; color: #166534; padding: 2px 6px; border-radius: 4px; font-size: 10px; font-weight: bold; border: 1px solid #bbf7d0;">🛡️ SOCIAL (No Multar)</span>`
                : `<span style="background: #fee2e2; color: #991b1b; padding: 2px 6px; border-radius: 4px; font-size: 10px; font-weight: bold; border: 1px solid #fecaca;">⚠️ NORMAL (Aplica Mora)</span>`;
            const badgeCobrador = alerta.nombreCobrador
                ? `<span style="background: #fef3c7; color: #92400e; padding: 2px 6px; border-radius: 4px; font-size: 10px; font-weight: 900; border: 1px solid #fde68a; margin-left: 4px;">🏍️ ${alerta.nombreCobrador}</span>`
                : '';

            return `
            <div class="tarjeta-alerta-vencimiento" data-nombre="${alerta.nombre}" data-cobrador-id="${alerta.cobradorId}" style="scroll-snap-align: start; scroll-snap-stop: always; margin-bottom:15px; background: white; border: 1px solid #e2e8f0; border-left: 5px solid ${colorBorde}; border-radius: 8px; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1); overflow: hidden;">
                <div style="background: #f8fafc; padding: 10px 15px; border-bottom: 1px solid #e2e8f0; display: flex; justify-content: space-between; align-items: center;">
                    <div>
                        <strong style="color: #0f172a; font-size: 14px; display: block; margin-bottom: 4px;">${alerta.nombre}</strong>
                        <span style="background: #e0f2fe; color: #0284c7; padding: 2px 6px; border-radius: 4px; font-size: 10px; font-weight: bold; border: 1px solid #bae6fd;">
                            🆔 REF: ${alerta.refBancaria} | CRÉDITO #${alerta.idCreditoVisible} | ${alerta.etiquetaCRE}
                        </span>
                        ${badgeCobrador}
                    </div>
                    <div style="text-align: right;">
                        <span style="background: ${alerta.esHoy ? '#fef08a' : '#fee2e2'}; color: ${alerta.esHoy ? '#854d0e' : '#991b1b'}; padding: 4px 8px; border-radius: 20px; font-weight: 900; font-size: 11px; display: inline-block;">
                            ${titulo}
                        </span>
                    </div>
                </div>

                <div style="padding: 12px 15px;">
                    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-bottom: 12px; background: #f1f5f9; padding: 10px; border-radius: 6px; border: 1px dashed #cbd5e1;">
                        <div>
                            <div style="color: #64748b; font-size: 10px; text-transform: uppercase; font-weight: bold;">Capital Prestado</div>
                            <div style="color: #0f172a; font-weight: 900; font-size: 13px;">$${alerta.capital.toFixed(2)} <span style="font-size:10px; font-weight:normal; color:#64748b;">(${alerta.cuotas} cuotas ${alerta.frecuenciaTxt})</span></div>
                        </div>
                        <div style="text-align: right;">
                            <div style="color: #64748b; font-size: 10px; text-transform: uppercase; font-weight: bold;">Saldo Deuda Actual</div>
                            <div style="color: #ea580c; font-weight: 900; font-size: 14px;">$${alerta.saldo.toFixed(2)}</div>
                        </div>
                        <div style="grid-column: span 2; display: flex; justify-content: space-between; border-top: 1px solid #e2e8f0; padding-top: 6px; margin-top: 2px;">
                            <span style="color: #16a34a; font-size: 11px; font-weight: bold;">✅ Abonado: $${alerta.abonado.toFixed(2)}</span>
                            <span style="color: #dc2626; font-size: 11px; font-weight: bold;">🚨 Mora Acumulada: $${alerta.mora.toFixed(2)}</span>
                        </div>
                    </div>

                    <div style="display: flex; justify-content: space-between; align-items: flex-end;">
                        <div style="color: #475569; font-size: 11px; line-height: 1.6;">
                            <div style="display: flex; align-items: center; gap: 5px;">
                                <span style="font-size: 14px;">📅</span>
                                <span>Emitido: <b style="color: #334155;">${alerta.emisionTxt}</b></span>
                            </div>
                            <div style="display: flex; align-items: center; gap: 5px; margin-top: 4px;">
                                <span style="font-size: 14px;">🚩</span>
                                <span>Vencimiento: <b style="color: #dc2626;">${alerta.venceTxt}</b></span>
                            </div>
                        </div>

                        <button onclick="abrirPanelSancion('${alerta.idCredito}', '${alerta.nombre.replace(/'/g, "\\'")}', ${alerta.capital}, 0, ${alerta.saldo}, 20, 'activo', '${alerta.etiquetaCRE}', 'REF: ${alerta.refBancaria}')" style="background: #0f172a; color: white; border: none; padding: 6px 14px; border-radius: 6px; font-weight: bold; font-size: 11px; cursor: pointer; transition: all 0.2s; box-shadow: 0 2px 4px rgba(0,0,0,0.1);" onmouseover="this.style.background='#1e293b'" onmouseout="this.style.background='#0f172a'">
                            ⚙️ GESTIONAR
                        </button>
                    </div>
                </div>

                <div style="background: #f8fafc; padding: 8px 15px; border-top: 1px solid #e2e8f0; display: flex; justify-content: space-between; align-items: center;">
                    <span style="color: #64748b; font-size: 10px; font-weight: bold;">10 días gracia • Regla: Mitad+1</span>
                    ${badgePerfil}
                </div>
            </div>`;
        };

        const htmlGerencia = alertasGerencia.length > 0
            ? alertasGerencia.map(construirTarjetaAlerta).join('')
            : `<div style="text-align:center; padding:30px 10px;"><div style="font-size: 40px; margin-bottom: 10px;">✅</div><p style="color:#10b981; font-weight:bold; margin: 0; font-size: 15px;">¡Día despejado, Gerente Miguel!</p><p style="color:#64748b; font-size: 12px; margin-top: 5px;">No hay créditos vencidos en tu cartera privada.</p></div>`;

       // Selector rápido para filtrar entre los 30+ cobradores (fuera del scroll para que no choque con scroll-snap)
        let selectorCobRutas = '';
        if (alertasRutas.length > 0) {
            const conteoCob = {};
            alertasRutas.forEach(a => {
                if (!conteoCob[a.cobradorId]) conteoCob[a.cobradorId] = { nombre: a.nombreCobrador, total: 0 };
                conteoCob[a.cobradorId].total++;
            });
            const opcionesCob = Object.entries(conteoCob)
                .sort((a, b) => b[1].total - a[1].total)
                .map(([id, info]) => `<option value="${id}">🏍️ ${info.nombre} (${info.total})</option>`)
                .join('');

            selectorCobRutas = `
                <div id="wrap-filtro-cobrador-rutas" style="display: none; margin-top: 8px;">
                    <select id="filtro-cobrador-alertas-rutas" onchange="filtrarAlertasDash()" style="width: 100%; padding: 8px 10px; border: 1px solid #cbd5e1; border-radius: 6px; font-size: 12px; font-weight: 700; color: #0f172a; background: #f8fafc;">
                        <option value="todos">🌐 Todos los cobradores con vencidos (${alertasRutas.length})</option>
                        ${opcionesCob}
                    </select>
                </div>
            `;
        }

        const htmlRutas = alertasRutas.length > 0
            ? alertasRutas.map(construirTarjetaAlerta).join('')
            : `<div style="text-align:center; padding:30px 10px;"><div style="font-size: 40px; margin-bottom: 10px;">🏍️</div><p style="color:#10b981; font-weight:bold; margin: 0; font-size: 15px;">Rutas al día</p><p style="color:#64748b; font-size: 12px; margin-top: 5px;">Ningún cobrador tiene créditos vencidos hoy.</p></div>`;

        const listaContenedor = document.getElementById('dash-lista-vencimientos');
        if (listaContenedor) {
            let barraExterna = document.getElementById('barra-tabs-alertas-dash');
            if (!barraExterna) {
                barraExterna = document.createElement('div');
                barraExterna.id = 'barra-tabs-alertas-dash';
                barraExterna.style.marginBottom = '10px';
                listaContenedor.parentNode.insertBefore(barraExterna, listaContenedor);
            }
            barraExterna.innerHTML = `
                <div style="display: flex; gap: 8px;">
                    <button id="btn-tab-alertas-gerencia" onclick="cambiarTabAlertasDash('gerencia')" style="flex: 1; padding: 8px 10px; border: none; border-radius: 6px; font-size: 11px; font-weight: 900; cursor: pointer; background: #0f172a; color: #ffffff;">
                        👑 Mis Alertas (${alertasGerencia.length})
                    </button>
                    <button id="btn-tab-alertas-rutas" onclick="cambiarTabAlertasDash('rutas')" style="flex: 1; padding: 8px 10px; border: 1px solid #fecaca; border-radius: 6px; font-size: 11px; font-weight: 900; cursor: pointer; background: #fef2f2; color: #991b1b;">
                        🏍️ Alertas de Rutas (${alertasRutas.length})
                    </button>
                </div>
                ${selectorCobRutas}
            `;

            listaContenedor.innerHTML = `
                <div id="panel-alertas-gerencia">${htmlGerencia}</div>
                <div id="panel-alertas-rutas" style="display: none;">${htmlRutas}</div>
            `;
            window.cambiarTabAlertasDash(window.tabAlertasActivoDash || 'gerencia');
        }

        if (document.getElementById('dash-lista-buenos')) document.getElementById('dash-lista-buenos').innerHTML = '<p style="text-align:center; color:#334155; padding:20px 0; font-size: 13px;">⭐ Analizando historial de pagos...</p>';

        // 🌟 AQUÍ SE ENCIENDE LA RUTA DE COBRO DEL DÍA 🌟
        if (typeof cargarRutaCobroDia === 'function') cargarRutaCobroDia();

    } catch (error) {
        console.error("Error al despertar el robot:", error);
    }
};

// =========================================================================
// 🔍 BUSCADOR RELÁMPAGO PARA LAS ALERTAS (COMPATIBLE CON PESTAÑAS Y 30+ COBRADORES)
// =========================================================================
window.filtrarAlertasDash = function() {
    const textoInput = document.getElementById('buscador-alertas');
    const selectCob = document.getElementById('filtro-cobrador-alertas-rutas');
    const limpiar = (txt) => txt.toUpperCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    const texto = textoInput ? limpiar(textoInput.value.trim()) : '';
    const cobElegido = selectCob ? selectCob.value : 'todos';

    document.querySelectorAll('#panel-alertas-gerencia .tarjeta-alerta-vencimiento').forEach(tarjeta => {
        const nombre = limpiar(tarjeta.getAttribute('data-nombre') || "");
        tarjeta.style.display = nombre.includes(texto) ? 'block' : 'none';
    });

    document.querySelectorAll('#panel-alertas-rutas .tarjeta-alerta-vencimiento').forEach(tarjeta => {
        const nombre = limpiar(tarjeta.getAttribute('data-nombre') || "");
        const cobCard = tarjeta.getAttribute('data-cobrador-id') || '';
        const coincideNombre = nombre.includes(texto);
        const coincideCob = (cobElegido === 'todos') || (cobCard === cobElegido);
        tarjeta.style.display = (coincideNombre && coincideCob) ? 'block' : 'none';
    });

    const contenedor = document.getElementById('dash-lista-vencimientos');
    if (contenedor) {
        contenedor.scrollTop = 0;
        contenedor.scrollLeft = 0;
    }
};

// Auto-ejecutar cuando se carga la página por primera vez
document.addEventListener('DOMContentLoaded', () => {
    setTimeout(window.despertarRobotDashboard, 1000);
});

// =========================================================================
// 🕵️ ESPÍA SILENCIOSO PARA ACTUALIZAR EL DASHBOARD EN VIVO
// =========================================================================
document.addEventListener('DOMContentLoaded', () => {
    const moduloInicio = document.getElementById('mod-inicio');

    if (moduloInicio) {
        const espiaDashboard = new IntersectionObserver((entradas) => {
            if (entradas[0].isIntersecting) {
                if (typeof window.despertarRobotDashboard === 'function') {
                    window.despertarRobotDashboard();
                }
            }
        }, { threshold: 0.1 });

        espiaDashboard.observe(moduloInicio);
    }
});

// =========================================================================
// 📅 LLENADO AUTOMÁTICO DEL FILTRO DE REPORTES (MÁQUINA DEL TIEMPO)
// =========================================================================
function inicializarFiltroReportes() {
    const selectFiltro = document.getElementById('filtro-mes-reportes');
    if (!selectFiltro) return;

    const mesesNombres = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
    const fechaActual = new Date();
    let mesActual = fechaActual.getMonth();
    let anioActual = fechaActual.getFullYear();

    selectFiltro.innerHTML = `
        <option value="todos">🌍 Ver Todo el Historial</option>
        <option value="actual" selected>📅 Mes Actual (${mesesNombres[mesActual]} ${anioActual})</option>
    `;

    for (let i = 1; i <= 12; i++) {
        let d = new Date(anioActual, mesActual - i, 1);
        let mes = d.getMonth();
        let anio = d.getFullYear();
        let valorFiltro = `${anio}-${mes}`;

        selectFiltro.innerHTML += `<option value="${valorFiltro}">🗓️ ${mesesNombres[mes]} ${anio}</option>`;
    }
}

document.addEventListener('DOMContentLoaded', () => {
    setTimeout(inicializarFiltroReportes, 500);
});

// =========================================================================
// 🔍 BUSCADOR RELÁMPAGO PARA LA RUTA DE COBRO
// =========================================================================
window.filtrarRutaDash = function() {
    const textoInput = document.getElementById('buscador-ruta');
    if (!textoInput) return;

    const limpiar = (txt) => txt.toUpperCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    const texto = limpiar(textoInput.value.trim());
    const tarjetas = document.querySelectorAll('.tarjeta-ruta-dia');

    tarjetas.forEach(tarjeta => {
        const nombre = limpiar(tarjeta.getAttribute('data-nombre') || "");
        tarjeta.style.display = nombre.includes(texto) ? 'block' : 'none';
    });

    const contenedor = document.getElementById('contenedor-ruta-dia');
    if (contenedor) {
        contenedor.scrollTop = 0;
        contenedor.scrollLeft = 0;
    }
};

// =========================================================================
// 🗺️ MOTOR INDEPENDIENTE: RUTA DE COBRO DEL DÍA (EXCLUSIVO GERENCIA)
// =========================================================================
window.cargarRutaCobroDia = async function() {
    if (window.sesionAlpha && window.sesionAlpha.rol === 'cobrador') return;

    try {
        const contenedor = document.getElementById('contenedor-ruta-dia');
        const contador = document.getElementById('contador-ruta-dia');
        if (!contenedor) return;

        const hoy = new Date();
        hoy.setHours(0, 0, 0, 0);

        // 🔒 SOLO HISTORIAL DE GERENCIA (cobrador_id IS NULL)
        const { data: historialTodos } = await supabaseClient
            .from('creditos')
            .select('id, cliente_id')
            .is('cobrador_id', null)
            .order('id', { ascending: true });

        const mapNumCreditoLocal = {};
        if (historialTodos) {
            const conteoPorCliente = {};
            historialTodos.forEach(hc => {
                conteoPorCliente[hc.cliente_id] = (conteoPorCliente[hc.cliente_id] || 0) + 1;
                mapNumCreditoLocal[hc.id] = conteoPorCliente[hc.cliente_id];
            });
        }

        // 🔒 SOLO CRÉDITOS ACTIVOS DE GERENCIA (cobrador_id IS NULL)
        const { data: creditosActivos, error } = await supabaseClient
            .from('creditos')
            .select(`
                id, saldo_pendiente, fecha_vencimiento_actual, frecuencia_pago, estado, valor_cuota, acuerdo_pago, total_pagar, num_cuotas, monto_capital, fecha_emision, monto_mora,
                clientes(nombres, apellidos, cedula),
                historial_pagos(abono_total)
            `)
            .in('estado', ['activo', 'congelado'])
            .is('cobrador_id', null);

        if (error) throw error;

        const clientesDeHoy = (creditosActivos || []).filter(credito => {
            const freq = (credito.frecuencia_pago || '').toLowerCase();
            const esDiario = freq.includes('diario') && credito.estado !== 'congelado';

            if (esDiario) return false;
            if (credito.saldo_pendiente <= 0) return false;
            if (!credito.fecha_vencimiento_actual) return false;

            const fechaVencimiento = new Date(credito.fecha_vencimiento_actual + 'T00:00:00');
            if (fechaVencimiento.getTime() > hoy.getTime()) return false;

            let fechaEmi = credito.fecha_emision ? new Date(credito.fecha_emision) : new Date();
            fechaEmi.setHours(0, 0, 0, 0);

            const diasDesdeEmision = Math.floor((hoy.getTime() - fechaEmi.getTime()) / (1000 * 60 * 60 * 24));

            let cuotasEsperadas = 0;
            if (freq.includes('semanal')) {
                cuotasEsperadas = Math.floor(diasDesdeEmision / 7);
            } else if (freq.includes('quincenal')) {
                cuotasEsperadas = Math.floor(diasDesdeEmision / 15);
            } else if (freq.includes('mensual')) {
                cuotasEsperadas = Math.floor(diasDesdeEmision / 30);
            } else {
                cuotasEsperadas = Math.floor(diasDesdeEmision);
            }

            const valorCuota = parseFloat(credito.valor_cuota) || 1;
            const pagos = credito.historial_pagos || [];
            const totalAbonado = pagos.reduce((sum, pago) => sum + (parseFloat(pago.abono_total) || 0), 0);

            const cuotasPagadas = Math.floor(totalAbonado / valorCuota);

            if (cuotasPagadas >= cuotasEsperadas && cuotasEsperadas > 0) return false;
            if (cuotasEsperadas === 0 && totalAbonado >= valorCuota) return false;

            return true;
        });

        if (!clientesDeHoy || clientesDeHoy.length === 0) {
            contenedor.innerHTML = `<div style="text-align: center; color: #94a3b8; padding: 30px 10px; font-size: 13px;">
                <span style="font-size: 35px; display:block; margin-bottom: 10px;">☕</span>
                <b>Ruta Libre.</b><br>No hay cobros especiales programados para el día de hoy.
            </div>`;
            if (contador) contador.innerText = "0 Visitas";
            return;
        }

        clientesDeHoy.sort((a, b) => {
            const nomA = `${a.clientes?.nombres || ''} ${a.clientes?.apellidos || ''}`.trim().toUpperCase();
            const nomB = `${b.clientes?.nombres || ''} ${b.clientes?.apellidos || ''}`.trim().toUpperCase();
            return nomA.localeCompare(nomB);
        });

        if (contador) contador.innerText = `${clientesDeHoy.length} Visita(s)`;

        let htmlTarjetas = '';

        clientesDeHoy.forEach(c => {
            const cli = c.clientes || {};
            const nombreCompleto = `${cli.nombres || ''} ${cli.apellidos || ''}`.trim().toUpperCase();

            const inicialN = cli.nombres ? cli.nombres.charAt(0).toUpperCase() : 'X';
            const inicialA = cli.apellidos ? cli.apellidos.charAt(0).toUpperCase() : 'X';
            const ultimos4 = cli.cedula ? String(cli.cedula).slice(-4) : '0000';

            const numLocal = mapNumCreditoLocal[c.id] || 1;
            let creCifrado = typeof cifrarNumeroCredito === 'function' ? cifrarNumeroCredito(numLocal).toUpperCase() : 'H';
            const refCompleta = `🆔 REF: ${inicialN}${inicialA}-${ultimos4} | CRÉDITO #${c.id} | CRE #${numLocal} [${creCifrado}]`;

            let emitidoStr = 'N/A';
            if (c.fecha_emision) {
                const fEmi = new Date(c.fecha_emision);
                const diasArr = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
                const mesesArr = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
                emitidoStr = `${diasArr[fEmi.getDay()]}, ${fEmi.getDate()} de ${mesesArr[fEmi.getMonth()]} de ${fEmi.getFullYear()}`;
            }

            let vencimientoStr = 'N/A';
            if (c.fecha_vencimiento_actual) {
                const fVenc = new Date(c.fecha_vencimiento_actual + 'T12:00:00');
                const diasArr = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
                const mesesArr = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
                vencimientoStr = `${diasArr[fVenc.getDay()]}, ${fVenc.getDate()} de ${mesesArr[fVenc.getMonth()]} de ${fVenc.getFullYear()}`;
            }

            let etiqueta = (c.frecuencia_pago || 'Semanal').toUpperCase().replace('COBRO ', '').replace(' (LUN A SÁB)', '');
            let colorFondo = "#f0fdf4";
            let colorBorde = "#10b981";

            const moraActual = parseFloat(c.monto_mora || 0);
            const deudaTotalReal = parseFloat(c.total_pagar || 0) + moraActual;

            const pagos = c.historial_pagos || [];
            const totalAbonado = pagos.reduce((sum, pago) => sum + (parseFloat(pago.abono_total) || 0), 0);

            let saldoPendiente = deudaTotalReal - totalAbonado;
            if (saldoPendiente < 0) saldoPendiente = 0;

            let cuotasAcumuladas = 1;
            let diasAtraso = 0;

            const fechaVenc = new Date(c.fecha_vencimiento_actual + 'T00:00:00');

            if (fechaVenc.getTime() < hoy.getTime()) {
                diasAtraso = Math.floor((hoy.getTime() - fechaVenc.getTime()) / (1000 * 60 * 60 * 24));
                const freqStr = etiqueta;

                let cuotasPorTiempo = 1;

                if (freqStr.includes('SEMANAL')) {
                    cuotasPorTiempo = Math.floor(diasAtraso / 7) + 1;
                } else if (freqStr.includes('QUINCENAL')) {
                    cuotasPorTiempo = Math.floor(diasAtraso / 15) + 1;
                } else if (freqStr.includes('MENSUAL')) {
                    cuotasPorTiempo = Math.floor(diasAtraso / 30) + 1;
                }

                const totalCuotasCredito = parseInt(c.num_cuotas) || 1;
                let cuotasExigibles = Math.min(cuotasPorTiempo, totalCuotasCredito);

                let cuotasYaPagadas = Math.floor(totalAbonado / parseFloat(c.valor_cuota));
                cuotasAcumuladas = cuotasExigibles - cuotasYaPagadas;

                if (cuotasAcumuladas < 1 && saldoPendiente > 0) {
                    cuotasAcumuladas = 1;
                }
            }

            let montoSugerido = parseFloat(c.valor_cuota) * cuotasAcumuladas;
            if (montoSugerido > saldoPendiente) {
                montoSugerido = saldoPendiente;
            }

            let textoCuota = `$${montoSugerido.toFixed(2)}`;
            let alertaAtraso = "";
            let textoDeudaAcumulada = "";

            if (fechaVenc.getTime() < hoy.getTime()) {
                colorFondo = "#fff1f2";
                colorBorde = "#ef4444";
                alertaAtraso = `<span style="color: #ef4444; background: #fee2e2; padding: 1px 4px; border-radius: 3px; font-size: 9px; font-weight: bold; margin-left: 5px;">⚠️ ¡Atraso: ${diasAtraso} días!</span>`;

                if (cuotasAcumuladas > 1) {
                    textoDeudaAcumulada = `<span style="color: #ef4444; font-size: 10px; display: block; font-weight: bold; margin-top: 2px;">(Debe ${cuotasAcumuladas} cuotas juntas)</span>`;
                    textoCuota = `<span style="color: #ef4444;">$${montoSugerido.toFixed(2)}</span>`;
                }
            }

            if (c.estado === 'congelado') {
                etiqueta = "❄️ ACUERDO: " + (c.acuerdo_pago ? c.acuerdo_pago.substring(0, 20) + "..." : "Trato Especial");
                colorFondo = "#eff6ff";
                colorBorde = "#3b82f6";
                textoCuota = `Saldo: $${saldoPendiente.toFixed(2)}`;
                textoDeudaAcumulada = "";
            } else if (etiqueta.includes('MENSUAL') && parseInt(c.num_cuotas) === 1) {
                textoCuota = `$${saldoPendiente.toFixed(2)}`;
            }

            let etiquetaCapitalizada = etiqueta.charAt(0).toUpperCase() + etiqueta.slice(1).toLowerCase();

            htmlTarjetas += `
            <div class="tarjeta-ruta-dia" data-nombre="${nombreCompleto}" style="scroll-snap-align: start; scroll-snap-stop: always; border: 1px solid ${colorFondo}; background: #ffffff; border-radius: 8px; padding: 12px; margin-bottom: 10px; border-left: 4px solid ${colorBorde}; box-shadow: 0 1px 3px rgba(0,0,0,0.05);">

                <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 8px;">
                    <div>
                        <div style="font-weight: 900; font-size: 13px; color: #1e293b;">${nombreCompleto}</div>
                        <div style="font-size: 10px; color: ${colorBorde}; font-weight: bold; margin-top: 3px; display: flex; align-items: center; flex-wrap: wrap; gap: 4px;">
                            <span style="text-transform: uppercase;">${etiqueta}</span> ${alertaAtraso}
                        </div>
                    </div>
                    <div style="text-align: right;">
                        <span style="font-size: 10px; color: #64748b; display: block;">Sugerido:</span>
                        <span style="font-weight: 900; font-size: 16px; color: #047857;">${textoCuota}</span>
                        ${textoDeudaAcumulada}
                    </div>
                </div>

                <div style="background: #f8fafc; border: 1px dashed #cbd5e1; border-radius: 6px; padding: 12px 10px; margin-bottom: 10px; font-size: 11px; color: #334155;">
                    <div style="margin-bottom: 10px;">
                        <span style="background: #e0f2fe; color: #0284c7; font-weight: bold; padding: 3px 6px; border-radius: 4px; border: 1px solid #bae6fd; font-size: 10px;">
                            ${refCompleta}
                        </span>
                    </div>

                    <div style="display: flex; justify-content: space-between; margin-bottom: 8px; border-bottom: 1px solid #e2e8f0; padding-bottom: 8px; padding-left: 6px; padding-right: 6px;">
                        <div>
                            <span style="color: #64748b; font-size: 9px; display: block; text-transform: uppercase;">CAPITAL PRESTADO</span>
                            <span style="font-weight: bold; color: #1e293b; font-size: 12px;">$${parseFloat(c.monto_capital || 0).toFixed(2)}</span>
                            <span style="color: #64748b; font-size: 10px;">(${c.num_cuotas} cuotas 🗓️ ${etiquetaCapitalizada})</span>
                        </div>
                        <div style="text-align: right;">
                            <span style="color: #64748b; font-size: 9px; display: block; text-transform: uppercase;">SALDO DEUDA ACTUAL</span>
                            <span style="font-weight: bold; color: #b91c1c; font-size: 12px;">$${saldoPendiente.toFixed(2)}</span>
                        </div>
                    </div>

                    <div style="display: flex; justify-content: space-between; margin-bottom: 8px; padding-left: 6px; padding-right: 6px; align-items: center;">
                        <span style="color: #16a34a; font-size: 11px; font-weight: bold;">✅ Abonado: $${totalAbonado.toFixed(2)}</span>
                        <span style="color: #ef4444; font-size: 11px; font-weight: bold;">🚨 Mora Acumulada: $${moraActual.toFixed(2)}</span>
                    </div>

                    <div style="background: #f1f5f9; padding: 6px 10px; border-radius: 4px; font-size: 10px;">
                        <div style="margin-bottom: 4px;"><span style="color: #475569;">🗓️ <b>Emitido:</b> ${emitidoStr}</span></div>
                        <div><span style="color: #475569;">🚩 <b>Vencimiento:</b> <b style="color: #b91c1c;">${vencimientoStr}</b></span></div>
                    </div>
                </div>

                <div style="display: flex; justify-content: flex-end;">
                    <button onclick="irACobrarDesdeRuta('${c.id}')" style="background: ${colorBorde}; color: white; border: none; padding: 5px 15px; border-radius: 6px; font-size: 11px; font-weight: bold; cursor: pointer; display: flex; align-items: center; gap: 5px; transition: all 0.2s;">
                        <span>💰</span> Registrar Pago
                    </button>
                </div>
            </div>`;
        });

        contenedor.innerHTML = htmlTarjetas;

    } catch (e) {
        console.error("Error en Ruta de Cobro del Día:", e);
        const contenedor = document.getElementById('contenedor-ruta-dia');
        if (contenedor) contenedor.innerHTML = `<div style="color: red; font-size: 12px; text-align: center;">Error al calcular ruta.</div>`;
    }
};

// =========================================================================
// 🚀 MOTOR DE SALTO AUTOMÁTICO (V8 - ROBOT HUMANOIDE MULTI-CRÉDITO)
// =========================================================================
window.irACobrarDesdeRuta = async function(idCredito) {
    window.vinoDesdeRuta = true;
    if (typeof mostrarModulo === 'function') {
        mostrarModulo('mod-pagos');
    } else {
        document.querySelectorAll('.modulo-contenido').forEach(mod => mod.classList.remove('active'));
        const moduloPago = document.getElementById('mod-pagos');
        if (moduloPago) moduloPago.classList.add('active');
    }

    try {
        const { data: cred } = await supabaseClient
            .from('creditos')
            .select('clientes(cedula)')
            .eq('id', idCredito)
            .single();

        if (cred && cred.clientes && cred.clientes.cedula) {
            const cedulaTarget = cred.clientes.cedula;

            const selectorCliente = document.getElementById('selector-cliente-recaudacion');
            if (selectorCliente) {
                let existe = Array.from(selectorCliente.options).some(opt => opt.value === cedulaTarget);
                if (!existe) {
                    const opt = new Option(cedulaTarget, cedulaTarget, true, true);
                    selectorCliente.add(opt);
                }
                selectorCliente.value = cedulaTarget;

                if (typeof buscarCreditoParaCobro === 'function') {
                    await buscarCreditoParaCobro();

                    setTimeout(() => {
                        const selectorMulti = document.getElementById('selector-multicredito');
                        if (selectorMulti) {
                            selectorMulti.value = idCredito;
                        }

                        if (typeof cargarEstadoCuentaCredito === 'function') {
                            cargarEstadoCuentaCredito(idCredito);
                        }
                    }, 800);
                }
            }
        }
    } catch (e) {
        console.error("Error en el Robot Humanoide:", e);
    }
};

// =========================================================================
// 📊 MOTOR VIP DE REPORTES CORPORATIVOS PDF (CAPITAL E INTERÉS)
// =========================================================================
window.generarReporteFinancieroPDF = function(modulo, filtroTiempo, datosTabla, totales) {
    try {
        const { jsPDF } = window.jspdf;
        const doc = new jsPDF();

        doc.setFont("helvetica", "bold");
        doc.setFontSize(18);
        doc.setTextColor(16, 185, 129);
        doc.text("SISTEMA ALPHA V5", 14, 20);

        doc.setFontSize(12);
        doc.setTextColor(15, 23, 42);
        const tituloModulo = modulo === 'CAPITAL' ? 'CONTROL Y GESTIÓN DE CAPITAL' : 'BÓVEDA DE UTILIDADES ALPHA';
        doc.text(`REPORTE DE AUDITORÍA: ${tituloModulo}`, 14, 28);

        doc.setFontSize(10);
        doc.setTextColor(100, 116, 139);
        const fechaImpresion = new Date().toLocaleDateString('es-EC', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
        doc.text(`Filtro Aplicado: ${filtroTiempo.toUpperCase()}  |  Impreso: ${fechaImpresion}`, 14, 34);

        doc.setDrawColor(200, 200, 200);
        doc.line(14, 38, 196, 38);

        let startY = 45;

        doc.setFillColor(241, 245, 249);
        doc.roundedRect(14, startY, 55, 20, 2, 2, 'F');
        doc.setFontSize(9); doc.setTextColor(71, 85, 105);
        doc.text("EFECTIVO MATRIZ", 18, startY + 7);
        doc.setFontSize(14); doc.setTextColor(16, 185, 129);
        doc.text(`$${parseFloat(totales.efectivo).toFixed(2)}`, 18, startY + 15);

        doc.setFillColor(241, 245, 249);
        doc.roundedRect(74, startY, 55, 20, 2, 2, 'F');
        doc.setFontSize(9); doc.setTextColor(71, 85, 105);
        doc.text("BANCOS TOTAL", 78, startY + 7);
        doc.setFontSize(14); doc.setTextColor(2, 132, 199);
        doc.text(`$${parseFloat(totales.bancos).toFixed(2)}`, 78, startY + 15);

        doc.setFillColor(15, 23, 42);
        doc.roundedRect(134, startY, 62, 20, 2, 2, 'F');
        doc.setFontSize(9); doc.setTextColor(203, 213, 225);
        const lblTotal = modulo === 'CAPITAL' ? "CAPITAL GENERAL (SISTEMA)" : "UTILIDAD NETA (PERIODO)";
        doc.text(lblTotal, 138, startY + 7);
        doc.setFontSize(14); doc.setTextColor(234, 179, 8);
        doc.text(`$${parseFloat(totales.totalGeneral).toFixed(2)}`, 138, startY + 15);

        const filasPdf = datosTabla.map(mov => {
            const esIngreso = parseFloat(mov.monto) >= 0;
            const montoTexto = esIngreso ? `+$${parseFloat(mov.monto).toFixed(2)}` : `-$${Math.abs(parseFloat(mov.monto)).toFixed(2)}`;
            return [mov.fechaExacta, mov.descripcion, mov.cajaAfectada, montoTexto];
        });

        doc.autoTable({
            startY: startY + 28,
            head: [['FECHA EXACTA', 'DESCRIPCIÓN DE LA OPERACIÓN', 'CAJA AFECTADA', 'VALOR NETO']],
            body: filasPdf,
            theme: 'striped',
            headStyles: { fillColor: [15, 23, 42], textColor: 255 },
            styles: { fontSize: 8, cellPadding: 3 },
            columnStyles: { 0: { cellWidth: 35 }, 1: { cellWidth: 'auto' }, 2: { cellWidth: 40 }, 3: { halign: 'right', fontStyle: 'bold', cellWidth: 30 } },
            didParseCell: function(data) {
                if (data.section === 'body' && data.column.index === 3) {
                    if (data.cell.raw.startsWith('+')) data.cell.styles.textColor = [16, 185, 129];
                    else if (data.cell.raw.startsWith('-')) data.cell.styles.textColor = [220, 38, 38];
                }
            }
        });

        const finalY = doc.lastAutoTable.finalY;
        doc.setFontSize(8); doc.setTextColor(150, 150, 150); doc.setFont(undefined, 'normal');
        doc.text(`Este documento es un reporte financiero auditado por Sistema Alpha V5.`, 14, finalY + 15);
        doc.text(`Generado bajo el usuario en sesión. Prohibida su alteración.`, 14, finalY + 20);

        const nombreArchivo = `Reporte_${modulo}_${filtroTiempo.replace(/\s+/g, '_')}_${new Date().getTime()}.pdf`;
        doc.save(nombreArchivo);

    } catch (error) {
        console.error("Error al generar PDF financiero:", error);
        alert("❌ Error al generar el reporte PDF. Revise la consola.");
    }
};

window.ejecutarExportacionCapital = function() {
    const filtroElegido = document.getElementById('filtro-tiempo-capital-pdf').value;
    descargarReporteCapital(filtroElegido);
};

window.descargarReporteCapital = async function(filtroSeleccionado) {
    try {
        const { data: cajas } = await supabaseClient.from('cajas_capital').select('*');
        let totales = { efectivo: 0, bancos: 0, totalGeneral: 0 };

        if (cajas) {
            cajas.forEach(c => {
                const nombreLimpio = c.nombre_caja.toLowerCase();
                const saldo = parseFloat(c.saldo_actual || 0);
                if (nombreLimpio.includes('matriz') || nombreLimpio.includes('central') || nombreLimpio.includes('banco')) {
                    totales.totalGeneral += saldo;
                    if (c.tipo === 'efectivo') totales.efectivo += saldo;
                    else if (c.tipo === 'banco') totales.bancos += saldo;
                }
            });
        }

        const hoy = new Date();
        let inicioISO, finISO, nombreFiltroPDF;

        if (filtroSeleccionado === 'Diario') {
            const f = new Date(); f.setHours(0, 0, 0, 0);
            inicioISO = f.toISOString();
            finISO = new Date().toISOString();
            nombreFiltroPDF = 'DIARIO (HOY)';
        } else if (filtroSeleccionado === 'Semanal') {
            const f = new Date(); f.setDate(f.getDate() - 7); f.setHours(0, 0, 0, 0);
            inicioISO = f.toISOString();
            finISO = new Date().toISOString();
            nombreFiltroPDF = 'ÚLTIMOS 7 DÍAS';
        } else if (filtroSeleccionado === 'Mensual') {
            const f = new Date(hoy.getFullYear(), hoy.getMonth(), 1); f.setHours(0, 0, 0, 0);
            inicioISO = f.toISOString();
            const f2 = new Date(hoy.getFullYear(), hoy.getMonth() + 1, 0); f2.setHours(23, 59, 59, 999);
            finISO = f2.toISOString();
            nombreFiltroPDF = 'MES DE ' + hoy.toLocaleString('es-EC', { month: 'long' }).toUpperCase();
        } else {
            const f = new Date(hoy.getFullYear(), 0, 1); f.setHours(0, 0, 0, 0);
            inicioISO = f.toISOString();
            const f2 = new Date(hoy.getFullYear(), 11, 31); f2.setHours(23, 59, 59, 999);
            finISO = f2.toISOString();
            nombreFiltroPDF = `AÑO FISCAL ${hoy.getFullYear()}`;
        }

        const { data: movimientos, error } = await supabaseClient
            .from('historial_capital')
            .select('id, created_at, monto, concepto, cajas_capital(nombre_caja)')
            .gte('created_at', inicioISO)
            .lte('created_at', finISO)
            .order('created_at', { ascending: false });

        if (error) throw error;

        if (!movimientos || movimientos.length === 0) {
            alert(`✅ Caja Cuadrada: No se registraron inyecciones ni retiros de capital en el periodo: ${nombreFiltroPDF}`);
            return;
        }

        const mNombres = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

        const datosLimpiosParaPDF = movimientos.map(mov => {
            const f = new Date(mov.created_at);
            let h = f.getHours(), min = String(f.getMinutes()).padStart(2, '0');
            const ampm = h >= 12 ? 'p.m.' : 'a.m.';
            h = h % 12; h = h ? h : 12;
            const fechaExacta = `${f.getDate()} ${mNombres[f.getMonth()]} ${f.getFullYear()} | ${String(h).padStart(2, '0')}:${min} ${ampm}`;

            const cajaAfectada = mov.cajas_capital?.nombre_caja || 'CAJA GENERAL';

            let conceptoRaw = mov.concepto || 'MOVIMIENTO MANUAL';
            let conceptoLimpio = conceptoRaw.replace(/[^a-zA-Z0-9áéíóúÁÉÍÓÚñÑüÜ\s\.,;:\-\_\(\)\[\]\|#\$%&!¿\?]/g, ' ').replace(/\s+/g, ' ').trim();

            let partes = conceptoLimpio.split('|');
            let descFinal = conceptoLimpio;

            if (partes.length > 1) {
                let posibleNombre = partes[partes.length - 1].trim();
                let detalleOperacion = partes.slice(0, partes.length - 1).join(' | ').trim();
                descFinal = `${posibleNombre} \nDetalle: ${detalleOperacion}`;
            }

            return {
                fechaExacta: fechaExacta,
                descripcion: descFinal.toUpperCase(),
                cajaAfectada: cajaAfectada.toUpperCase(),
                monto: mov.monto
            };
        });

        generarReporteFinancieroPDF('CAPITAL', nombreFiltroPDF, datosLimpiosParaPDF, totales);

    } catch (error) {
        console.error("Error al exportar Capital:", error);
        alert("❌ Error al recopilar los datos para el reporte: " + error.message);
    }
};

window.ejecutarExportacionInteres = function() {
    const filtroElegido = document.getElementById('filtro-tiempo-interes-pdf').value;
    descargarReporteInteres(filtroElegido);
};

window.descargarReporteInteres = async function(filtroSeleccionado) {
    try {
        if (!window.memoriaBovedaAlpha || window.memoriaBovedaAlpha.length === 0) {
            if (typeof window.cargarModuloInteresEnSegundoPlano === 'function') {
                await window.cargarModuloInteresEnSegundoPlano();
            } else {
                alert("⚠️ Error: No se puede acceder a la memoria de la bóveda.");
                return;
            }
        }

        const hoy = new Date();
        let datosFiltrados = [];
        let nombreFiltroPDF = '';

        if (filtroSeleccionado === 'Diario') {
            const f = new Date(); f.setHours(0, 0, 0, 0);
            datosFiltrados = window.memoriaBovedaAlpha.filter(item => {
                return item.fechaRealObj >= f && item.fechaRealObj <= new Date();
            });
            nombreFiltroPDF = 'DIARIO (HOY)';
        } else if (filtroSeleccionado === 'Semanal') {
            const f = new Date(); f.setDate(f.getDate() - 7); f.setHours(0, 0, 0, 0);
            datosFiltrados = window.memoriaBovedaAlpha.filter(item => {
                return item.fechaRealObj >= f && item.fechaRealObj <= new Date();
            });
            nombreFiltroPDF = 'ÚLTIMOS 7 DÍAS';
        } else if (filtroSeleccionado === 'Mensual') {
            datosFiltrados = window.memoriaBovedaAlpha.filter(item => {
                return item.mesNum === hoy.getMonth() && item.anioNum === hoy.getFullYear();
            });
            nombreFiltroPDF = 'MES DE ' + hoy.toLocaleString('es-EC', { month: 'long' }).toUpperCase();
        } else {
            datosFiltrados = window.memoriaBovedaAlpha.filter(item => {
                return item.anioNum === hoy.getFullYear();
            });
            nombreFiltroPDF = `AÑO FISCAL ${hoy.getFullYear()}`;
        }

        if (datosFiltrados.length === 0) {
            alert(`✅ Bóveda Intacta: No se registraron utilidades ni retiros en el periodo: ${nombreFiltroPDF}`);
            return;
        }

        let totales = { efectivo: 0, bancos: 0, totalGeneral: 0 };
        datosFiltrados.forEach(item => {
            totales.totalGeneral += item.ganancia;
            if (item.metodo === 'EFECTIVO') totales.efectivo += item.ganancia;
            if (item.metodo === 'BANCO') totales.bancos += item.ganancia;
        });

        const datosLimpiosParaPDF = datosFiltrados.map(item => {
            let nombreLimpio = item.nombre.replace(/[^a-zA-Z0-9áéíóúÁÉÍÓÚñÑüÜ\s\.,;:\-\_\(\)\[\]\|#\$%&!¿\?]/g, ' ').replace(/\s+/g, ' ').trim();
            let detalleExtra = item.esManual ? item.etiquetaCRE : `${item.etiquetaCRE} | ${item.ref}`;
            let descFinal = `${nombreLimpio}\nDetalle: ${detalleExtra}`;

            return {
                fechaExacta: item.fechaTxt,
                descripcion: descFinal.toUpperCase(),
                cajaAfectada: item.metodo.toUpperCase(),
                monto: item.ganancia
            };
        });

        window.generarReporteFinancieroPDF('UTILIDADES', nombreFiltroPDF, datosLimpiosParaPDF, totales);

    } catch (error) {
        console.error("Error al exportar Utilidades:", error);
        alert("❌ Error al recopilar los datos para el reporte de Utilidades: " + error.message);
    }
};