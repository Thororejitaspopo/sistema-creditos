// =========================================================================
// 👑 CENTRO DE REPORTES E INTELIGENCIA DE NEGOCIO (MÓVIL MULTI-ROL V3)
// Archivo: modulos_movil/reportes_movil.js
// =========================================================================

window.filtroCarteraReportesMovil = null;
window.cacheCobradoresReportesMovil = [];

function obtenerSesionRepMovilAlpha() {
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

function obtenerRolRepMovilAlpha() {
    const s = obtenerSesionRepMovilAlpha();
    const rol = String(s?.rol || 'gerente').trim().toLowerCase();
    if (rol === 'cobrador') return 'cobrador';
    if (rol === 'supervisor') return 'supervisor';
    return 'gerente';
}

function escHtmlRepMovil(txt) {
    return String(txt ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

function obtenerEtiquetaCobRepMovil(cobradorId) {
    if (!cobradorId) return 'GERENCIA';
    const c = (window.cacheCobradoresReportesMovil || []).find(x => x.id == cobradorId);
    return c ? `${c.nombres} ${c.apellidos}`.trim().toUpperCase() : `COB #${cobradorId}`;
}

async function prepararBarraFiltroReportesMovil() {
    const rol = obtenerRolRepMovilAlpha();
    const sesion = obtenerSesionRepMovilAlpha();
    const supa = window.supabaseClient;
    if (!supa) return { tipo: 'PRIVADA', cobradorId: null, idsEquipo: [], etiqueta: 'GERENCIA', sufijo: 'GERENCIA' };

    if (rol === 'cobrador') {
        return {
            tipo: 'COBRADOR',
            cobradorId: sesion.id,
            idsEquipo: [sesion.id],
            etiqueta: `${sesion.nombres || ''} ${sesion.apellidos || ''}`.trim().toUpperCase(),
            sufijo: sesion.usuario || 'COBRADOR'
        };
    }

    let qCob = supa
        .from('personal')
        .select('id, nombres, apellidos, usuario, estado, supervisor_id')
        .eq('rol', 'cobrador')
        .order('nombres', { ascending: true });
    if (rol === 'supervisor') qCob = qCob.eq('supervisor_id', sesion.id);

    const { data: cobs } = await qCob;
    window.cacheCobradoresReportesMovil = cobs || [];

    if (!window.filtroCarteraReportesMovil) {
        if (rol === 'gerente') {
            window.filtroCarteraReportesMovil = 'PRIVADA';
        } else {
            window.filtroCarteraReportesMovil = window.cacheCobradoresReportesMovil.length === 1
                ? `COB:${window.cacheCobradoresReportesMovil[0].id}`
                : 'EQUIPO';
        }
    }

    if (rol === 'supervisor') {
        const validos = window.cacheCobradoresReportesMovil.map(c => `COB:${c.id}`);
        if (window.filtroCarteraReportesMovil !== 'EQUIPO' && !validos.includes(window.filtroCarteraReportesMovil)) {
            window.filtroCarteraReportesMovil = window.cacheCobradoresReportesMovil.length === 1
                ? `COB:${window.cacheCobradoresReportesMovil[0].id}`
                : 'EQUIPO';
        }
    }

    let barra = document.getElementById('barra-filtro-cartera-reportes-movil');
    if (!barra) {
        const wrap = document.getElementById('vista-modulos')?.firstElementChild;
        const refEl = document.getElementById('mega-fecha-desde-movil') || document.getElementById('filtro-mes-reportes-movil');
        if (wrap && refEl) {
            let nodoInsertar = refEl;
            while (nodoInsertar.parentElement && nodoInsertar.parentElement !== wrap) {
                nodoInsertar = nodoInsertar.parentElement;
            }
            barra = document.createElement('div');
            barra.id = 'barra-filtro-cartera-reportes-movil';
            barra.style.cssText = 'background:white; border:1.5px solid #0284c7; border-left:5px solid #0f172a; border-radius:12px; padding:12px; margin-bottom:14px; box-shadow:0 2px 8px rgba(15,23,42,0.05);';
            wrap.insertBefore(barra, nodoInsertar);
        }
    }

    if (barra) {
        let opciones = '';
        if (rol === 'gerente') {
            opciones += `<option value="PRIVADA">👑 Mi Cartera Privada (Gerencia)</option>`;
            opciones += `<option value="GLOBAL">🌐 Consolidado Global (Todas las Rutas)</option>`;
            window.cacheCobradoresReportesMovil.forEach(c => {
                const tag = c.estado === 'inactivo' ? ' [INACTIVO]' : '';
                opciones += `<option value="COB:${c.id}">🏍️ ${escHtmlRepMovil(c.nombres)} ${escHtmlRepMovil(c.apellidos)}${tag}</option>`;
            });
        } else {
            if (window.cacheCobradoresReportesMovil.length === 0) {
                opciones = `<option value="VACIO">⚠️ Sin cobradores asignados</option>`;
            } else {
                if (window.cacheCobradoresReportesMovil.length > 1) {
                    opciones += `<option value="EQUIPO">👥 Todo mi Equipo (${window.cacheCobradoresReportesMovil.length} cobradores)</option>`;
                }
                window.cacheCobradoresReportesMovil.forEach(c => {
                    const tag = c.estado === 'inactivo' ? ' [INACTIVO]' : '';
                    opciones += `<option value="COB:${c.id}">🏍️ ${escHtmlRepMovil(c.nombres)} ${escHtmlRepMovil(c.apellidos)}${tag}</option>`;
                });
            }
        }

        barra.innerHTML = `
            <div style="font-size:10px; font-weight:900; color:#0369a1; text-transform:uppercase; margin-bottom:6px;">
                ${rol === 'gerente' ? '🔍 Cartera a Exportar en los Reportes' : '👔 Equipo a Exportar (Auditoría)'}
            </div>
            <select id="sel-cartera-reportes-movil" onchange="window.filtroCarteraReportesMovil=this.value" style="width:100%; padding:10px 12px; border:1px solid #cbd5e1; border-radius:8px; font-size:13px; font-weight:800; color:#0f172a; background:#f8fafc; box-sizing:border-box;">
                ${opciones}
            </select>
        `;

        const sel = document.getElementById('sel-cartera-reportes-movil');
        if (sel && window.cacheCobradoresReportesMovil.length > 0) {
            sel.value = window.filtroCarteraReportesMovil;
        }
    }

    if (rol === 'supervisor' && window.cacheCobradoresReportesMovil.length === 0) {
        return { tipo: 'VACIO', cobradorId: null, idsEquipo: [], etiqueta: 'SIN EQUIPO', sufijo: 'VACIO' };
    }

    const val = document.getElementById('sel-cartera-reportes-movil')?.value || window.filtroCarteraReportesMovil;
    if (val && val.startsWith('COB:')) {
        const cid = parseInt(val.replace('COB:', ''), 10);
        const cob = window.cacheCobradoresReportesMovil.find(x => x.id === cid);
        const nom = cob ? `${cob.nombres} ${cob.apellidos}`.trim().toUpperCase() : `COBRADOR #${cid}`;
        return { tipo: 'COBRADOR', cobradorId: cid, idsEquipo: [cid], etiqueta: `COBRADOR: ${nom}`, sufijo: cob?.usuario || `COB_${cid}` };
    }
    if (rol === 'supervisor' || val === 'EQUIPO') {
        const ids = window.cacheCobradoresReportesMovil.map(c => c.id);
        return { tipo: 'EQUIPO', cobradorId: null, idsEquipo: ids, etiqueta: `EQUIPO SUPERVISOR (${ids.length} RUTAS)`, sufijo: `EQUIPO_${sesion?.usuario || 'SUP'}` };
    }
    if (val === 'GLOBAL' && rol === 'gerente') {
        return { tipo: 'GLOBAL', cobradorId: null, idsEquipo: [], etiqueta: 'CONSOLIDADO GLOBAL', sufijo: 'GLOBAL' };
    }
    return { tipo: 'PRIVADA', cobradorId: null, idsEquipo: [], etiqueta: 'CARTERA PRIVADA (GERENCIA)', sufijo: 'GERENCIA' };
}

function aplicarFiltroQueryRep(query, modo) {
    if (modo.tipo === 'PRIVADA') return query.is('cobrador_id', null);
    if (modo.tipo === 'COBRADOR') return query.eq('cobrador_id', modo.cobradorId);
    if (modo.tipo === 'EQUIPO') return query.in('cobrador_id', modo.idsEquipo);
    return query; // GLOBAL
}

window.inicializarFechasReportesMovil = function() {
    const hoy = new Date();
    const primerDia = new Date(hoy.getFullYear(), hoy.getMonth(), 1);
    const fmt = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

    const inpDesde = document.getElementById('mega-fecha-desde-movil');
    const inpHasta = document.getElementById('mega-fecha-hasta-movil');
    if (inpDesde && !inpDesde.value) inpDesde.value = fmt(primerDia);
    if (inpHasta && !inpHasta.value) inpHasta.value = fmt(hoy);

    prepararBarraFiltroReportesMovil();
};

function obtenerRangoFiltroMovil(valorFiltro) {
    const hoy = new Date();
    const meses = ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
    if (valorFiltro === 'actual') {
        const ini = new Date(hoy.getFullYear(), hoy.getMonth(), 1, 0, 0, 0, 0);
        const fin = new Date(hoy.getFullYear(), hoy.getMonth() + 1, 0, 23, 59, 59, 999);
        return { ini: ini.toISOString(), fin: fin.toISOString(), titulo: `MES ACTUAL (${meses[hoy.getMonth()].toUpperCase()} ${hoy.getFullYear()})` };
    }
    if (valorFiltro === 'anterior') {
        let m = hoy.getMonth() - 1, a = hoy.getFullYear();
        if (m < 0) { m = 11; a--; }
        const ini = new Date(a, m, 1, 0, 0, 0, 0);
        const fin = new Date(a, m + 1, 0, 23, 59, 59, 999);
        return { ini: ini.toISOString(), fin: fin.toISOString(), titulo: `MES ANTERIOR (${meses[m].toUpperCase()} ${a})` };
    }
    return { ini: new Date(2020, 0, 1).toISOString(), fin: new Date(2050, 11, 31).toISOString(), titulo: 'HISTORIAL COMPLETO' };
}

// =========================================================================
// 1. MEGA-REPORTE: AUDITORÍA CORPORATIVA (PDF)
// =========================================================================
window.generarAuditoriaCorporativaPDFMovil = async function() {
    const fechaDesdeStr = document.getElementById('mega-fecha-desde-movil')?.value;
    const fechaHastaStr = document.getElementById('mega-fecha-hasta-movil')?.value;

    if (!fechaDesdeStr || !fechaHastaStr) { alert("⚠️ Seleccione Fecha de Inicio y Fecha de Corte."); return; }
    if (new Date(fechaDesdeStr) > new Date(fechaHastaStr)) { alert("⚠️ La Fecha de Inicio no puede ser mayor a la de Corte."); return; }

    try {
        const modo = await prepararBarraFiltroReportesMovil();
        if (modo.tipo === 'VACIO') { alert("⚠️ No tienes cobradores asignados para auditar."); return; }

        alert("⏳ Calculando Estado de Resultados... Presione Aceptar.");
        const supa = window.supabaseClient;
        const isoIni = new Date(`${fechaDesdeStr}T00:00:00`).toISOString();
        const isoFin = new Date(`${fechaHastaStr}T23:59:59`).toISOString();

        const [resPagos, resCreditos, resGastos] = await Promise.all([
            aplicarFiltroQueryRep(supa.from('historial_pagos').select('*').gte('fecha_pago', isoIni).lte('fecha_pago', isoFin), modo),
            aplicarFiltroQueryRep(supa.from('creditos').select('*').neq('estado', 'inactivo').gte('fecha_emision', isoIni).lte('fecha_emision', isoFin), modo),
            aplicarFiltroQueryRep(supa.from('gastos_varios').select('*').gte('fecha_gasto', isoIni).lte('fecha_gasto', isoFin), modo)
        ]);

        let capPrestado = 0, capRecuperado = 0, intCobrado = 0, gastosOp = 0;
        (resCreditos.data || []).forEach(c => capPrestado += parseFloat(c.monto_capital || c.monto || 0));
        (resPagos.data || []).forEach(p => { capRecuperado += parseFloat(p.monto_capital || 0); intCobrado += parseFloat(p.monto_interes || 0); });
        (resGastos.data || []).forEach(g => gastosOp += parseFloat(g.monto || 0));
        const utilidadNeta = intCobrado - gastosOp;

        const { jsPDF } = window.jspdf;
        const doc = new jsPDF('portrait', 'mm', 'a4');
        doc.setFillColor(15, 23, 42); doc.rect(0, 0, 210, 44, 'F');
        doc.setFont("helvetica", "bold"); doc.setFontSize(22); doc.setTextColor(255, 255, 255);
        doc.text("SISTEMA ALPHA V6", 14, 17);
        doc.setFontSize(13); doc.setTextColor(56, 189, 248);
        doc.text("ESTADO DE RESULTADOS Y AUDITORÍA CORPORATIVA", 14, 25);
        doc.setFontSize(9); doc.setTextColor(251, 191, 36);
        doc.text(`CARTERA AUDITADA: ${modo.etiqueta}`, 14, 32);
        doc.setFontSize(9); doc.setTextColor(148, 163, 184); doc.setFont(undefined, 'normal');
        doc.text(`PERIODO AUDITADO: Del ${fechaDesdeStr} al ${fechaHastaStr}`, 14, 39);

        let y = 54;
        doc.setFontSize(14); doc.setTextColor(15, 23, 42); doc.setFont(undefined, 'bold');
        doc.text("1. FLUJO DE EFECTIVO Y CAPITALIZACIÓN", 14, y); y += 10;

        doc.setFillColor(241, 245, 249); doc.roundedRect(14, y, 88, 22, 2, 2, 'F');
        doc.setFontSize(10); doc.setTextColor(71, 85, 105); doc.text("Total Capital Prestado (Inversión)", 18, y + 8);
        doc.setFontSize(16); doc.setTextColor(220, 38, 38); doc.text(`$${capPrestado.toFixed(2)}`, 18, y + 18);

        doc.setFillColor(240, 253, 244); doc.roundedRect(108, y, 88, 22, 2, 2, 'F');
        doc.setFontSize(10); doc.setTextColor(71, 85, 105); doc.text("Total Capital Recuperado", 112, y + 8);
        doc.setFontSize(16); doc.setTextColor(22, 163, 74); doc.text(`$${capRecuperado.toFixed(2)}`, 112, y + 18);

        y += 35;
        doc.setFontSize(14); doc.setTextColor(15, 23, 42);
        doc.text("2. RENTABILIDAD Y GASTOS (ESTADO DE RESULTADOS)", 14, y); y += 10;

        doc.setFillColor(254, 252, 232); doc.roundedRect(14, y, 56, 22, 2, 2, 'F');
        doc.setFontSize(9); doc.setTextColor(161, 98, 7); doc.text("Intereses Brutos", 18, y + 8);
        doc.setFontSize(14); doc.setTextColor(202, 138, 4); doc.text(`+$${intCobrado.toFixed(2)}`, 18, y + 18);

        doc.setFillColor(254, 242, 242); doc.roundedRect(77, y, 56, 22, 2, 2, 'F');
        doc.setFontSize(9); doc.setTextColor(153, 27, 27); doc.text("Gastos Operativos", 81, y + 8);
        doc.setFontSize(14); doc.setTextColor(220, 38, 38); doc.text(`-$${gastosOp.toFixed(2)}`, 81, y + 18);

        doc.setFillColor(15, 23, 42); doc.roundedRect(140, y, 56, 22, 2, 2, 'F');
        doc.setFontSize(9); doc.setTextColor(148, 163, 184); doc.text("UTILIDAD NETA", 144, y + 8);
        doc.setFontSize(16);
        doc.setTextColor(...(utilidadNeta >= 0 ? [52, 211, 153] : [248, 113, 113]));
        doc.text(`${utilidadNeta >= 0 ? '' : '-'}$${Math.abs(utilidadNeta).toFixed(2)}`, 144, y + 18);

        y += 35;
        doc.setFontSize(11); doc.setTextColor(71, 85, 105); doc.setFont(undefined, 'normal');
        doc.text("DIAGNÓSTICO EJECUTIVO:", 14, y); y += 7; doc.setFontSize(10);
        if (utilidadNeta >= 0) {
            doc.text(`La cartera cubrió sus gastos operativos ($${gastosOp.toFixed(2)}) y generó una ganancia neta de $${utilidadNeta.toFixed(2)}.`, 14, y);
        } else {
            doc.text(`ALERTA: Los gastos ($${gastosOp.toFixed(2)}) superaron a los intereses. Déficit de $${Math.abs(utilidadNeta).toFixed(2)}.`, 14, y);
        }

        doc.save(`Auditoria_${modo.sufijo}_${fechaDesdeStr}_al_${fechaHastaStr}.pdf`);
    } catch (e) { alert("❌ Error en Auditoría: " + e.message); }
};

// =========================================================================
// 2. BASE DE DATOS DE CLIENTES (EXCEL Y PDF)
// =========================================================================
window.exportarClientesExcelMovil = async function() {
    if (typeof XLSX === 'undefined') { alert("⚠️ Librería Excel no cargada."); return; }
    try {
        const modo = await prepararBarraFiltroReportesMovil();
        if (modo.tipo === 'VACIO') { alert("⚠️ No tienes cobradores asignados."); return; }

        const filtro = document.getElementById('filtro-mes-reportes-movil')?.value || 'todos';
        const rango = obtenerRangoFiltroMovil(filtro);
        let q = window.supabaseClient.from('clientes').select('*').neq('estado', 'inactivo').order('id', { ascending: false });
        q = aplicarFiltroQueryRep(q, modo);
        if (filtro !== 'todos') q = q.gte('created_at', rango.ini).lte('created_at', rango.fin);
        const { data, error } = await q;
        if (error) throw error;
        if (!data || data.length === 0) { alert("⚠️ No hay clientes registrados en este periodo."); return; }

        const filas = data.map(c => ({
            "CÓDIGO": 'CLI-' + String(c.id).padStart(6, '0'),
            "CARTERA": obtenerEtiquetaCobRepMovil(c.cobrador_id),
            "NOMBRES": (c.nombres || '').toUpperCase(),
            "APELLIDOS": (c.apellidos || '').toUpperCase(),
            "CÉDULA / RUC": c.cedula,
            "WHATSAPP": c.whatsapp || 'N/A',
            "CORREO": c.correo || 'N/A',
            "SECTOR": c.sector || 'N/A',
            "RUTA": c.ruta || 'N/A',
            "CATEGORÍA": (c.nivel || 'Bronce').replace(/[^\w\s()]/gi, '').trim()
        }));

        const ws = XLSX.utils.json_to_sheet(filas);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, "Clientes");
        XLSX.writeFile(wb, `CLIENTES_${modo.sufijo}_${filtro.toUpperCase()}.xlsx`);
    } catch (e) { alert("❌ Error Excel Clientes: " + e.message); }
};

window.exportarClientesPDFMovil = async function() {
    try {
        const modo = await prepararBarraFiltroReportesMovil();
        if (modo.tipo === 'VACIO') { alert("⚠️ No tienes cobradores asignados."); return; }

        const filtro = document.getElementById('filtro-mes-reportes-movil')?.value || 'todos';
        const rango = obtenerRangoFiltroMovil(filtro);
        let q = window.supabaseClient.from('clientes').select('*').neq('estado', 'inactivo').order('id', { ascending: false });
        q = aplicarFiltroQueryRep(q, modo);
        if (filtro !== 'todos') q = q.gte('created_at', rango.ini).lte('created_at', rango.fin);
        const { data, error } = await q;
        if (error) throw error;
        if (!data || data.length === 0) { alert("⚠️ No hay clientes registrados en este periodo."); return; }

        const { jsPDF } = window.jspdf;
        const doc = new jsPDF('landscape', 'mm', 'a4');
        doc.setFont("helvetica", "bold"); doc.setFontSize(18); doc.setTextColor(15, 23, 42);
        doc.text("SISTEMA ALPHA V6 - BASE DE DATOS DE CLIENTES", 14, 16);
        doc.setFontSize(10); doc.setTextColor(2, 132, 199);
        doc.text(`CARTERA: ${modo.etiqueta} | PERIODO: ${rango.titulo} | TOTAL: ${data.length}`, 14, 23);

        doc.autoTable({
            startY: 30,
            head: [['CÓDIGO', 'CARTERA', 'NOMBRES Y APELLIDOS', 'CÉDULA', 'WHATSAPP', 'SECTOR / RUTA', 'NIVEL']],
            body: data.map(c => [
                'CLI-' + String(c.id).padStart(6, '0'),
                obtenerEtiquetaCobRepMovil(c.cobrador_id),
                `${c.nombres} ${c.apellidos}`.toUpperCase(),
                c.cedula,
                c.whatsapp || 'N/A',
                `${c.sector || ''} (${c.ruta || ''})`,
                (c.nivel || 'Bronce').replace(/[^\w\s()]/gi, '').trim()
            ]),
            theme: 'striped', headStyles: { fillColor: [15, 23, 42] }, styles: { fontSize: 8 }
        });
        doc.save(`CLIENTES_${modo.sufijo}_${filtro.toUpperCase()}.pdf`);
    } catch (e) { alert("❌ Error PDF Clientes: " + e.message); }
};

// =========================================================================
// 3. AUDITORÍA DE CARTERA / CRÉDITOS (EXCEL Y PDF)
// =========================================================================
window.exportarCreditosExcelMovil = async function() {
    if (typeof XLSX === 'undefined') { alert("⚠️ Librería Excel no cargada."); return; }
    try {
        const modo = await prepararBarraFiltroReportesMovil();
        if (modo.tipo === 'VACIO') { alert("⚠️ No tienes cobradores asignados."); return; }

        const filtro = document.getElementById('filtro-mes-reportes-movil')?.value || 'todos';
        const rango = obtenerRangoFiltroMovil(filtro);
        let q = window.supabaseClient.from('creditos').select('*, clientes(nombres, apellidos, cedula)').neq('estado', 'inactivo').order('id', { ascending: false });
        q = aplicarFiltroQueryRep(q, modo);
        if (filtro !== 'todos') q = q.gte('fecha_emision', rango.ini).lte('fecha_emision', rango.fin);
        const { data, error } = await q;
        if (error) throw error;
        if (!data || data.length === 0) { alert("⚠️ No hay créditos en este periodo."); return; }

        const filas = data.map(c => ({
            "ID CRÉDITO": `CRE #${(c.cobrador_id && c.numero_credito_ruta) ? c.numero_credito_ruta : c.id}`,
            "CARTERA": obtenerEtiquetaCobRepMovil(c.cobrador_id),
            "CLIENTE": c.clientes ? `${c.clientes.nombres} ${c.clientes.apellidos}`.toUpperCase() : 'N/A',
            "CÉDULA": c.clientes?.cedula || 'N/A',
            "CAPITAL ($)": parseFloat(c.monto_capital || 0),
            "TOTAL A PAGAR ($)": parseFloat(c.total_pagar || 0),
            "CUOTA ($)": parseFloat(c.valor_cuota || 0),
            "CUOTAS": c.num_cuotas,
            "MODALIDAD": c.frecuencia_pago || 'Diario',
            "ESTADO": (c.estado || '').toUpperCase()
        }));

        const ws = XLSX.utils.json_to_sheet(filas);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, "Cartera Creditos");
        XLSX.writeFile(wb, `CREDITOS_${modo.sufijo}_${filtro.toUpperCase()}.xlsx`);
    } catch (e) { alert("❌ Error Excel Créditos: " + e.message); }
};

window.exportarCreditosPDFMovil = async function() {
    try {
        const modo = await prepararBarraFiltroReportesMovil();
        if (modo.tipo === 'VACIO') { alert("⚠️ No tienes cobradores asignados."); return; }

        const filtro = document.getElementById('filtro-mes-reportes-movil')?.value || 'todos';
        const rango = obtenerRangoFiltroMovil(filtro);
        let q = window.supabaseClient.from('creditos').select('*, clientes(nombres, apellidos, cedula)').neq('estado', 'inactivo').order('id', { ascending: false });
        q = aplicarFiltroQueryRep(q, modo);
        if (filtro !== 'todos') q = q.gte('fecha_emision', rango.ini).lte('fecha_emision', rango.fin);
        const { data, error } = await q;
        if (error) throw error;
        if (!data || data.length === 0) { alert("⚠️ No hay créditos en este periodo."); return; }

        let totCap = 0, totProy = 0;
        data.forEach(c => { totCap += parseFloat(c.monto_capital || 0); totProy += parseFloat(c.total_pagar || 0); });

        const { jsPDF } = window.jspdf;
        const doc = new jsPDF('landscape', 'mm', 'a4');
        doc.setFont("helvetica", "bold"); doc.setFontSize(18); doc.setTextColor(15, 23, 42);
        doc.text("SISTEMA ALPHA V6 - AUDITORÍA DE CARTERA (CRÉDITOS)", 14, 16);
        doc.setFontSize(10); doc.setTextColor(234, 88, 12);
        doc.text(`CARTERA: ${modo.etiqueta} | ${rango.titulo} | COLOCADO: $${totCap.toFixed(2)} | PROYECTADO: $${totProy.toFixed(2)}`, 14, 23);

        doc.autoTable({
            startY: 30,
            head: [['ID', 'CARTERA', 'CLIENTE', 'CAPITAL', 'TOTAL PAGAR', 'CUOTA', 'MODALIDAD', 'ESTADO']],
            body: data.map(c => [
                `#${(c.cobrador_id && c.numero_credito_ruta) ? c.numero_credito_ruta : c.id}`,
                obtenerEtiquetaCobRepMovil(c.cobrador_id),
                c.clientes ? `${c.clientes.nombres} ${c.clientes.apellidos}`.toUpperCase() : 'N/A',
                `$${parseFloat(c.monto_capital || 0).toFixed(2)}`,
                `$${parseFloat(c.total_pagar || 0).toFixed(2)}`,
                `$${parseFloat(c.valor_cuota || 0).toFixed(2)}`,
                c.frecuencia_pago || 'Diario',
                (c.estado || '').toUpperCase()
            ]),
            theme: 'striped', headStyles: { fillColor: [15, 23, 42] }, styles: { fontSize: 8 }
        });
        doc.save(`CREDITOS_${modo.sufijo}_${filtro.toUpperCase()}.pdf`);
    } catch (e) { alert("❌ Error PDF Créditos: " + e.message); }
};

// =========================================================================
// 4. FLUJO DE CAPITAL (PDF — MATRIZ PARA GERENCIA | GAVETAS PARA RUTAS)
// =========================================================================
window.exportarCapitalPDFMovil = async function() {
    try {
        const modo = await prepararBarraFiltroReportesMovil();
        if (modo.tipo === 'VACIO') { alert("⚠️ No tienes cobradores asignados."); return; }

        const filtro = document.getElementById('filtro-capital-reporte-movil')?.value || 'actual';
        const rango = obtenerRangoFiltroMovil(filtro);
        const supa = window.supabaseClient;
        let filas = [];
        let neto = 0;

        if (modo.tipo === 'COBRADOR' || modo.tipo === 'EQUIPO') {
            let q = supa
                .from('historial_caja_cobradores')
                .select('*')
                .eq('boveda', 'CAPITAL')
                .gte('created_at', rango.ini).lte('created_at', rango.fin)
                .order('created_at', { ascending: false });
            q = modo.tipo === 'COBRADOR' ? q.eq('cobrador_id', modo.cobradorId) : q.in('cobrador_id', modo.idsEquipo);

            const { data, error } = await q;
            if (error) throw error;
            if (!data || data.length === 0) { alert("⚠️ No hay movimientos de capital de ruta en este periodo."); return; }

            filas = data.map(m => {
                const val = m.naturaleza === 'INGRESO' ? Math.abs(parseFloat(m.monto || 0)) : -Math.abs(parseFloat(m.monto || 0));
                neto += val;
                return [
                    new Date(m.created_at).toLocaleDateString('es-EC'),
                    `${obtenerEtiquetaCobRepMovil(m.cobrador_id)} (${m.metodo_pago || 'EFEC'})`,
                    (m.concepto || m.tipo || 'MOVIMIENTO').substring(0, 60),
                    `${val >= 0 ? '+' : '-'}$${Math.abs(val).toFixed(2)}`
                ];
            });
        } else {
            const { data, error } = await supa
                .from('historial_capital')
                .select('id, created_at, monto, concepto, cajas_capital(nombre_caja)')
                .gte('created_at', rango.ini).lte('created_at', rango.fin)
                .order('created_at', { ascending: false });
            if (error) throw error;
            if (!data || data.length === 0) { alert("⚠️ No hay movimientos de capital en este periodo."); return; }

            filas = data.map(m => {
                const val = parseFloat(m.monto || 0);
                neto += val;
                return [
                    new Date(m.created_at).toLocaleDateString('es-EC'),
                    m.cajas_capital?.nombre_caja || 'CAJA MATRIZ',
                    (m.concepto || 'MOVIMIENTO').substring(0, 60),
                    `${val >= 0 ? '+' : '-'}$${Math.abs(val).toFixed(2)}`
                ];
            });
        }

        const { jsPDF } = window.jspdf;
        const doc = new jsPDF('portrait', 'mm', 'a4');
        doc.setFont("helvetica", "bold"); doc.setFontSize(17); doc.setTextColor(15, 23, 42);
        doc.text("SISTEMA ALPHA V6 - FLUJO DE CAPITAL", 14, 16);
        doc.setFontSize(9); doc.setTextColor(16, 185, 129);
        doc.text(`CARTERA: ${modo.etiqueta} | ${rango.titulo} | BALANCE NETO: $${neto.toFixed(2)}`, 14, 23);

        doc.autoTable({
            startY: 30,
            head: [['FECHA', 'CAJA / RUTA', 'CONCEPTO', 'MONTO']],
            body: filas,
            theme: 'striped', headStyles: { fillColor: [15, 23, 42] }, styles: { fontSize: 8 }
        });
        doc.save(`CAPITAL_${modo.sufijo}_${filtro.toUpperCase()}.pdf`);
    } catch (e) { alert("❌ Error PDF Capital: " + e.message); }
};

// =========================================================================
// 5. BÓVEDA DE UTILIDADES / INTERESES (EXCEL Y PDF — AISLADO POR ROL)
// =========================================================================
async function obtenerDatosUtilidadesMovil(filtro, modo) {
    const rango = obtenerRangoFiltroMovil(filtro);
    const supa = window.supabaseClient;
    const lista = [];

    let qPag = supa
        .from('historial_pagos')
        .select('fecha_pago, monto_interes, forma_pago, id_credito, cobrador_id, creditos(clientes(nombres, apellidos))')
        .gt('monto_interes', 0)
        .gte('fecha_pago', rango.ini).lte('fecha_pago', rango.fin);
    qPag = aplicarFiltroQueryRep(qPag, modo);

    const { data: pagos } = await qPag;
    (pagos || []).forEach(p => {
        const cli = p.creditos?.clientes ? `${p.creditos.clientes.nombres} ${p.creditos.clientes.apellidos}`.toUpperCase() : 'CLIENTE';
        lista.push({
            fecha: new Date(p.fecha_pago),
            tipo: 'COBRO INTERÉS',
            detalle: `${cli} (CRE #${p.id_credito})`,
            caja: `${obtenerEtiquetaCobRepMovil(p.cobrador_id)} / ${(p.forma_pago || 'EFECTIVO').toUpperCase()}`,
            monto: parseFloat(p.monto_interes || 0)
        });
    });

    if (modo.tipo === 'COBRADOR' || modo.tipo === 'EQUIPO') {
        let qIntCob = supa
            .from('historial_caja_cobradores')
            .select('*')
            .eq('boveda', 'INTERES')
            .gte('created_at', rango.ini).lte('created_at', rango.fin);
        qIntCob = modo.tipo === 'COBRADOR' ? qIntCob.eq('cobrador_id', modo.cobradorId) : qIntCob.in('cobrador_id', modo.idsEquipo);

        const { data: movsCob } = await qIntCob;
        (movsCob || [])
            .filter(m => !String(m.tipo || '').toUpperCase().startsWith('COBRO_'))
            .forEach(m => {
                const esIng = m.naturaleza === 'INGRESO';
                lista.push({
                    fecha: new Date(m.created_at),
                    tipo: m.tipo || (esIng ? 'AJUSTE INTERÉS' : 'LIQUIDACIÓN'),
                    detalle: (m.concepto || 'MOVIMIENTO INTERÉS').toUpperCase(),
                    caja: `${obtenerEtiquetaCobRepMovil(m.cobrador_id)} / ${(m.metodo_pago || 'EFECTIVO').toUpperCase()}`,
                    monto: esIng ? Math.abs(parseFloat(m.monto || 0)) : -Math.abs(parseFloat(m.monto || 0))
                });
            });
    } else if (obtenerRolRepMovilAlpha() === 'gerente') {
        const { data: movsMan } = await supa
            .from('movimientos_utilidad')
            .select('*')
            .gte('fecha', rango.ini).lte('fecha', rango.fin);
        (movsMan || []).forEach(m => {
            const esRet = m.tipo === 'RETIRO';
            lista.push({
                fecha: new Date(m.fecha),
                tipo: m.tipo,
                detalle: (m.concepto || 'AJUSTE').toUpperCase(),
                caja: (m.origen || 'EFECTIVO').toUpperCase(),
                monto: esRet ? -Math.abs(m.monto) : Math.abs(m.monto)
            });
        });
    }

    lista.sort((a, b) => b.fecha - a.fecha);
    return { lista, rango };
}

window.exportarUtilidadesExcelMovil = async function() {
    if (typeof XLSX === 'undefined') { alert("⚠️ Librería Excel no cargada."); return; }
    try {
        const modo = await prepararBarraFiltroReportesMovil();
        if (modo.tipo === 'VACIO') { alert("⚠️ No tienes cobradores asignados."); return; }

        const filtro = document.getElementById('filtro-mes-reportes-movil')?.value || 'actual';
        const { lista } = await obtenerDatosUtilidadesMovil(filtro, modo);
        if (lista.length === 0) { alert("⚠️ No hay utilidades en este periodo."); return; }

        const filas = lista.map(i => ({
            "FECHA": i.fecha.toLocaleString('es-EC'),
            "OPERACIÓN": i.tipo,
            "CLIENTE / CONCEPTO": i.detalle,
            "CAJA / RUTA": i.caja,
            "VALOR NETO ($)": i.monto
        }));
        const ws = XLSX.utils.json_to_sheet(filas);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, "Utilidades");
        XLSX.writeFile(wb, `UTILIDADES_${modo.sufijo}_${filtro.toUpperCase()}.xlsx`);
    } catch (e) { alert("❌ Error Excel Utilidades: " + e.message); }
};

window.exportarUtilidadesPDFMovil = async function(idSelector) {
    try {
        const modo = await prepararBarraFiltroReportesMovil();
        if (modo.tipo === 'VACIO') { alert("⚠️ No tienes cobradores asignados."); return; }

        const filtro = document.getElementById(idSelector || 'filtro-mes-reportes-movil')?.value || 'actual';
        const { lista, rango } = await obtenerDatosUtilidadesMovil(filtro, modo);
        if (lista.length === 0) { alert("⚠️ No hay utilidades en este periodo."); return; }

        const total = lista.reduce((s, i) => s + i.monto, 0);
        const { jsPDF } = window.jspdf;
        const doc = new jsPDF('landscape', 'mm', 'a4');
        doc.setFont("helvetica", "bold"); doc.setFontSize(18); doc.setTextColor(15, 23, 42);
        doc.text("SISTEMA ALPHA V6 - BÓVEDA DE UTILIDADES", 14, 16);
        doc.setFontSize(10); doc.setTextColor(124, 58, 237);
        doc.text(`CARTERA: ${modo.etiqueta} | ${rango.titulo} | BALANCE NETO: $${total.toFixed(2)}`, 14, 23);

        doc.autoTable({
            startY: 30,
            head: [['FECHA', 'OPERACIÓN', 'CLIENTE / CONCEPTO', 'CAJA / RUTA', 'VALOR NETO']],
            body: lista.map(i => [
                i.fecha.toLocaleDateString('es-EC'),
                i.tipo,
                i.detalle,
                i.caja,
                `${i.monto >= 0 ? '+' : '-'}$${Math.abs(i.monto).toFixed(2)}`
            ]),
            theme: 'striped', headStyles: { fillColor: [15, 23, 42] }, styles: { fontSize: 8 }
        });
        doc.save(`UTILIDADES_${modo.sufijo}_${filtro.toUpperCase()}.pdf`);
    } catch (e) { alert("❌ Error PDF Utilidades: " + e.message); }
};