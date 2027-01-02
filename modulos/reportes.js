// =========================================================================
// 👑 CENTRO MAESTRO DE REPORTES Y AUDITORÍA CORPORATIVA (SISTEMA ALPHA V11)
// =========================================================================

window.carteraActivaReportes = 'gerencia';
window.mapCobradoresReportes = {};
window.idsCobradoresPermitidosReportes = [];

function getDbReportes() {
    return window.supabaseClient || supabaseClient;
}

window.cambiarCarteraReportes = function(valor) {
    window.carteraActivaReportes = valor || 'gerencia';
};

function limpiarTextoPdfReportes(txt) {
    return String(txt || '')
        .replace(/[^a-zA-Z0-9áéíóúÁÉÍÓÚñÑüÜ\s\.,;:\-\_\(\)\[\]\|#\$%&!¿\?\/\+]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}
function obtenerModoCarteraReportesActual() {
    const rolActual = window.sesionAlpha?.rol || 'gerente';
    const sel = document.getElementById('filtro-cartera-reportes-select');
    let modo = (sel && sel.value) ? sel.value : (window.carteraActivaReportes || (rolActual === 'supervisor' ? 'rutas' : 'gerencia'));
    if (rolActual === 'supervisor' && (modo === 'gerencia' || modo === 'todos')) {
        modo = 'rutas';
    }
    window.carteraActivaReportes = modo;
    return modo;
}

function crearFiltroCarteraReportes() {
    const rolActual = window.sesionAlpha?.rol || 'gerente';
    const modo = obtenerModoCarteraReportesActual();
    const idsPermitidosSup = window.idsCobradoresPermitidosReportes || [];

    let etiqueta = 'SOLO GERENCIA (CARTERA PRIVADA)';
    let sufijo = 'GERENCIA';

    if (modo === 'rutas') {
        etiqueta = rolActual === 'supervisor' ? 'MIS COBRADORES ASIGNADOS' : 'SOLO RUTAS DE COBRADORES';
        sufijo = 'RUTAS';
    } else if (modo === 'todos' && rolActual === 'gerente') {
        etiqueta = 'EMPRESA COMPLETA (CONSOLIDADO)';
        sufijo = 'CONSOLIDADO';
    } else if (modo.startsWith('cob_')) {
        const idCob = modo.replace('cob_', '');
        const nomCob = window.mapCobradoresReportes?.[idCob] || `COBRADOR #${idCob}`;
        etiqueta = `RUTA COBRADOR: ${nomCob}`;
        sufijo = nomCob.replace(/[^A-Z0-9]+/gi, '_').slice(0, 25);
    }

    const pertenece = (cobradorId) => {
        const esCob = cobradorId !== null && cobradorId !== undefined && cobradorId !== '';
        if (rolActual === 'supervisor') {
            if (!esCob) return false;
            const enEquipo = idsPermitidosSup.some(id => String(id) === String(cobradorId));
            if (!enEquipo) return false;
            if (modo.startsWith('cob_')) return String(cobradorId) === modo.replace('cob_', '');
            return true;
        }
        if (modo === 'gerencia') return !esCob;
        if (modo === 'rutas') return esCob;
        if (modo === 'todos') return true;
        if (modo.startsWith('cob_')) return esCob && String(cobradorId) === modo.replace('cob_', '');
        return !esCob;
    };

    const nombreDueno = (cobradorId) => {
        const esCob = cobradorId !== null && cobradorId !== undefined && cobradorId !== '';
        if (!esCob) return 'GERENCIA';
        return window.mapCobradoresReportes?.[cobradorId] || `COBRADOR #${cobradorId}`;
    };

    return { modo, etiqueta, sufijo, pertenece, nombreDueno };
}

function obtenerCodigoClienteReporte(c) {
    if (typeof obtenerCodigoClienteAlpha === 'function') return obtenerCodigoClienteAlpha(c);
    const num = (c.cobrador_id !== null && c.cobrador_id !== undefined && c.numero_cliente_ruta) ? c.numero_cliente_ruta : c.id;
    return 'CLI-' + String(num).padStart(6, '0');
}

function obtenerNumeroCreditoReporte(c) {
    return (c.cobrador_id !== null && c.cobrador_id !== undefined && c.numero_credito_ruta) ? c.numero_credito_ruta : c.id;
}

function calcularRangoTiempoAuditoria(filtroSeleccionado) {
    const hoy = new Date();
    let inicioDate, finDate, nombreFiltroPDF;

    if (filtroSeleccionado === 'Diario') {
        inicioDate = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate(), 0, 0, 0, 0);
        finDate = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate(), 23, 59, 59, 999);
        nombreFiltroPDF = 'DIARIO (HOY)';
    } else if (filtroSeleccionado === 'Semanal') {
        inicioDate = new Date(hoy);
        inicioDate.setDate(inicioDate.getDate() - 7);
        inicioDate.setHours(0, 0, 0, 0);
        finDate = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate(), 23, 59, 59, 999);
        nombreFiltroPDF = 'ÚLTIMOS 7 DÍAS';
    } else if (filtroSeleccionado === 'Mensual') {
        inicioDate = new Date(hoy.getFullYear(), hoy.getMonth(), 1, 0, 0, 0, 0);
        finDate = new Date(hoy.getFullYear(), hoy.getMonth() + 1, 0, 23, 59, 59, 999);
        nombreFiltroPDF = 'MES DE ' + hoy.toLocaleString('es-EC', { month: 'long' }).toUpperCase();
    } else {
        inicioDate = new Date(hoy.getFullYear(), 0, 1, 0, 0, 0, 0);
        finDate = new Date(hoy.getFullYear(), 11, 31, 23, 59, 59, 999);
        nombreFiltroPDF = `AÑO FISCAL ${hoy.getFullYear()}`;
    }

    return {
        inicioDate,
        finDate,
        inicioISO: inicioDate.toISOString(),
        finISO: finDate.toISOString(),
        nombreFiltroPDF
    };
}

function formatearFechaCortaPdfReportes(fechaInput) {
    const f = fechaInput instanceof Date ? fechaInput : new Date(fechaInput);
    if (isNaN(f.getTime())) return 'N/A';
    const mNombres = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
    let h = f.getHours();
    const min = String(f.getMinutes()).padStart(2, '0');
    const ampm = h >= 12 ? 'p.m.' : 'a.m.';
    h = h % 12;
    h = h ? h : 12;
    return `${f.getDate()} ${mNombres[f.getMonth()]} ${f.getFullYear()} | ${String(h).padStart(2, '0')}:${min} ${ampm}`;
}

// =========================================================================
// 🧩 SELECTOR MAESTRO DE CARTERA ARRIBA DE TODO EL MÓDULO REPORTES
// =========================================================================
window.prepararSelectorCarteraReportes = async function() {
    const inputDesde = document.getElementById('mega-fecha-desde');
    const modReportes = document.getElementById('mod-reportes') || (inputDesde ? inputDesde.closest('section, div') : null);
    if (!inputDesde || !modReportes) return;

    const rolActual = window.sesionAlpha?.rol || 'gerente';
    const idUsuarioActual = window.sesionAlpha?.id || null;
    if (rolActual === 'cobrador') return;

    if (rolActual === 'supervisor' && (!window.carteraActivaReportes || window.carteraActivaReportes === 'gerencia' || window.carteraActivaReportes === 'todos')) {
        window.carteraActivaReportes = 'rutas';
    }

    let listaCobradores = [];
    const mapCobradores = {};

    try {
        const db = getDbReportes();
        let q = db
            .from('personal')
            .select('id, nombres, apellidos, usuario, supervisor_id')
            .eq('rol', 'cobrador')
            .order('nombres', { ascending: true });

        if (rolActual === 'supervisor' && idUsuarioActual) {
            q = q.eq('supervisor_id', idUsuarioActual);
        }

        const { data } = await q;
        listaCobradores = data || [];
        listaCobradores.forEach(p => {
            const nom = `${p.nombres || ''} ${p.apellidos || ''}`.trim() || p.usuario || `COBRADOR #${p.id}`;
            mapCobradores[p.id] = nom.toUpperCase();
        });
        window.mapCobradoresReportes = mapCobradores;
        window.idsCobradoresPermitidosReportes = listaCobradores.map(p => p.id);
    } catch (e) {
        console.warn('No se pudo cargar lista de cobradores en Reportes:', e);
    }

    let barra = document.getElementById('barra-filtro-cartera-reportes');
    if (!barra) {
        barra = document.createElement('div');
        barra.id = 'barra-filtro-cartera-reportes';
        barra.style.cssText = 'display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 10px; margin-bottom: 16px; padding: 14px 16px; background: #f8fafc; border: 1px solid #cbd5e1; border-left: 6px solid #0284c7; border-radius: 10px; box-shadow: 0 2px 6px rgba(15,23,42,0.06);';

        let bloqueMega = inputDesde;
        while (bloqueMega && bloqueMega.parentElement && bloqueMega.parentElement.id !== 'mod-reportes') {
            const textoPadre = (bloqueMega.parentElement.innerText || '').toUpperCase();
            if (textoPadre.includes('BASE DE DATOS DE CLIENTES')) break;
            bloqueMega = bloqueMega.parentElement;
        }

        if (bloqueMega && bloqueMega.parentElement) {
            bloqueMega.parentElement.insertBefore(barra, bloqueMega);
        } else {
            const filaFechas = inputDesde.closest('div')?.parentElement || inputDesde.parentElement;
            if (filaFechas && filaFechas.parentNode) {
                filaFechas.parentNode.insertBefore(barra, filaFechas);
            } else {
                modReportes.prepend(barra);
            }
        }
    }

    const opcionesCobs = listaCobradores.map(p =>
        `<option value="cob_${p.id}">🏍️ ${mapCobradores[p.id]}</option>`
    ).join('');

    let opcionesHTML = '';
    if (rolActual === 'gerente') {
        opcionesHTML = `
            <option value="gerencia">👑 Solo Gerencia — Cartera Privada</option>
            <option value="rutas">🏍️ Solo Rutas de Cobradores</option>
            <option value="todos">🌐 Empresa Completa (Consolidado)</option>
            ${opcionesCobs ? `<optgroup label="— Auditar Cobrador Específico —">${opcionesCobs}</optgroup>` : ''}
        `;
    } else {
        opcionesHTML = `
            <option value="rutas">🌐 Todos mis Cobradores Asignados (${listaCobradores.length})</option>
            ${opcionesCobs}
        `;
    }

    barra.innerHTML = `
        <div style="display: flex; align-items: center; gap: 10px; flex-wrap: wrap;">
            <span style="font-size: 12px; font-weight: 900; color: #0f172a; text-transform: uppercase;">📂 Cartera Maestra a Auditar:</span>
            <select id="filtro-cartera-reportes-select" onchange="cambiarCarteraReportes(this.value)" style="padding: 9px 14px; border: 2px solid #0284c7; border-radius: 8px; font-size: 13px; font-weight: 800; color: #0f172a; background: #ffffff; cursor: pointer; min-width: 280px;">
                ${opcionesHTML}
            </select>
        </div>
        <div style="font-size: 11px; color: #475569; font-weight: 700;">
            📊 Controla TODOS los reportes: Mega-Reporte, Clientes, Créditos, Flujo de Capital y Utilidades.
        </div>
    `;

    const sel = document.getElementById('filtro-cartera-reportes-select');
    if (sel) {
        const existe = Array.from(sel.options).some(o => o.value === window.carteraActivaReportes);
        if (!existe) window.carteraActivaReportes = rolActual === 'gerente' ? 'gerencia' : 'rutas';
        sel.value = window.carteraActivaReportes;
    }
};

function enlazarAperturaModuloReportesAlpha() {
    if (typeof window.cambiarModulo !== 'function' || window.cambiarModulo.__reportesAisladoAlpha) return;
    const prevCambiarModulo = window.cambiarModulo;

    window.cambiarModulo = function(modulo) {
        const res = prevCambiarModulo.apply(this, arguments);
        if (modulo === 'reportes' && window.sesionAlpha && window.sesionAlpha.rol !== 'cobrador') {
            window.prepararSelectorCarteraReportes();
        }
        return res;
    };
    window.cambiarModulo.__reportesAisladoAlpha = true;
}

document.addEventListener('DOMContentLoaded', () => {
    setTimeout(() => {
        enlazarAperturaModuloReportesAlpha();
        if (window.sesionAlpha && window.sesionAlpha.rol !== 'cobrador') {
            window.prepararSelectorCarteraReportes();
        }
    }, 500);
});

// =========================================================================
// 👥 1. BASE DE DATOS DE CLIENTES (EXCEL Y PDF — CONECTADOS AL SELECTOR)
// =========================================================================
async function cargarClientesFiltradosParaReporte() {
    if (!document.getElementById('filtro-cartera-reportes-select')) {
        await window.prepararSelectorCarteraReportes();
    }
    const filtroCartera = crearFiltroCarteraReportes();
    const db = getDbReportes();

    const { data: clientesDB, error } = await db
        .from('clientes')
        .select('*')
        .neq('estado', 'inactivo')
        .order('id', { ascending: false });

    if (error) throw error;

    let lista = (clientesDB || []).filter(c => filtroCartera.pertenece(c.cobrador_id));

    const filtroElegido = document.getElementById('filtro-mes-reportes')
        ? document.getElementById('filtro-mes-reportes').value
        : 'todos';

    let tituloPeriodo = 'HISTORIAL COMPLETO DE CLIENTES';

    if (filtroElegido !== 'todos') {
        let mesFiltro, anioFiltro;
        if (filtroElegido === 'actual') {
            mesFiltro = new Date().getMonth();
            anioFiltro = new Date().getFullYear();
            tituloPeriodo = 'CLIENTES REGISTRADOS EN EL MES ACTUAL';
        } else {
            const partes = filtroElegido.split('-');
            anioFiltro = parseInt(partes[0]);
            mesFiltro = parseInt(partes[1]);
            const nombresMeses = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
            tituloPeriodo = `NUEVOS CLIENTES: ${(nombresMeses[mesFiltro] || '').toUpperCase()} ${anioFiltro}`;
        }

        lista = lista.filter(c => {
            if (!c.created_at) return false;
            const f = new Date(c.created_at);
            return !isNaN(f.getTime()) && f.getMonth() === mesFiltro && f.getFullYear() === anioFiltro;
        });
    }

    return { lista, filtroElegido, tituloPeriodo, filtroCartera };
}

window.exportarExcelClientes = async function() {
    if (window.sesionAlpha && window.sesionAlpha.rol === 'cobrador') {
        alert('🔒 Acceso restringido.');
        return;
    }

    try {
        const { lista, filtroElegido, filtroCartera } = await cargarClientesFiltradosParaReporte();

        if (lista.length === 0) {
            alert(`⚠️ No hay clientes registrados para [${filtroCartera.etiqueta}] en el periodo seleccionado.`);
            return;
        }

        const datosLimpios = lista.map(c => {
            let nivelLimpio = c.nivel || 'Bronce (Nuevo)';
            nivelLimpio = nivelLimpio.replace(/[\uE000-\uF8FF]|\uD83C[\uDC00-\uDFFF]|\uD83D[\uDC00-\uDFFF]|[\u2011-\u26FF]|\uD83E[\uDC00-\uDFFF]/g, '').trim();

            let fechaBonita = 'Sin fecha';
            if (c.created_at) {
                const f = new Date(c.created_at);
                const dias = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
                const meses = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
                fechaBonita = `${dias[f.getDay()]} ${String(f.getDate()).padStart(2, '0')}/${meses[f.getMonth()]}/${f.getFullYear()}`;
            }

            return {
                'CÓDIGO': obtenerCodigoClienteReporte(c),
                'CARTERA': filtroCartera.nombreDueno(c.cobrador_id),
                'NOMBRES': (c.nombres || '').toUpperCase(),
                'APELLIDOS': (c.apellidos || '').toUpperCase(),
                'CÉDULA / RUC': c.cedula || 'N/A',
                'WHATSAPP': c.whatsapp || 'No registrado',
                'CORREO': c.correo || 'No registrado',
                'SECTOR': c.sector || 'Sin sector',
                'RUTA': c.ruta || 'Sin ruta',
                'CATEGORÍA': nivelLimpio,
                'REGISTRADO POR': c.usuario_registro || 'Administrador',
                'FECHA INGRESO': fechaBonita
            };
        });

        const hoja = XLSX.utils.json_to_sheet(datosLimpios);
        const libro = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(libro, hoja, 'Clientes');

        hoja['!cols'] = [
            { wch: 13 }, { wch: 22 }, { wch: 24 }, { wch: 24 }, { wch: 15 }, { wch: 15 },
            { wch: 24 }, { wch: 22 }, { wch: 18 }, { wch: 18 }, { wch: 22 }, { wch: 24 }
        ];

        XLSX.writeFile(libro, `REPORTE_CLIENTES_${filtroCartera.sufijo}_${filtroElegido.toUpperCase()}.xlsx`);
    } catch (err) {
        console.error('Error Excel Clientes:', err);
        alert('❌ Error al generar Excel de clientes: ' + err.message);
    }
};

window.generarPdfClientes = async function() {
    if (window.sesionAlpha && window.sesionAlpha.rol === 'cobrador') {
        alert('🔒 Acceso restringido.');
        return;
    }

    try {
        const { lista, filtroElegido, tituloPeriodo, filtroCartera } = await cargarClientesFiltradosParaReporte();

        if (lista.length === 0) {
            alert(`⚠️ No hay clientes registrados para [${filtroCartera.etiqueta}] en el periodo seleccionado.`);
            return;
        }

        const elementoTemporal = document.createElement('div');
        elementoTemporal.style.padding = '20px';
        elementoTemporal.style.fontFamily = "'Segoe UI', Helvetica, Arial, sans-serif";
        elementoTemporal.style.color = '#334155';

        const fechaHoy = new Date().toLocaleDateString('es-EC', { year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' });
        const totalClientes = lista.length;
        const excelentes = lista.filter(c => String(c.nivel).toUpperCase().includes('ORO') || String(c.nivel).toUpperCase().includes('DIAMANTE')).length;

        elementoTemporal.innerHTML = `
            <div style="border-bottom: 3px solid #0284c7; padding-bottom: 15px; margin-bottom: 20px; display: flex; justify-content: space-between; align-items: center;">
                <div>
                    <h1 style="margin: 0; color: #0f172a; font-size: 26px; font-weight: 800; letter-spacing: -0.5px;">SISTEMA ALPHA V6</h1>
                    <p style="margin: 3px 0 0 0; color: #64748b; font-size: 13px; font-weight: 600;">📋 ${tituloPeriodo}</p>
                    <p style="margin: 4px 0 0 0; color: #b45309; font-size: 12px; font-weight: 800;">📂 CARTERA AUDITADA: ${filtroCartera.etiqueta}</p>
                </div>
                <div style="text-align: right;">
                    <p style="margin: 0; font-size: 11px; color: #64748b;"><b>Generado el:</b> ${fechaHoy}</p>
                    <p style="margin: 2px 0 0 0; font-size: 11px; color: #0284c7; font-weight: 600;">Estado: Auditoría Interna</p>
                </div>
            </div>

            <div style="display: flex; gap: 15px; margin-bottom: 20px;">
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
                        <th style="padding: 8px; border: 1px solid #1e293b;">CARTERA</th>
                        <th style="padding: 8px; border: 1px solid #1e293b;">NOMBRES Y APELLIDOS</th>
                        <th style="padding: 8px; border: 1px solid #1e293b;">CÉDULA / RUC</th>
                        <th style="padding: 8px; border: 1px solid #1e293b;">WHATSAPP</th>
                        <th style="padding: 8px; border: 1px solid #1e293b;">SECTOR / RUTA</th>
                        <th style="padding: 8px; border: 1px solid #1e293b;">PERFIL</th>
                    </tr>
                </thead>
                <tbody>
                    ${lista.map((c, index) => `
                        <tr style="background: ${index % 2 === 0 ? '#ffffff' : '#f8fafc'}; border-bottom: 1px solid #e2e8f0;">
                            <td style="padding: 8px; font-weight: bold; color: #0284c7;">${obtenerCodigoClienteReporte(c)}</td>
                            <td style="padding: 8px; font-weight: 700; color: #475569;">${filtroCartera.nombreDueno(c.cobrador_id)}</td>
                            <td style="padding: 8px; font-weight: 600; color: #1e293b;">${(c.nombres || '').toUpperCase()} ${(c.apellidos || '').toUpperCase()}</td>
                            <td style="padding: 8px; color: #334155;">${c.cedula || 'N/A'}</td>
                            <td style="padding: 8px; color: #334155;">${c.whatsapp || 'No registrado'}</td>
                            <td style="padding: 8px; color: #475569;">${c.sector || 'N/A'} (${c.ruta || 'N/A'})</td>
                            <td style="padding: 8px; font-weight: 600; color: #0f172a;">${c.nivel || 'Bronce (Nuevo)'}</td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>

            <div style="margin-top: 25px; border-top: 1px solid #e2e8f0; padding-top: 10px; text-align: center; font-size: 10px; color: #94a3b8;">
                Reporte oficial emitido por Sistema Alpha V6 — Cartera: ${filtroCartera.etiqueta}
            </div>
        `;

        if (typeof html2pdf === 'function') {
            html2pdf().set({
                margin: 10,
                filename: `REPORTE_CLIENTES_${filtroCartera.sufijo}_${filtroElegido}.pdf`,
                image: { type: 'jpeg', quality: 0.98 },
                html2canvas: { scale: 2, logging: false, useCORS: true },
                jsPDF: { unit: 'mm', format: 'a4', orientation: 'landscape' }
            }).from(elementoTemporal).save();
        } else {
            const { jsPDF } = window.jspdf;
            const doc = new jsPDF('landscape');
            doc.setFontSize(16);
            doc.text(`CLIENTES — ${filtroCartera.etiqueta}`, 14, 18);
            doc.autoTable({
                startY: 26,
                head: [['CÓDIGO', 'CARTERA', 'CLIENTE', 'CÉDULA', 'WHATSAPP', 'SECTOR']],
                body: lista.map(c => [
                    obtenerCodigoClienteReporte(c),
                    filtroCartera.nombreDueno(c.cobrador_id),
                    `${(c.nombres || '').toUpperCase()} ${(c.apellidos || '').toUpperCase()}`.trim(),
                    c.cedula || 'N/A',
                    c.whatsapp || 'N/A',
                    `${c.sector || ''} (${c.ruta || ''})`
                ]),
                theme: 'grid',
                styles: { fontSize: 8 }
            });
            doc.save(`REPORTE_CLIENTES_${filtroCartera.sufijo}_${filtroElegido}.pdf`);
        }
    } catch (err) {
        console.error('Error PDF Clientes:', err);
        alert('❌ Error al generar PDF de clientes: ' + err.message);
    }
};

// =========================================================================
// 💰 2. AUDITORÍA DE CARTERA — CRÉDITOS (EXCEL Y PDF CONECTADOS AL SELECTOR)
// =========================================================================
async function cargarCreditosFiltradosParaReporte() {
    if (!document.getElementById('filtro-cartera-reportes-select')) {
        await window.prepararSelectorCarteraReportes();
    }
    const filtroCartera = crearFiltroCarteraReportes();
    const db = getDbReportes();

    const [{ data: creditos, error: errCreditos }, { data: moras }] = await Promise.all([
        db.from('creditos')
            .select(`id, cobrador_id, numero_credito_ruta, monto_capital, total_pagar, valor_cuota, frecuencia_pago, fecha_emision, estado, monto_mora, clientes (nombres, apellidos, cedula)`)
            .in('estado', ['activo', 'congelado']),
        db.from('historial_moras').select('credito_id, tipo_accion')
    ]);

    if (errCreditos) throw errCreditos;

    const mapaMoras = {};
    (moras || []).forEach(m => {
        if (!mapaMoras[m.credito_id]) mapaMoras[m.credito_id] = [];
        mapaMoras[m.credito_id].push(m.tipo_accion);
    });

    let datosAExportar = (creditos || []).filter(c => filtroCartera.pertenece(c.cobrador_id));

    const filtroElegido = document.getElementById('filtro-mes-reportes')
        ? document.getElementById('filtro-mes-reportes').value
        : 'todos';

    let tituloPeriodo = 'HISTORIAL COMPLETO DE CRÉDITOS';

    if (filtroElegido !== 'todos') {
        let mesFiltro, anioFiltro;
        if (filtroElegido === 'actual') {
            mesFiltro = new Date().getMonth();
            anioFiltro = new Date().getFullYear();
            tituloPeriodo = 'CRÉDITOS EMITIDOS EN EL MES ACTUAL';
        } else {
            const partes = filtroElegido.split('-');
            anioFiltro = parseInt(partes[0]);
            mesFiltro = parseInt(partes[1]);
            const nombresMeses = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
            tituloPeriodo = `CRÉDITOS EMITIDOS: ${(nombresMeses[mesFiltro] || '').toUpperCase()} ${anioFiltro}`;
        }

        datosAExportar = datosAExportar.filter(c => {
            const fStr = c.fecha_emision;
            if (!fStr) return false;
            let f;
            if (typeof fStr === 'string' && fStr.includes('/')) {
                const p = fStr.split(/[\/\s:]+/);
                f = new Date(p[2], p[1] - 1, p[0]);
            } else {
                f = new Date(fStr);
            }
            return !isNaN(f.getTime()) && f.getMonth() === mesFiltro && f.getFullYear() === anioFiltro;
        });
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

    return { datosAExportar, mapaMoras, filtroElegido, tituloPeriodo, filtroCartera };
}

window.descargarExcelCreditos = async function() {
    if (window.sesionAlpha && window.sesionAlpha.rol === 'cobrador') {
        alert('🔒 Acceso restringido.');
        return;
    }

    try {
        const { datosAExportar, mapaMoras, filtroElegido, filtroCartera } = await cargarCreditosFiltradosParaReporte();

        if (datosAExportar.length === 0) {
            alert(`⚠️ No hay créditos activos para [${filtroCartera.etiqueta}] en el periodo seleccionado.`);
            return;
        }

        const datosLimpios = datosAExportar.map(c => {
            let fechaBonita = 'Sin fecha';
            const fStr = c.fecha_emision;
            if (fStr) {
                let f = (typeof fStr === 'string' && fStr.includes('/'))
                    ? (() => { const p = fStr.split(/[\/\s:]+/); return new Date(p[2], p[1] - 1, p[0]); })()
                    : new Date(fStr);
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
                if (perdones > 0) estadoNovedad += ' [PERDONADO]';
            }

            return {
                'N° Crédito': obtenerNumeroCreditoReporte(c),
                'Cartera': filtroCartera.nombreDueno(c.cobrador_id),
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
        XLSX.utils.book_append_sheet(libro, hoja, 'Créditos');

        hoja['!cols'] = [
            { wch: 10 }, { wch: 22 }, { wch: 32 }, { wch: 15 }, { wch: 24 },
            { wch: 12 }, { wch: 13 }, { wch: 10 }, { wch: 10 }, { wch: 26 }, { wch: 18 }
        ];

        XLSX.writeFile(libro, `REPORTE_CREDITOS_${filtroCartera.sufijo}_${filtroElegido.toUpperCase()}.xlsx`);
    } catch (error) {
        console.error('Error Excel Créditos:', error);
        alert('❌ Error al generar el Excel de créditos: ' + error.message);
    }
};

window.generarPDFCreditos = async function() {
    if (window.sesionAlpha && window.sesionAlpha.rol === 'cobrador') {
        alert('🔒 Acceso restringido.');
        return;
    }

    try {
        const { datosAExportar, mapaMoras, filtroElegido, tituloPeriodo, filtroCartera } = await cargarCreditosFiltradosParaReporte();

        if (datosAExportar.length === 0) {
            alert(`⚠️ No hay créditos activos para [${filtroCartera.etiqueta}] en el periodo seleccionado.`);
            return;
        }

        const { jsPDF } = window.jspdf;
        const doc = new jsPDF('landscape');

        doc.setFontSize(17);
        doc.setTextColor(15, 23, 42);
        doc.text(`SISTEMA ALPHA V6 - ${tituloPeriodo}`, 14, 18);

        doc.setFontSize(10);
        doc.setTextColor(180, 83, 9);
        doc.text(`CARTERA AUDITADA: ${filtroCartera.etiqueta}`, 14, 25);

        doc.setFontSize(9);
        doc.setTextColor(100, 116, 139);
        doc.text(`Fecha de Auditoría: ${new Date().toLocaleString('es-EC')}  |  Estado: CRÉDITOS ACTIVOS Y CONGELADOS`, 14, 31);

        let sumaCapital = 0; let sumaTotal = 0; let sumaMoraGlobal = 0;

        const filas = datosAExportar.map(c => {
            let fechaBonita = 'Sin fecha';
            const fStr = c.fecha_emision;
            if (fStr) {
                let f = (typeof fStr === 'string' && fStr.includes('/'))
                    ? (() => { const p = fStr.split(/[\/\s:]+/); return new Date(p[2], p[1] - 1, p[0]); })()
                    : new Date(fStr);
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
                if (perdones > 0) estadoNovedad += ' [ PERDONADO ]';
            }

            return [
                obtenerNumeroCreditoReporte(c),
                filtroCartera.nombreDueno(c.cobrador_id),
                nombreCompleto,
                fechaBonita,
                `$${capital.toFixed(2)}`,
                `$${total.toFixed(2)}`,
                `$${mora.toFixed(2)}`,
                estadoNovedad
            ];
        });

        doc.setFillColor(255, 247, 237); doc.setDrawColor(254, 215, 170); doc.rect(14, 38, 62, 16, 'FD');
        doc.setFontSize(8); doc.setTextColor(154, 52, 18); doc.text('CAPITAL PRESTADO', 17, 44);
        doc.setFontSize(14); doc.setTextColor(194, 65, 12); doc.text(`$${sumaCapital.toFixed(2)}`, 17, 51);

        doc.setFillColor(240, 253, 244); doc.setDrawColor(187, 247, 208); doc.rect(80, 38, 62, 16, 'FD');
        doc.setFontSize(8); doc.setTextColor(22, 101, 52); doc.text('PROYECCIÓN A RECUPERAR', 83, 44);
        doc.setFontSize(14); doc.setTextColor(21, 128, 61); doc.text(`$${sumaTotal.toFixed(2)}`, 83, 51);

        doc.setFillColor(254, 242, 242); doc.setDrawColor(254, 202, 202); doc.rect(146, 38, 62, 16, 'FD');
        doc.setFontSize(8); doc.setTextColor(153, 27, 27); doc.text('MORA TOTAL ACTIVA', 149, 44);
        doc.setFontSize(14); doc.setTextColor(185, 28, 28); doc.text(`$${sumaMoraGlobal.toFixed(2)}`, 149, 51);

        doc.setFillColor(248, 250, 252); doc.setDrawColor(226, 232, 240); doc.rect(212, 38, 62, 16, 'FD');
        doc.setFontSize(8); doc.setTextColor(71, 85, 105); doc.text('CRÉDITOS ACTIVOS', 215, 44);
        doc.setFontSize(14); doc.setTextColor(15, 23, 42); doc.text(`${datosAExportar.length} Operaciones`, 215, 51);

        doc.autoTable({
            startY: 60,
            head: [['N° CRE', 'CARTERA', 'CLIENTE', 'FECHA EMISIÓN', 'CAPITAL', 'TOTAL', 'MORA', 'NOVEDADES']],
            body: filas,
            theme: 'grid',
            headStyles: { fillColor: [15, 23, 42], fontSize: 8 },
            styles: { fontSize: 8, cellPadding: 3, overflow: 'linebreak' },
            columnStyles: {
                1: { cellWidth: 32 },
                2: { cellWidth: 50 },
                7: { cellWidth: 48 }
            },
            alternateRowStyles: { fillColor: [248, 250, 252] },
            margin: { left: 14, right: 14 },
            didParseCell: function(data) {
                if (data.section === 'body') {
                    if (data.column.index === 6 && data.cell.raw !== '$0.00') {
                        data.cell.styles.textColor = [220, 38, 38];
                        data.cell.styles.fontStyle = 'bold';
                    }
                    if (data.column.index === 7) {
                        const nov = data.cell.raw.toString();
                        if (nov.includes('CONGELADO')) data.cell.styles.textColor = [2, 132, 199];
                        else if (nov.includes('MULTADO')) data.cell.styles.textColor = [220, 38, 38];
                    }
                }
            }
        });

        doc.setFontSize(9); doc.setTextColor(150, 150, 150);
        doc.text(`Documento de control interno - Sistema Alpha V6 (${filtroCartera.etiqueta}).`, 14, (doc.lastAutoTable.finalY || 85) + 10);
        doc.save(`Auditoria_Creditos_${filtroCartera.sufijo}_${filtroElegido}.pdf`);
    } catch (error) {
        console.error('Error PDF Créditos:', error);
        alert('❌ Error al generar el PDF de créditos: ' + error.message);
    }
};

// =========================================================================
// 🏦 3. AUDITORÍA FINANCIERA PDF (FLUJO DE CAPITAL Y BÓVEDA DE UTILIDADES)
// =========================================================================
window.generarReporteFinancieroPDF = function(modulo, filtroTiempo, datosTabla, totales, meta = {}) {
    try {
        const { jsPDF } = window.jspdf;
        const doc = new jsPDF();

        const etiquetaCartera = meta.etiquetaCartera || 'SOLO GERENCIA (CARTERA PRIVADA)';
        const sufijoArchivo = meta.sufijoArchivo || 'GERENCIA';
        const lblBox1 = meta.lblBox1 || 'EFECTIVO MATRIZ';
        const lblBox2 = meta.lblBox2 || 'BANCOS TOTAL';
        const lblBox3 = meta.lblBox3 || (modulo === 'CAPITAL' ? 'CAPITAL GENERAL (SISTEMA)' : 'UTILIDAD NETA (PERIODO)');

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(18);
        doc.setTextColor(16, 185, 129);
        doc.text('SISTEMA ALPHA V6', 14, 18);

        doc.setFontSize(12);
        doc.setTextColor(15, 23, 42);
        const tituloModulo = modulo === 'CAPITAL' ? 'CONTROL Y GESTIÓN DE CAPITAL' : 'BÓVEDA DE UTILIDADES ALPHA';
        doc.text(`REPORTE DE AUDITORÍA: ${tituloModulo}`, 14, 25);

        doc.setFontSize(10);
        doc.setTextColor(180, 83, 9);
        doc.text(`CARTERA AUDITADA: ${etiquetaCartera}`, 14, 31);

        doc.setFontSize(9);
        doc.setTextColor(100, 116, 139);
        doc.setFont('helvetica', 'normal');
        const fechaImpresion = new Date().toLocaleDateString('es-EC', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
        doc.text(`Filtro Aplicado: ${filtroTiempo.toUpperCase()}  |  Impreso: ${fechaImpresion}`, 14, 37);

        doc.setDrawColor(200, 200, 200);
        doc.line(14, 41, 196, 41);

        const startY = 47;

        doc.setFont('helvetica', 'bold');
        doc.setFillColor(241, 245, 249);
        doc.roundedRect(14, startY, 56, 20, 2, 2, 'F');
        doc.setFontSize(8); doc.setTextColor(71, 85, 105);
        doc.text(lblBox1, 17, startY + 7);
        doc.setFontSize(14); doc.setTextColor(16, 185, 129);
        doc.text(`$${parseFloat(totales.efectivo || 0).toFixed(2)}`, 17, startY + 15);

        doc.setFillColor(241, 245, 249);
        doc.roundedRect(74, startY, 56, 20, 2, 2, 'F');
        doc.setFontSize(8); doc.setTextColor(71, 85, 105);
        doc.text(lblBox2, 77, startY + 7);
        doc.setFontSize(14); doc.setTextColor(meta.colorBox2 === 'rojo' ? 220 : 2, meta.colorBox2 === 'rojo' ? 38 : 132, meta.colorBox2 === 'rojo' ? 38 : 199);
        doc.text(`$${parseFloat(totales.bancos || 0).toFixed(2)}`, 77, startY + 15);

        doc.setFillColor(15, 23, 42);
        doc.roundedRect(134, startY, 62, 20, 2, 2, 'F');
        doc.setFontSize(8); doc.setTextColor(203, 213, 225);
        doc.text(lblBox3, 137, startY + 7);
        doc.setFontSize(14); doc.setTextColor(234, 179, 8);
        doc.text(`$${parseFloat(totales.totalGeneral || 0).toFixed(2)}`, 137, startY + 15);

        const filasPdf = datosTabla.map(mov => {
            const val = parseFloat(mov.monto || 0);
            const esIngreso = val >= 0;
            const montoTexto = esIngreso ? `+$${val.toFixed(2)}` : `-$${Math.abs(val).toFixed(2)}`;
            return [mov.fechaExacta, mov.descripcion, mov.cajaAfectada, montoTexto];
        });

        doc.autoTable({
            startY: startY + 27,
            head: [['FECHA EXACTA', 'DESCRIPCIÓN DE LA OPERACIÓN', 'CAJA AFECTADA', 'VALOR NETO']],
            body: filasPdf,
            theme: 'striped',
            headStyles: { fillColor: [15, 23, 42], textColor: 255 },
            styles: { fontSize: 8, cellPadding: 3 },
            columnStyles: {
                0: { cellWidth: 35 },
                1: { cellWidth: 'auto' },
                2: { cellWidth: 42 },
                3: { halign: 'right', fontStyle: 'bold', cellWidth: 28 }
            },
            didParseCell: function(data) {
                if (data.section === 'body' && data.column.index === 3) {
                    if (data.cell.raw.startsWith('+')) data.cell.styles.textColor = [16, 185, 129];
                    else if (data.cell.raw.startsWith('-')) data.cell.styles.textColor = [220, 38, 38];
                }
            }
        });

        const finalY = doc.lastAutoTable.finalY || 90;
        doc.setFontSize(8); doc.setTextColor(150, 150, 150); doc.setFont('helvetica', 'normal');
        doc.text(`Reporte financiero auditado por Sistema Alpha V6 — Cartera: ${etiquetaCartera}.`, 14, finalY + 12);
        doc.text('Generado bajo el usuario en sesión. Prohibida su alteración.', 14, finalY + 17);

        const nombreArchivo = `Reporte_${modulo}_${sufijoArchivo}_${filtroTiempo.replace(/\s+/g, '_')}_${new Date().getTime()}.pdf`;
        doc.save(nombreArchivo);
    } catch (error) {
        console.error('Error al generar PDF financiero:', error);
        alert('❌ Error al generar el reporte PDF: ' + error.message);
    }
};

window.ejecutarExportacionCapital = function() {
    const filtroElegido = document.getElementById('filtro-tiempo-capital-pdf')?.value || 'Mensual';
    window.descargarReporteCapital(filtroElegido);
};

window.descargarReporteCapital = async function(filtroSeleccionado) {
    if (window.sesionAlpha && window.sesionAlpha.rol === 'cobrador') {
        alert('🔒 Acceso restringido.');
        return;
    }

    try {
        if (!document.getElementById('filtro-cartera-reportes-select')) {
            await window.prepararSelectorCarteraReportes();
        }

        const filtroCartera = crearFiltroCarteraReportes();
        const rango = calcularRangoTiempoAuditoria(filtroSeleccionado);
        const db = getDbReportes();

        // -----------------------------------------------------------------
        // CASO A: SOLO GERENCIA (CAJAS MATRIZ + BANCOS)
        // -----------------------------------------------------------------
        if (filtroCartera.modo === 'gerencia') {
            const [{ data: cajas }, { data: movimientos, error }] = await Promise.all([
                db.from('cajas_capital').select('*'),
                db.from('historial_capital')
                    .select('id, created_at, monto, concepto, cajas_capital(nombre_caja)')
                    .gte('created_at', rango.inicioISO)
                    .lte('created_at', rango.finISO)
                    .order('created_at', { ascending: false })
            ]);
            if (error) throw error;

            const totales = { efectivo: 0, bancos: 0, totalGeneral: 0 };
            (cajas || []).forEach(c => {
                const nombreLimpio = (c.nombre_caja || '').toLowerCase();
                const saldo = parseFloat(c.saldo_actual || 0);
                if (nombreLimpio.includes('matriz') || nombreLimpio.includes('central') || nombreLimpio.includes('banco')) {
                    totales.totalGeneral += saldo;
                    if (c.tipo === 'efectivo') totales.efectivo += saldo;
                    else if (c.tipo === 'banco') totales.bancos += saldo;
                }
            });

            if (!movimientos || movimientos.length === 0) {
                alert(`✅ Caja Cuadrada [${filtroCartera.etiqueta}]: No se registraron movimientos de capital en el periodo: ${rango.nombreFiltroPDF}`);
                return;
            }

            const datosPdf = movimientos.map(mov => {
                const conceptoLimpio = limpiarTextoPdfReportes(mov.concepto || 'MOVIMIENTO MANUAL');
                const partes = conceptoLimpio.split('|');
                const descFinal = partes.length > 1
                    ? `${partes[partes.length - 1].trim()}\nDetalle: ${partes.slice(0, partes.length - 1).join(' | ').trim()}`
                    : conceptoLimpio;

                return {
                    fechaExacta: formatearFechaCortaPdfReportes(mov.created_at),
                    descripcion: descFinal.toUpperCase(),
                    cajaAfectada: (mov.cajas_capital?.nombre_caja || 'CAJA GENERAL').toUpperCase(),
                    monto: parseFloat(mov.monto || 0)
                };
            });

            window.generarReporteFinancieroPDF('CAPITAL', rango.nombreFiltroPDF, datosPdf, totales, {
                etiquetaCartera: filtroCartera.etiqueta,
                sufijoArchivo: filtroCartera.sufijo,
                lblBox1: 'EFECTIVO MATRIZ',
                lblBox2: 'BANCOS TOTAL',
                lblBox3: 'CAPITAL GENERAL (GERENCIA)'
            });
            return;
        }

        // -----------------------------------------------------------------
        // CASO B: COBRADOR ESPECÍFICO O SOLO RUTAS (historial_caja_cobradores)
        // -----------------------------------------------------------------
        if (filtroCartera.modo === 'rutas' || filtroCartera.modo.startsWith('cob_')) {
            const [resPers, resHistCob] = await Promise.all([
                db.from('personal').select('id, nombres, apellidos, usuario, rol, saldo_caja, saldo_interes').eq('rol', 'cobrador'),
                db.from('historial_caja_cobradores').select('*').order('id', { ascending: false }).limit(1500)
            ]);
            if (resPers.error) throw resPers.error;
            if (resHistCob.error) throw resHistCob.error;

            const cobsFiltrados = (resPers.data || []).filter(p => filtroCartera.pertenece(p.id));
            const saldoCajaActual = cobsFiltrados.reduce((s, p) => s + (parseFloat(p.saldo_caja) || 0), 0);

            const movsCapital = (resHistCob.data || []).filter(mov => {
                if (!filtroCartera.pertenece(mov.cobrador_id)) return false;
                const boveda = String(mov.boveda || 'CAPITAL').toUpperCase();
                if (boveda === 'INTERES') return false;

                const rawFecha = mov.created_at || mov.fecha || mov.fecha_registro || mov.fecha_movimiento;
                if (!rawFecha) return false;
                const f = new Date(rawFecha);
                if (isNaN(f.getTime())) return false;
                return f >= rango.inicioDate && f <= rango.finDate;
            });

            if (movsCapital.length === 0) {
                alert(`✅ Caja Cuadrada [${filtroCartera.etiqueta}]: No se registraron inyecciones, retiros ni movimientos de capital en el periodo: ${rango.nombreFiltroPDF}\n\n💵 Saldo actual en caja: $${saldoCajaActual.toFixed(2)}`);
                return;
            }

            let sumaIngresos = 0;
            let sumaEgresos = 0;

            const datosPdf = movsCapital.map(mov => {
                const rawMonto = parseFloat(mov.monto || 0);
                const nat = String(mov.naturaleza || '').toUpperCase();
                let montoFirmado = rawMonto;
                if (nat === 'EGRESO' || nat === 'SALIDA' || nat === 'RETIRO') {
                    montoFirmado = -Math.abs(rawMonto);
                } else if (nat === 'INGRESO' || nat === 'ENTRADA') {
                    montoFirmado = Math.abs(rawMonto);
                }

                if (montoFirmado >= 0) sumaIngresos += montoFirmado;
                else sumaEgresos += Math.abs(montoFirmado);

                const rawFecha = mov.created_at || mov.fecha || mov.fecha_registro || mov.fecha_movimiento;
                const tipoTxt = limpiarTextoPdfReportes(mov.tipo || 'MOVIMIENTO CAJA').replace(/_/g, ' ');
                const conceptoTxt = limpiarTextoPdfReportes(mov.concepto || 'OPERACIÓN DE RUTA');
                const nomCob = filtroCartera.nombreDueno(mov.cobrador_id);
                const metodoTxt = (mov.metodo_pago || 'EFECTIVO').toUpperCase();

                return {
                    fechaExacta: formatearFechaCortaPdfReportes(rawFecha),
                    descripcion: `${tipoTxt}\nDetalle: ${conceptoTxt}`.toUpperCase(),
                    cajaAfectada: `${nomCob} (${metodoTxt})`,
                    monto: montoFirmado
                };
            });

            window.generarReporteFinancieroPDF('CAPITAL', rango.nombreFiltroPDF, datosPdf, {
                efectivo: sumaIngresos,
                bancos: sumaEgresos,
                totalGeneral: saldoCajaActual
            }, {
                etiquetaCartera: filtroCartera.etiqueta,
                sufijoArchivo: filtroCartera.sufijo,
                lblBox1: 'INGRESOS / FONDEOS',
                lblBox2: 'EGRESOS / DESEMBOLSOS',
                lblBox3: 'SALDO ACTUAL EN CAJA',
                colorBox2: 'rojo'
            });
            return;
        }

        // -----------------------------------------------------------------
        // CASO C: EMPRESA COMPLETA (CONSOLIDADO GERENCIA + RUTAS)
        // -----------------------------------------------------------------
        const [resCajas, resPers, resHistGer, resHistCob] = await Promise.all([
            db.from('cajas_capital').select('*'),
            db.from('personal').select('id, nombres, apellidos, usuario, rol, saldo_caja').eq('rol', 'cobrador'),
            db.from('historial_capital')
                .select('id, created_at, monto, concepto, cajas_capital(nombre_caja)')
                .gte('created_at', rango.inicioISO)
                .lte('created_at', rango.finISO)
                .order('created_at', { ascending: false }),
            db.from('historial_caja_cobradores').select('*').order('id', { ascending: false }).limit(1500)
        ]);

        if (resHistGer.error) throw resHistGer.error;
        if (resHistCob.error) throw resHistCob.error;

        let saldoMatrizBancos = 0;
        (resCajas.data || []).forEach(c => {
            const nom = (c.nombre_caja || '').toLowerCase();
            if (nom.includes('matriz') || nom.includes('central') || nom.includes('banco')) {
                saldoMatrizBancos += parseFloat(c.saldo_actual || 0);
            }
        });
        const saldoCajasRutas = (resPers.data || []).reduce((s, p) => s + (parseFloat(p.saldo_caja) || 0), 0);

        const filasCombinadas = [];

        (resHistGer.data || []).forEach(mov => {
            const conceptoLimpio = limpiarTextoPdfReportes(mov.concepto || 'MOVIMIENTO MATRIZ');
            filasCombinadas.push({
                ts: new Date(mov.created_at).getTime(),
                fechaExacta: formatearFechaCortaPdfReportes(mov.created_at),
                descripcion: conceptoLimpio.toUpperCase(),
                cajaAfectada: `GERENCIA - ${(mov.cajas_capital?.nombre_caja || 'MATRIZ').toUpperCase()}`,
                monto: parseFloat(mov.monto || 0)
            });
        });

        (resHistCob.data || []).forEach(mov => {
            const boveda = String(mov.boveda || 'CAPITAL').toUpperCase();
            if (boveda === 'INTERES') return;
            const rawFecha = mov.created_at || mov.fecha || mov.fecha_registro || mov.fecha_movimiento;
            if (!rawFecha) return;
            const f = new Date(rawFecha);
            if (isNaN(f.getTime()) || f < rango.inicioDate || f > rango.finDate) return;

            const rawMonto = parseFloat(mov.monto || 0);
            const nat = String(mov.naturaleza || '').toUpperCase();
            const montoFirmado = (nat === 'EGRESO' || nat === 'SALIDA' || nat === 'RETIRO')
                ? -Math.abs(rawMonto)
                : Math.abs(rawMonto);

            const tipoTxt = limpiarTextoPdfReportes(mov.tipo || 'MOVIMIENTO').replace(/_/g, ' ');
            const conceptoTxt = limpiarTextoPdfReportes(mov.concepto || 'OPERACIÓN DE RUTA');
            const nomCob = filtroCartera.nombreDueno(mov.cobrador_id);

            filasCombinadas.push({
                ts: f.getTime(),
                fechaExacta: formatearFechaCortaPdfReportes(f),
                descripcion: `${tipoTxt}\nDetalle: ${conceptoTxt}`.toUpperCase(),
                cajaAfectada: `RUTA: ${nomCob}`,
                monto: montoFirmado
            });
        });

        filasCombinadas.sort((a, b) => b.ts - a.ts);

        if (filasCombinadas.length === 0) {
            alert(`✅ Caja Cuadrada [EMPRESA COMPLETA]: No se registraron movimientos de capital en el periodo: ${rango.nombreFiltroPDF}`);
            return;
        }

        window.generarReporteFinancieroPDF('CAPITAL', rango.nombreFiltroPDF, filasCombinadas, {
            efectivo: saldoMatrizBancos,
            bancos: saldoCajasRutas,
            totalGeneral: saldoMatrizBancos + saldoCajasRutas
        }, {
            etiquetaCartera: filtroCartera.etiqueta,
            sufijoArchivo: filtroCartera.sufijo,
            lblBox1: 'MATRIZ + BANCOS (GERENCIA)',
            lblBox2: 'CAJAS EN RUTAS (COBRADORES)',
            lblBox3: 'CAPITAL TOTAL CONSOLIDADO'
        });

    } catch (error) {
        console.error('Error al exportar Capital:', error);
        alert('❌ Error al recopilar los datos de capital: ' + error.message);
    }
};

window.ejecutarExportacionInteres = function() {
    const filtroElegido = document.getElementById('filtro-tiempo-interes-pdf')?.value || 'Mensual';
    window.descargarReporteInteres(filtroElegido);
};

window.descargarReporteInteres = async function(filtroSeleccionado) {
    if (window.sesionAlpha && window.sesionAlpha.rol === 'cobrador') {
        alert('🔒 Acceso restringido.');
        return;
    }

    try {
        if (!document.getElementById('filtro-cartera-reportes-select')) {
            await window.prepararSelectorCarteraReportes();
        }

        if (typeof cargarDatosBovedaInteresAlpha === 'function') {
            await cargarDatosBovedaInteresAlpha();
        } else if (typeof window.cargarModuloInteresEnSegundoPlano === 'function') {
            await window.cargarModuloInteresEnSegundoPlano();
        }

        const filtroCartera = crearFiltroCarteraReportes();
        const rango = calcularRangoTiempoAuditoria(filtroSeleccionado);
        const baseCompleta = window.memoriaBovedaCompletaAlpha || window.memoriaBovedaAlpha || [];

        const datosFiltrados = baseCompleta.filter(item => {
            if (!filtroCartera.pertenece(item.cobradorId)) return false;
            const f = item.fechaRealObj instanceof Date ? item.fechaRealObj : new Date(item.fechaRealObj);
            if (isNaN(f.getTime())) return false;
            return f >= rango.inicioDate && f <= rango.finDate;
        });

        if (datosFiltrados.length === 0) {
            alert(`✅ Bóveda Intacta [${filtroCartera.etiqueta}]: No se registraron utilidades ni retiros en el periodo: ${rango.nombreFiltroPDF}`);
            return;
        }

        const totales = { efectivo: 0, bancos: 0, totalGeneral: 0 };
        datosFiltrados.forEach(item => {
            totales.totalGeneral += item.ganancia;
            if (item.metodo === 'EFECTIVO') totales.efectivo += item.ganancia;
            if (item.metodo === 'BANCO') totales.bancos += item.ganancia;
        });

        const datosLimpiosParaPDF = datosFiltrados.map(item => {
            const nombreLimpio = limpiarTextoPdfReportes(item.nombre);
            const detalleExtra = item.esManual
                ? limpiarTextoPdfReportes(item.etiquetaCRE)
                : `${limpiarTextoPdfReportes(item.etiquetaCRE)} | ${limpiarTextoPdfReportes(item.ref)}`;
            const responsableTxt = item.esCobrador ? `COBRADOR: ${item.responsableNombre}` : 'GERENCIA';
            const cajaTxt = item.esCobrador
                ? (item.metodo === 'BANCO' ? 'BANCO GERENCIA' : `CAJA ${item.responsableNombre}`)
                : item.metodo;

            return {
                fechaExacta: item.fechaTxt,
                descripcion: `${nombreLimpio} (${responsableTxt})\nDetalle: ${detalleExtra}`.toUpperCase(),
                cajaAfectada: cajaTxt.toUpperCase(),
                monto: item.ganancia
            };
        });

        const esRutaOCob = filtroCartera.modo === 'rutas' || filtroCartera.modo.startsWith('cob_');
        window.generarReporteFinancieroPDF('UTILIDADES', rango.nombreFiltroPDF, datosLimpiosParaPDF, totales, {
            etiquetaCartera: filtroCartera.etiqueta,
            sufijoArchivo: filtroCartera.sufijo,
            lblBox1: esRutaOCob ? 'EFECTIVO (CAJA COBRADOR)' : 'EFECTIVO MATRIZ',
            lblBox2: esRutaOCob ? 'TRANSF. BANCO GERENCIA' : 'BANCOS TOTAL',
            lblBox3: 'UTILIDAD NETA (PERIODO)'
        });

    } catch (error) {
        console.error('Error al exportar Utilidades:', error);
        alert('❌ Error al recopilar los datos de Utilidades: ' + error.message);
    }
};

// =========================================================================
// 💎 4. FLUJO DE UTILIDADES (EXCEL Y PDF — CONECTADOS AL SELECTOR MAESTRO)
// =========================================================================
async function cargarUtilidadesFiltradasParaReporte() {
    if (!document.getElementById('filtro-cartera-reportes-select')) {
        await window.prepararSelectorCarteraReportes();
    }
    if (typeof cargarDatosBovedaInteresAlpha === 'function') {
        await cargarDatosBovedaInteresAlpha();
    } else if (typeof cargarModuloInteresEnSegundoPlano === 'function') {
        await cargarModuloInteresEnSegundoPlano();
    }

    const filtroCartera = crearFiltroCarteraReportes();
    const baseCompleta = window.memoriaBovedaCompletaAlpha || window.memoriaBovedaAlpha || [];

    let datosAExportar = baseCompleta.filter(item => filtroCartera.pertenece(item.cobradorId));

    const filtroElegido = document.getElementById('filtro-mes-reportes')
        ? document.getElementById('filtro-mes-reportes').value
        : 'todos';

    let tituloPeriodo = 'TODO EL HISTORIAL ACUMULADO';

    if (filtroElegido === 'actual') {
        const mesHoy = new Date().getMonth();
        const anioHoy = new Date().getFullYear();
        datosAExportar = datosAExportar.filter(i => i.mesNum === mesHoy && i.anioNum === anioHoy);
        tituloPeriodo = `MES ACTUAL (${new Date().toLocaleDateString('es-EC', { month: 'long', year: 'numeric' }).toUpperCase()})`;
    } else if (filtroElegido !== 'todos') {
        const [anioF, mesF] = filtroElegido.split('-');
        datosAExportar = datosAExportar.filter(i => i.mesNum === parseInt(mesF) && i.anioNum === parseInt(anioF));
        const mesesArr = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
        tituloPeriodo = `PERIODO: ${(mesesArr[parseInt(mesF)] || '').toUpperCase()} ${anioF}`;
    }

    return { datosAExportar, filtroElegido, tituloPeriodo, filtroCartera };
}

window.exportarUtilidadesExcel = async function() {
    if (window.sesionAlpha && window.sesionAlpha.rol === 'cobrador') {
        alert('🔒 Acceso restringido.');
        return;
    }

    try {
        if (typeof XLSX === 'undefined') throw new Error('La librería Excel no está cargada.');
        const { datosAExportar, filtroElegido, filtroCartera } = await cargarUtilidadesFiltradasParaReporte();

        if (datosAExportar.length === 0) {
            alert(`⚠️ No hay movimientos de utilidades para [${filtroCartera.etiqueta}] en el periodo seleccionado.`);
            return;
        }

        const datosExcel = datosAExportar.map(item => ({
            'FECHA EXACTA': item.fechaTxt,
            'RESPONSABLE': item.esCobrador ? `COBRADOR: ${item.responsableNombre}` : 'GERENCIA',
            'TIPO DE OPERACIÓN': item.esManual ? item.metodoVisual : 'COBRO DE INTERÉS',
            'CLIENTE / CONCEPTO': item.nombre,
            'DETALLE (REF / CRE)': item.esManual ? item.etiquetaCRE : `${(item.ref || '').replace(' | ', ' ')} | CRÉDITO #${item.id_credito} | ${item.etiquetaCRE}`,
            'MÉTODO DE PAGO': item.esManual ? 'AJUSTE MANUAL' : item.metodoVisual,
            'CAJA AFECTADA': item.esCobrador
                ? (item.metodo === 'BANCO' ? 'BANCO GERENCIA' : 'CAJA COBRADOR')
                : item.metodo,
            'VALOR NETO ($)': item.ganancia
        }));

        const hoja = XLSX.utils.json_to_sheet(datosExcel);
        const libro = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(libro, hoja, 'Flujo Utilidades');

        hoja['!cols'] = [{ wch: 28 }, { wch: 24 }, { wch: 20 }, { wch: 32 }, { wch: 42 }, { wch: 15 }, { wch: 18 }, { wch: 15 }];

        const fechaDescarga = new Date().toISOString().split('T')[0];
        XLSX.writeFile(libro, `Reporte_Utilidades_${filtroCartera.sufijo}_${filtroElegido}_${fechaDescarga}.xlsx`);
    } catch (error) {
        console.error('Error Excel Utilidades:', error);
        alert('❌ Error al exportar Excel de utilidades: ' + error.message);
    }
};

window.exportarUtilidadesPDF = async function() {
    if (window.sesionAlpha && window.sesionAlpha.rol === 'cobrador') {
        alert('🔒 Acceso restringido.');
        return;
    }

    try {
        if (typeof window.jspdf === 'undefined') throw new Error('La librería jsPDF no está cargada.');
        const { jsPDF } = window.jspdf;
        const { datosAExportar, filtroElegido, tituloPeriodo, filtroCartera } = await cargarUtilidadesFiltradasParaReporte();

        if (datosAExportar.length === 0) {
            alert(`⚠️ No hay movimientos de utilidades para [${filtroCartera.etiqueta}] en el periodo seleccionado.`);
            return;
        }

        let totalAcumulado = 0;
        let totalEfectivo = 0;
        let totalBancos = 0;
        datosAExportar.forEach(item => {
            totalAcumulado += item.ganancia;
            if (item.metodo === 'EFECTIVO') totalEfectivo += item.ganancia;
            if (item.metodo === 'BANCO') totalBancos += item.ganancia;
        });

        const esRutaOCob = filtroCartera.modo === 'rutas' || filtroCartera.modo.startsWith('cob_');
        const lblEfectivo = esRutaOCob ? 'Total en Efectivo (Caja Cobrador):' : 'Total en Efectivo Matriz:';
        const lblBanco = esRutaOCob ? 'Total Transferido a Banco Gerencia:' : 'Total en Banco Principal:';
        const fechaGen = typeof formatearFechaNasa === 'function' ? formatearFechaNasa(new Date()) : new Date().toLocaleString('es-EC');

        const doc = new jsPDF('landscape');
        doc.setFontSize(20); doc.setTextColor(15, 23, 42); doc.text('SISTEMA ALPHA V6', 14, 18);
        doc.setFontSize(13); doc.setTextColor(16, 185, 129); doc.text(`REPORTE DE FLUJO DE UTILIDADES - ${tituloPeriodo}`, 14, 25);
        doc.setFontSize(10); doc.setTextColor(180, 83, 9); doc.text(`CARTERA AUDITADA: ${filtroCartera.etiqueta}`, 14, 31);
        doc.setFontSize(9); doc.setTextColor(100, 100, 100); doc.text(`Generado el: ${fechaGen}`, 14, 37);

        doc.setDrawColor(200, 200, 200); doc.line(14, 41, 283, 41);

        doc.setFontSize(11); doc.setTextColor(15, 23, 42); doc.setFont(undefined, 'bold');
        doc.text('RESUMEN DE UTILIDAD NETA', 14, 49); doc.setFont(undefined, 'normal');

        doc.setFontSize(10);
        doc.text(lblEfectivo, 14, 56); doc.text(`$${totalEfectivo.toFixed(2)}`, 82, 56);
        doc.text(lblBanco, 14, 62); doc.text(`$${totalBancos.toFixed(2)}`, 82, 62);

        doc.setFont(undefined, 'bold'); doc.setTextColor(16, 185, 129);
        doc.text('BALANCE TOTAL DEL PERIODO:', 14, 71); doc.setFontSize(14); doc.text(`$${totalAcumulado.toFixed(2)}`, 82, 71);

        const filasTabla = datosAExportar.map(item => [
            item.fechaTxt,
            item.esCobrador ? `COBRADOR: ${item.responsableNombre}` : 'GERENCIA',
            item.esManual ? item.metodoVisual : 'Cobro Cliente',
            limpiarTextoPdfReportes(item.nombre),
            item.esManual ? limpiarTextoPdfReportes(item.etiquetaCRE) : `${limpiarTextoPdfReportes((item.ref || '').replace(' | ', ' '))} | CRE #${item.id_credito}`,
            item.esCobrador ? (item.metodo === 'BANCO' ? 'BANCO GER.' : 'CAJA COB.') : item.metodo,
            `$${item.ganancia.toFixed(2)}`
        ]);

        doc.autoTable({
            startY: 79,
            head: [['Fecha Exacta', 'Responsable', 'Operación', 'Cliente / Concepto', 'Referencia / Detalle', 'Caja', 'Valor Neto']],
            body: filasTabla,
            theme: 'striped',
            headStyles: { fillColor: [15, 23, 42] },
            styles: { fontSize: 8, cellPadding: 3 },
            columnStyles: {
                0: { cellWidth: 42 },
                1: { cellWidth: 32 },
                2: { cellWidth: 24 },
                3: { cellWidth: 44 },
                4: { cellWidth: 66 },
                5: { cellWidth: 22 },
                6: { halign: 'right', fontStyle: 'bold', cellWidth: 20 }
            },
            didParseCell: function(data) {
                if (data.section === 'body' && data.column.index === 6) {
                    data.cell.styles.textColor = data.cell.raw.toString().includes('$-') ? [220, 38, 38] : [16, 185, 129];
                }
            }
        });

        doc.setFontSize(9); doc.setTextColor(150, 150, 150);
        doc.text(`Reporte Oficial - Sistema Alpha V6 - Cartera: ${filtroCartera.etiqueta} - Filtro: ${tituloPeriodo}`, 14, (doc.lastAutoTable.finalY || 85) + 12);
        doc.save(`Reporte_Utilidades_${filtroCartera.sufijo}_${filtroElegido}.pdf`);
    } catch (error) {
        console.error('Error PDF Utilidades:', error);
        alert('❌ Error al exportar PDF de utilidades: ' + error.message);
    }
};

// =========================================================================
// 📄 5. GENERADOR DE AUDITORÍA CORPORATIVA PDF (MEGA-REPORTE)
// =========================================================================
window.generarAuditoriaCorporativaPDF = async function() {
    const rolActual = window.sesionAlpha?.rol || 'gerente';
    if (rolActual === 'cobrador') {
        alert('🔒 Acceso restringido: los reportes corporativos son exclusivos de Gerencia y Supervisión.');
        return;
    }

    const fechaDesdeStr = document.getElementById('mega-fecha-desde')?.value;
    const fechaHastaStr = document.getElementById('mega-fecha-hasta')?.value;

    if (!fechaDesdeStr || !fechaHastaStr) {
        alert('⚠️ Gerente, por favor seleccione la Fecha de Inicio y la Fecha de Corte para la auditoría.');
        return;
    }

    if (new Date(fechaDesdeStr) > new Date(fechaHastaStr)) {
        alert('⚠️ La Fecha de Inicio no puede ser mayor a la Fecha de Corte.');
        return;
    }

    if (!document.getElementById('filtro-cartera-reportes-select')) {
        await window.prepararSelectorCarteraReportes();
    }

    const { etiqueta: etiquetaCartera, sufijo: sufijoArchivo, pertenece: perteneceACartera } = crearFiltroCarteraReportes();

    try {
        alert(`⏳ Calculando Estado de Resultados (${etiquetaCartera})...\nPresione Aceptar para generar el PDF.`);

        const inicioDate = new Date(`${fechaDesdeStr}T00:00:00`);
        const finDate = new Date(`${fechaHastaStr}T23:59:59`);
        const isoIni = inicioDate.toISOString();
        const isoFin = finDate.toISOString();

        const db = getDbReportes();

        const [resPagos, resCreditos, resGastos] = await Promise.all([
            db.from('historial_pagos').select('*').gte('fecha_pago', isoIni).lte('fecha_pago', isoFin),
            db.from('creditos').select('*').neq('estado', 'inactivo').gte('fecha_emision', isoIni).lte('fecha_emision', isoFin),
            db.from('gastos_varios').select('*').gte('fecha_gasto', isoIni).lte('fecha_gasto', isoFin)
        ]);

        if (resPagos.error) throw resPagos.error;
        if (resCreditos.error) throw resCreditos.error;
        if (resGastos.error) throw resGastos.error;

        const pagosFiltrados = (resPagos.data || []).filter(p => perteneceACartera(p.cobrador_id));
        const creditosFiltrados = (resCreditos.data || []).filter(c => perteneceACartera(c.cobrador_id));
        const gastosFiltrados = (resGastos.data || []).filter(g => perteneceACartera(g.cobrador_id));

        let totalCapitalPrestado = 0;
        let totalCapitalRecuperado = 0;
        let totalInteresCobrado = 0;
        let totalGastosOperativos = 0;

        creditosFiltrados.forEach(c => totalCapitalPrestado += parseFloat(c.monto_capital || c.monto || 0));
        pagosFiltrados.forEach(p => {
            totalCapitalRecuperado += parseFloat(p.monto_capital || 0);
            totalInteresCobrado += parseFloat(p.monto_interes || 0);
        });
        gastosFiltrados.forEach(g => totalGastosOperativos += parseFloat(g.monto || 0));

        const utilidadNetaReal = totalInteresCobrado - totalGastosOperativos;

        const { jsPDF } = window.jspdf;
        const doc = new jsPDF('portrait', 'mm', 'a4');

        doc.setFillColor(15, 23, 42);
        doc.rect(0, 0, 210, 46, 'F');
        doc.setFont('helvetica', 'bold'); doc.setFontSize(22); doc.setTextColor(255, 255, 255);
        doc.text('SISTEMA ALPHA V6', 14, 18);
        doc.setFontSize(13); doc.setTextColor(56, 189, 248);
        doc.text('ESTADO DE RESULTADOS Y AUDITORÍA CORPORATIVA', 14, 26);
        doc.setFontSize(10); doc.setTextColor(250, 204, 21);
        doc.text(`CARTERA AUDITADA: ${etiquetaCartera}`, 14, 34);
        doc.setFontSize(9); doc.setTextColor(148, 163, 184); doc.setFont(undefined, 'normal');
        doc.text(`PERIODO AUDITADO: Del ${fechaDesdeStr} al ${fechaHastaStr}  |  Créditos: ${creditosFiltrados.length}  |  Pagos: ${pagosFiltrados.length}  |  Gastos: ${gastosFiltrados.length}`, 14, 41);

        let yPos = 56;
        doc.setFontSize(14); doc.setTextColor(15, 23, 42); doc.setFont(undefined, 'bold');
        doc.text('1. FLUJO DE EFECTIVO Y CAPITALIZACIÓN', 14, yPos);
        yPos += 10;

        doc.setFillColor(241, 245, 249); doc.roundedRect(14, yPos, 88, 22, 2, 2, 'F');
        doc.setFontSize(10); doc.setTextColor(71, 85, 105); doc.text('Total Capital Prestado (Inversión)', 18, yPos + 8);
        doc.setFontSize(16); doc.setTextColor(220, 38, 38); doc.text(`$${totalCapitalPrestado.toFixed(2)}`, 18, yPos + 18);

        doc.setFillColor(240, 253, 244); doc.roundedRect(108, yPos, 88, 22, 2, 2, 'F');
        doc.setFontSize(10); doc.setTextColor(71, 85, 105); doc.text('Total Capital Recuperado', 112, yPos + 8);
        doc.setFontSize(16); doc.setTextColor(22, 163, 74); doc.text(`$${totalCapitalRecuperado.toFixed(2)}`, 112, yPos + 18);

        yPos += 35;
        doc.setFontSize(14); doc.setTextColor(15, 23, 42); doc.setFont(undefined, 'bold');
        doc.text('2. RENTABILIDAD Y GASTOS (ESTADO DE RESULTADOS)', 14, yPos);
        yPos += 10;

        doc.setFillColor(254, 252, 232); doc.roundedRect(14, yPos, 56, 22, 2, 2, 'F');
        doc.setFontSize(9); doc.setTextColor(161, 98, 7); doc.text('Intereses Brutos', 18, yPos + 8);
        doc.setFontSize(14); doc.setTextColor(202, 138, 4); doc.text(`+$${totalInteresCobrado.toFixed(2)}`, 18, yPos + 18);

        doc.setFillColor(254, 242, 242); doc.roundedRect(77, yPos, 56, 22, 2, 2, 'F');
        doc.setFontSize(9); doc.setTextColor(153, 27, 27); doc.text('Gastos Operativos', 81, yPos + 8);
        doc.setFontSize(14); doc.setTextColor(220, 38, 38); doc.text(`-$${totalGastosOperativos.toFixed(2)}`, 81, yPos + 18);

        doc.setFillColor(15, 23, 42); doc.roundedRect(140, yPos, 56, 22, 2, 2, 'F');
        doc.setFontSize(9); doc.setTextColor(148, 163, 184); doc.text('UTILIDAD NETA', 144, yPos + 8);
        doc.setFontSize(16);
        if (utilidadNetaReal >= 0) {
            doc.setTextColor(52, 211, 153); doc.text(`$${utilidadNetaReal.toFixed(2)}`, 144, yPos + 18);
        } else {
            doc.setTextColor(248, 113, 113); doc.text(`-$${Math.abs(utilidadNetaReal).toFixed(2)}`, 144, yPos + 18);
        }

        yPos += 35;
        doc.setFontSize(11); doc.setTextColor(71, 85, 105); doc.setFont(undefined, 'normal');
        doc.text('DIAGNÓSTICO EJECUTIVO:', 14, yPos);
        yPos += 7;

        doc.setFontSize(10);
        if (utilidadNetaReal > 0) {
            doc.text(`Durante este periodo (${etiquetaCartera}), se cubrieron los gastos operativos ($${totalGastosOperativos.toFixed(2)}) y se generó`, 14, yPos);
            doc.text(`una ganancia neta y libre de $${utilidadNetaReal.toFixed(2)}. Este dinero puede ser retirado como dividendos o`, 14, yPos + 5);
            doc.text('reinvertido en el Capital General para expandir la cartera de créditos el próximo periodo.', 14, yPos + 10);
        } else {
            doc.text(`ALERTA (${etiquetaCartera}): Los gastos operativos ($${totalGastosOperativos.toFixed(2)}) igualaron o superaron a los intereses.`, 14, yPos);
            doc.text(`El periodo presenta un resultado de -$${Math.abs(utilidadNetaReal).toFixed(2)}. Evalúe reducir gastos o aumentar la colocación.`, 14, yPos + 5);
        }

        yPos += 30;
        doc.setDrawColor(200, 200, 200); doc.line(14, yPos, 196, yPos);
        yPos += 10;
        doc.setFontSize(9); doc.setTextColor(150, 150, 150);
        doc.text(`Documento gerencial confidencial. Generado el: ${new Date().toLocaleString('es-EC')}`, 14, yPos);
        doc.text('Sistema Alpha V6 - Business Intelligence', 14, yPos + 5);

        doc.save(`Auditoria_${sufijoArchivo}_${fechaDesdeStr}_al_${fechaHastaStr}.pdf`);
    } catch (error) {
        console.error('Error al generar Auditoría Corporativa:', error);
        alert('❌ Error al procesar los datos de la auditoría: ' + error.message);
    }
};