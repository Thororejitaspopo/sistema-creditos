// =========================================================
// ⚡ MOTOR MATRIZ GERENCIAL Y RUTA DE COBRADOR MÓVIL (V3 AISLADO)
// Archivo: modulos_movil/matriz_movil.js
// =========================================================

window.tabAlertasMatrizMovil = 'gerencia';

function obtenerSesionMatrizMovil() {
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

function esCobradorMatrizMovil() {
    const s = obtenerSesionMatrizMovil();
    return !!(s && s.rol === 'cobrador' && s.id);
}

function cifrarCreMatrizMovil(num) {
    if (typeof cifrarNumeroCreditoMovil === 'function') return cifrarNumeroCreditoMovil(num).toUpperCase();
    if (typeof cifrarNumeroCredito === 'function') return cifrarNumeroCredito(num).toUpperCase();
    const dic = { '1': 'H', '2': 'Y', '3': 'R', '4': 'V', '5': 'T', '6': 'N', '7': 'G', '8': 'J', '9': 'Ñ', '0': 'P' };
    return String(num ?? 0).split('').map(d => dic[d] || d).join('');
}

function escaparHtmlMatrizMovil(txt) {
    return String(txt || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

window.filtrarListaMovil = function(idContenedor, textoBusqueda) {
    const contenedor = document.getElementById(idContenedor);
    if (!contenedor) return;
    const tarjetas = contenedor.children;
    const limpiar = (txt) => txt.toUpperCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    const busquedaLimpia = limpiar((textoBusqueda || '').trim());

    for (let i = 0; i < tarjetas.length; i++) {
        const tarjeta = tarjetas[i];
        if (!tarjeta.classList.contains('tarjeta-ruta-dia') && !tarjeta.classList.contains('tarjeta-alerta-movil')) continue;

        const textoTarjeta = limpiar(tarjeta.innerText || '');
        tarjeta.style.display = textoTarjeta.includes(busquedaLimpia) ? 'block' : 'none';
    }

    contenedor.scrollLeft = 0;
    contenedor.scrollTop = 0;
};

// =========================================================
// 🧠 MOTOR COMPARTIDO DE CÁLCULO (RUTA HOY + ALERTAS VENCIDAS)
// =========================================================
function procesarCarteraRutaYAlertasMovil(creditos, mapNumCreditoLocal, mapCobradores = {}) {
    const opcionesFecha = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
    const fechaHoy = new Date();
    const hoySoloFecha = new Date(fechaHoy.getFullYear(), fechaHoy.getMonth(), fechaHoy.getDate());

    let gananciaProyectada = 0, cuentasCongeladas = 0, metaHoy = 0;
    let deudaTotalEsperada = 0, abonoGlobal = 0;
    const rutaCobroDia = [];
    const alertasVencimiento = [];

    (creditos || []).forEach(c => {
        const esDeCob = c.cobrador_id !== null && c.cobrador_id !== undefined && c.cobrador_id !== '';
        if (c.estado === 'congelado') cuentasCongeladas++;
        if (c.estado === 'activo') metaHoy += parseFloat(c.valor_cuota || 0);
        gananciaProyectada += parseFloat(c.total_interes || 0);

        const capitalPrestado = parseFloat(c.monto_capital || 0);
        const moraActual = parseFloat(c.monto_mora || 0);
        const deudaTotalReal = parseFloat(c.total_pagar || 0) + moraActual;
        deudaTotalEsperada += deudaTotalReal;

        const pagos = c.historial_pagos || [];
        const totalAbonado = pagos.reduce((sum, p) => sum + (parseFloat(p.abono_total) || 0), 0);
        abonoGlobal += totalAbonado;

        const saldoPendiente = Math.max(0, deudaTotalReal - totalAbonado);

        const fEmi = c.fecha_emision ? new Date(c.fecha_emision) : new Date();
        const numeroCuotas = parseInt(c.num_cuotas) || 30;
        const frecuencia = (c.frecuencia_pago || '').toLowerCase();
        const cuotaFija = parseFloat(c.valor_cuota || 1) || 1;
        const fVencRaw = c.fecha_vencimiento_actual ? String(c.fecha_vencimiento_actual).split('T')[0] : '';

        let multiplicador = 1;
        if (frecuencia.includes('semanal')) multiplicador = 7;
        else if (frecuencia.includes('quincenal')) multiplicador = 15;
        else if (frecuencia.includes('mensual')) multiplicador = 30;

        const fVencAbsoluto = new Date(fEmi.getFullYear(), fEmi.getMonth(), fEmi.getDate());
        fVencAbsoluto.setDate(fVencAbsoluto.getDate() + (numeroCuotas * multiplicador));

        let fechaVence;
        const esDiario = frecuencia.includes('diario') || frecuencia.includes('diaria');
        const esMensualUnico = frecuencia.includes('mensual') && numeroCuotas === 1;

        if (esDiario || esMensualUnico) {
            if (fVencRaw) {
                const pts = fVencRaw.split('-');
                fechaVence = new Date(pts[0], pts[1] - 1, pts[2]);
            } else fechaVence = fVencAbsoluto;
        } else {
            fechaVence = fVencAbsoluto;
            if (fVencRaw) {
                const pts = fVencRaw.split('-');
                const fActual = new Date(pts[0], pts[1] - 1, pts[2]);
                if (fActual > fVencAbsoluto) fechaVence = fActual;
            }
        }

        const venceLimpiado = new Date(fechaVence.getFullYear(), fechaVence.getMonth(), fechaVence.getDate());
        const difDias = Math.round((venceLimpiado.getTime() - hoySoloFecha.getTime()) / (1000 * 3600 * 24));

        const inicialN = c.clientes?.nombres ? c.clientes.nombres.charAt(0).toUpperCase() : 'X';
        const inicialA = c.clientes?.apellidos ? c.clientes.apellidos.charAt(0).toUpperCase() : 'X';
        const ultimos4 = c.clientes?.cedula ? String(c.clientes.cedula).slice(-4) : '0000';
        const numLocal = mapNumCreditoLocal[c.id] || 1;
        const creCif = cifrarCreMatrizMovil(numLocal);
        const idCreditoVisible = (esDeCob && c.numero_credito_ruta) ? c.numero_credito_ruta : c.id;

        const emisionTxt = fEmi.toLocaleDateString('es-ES', opcionesFecha);
        const venceTxt = fechaVence.toLocaleDateString('es-ES', opcionesFecha);

        const baseData = {
            idCredito: c.id,
            idCreditoVisible,
            cobradorId: esDeCob ? String(c.cobrador_id) : 'gerencia',
            nombreCobrador: esDeCob ? (mapCobradores[c.cobrador_id] || 'COBRADOR') : null,
            refBancaria: `${inicialN}${inicialA}-${ultimos4}`,
            etiquetaCRE: `CRE #${numLocal} [${creCif}]`,
            nombre: `${c.clientes?.nombres || ''} ${c.clientes?.apellidos || ''}`.trim().toUpperCase(),
            capital: capitalPrestado,
            cuotas: numeroCuotas,
            frecuenciaTxt: c.frecuencia_pago ? c.frecuencia_pago.toUpperCase() : 'DIARIO',
            saldo: saldoPendiente,
            abonado: totalAbonado,
            mora: moraActual,
            estado: c.estado,
            acuerdo: c.acuerdo_pago || '',
            emisionTxt: emisionTxt.charAt(0).toUpperCase() + emisionTxt.slice(1),
            venceTxt: venceTxt.charAt(0).toUpperCase() + venceTxt.slice(1),
            diasAtraso: Math.abs(difDias),
            perfil: c.clientes?.perfil_cobro || 'Normal',
            cuotaFija
        };

        // 1. ALERTAS DE VENCIMIENTO (solo créditos activos vencidos con saldo)
        if (c.estado === 'activo' && difDias < 0 && saldoPendiente > 0) {
            alertasVencimiento.push(baseData);
        }

        // 2. RUTA DE COBRO DEL DÍA (semanales/quincenales/mensuales o congelados con fecha)
        const esDiarioRuta = esDiario && c.estado !== 'congelado';
        if (!esDiarioRuta && saldoPendiente > 0 && fVencRaw) {
            const fVencRoute = new Date(fVencRaw + 'T00:00:00');
            if (fVencRoute.getTime() <= hoySoloFecha.getTime()) {
                const fEmiRoute = new Date(fEmi.getFullYear(), fEmi.getMonth(), fEmi.getDate());
                const diasDesdeEmi = Math.floor((hoySoloFecha.getTime() - fEmiRoute.getTime()) / (1000 * 60 * 60 * 24));

                let cuotasEsperadas = 0;
                if (frecuencia.includes('semanal')) cuotasEsperadas = Math.floor(diasDesdeEmi / 7);
                else if (frecuencia.includes('quincenal')) cuotasEsperadas = Math.floor(diasDesdeEmi / 15);
                else if (frecuencia.includes('mensual')) cuotasEsperadas = Math.floor(diasDesdeEmi / 30);
                else cuotasEsperadas = Math.floor(diasDesdeEmi);

                const cuotasPagadas = Math.floor(totalAbonado / cuotaFija);
                const yaAlDia = (cuotasPagadas >= cuotasEsperadas && cuotasEsperadas > 0) || (cuotasEsperadas === 0 && totalAbonado >= cuotaFija);

                if (!yaAlDia) {
                    let cuotasAcum = 1, diasAtrasoRuta = 0;
                    if (fVencRoute.getTime() < hoySoloFecha.getTime()) {
                        diasAtrasoRuta = Math.floor((hoySoloFecha.getTime() - fVencRoute.getTime()) / (1000 * 60 * 60 * 24));
                        let cuotasPorT = 1;
                        if (frecuencia.includes('semanal')) cuotasPorT = Math.floor(diasAtrasoRuta / 7) + 1;
                        else if (frecuencia.includes('quincenal')) cuotasPorT = Math.floor(diasAtrasoRuta / 15) + 1;
                        else if (frecuencia.includes('mensual')) cuotasPorT = Math.floor(diasAtrasoRuta / 30) + 1;
                        cuotasAcum = Math.min(cuotasPorT, numeroCuotas) - Math.floor(totalAbonado / cuotaFija);
                        if (cuotasAcum < 1) cuotasAcum = 1;
                    }
                    let montoSug = cuotaFija * cuotasAcum;
                    if (montoSug > saldoPendiente) montoSug = saldoPendiente;
                    if (esMensualUnico) montoSug = saldoPendiente;

                    const fVencExacta = new Date(fVencRaw + 'T12:00:00');
                    const txtExacto = fVencExacta.toLocaleDateString('es-ES', opcionesFecha);
                    const venceRutaStr = txtExacto.charAt(0).toUpperCase() + txtExacto.slice(1);

                    rutaCobroDia.push({
                        ...baseData,
                        montoSugerido: montoSug,
                        cuotasAcumuladas: cuotasAcum,
                        diasAtrasoRuta,
                        venceRutaTxt: venceRutaStr
                    });
                }
            }
        }
    });

    rutaCobroDia.sort((a, b) => a.nombre.localeCompare(b.nombre));
    alertasVencimiento.sort((a, b) => b.diasAtraso - a.diasAtraso);

    return {
        gananciaProyectada,
        cuentasCongeladas,
        metaHoy,
        capitalEnLaCalle: Math.max(0, deudaTotalEsperada - abonoGlobal),
        rutaCobroDia,
        alertasVencimiento
    };
}

function construirTarjetaRutaMovil(r) {
    let colorFondo = "#ffffff", colorBorde = "#10b981", alertaStr = "", deudaStr = "";
    let etiquetaTxt = r.frecuenciaTxt.replace(/COBRO\s*/i, '').replace(/\(LUN A SÁB\)/i, '').trim();
    let txtCuota = `<span style="font-weight: 900; font-size: 16px; color: #047857;">$${r.montoSugerido.toFixed(2)}</span>`;

    if (r.diasAtrasoRuta > 0) {
        colorFondo = "#fff1f2"; colorBorde = "#ef4444";
        alertaStr = `<span style="color: #ef4444; background: #fee2e2; padding: 1px 4px; border-radius: 3px; font-size: 9px; font-weight: bold;">⚠️ Atraso: ${r.diasAtrasoRuta}d</span>`;
        if (r.cuotasAcumuladas > 1) {
            deudaStr = `<span style="color: #ef4444; font-size: 10px; display: block; font-weight: bold;">(Debe ${r.cuotasAcumuladas} cuotas)</span>`;
            txtCuota = `<span style="font-weight: 900; font-size: 16px; color: #ef4444;">$${r.montoSugerido.toFixed(2)}</span>`;
        }
    }

    if (r.estado === 'congelado') {
        colorFondo = "#eff6ff"; colorBorde = "#3b82f6";
        etiquetaTxt = "❄️ ACUERDO: " + (r.acuerdo ? r.acuerdo.substring(0, 18) + "..." : "Trato Especial");
        txtCuota = `<span style="font-weight: 900; font-size: 15px; color: #1d4ed8;">Saldo: $${r.saldo.toFixed(2)}</span>`;
        deudaStr = "";
    }

    return `
    <div class="tarjeta-ruta-dia" style="border: 1px solid ${colorFondo}; background: #ffffff; border-radius: 10px; padding: 12px; border-left: 4px solid ${colorBorde}; box-shadow: 0 2px 5px rgba(0,0,0,0.05); flex: 0 0 90%;">
        <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 8px; gap: 6px;">
            <div>
                <div style="font-weight: 900; font-size: 13px; color: #1e293b;">${escaparHtmlMatrizMovil(r.nombre)}</div>
                <div style="font-size: 10px; color: ${colorBorde}; font-weight: bold; margin-top: 3px; display: flex; align-items: center; flex-wrap: wrap; gap: 4px;">
                    <span style="text-transform: uppercase;">${escaparHtmlMatrizMovil(etiquetaTxt)}</span> ${alertaStr}
                </div>
            </div>
            <div style="text-align: right;">
                <span style="font-size: 10px; color: #64748b; display: block;">Sugerido:</span>
                ${txtCuota} ${deudaStr}
            </div>
        </div>
        <div style="background: #f8fafc; border: 1px dashed #cbd5e1; border-radius: 6px; padding: 10px; margin-bottom: 10px;">
            <div style="margin-bottom: 8px;">
                <span style="background: #e0f2fe; color: #0284c7; font-weight: bold; padding: 3px 6px; border-radius: 4px; border: 1px solid #bae6fd; font-size: 10px;">
                    🆔 REF: ${escaparHtmlMatrizMovil(r.refBancaria)} | CRÉDITO #${r.idCreditoVisible} | ${escaparHtmlMatrizMovil(r.etiquetaCRE)}
                </span>
            </div>
            <div style="display: flex; justify-content: space-between; margin-bottom: 8px; border-bottom: 1px solid #e2e8f0; padding-bottom: 8px;">
                <div>
                    <span style="color: #64748b; font-size: 9px; display: block; text-transform: uppercase;">Capital Prestado</span>
                    <span style="font-weight: bold; color: #1e293b; font-size: 12px;">$${r.capital.toFixed(2)}</span>
                    <span style="color: #64748b; font-size: 10px;">(${r.cuotas} cuotas)</span>
                </div>
                <div style="text-align: right;">
                    <span style="color: #64748b; font-size: 9px; display: block; text-transform: uppercase;">Saldo Deuda</span>
                    <span style="font-weight: bold; color: #b91c1c; font-size: 12px;">$${r.saldo.toFixed(2)}</span>
                </div>
            </div>
            <div style="display: flex; justify-content: space-between; margin-bottom: 8px; align-items: center;">
                <span style="color: #16a34a; font-size: 11px; font-weight: bold;">✅ Abonado: $${r.abonado.toFixed(2)}</span>
                <span style="color: #ef4444; font-size: 11px; font-weight: bold;">🚨 Mora: $${r.mora.toFixed(2)}</span>
            </div>
            <div style="background: #f1f5f9; padding: 6px 10px; border-radius: 4px; font-size: 10px;">
                <div style="margin-bottom: 4px;"><span style="color: #475569;">🗓️ <b>Emitido:</b> ${escaparHtmlMatrizMovil(r.emisionTxt)}</span></div>
                <div><span style="color: #475569;">🚩 <b>Vencimiento:</b> <b style="color: #b91c1c;">${escaparHtmlMatrizMovil(r.venceRutaTxt)}</b></span></div>
            </div>
        </div>
        <div style="display: flex; justify-content: flex-end;">
            <button onclick="irACobrarDesdeRutaMovil('${r.idCredito}')" style="background: ${colorBorde}; color: white; border: none; padding: 8px 16px; border-radius: 8px; font-weight: bold; font-size: 12px; cursor: pointer;">
                💰 Registrar Pago
            </button>
        </div>
    </div>`;
}

function construirTarjetaAlertaMovil(a, soloLecturaCobrador = false) {
    const freqLimpia = a.frecuenciaTxt.replace(/COBRO\s*/i, '').toLowerCase();
    const freqCap = freqLimpia.charAt(0).toUpperCase() + freqLimpia.slice(1);
    const badgeCob = (!soloLecturaCobrador && a.nombreCobrador)
        ? `<div style="margin-top:4px;"><span style="background:#fef3c7; color:#92400e; border:1px solid #fde68a; padding:2px 6px; border-radius:4px; font-size:9px; font-weight:900;">🏍️ ${escaparHtmlMatrizMovil(a.nombreCobrador)}</span></div>`
        : '';

    const botonAccion = soloLecturaCobrador
        ? `<button onclick="irACobrarDesdeRutaMovil('${a.idCredito}')" style="background: #059669; color: white; border: none; padding: 8px 14px; border-radius: 8px; font-weight: bold; font-size: 11px; cursor: pointer; flex-shrink: 0;">💰 COBRAR</button>`
        : `<button onclick="abrirPanelSancionMovil(${a.idCredito}, '${a.nombre.replace(/'/g, "\\'")}', ${a.capital}, 0, ${a.saldo}, 20, 'activo', '${a.etiquetaCRE}', 'REF: ${a.refBancaria}')" style="background: #0f172a; color: white; border: none; padding: 7px 12px; border-radius: 6px; font-weight: bold; font-size: 10px; cursor: pointer; flex-shrink: 0;">⚙️ GESTIONAR</button>`;

    const pieHtml = soloLecturaCobrador
        ? `<span style="color: #64748b; font-size: 10px; font-weight: bold;">🔒 Moras, multas y acuerdos se gestionan solo en Gerencia</span>`
        : `<span style="color: #64748b; font-size: 9px; font-weight: bold;">10 días gracia • Regla: Mitad+1</span>
           ${a.perfil === 'Social'
               ? `<span style="background: #dcfce7; color: #166534; padding: 2px 6px; border-radius: 4px; font-size: 9px; font-weight: bold; border: 1px solid #bbf7d0;">🛡️ SOCIAL (No Multar)</span>`
               : `<span style="background: #fee2e2; color: #991b1b; padding: 2px 6px; border-radius: 4px; font-size: 9px; font-weight: bold; border: 1px solid #fecaca;">⚠️ NORMAL (Aplica Mora)</span>`}`;

    return `
    <div class="tarjeta-alerta-movil" style="background: white; border: 1px solid #e2e8f0; border-left: 5px solid #ef4444; border-radius: 10px; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.08); overflow: hidden; flex: 0 0 90%;">
        <div style="background: #f8fafc; padding: 10px 12px; border-bottom: 1px solid #e2e8f0; display: flex; justify-content: space-between; align-items: flex-start; gap: 6px;">
            <div>
                <strong style="color: #0f172a; font-size: 13px; display: block; margin-bottom: 4px;">${escaparHtmlMatrizMovil(a.nombre)}</strong>
                <span style="background: #e0f2fe; color: #0284c7; padding: 2px 6px; border-radius: 4px; font-size: 9px; font-weight: bold; border: 1px solid #bae6fd; display: inline-block;">
                    🆔 REF: ${escaparHtmlMatrizMovil(a.refBancaria)} | CRÉDITO #${a.idCreditoVisible} | ${escaparHtmlMatrizMovil(a.etiquetaCRE)}
                </span>
                ${badgeCob}
            </div>
            <div style="text-align: right; flex-shrink: 0;">
                <span style="background: #fee2e2; color: #991b1b; padding: 4px 8px; border-radius: 20px; font-weight: 900; font-size: 10px; display: inline-block;">
                    VENCIDO ${a.diasAtraso} DÍAS
                </span>
            </div>
        </div>
        <div style="padding: 12px;">
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-bottom: 12px; background: #f1f5f9; padding: 10px; border-radius: 6px; border: 1px dashed #cbd5e1;">
                <div>
                    <div style="color: #64748b; font-size: 9px; text-transform: uppercase; font-weight: bold;">Capital Prestado</div>
                    <div style="color: #0f172a; font-weight: 900; font-size: 13px;">$${a.capital.toFixed(2)}</div>
                    <div style="font-size: 9px; color: #64748b;">(${a.cuotas} cuotas 📅 ${escaparHtmlMatrizMovil(freqCap)})</div>
                </div>
                <div style="text-align: right;">
                    <div style="color: #64748b; font-size: 9px; text-transform: uppercase; font-weight: bold;">Saldo Deuda Actual</div>
                    <div style="color: #ea580c; font-weight: 900; font-size: 14px;">$${a.saldo.toFixed(2)}</div>
                </div>
                <div style="grid-column: span 2; display: flex; justify-content: space-between; border-top: 1px solid #e2e8f0; padding-top: 6px; margin-top: 2px;">
                    <span style="color: #16a34a; font-size: 11px; font-weight: bold;">✅ Abonado: $${a.abonado.toFixed(2)}</span>
                    <span style="color: #dc2626; font-size: 11px; font-weight: bold;">🚨 Mora: $${a.mora.toFixed(2)}</span>
                </div>
            </div>
            <div style="display: flex; justify-content: space-between; align-items: flex-end; gap: 8px;">
                <div style="color: #475569; font-size: 10px; line-height: 1.5;">
                    <div>📅 Emitido: <b style="color: #334155;">${escaparHtmlMatrizMovil(a.emisionTxt)}</b></div>
                    <div style="margin-top: 3px;">🚩 Vencimiento: <b style="color: #dc2626;">${escaparHtmlMatrizMovil(a.venceTxt)}</b></div>
                </div>
                ${botonAccion}
            </div>
        </div>
        <div style="background: #f8fafc; padding: 8px 12px; border-top: 1px solid #e2e8f0; display: flex; justify-content: space-between; align-items: center; gap: 6px;">
            ${pieHtml}
        </div>
    </div>`;
}

// =========================================================
// 👑 1. MATRIZ GERENCIAL MÓVIL (CARTERA PRIVADA + PESTAÑA RUTAS)
// =========================================================
window.cambiarTabAlertasMatrizMovil = function(modo) {
    window.tabAlertasMatrizMovil = modo === 'rutas' ? 'rutas' : 'gerencia';
    const divAlertas = document.getElementById('lista-alertas-movil');
    const bGer = document.getElementById('btn-tab-alertas-ger-movil');
    const bRut = document.getElementById('btn-tab-alertas-rut-movil');
    const inp = document.getElementById('buscador-alertas-movil');
    if (inp) inp.value = '';

    if (bGer && bRut) {
        const esRut = window.tabAlertasMatrizMovil === 'rutas';
        bGer.style.background = esRut ? '#f1f5f9' : '#0f172a';
        bGer.style.color = esRut ? '#475569' : '#ffffff';
        bRut.style.background = esRut ? '#dc2626' : '#fef2f2';
        bRut.style.color = esRut ? '#ffffff' : '#991b1b';
    }

    if (!divAlertas) return;
    const lista = window.tabAlertasMatrizMovil === 'rutas'
        ? (window.alertasRutasCacheMatrizMovil || [])
        : (window.alertasGerenciaCacheMatrizMovil || []);

    if (lista.length > 0) {
        divAlertas.innerHTML = lista.map(a => construirTarjetaAlertaMovil(a, false)).join('');
    } else {
        divAlertas.innerHTML = `<div style="text-align: center; padding: 20px; color: #10b981; font-weight: bold; min-width: 100%;">✅ ${window.tabAlertasMatrizMovil === 'rutas' ? 'Rutas 100% al día.' : 'Tu cartera privada está al día.'}</div>`;
    }
    divAlertas.scrollLeft = 0;
};

async function cargarMatrizGlobalMovil() {
    if (esCobradorMatrizMovil()) {
        window.abrirVistaMiRutaCobradorMovil();
        return;
    }

    document.getElementById('monto-caja-matriz').innerText = '...';
    document.getElementById('monto-capital-calle').innerText = '...';
    document.getElementById('num-cuentas-congeladas').innerText = '...';
    document.getElementById('monto-ganancia-proyectada').innerText = '...';
    document.getElementById('lbl-meta-hoy').innerText = '...';

    const divRuta = document.getElementById('lista-ruta-movil');
    const divAlertas = document.getElementById('lista-alertas-movil');

    try {
        const supa = window.supabaseClient;
        if (!supa) throw new Error("Supabase no conectado.");

        const [resCajas, resPersonal, resHistTodos, resCreditos] = await Promise.all([
            supa.from('cajas_capital').select('saldo_actual'),
            supa.from('personal').select('id, nombres, apellidos, usuario'),
            supa.from('creditos').select('id, cliente_id, cobrador_id').order('id', { ascending: true }),
            supa.from('creditos')
                .select('id, cobrador_id, numero_credito_ruta, monto_capital, total_pagar, monto_mora, valor_cuota, total_interes, estado, acuerdo_pago, fecha_emision, num_cuotas, frecuencia_pago, clientes(nombres, apellidos, cedula, perfil_cobro), historial_pagos(abono_total), fecha_vencimiento_actual')
                .in('estado', ['activo', 'congelado'])
        ]);

        let capitalTotalGeneral = 0;
        (resCajas.data || []).forEach(caja => capitalTotalGeneral += parseFloat(caja.saldo_actual || 0));
        document.getElementById('monto-caja-matriz').innerText = `$${capitalTotalGeneral.toFixed(2)}`;

        const mapCobradores = {};
        (resPersonal.data || []).forEach(p => {
            mapCobradores[p.id] = (`${p.nombres || ''} ${p.apellidos || ''}`.trim() || p.usuario || 'COBRADOR').toUpperCase();
        });

        const mapNumCreditoLocal = {};
        const conteo = {};
        (resHistTodos.data || []).forEach(c => {
            const clave = `${c.cobrador_id || 'G'}_${c.cliente_id}`;
            conteo[clave] = (conteo[clave] || 0) + 1;
            mapNumCreditoLocal[c.id] = conteo[clave];
        });

        const todosCreditos = resCreditos.data || [];
        const creditosGerencia = todosCreditos.filter(c => c.cobrador_id === null || c.cobrador_id === undefined || c.cobrador_id === '');
        const creditosRutas = todosCreditos.filter(c => c.cobrador_id !== null && c.cobrador_id !== undefined && c.cobrador_id !== '');

        const resGer = procesarCarteraRutaYAlertasMovil(creditosGerencia, mapNumCreditoLocal, mapCobradores);
        const resRut = procesarCarteraRutaYAlertasMovil(creditosRutas, mapNumCreditoLocal, mapCobradores);

        // KPIs PRIVADOS DE GERENCIA (100% aislados)
        document.getElementById('monto-capital-calle').innerText = `$${resGer.capitalEnLaCalle.toFixed(2)}`;
        document.getElementById('num-cuentas-congeladas').innerText = resGer.cuentasCongeladas;
        document.getElementById('monto-ganancia-proyectada').innerText = `$${resGer.gananciaProyectada.toFixed(2)}`;
        document.getElementById('lbl-meta-hoy').innerText = `$${resGer.metaHoy.toFixed(2)}`;

        // RUTA DE COBRO PRIVADA DE GERENCIA
        document.getElementById('contador-ruta').innerText = `${resGer.rutaCobroDia.length} Visita(s)`;
        divRuta.innerHTML = resGer.rutaCobroDia.length > 0
            ? resGer.rutaCobroDia.map(construirTarjetaRutaMovil).join('')
            : `<div style="text-align: center; padding: 20px; color: #10b981; font-size: 12px; font-weight: bold; min-width: 100%;">✅ Ruta completada.</div>`;

        // ALERTAS (Mías + Pestaña Rutas)
        window.alertasGerenciaCacheMatrizMovil = resGer.alertasVencimiento;
        window.alertasRutasCacheMatrizMovil = resRut.alertasVencimiento;
        document.getElementById('contador-alertas').innerText = resRut.alertasVencimiento.length > 0
            ? `${resGer.alertasVencimiento.length} Míos • ${resRut.alertasVencimiento.length} Rutas`
            : `${resGer.alertasVencimiento.length} Vencido(s)`;

        const buscAlertas = document.getElementById('buscador-alertas-movil');
        if (buscAlertas && buscAlertas.parentNode && !document.getElementById('tabs-alertas-matriz-movil')) {
            const barraTabs = document.createElement('div');
            barraTabs.id = 'tabs-alertas-matriz-movil';
            barraTabs.style.cssText = 'display:grid; grid-template-columns:1fr 1fr; gap:6px; margin-bottom:10px;';
            barraTabs.innerHTML = `
                <button id="btn-tab-alertas-ger-movil" onclick="cambiarTabAlertasMatrizMovil('gerencia')" style="padding:8px 6px; border:none; border-radius:8px; font-size:11px; font-weight:900; cursor:pointer; background:#0f172a; color:#ffffff;">👑 Mis Alertas (${resGer.alertasVencimiento.length})</button>
                <button id="btn-tab-alertas-rut-movil" onclick="cambiarTabAlertasMatrizMovil('rutas')" style="padding:8px 6px; border:1px solid #fecaca; border-radius:8px; font-size:11px; font-weight:900; cursor:pointer; background:#fef2f2; color:#991b1b;">🏍️ Rutas (${resRut.alertasVencimiento.length})</button>
            `;
            buscAlertas.parentNode.insertBefore(barraTabs, buscAlertas);
        }

        window.cambiarTabAlertasMatrizMovil(window.tabAlertasMatrizMovil || 'gerencia');

    } catch (error) {
        console.error("Error Matriz Móvil:", error);
        if (divRuta) divRuta.innerHTML = `<div style="text-align: center; padding: 20px; color: #ef4444; font-size: 12px; min-width:100%;">❌ Error al cargar.</div>`;
        if (divAlertas) divAlertas.innerHTML = `<div style="text-align: center; padding: 20px; color: #ef4444; font-size: 12px; min-width:100%;">❌ Error al cargar.</div>`;
    }
}

// =========================================================
// 🏍️ 2. CONTADOR EN VIVO + VISTA CARRUSEL EXCLUSIVA PARA COBRADOR
// =========================================================
window.actualizarContadorRutaCobradorMovil = async function() {
    if (!esCobradorMatrizMovil() || !window.supabaseClient) return;
    const lblResumen = document.getElementById('movil-cobrador-ruta-resumen');
    if (!lblResumen) return;

    try {
        const sesion = obtenerSesionMatrizMovil();
        const supa = window.supabaseClient;
        const [resHist, resCred] = await Promise.all([
            supa.from('creditos').select('id, cliente_id').eq('cobrador_id', sesion.id).order('id', { ascending: true }),
            supa.from('creditos')
                .select('id, cobrador_id, numero_credito_ruta, monto_capital, total_pagar, monto_mora, valor_cuota, total_interes, estado, acuerdo_pago, fecha_emision, num_cuotas, frecuencia_pago, clientes(nombres, apellidos, cedula, perfil_cobro), historial_pagos(abono_total), fecha_vencimiento_actual')
                .eq('cobrador_id', sesion.id)
                .in('estado', ['activo', 'congelado'])
        ]);

        const mapLocal = {};
        const conteo = {};
        (resHist.data || []).forEach(c => {
            conteo[c.cliente_id] = (conteo[c.cliente_id] || 0) + 1;
            mapLocal[c.id] = conteo[c.cliente_id];
        });

        const res = procesarCarteraRutaYAlertasMovil(resCred.data || [], mapLocal);
        const nVis = res.rutaCobroDia.length;
        const nVenc = res.alertasVencimiento.length;
     lblResumen.innerHTML = `<div><span style="color:#047857;">${nVis} visita(s) hoy</span> • <span style="color:${nVenc > 0 ? '#dc2626' : '#64748b'};">${nVenc} vencido(s)</span></div><div style="margin-top:2px; color:#854d0e; white-space:nowrap;">🎯 Meta: $${res.metaHoy.toFixed(2)}</div>`;
    } catch (e) {
        lblResumen.innerText = 'Toca para abrir tu ruta y alertas';
    }
};

window.abrirVistaMiRutaCobradorMovil = async function() {
    if (!esCobradorMatrizMovil()) {
        if (typeof abrirModulo === 'function') abrirModulo('matriz');
        return;
    }

    const sesion = obtenerSesionMatrizMovil();
    const primerNombre = String(sesion.nombres || 'Cobrador').trim().split(' ')[0];
    const nombreCap = primerNombre.charAt(0).toUpperCase() + primerNombre.slice(1).toLowerCase();

    window.scrollTo(0, 0);
    const vInicio = document.getElementById('vista-inicio');
    const vModulos = document.getElementById('vista-modulos');
    if (vInicio) vInicio.style.display = 'none';
    if (!vModulos) return;
    vModulos.style.display = 'block';

    const ahora = new Date();
    const dias = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
    const meses = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
    const fechaTxt = `${dias[ahora.getDay()]}, ${ahora.getDate()} de ${meses[ahora.getMonth()]} de ${ahora.getFullYear()}`;

    vModulos.innerHTML = `
        <style>
            .contenedor-carrusel {
                display: flex !important;
                flex-direction: row !important;
                overflow-x: auto !important;
                overflow-y: hidden !important;
                scroll-snap-type: x mandatory !important;
                gap: 14px;
                padding-bottom: 10px;
                -webkit-overflow-scrolling: touch;
            }
            .contenedor-carrusel::-webkit-scrollbar { display: none; }
            .contenedor-carrusel > div {
                min-width: 90% !important;
                max-width: 90% !important;
                scroll-snap-align: center !important;
                margin-bottom: 0 !important;
            }
        </style>

        <div style="padding: 18px; padding-bottom: 95px; background-color: var(--fondo); min-height: 100vh;">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 14px; gap: 8px;">
                <button onclick="abrirModulo('inicio')" style="background: #0f172a; color: white; border: none; padding: 8px 12px; border-radius: 8px; font-size: 12px; font-weight: bold; cursor: pointer;">← Inicio</button>
                <button onclick="cargarRutaYAlertasCobradorMovil()" style="background: #0284c7; color: white; border: none; padding: 8px 12px; border-radius: 8px; font-size: 12px; font-weight: bold; cursor: pointer;">🔄 Actualizar</button>
            </div>

            <div style="background: white; border-radius: 14px; padding: 15px; border-left: 6px solid #059669; box-shadow: 0 3px 8px rgba(0,0,0,0.04); margin-bottom: 16px;">
                <div style="display: flex; justify-content: space-between; align-items: flex-start; gap: 8px;">
                    <div>
                        <h2 style="margin: 0; font-size: 19px; color: #0f172a; font-weight: 900;">¡Buena ruta, ${escaparHtmlMatrizMovil(nombreCap)}! 🏍️</h2>
                        <div style="color: #64748b; font-size: 11px; margin-top: 3px; font-weight: 600;">${fechaTxt}</div>
                    </div>
                    <div style="background: #fef08a; color: #854d0e; font-size: 11px; font-weight: 900; padding: 5px 10px; border-radius: 20px; border: 1px dashed #ca8a04; white-space: nowrap;">
                        🎯 Meta: <span id="cob-lbl-meta-hoy">$0.00</span>
                    </div>
                </div>
                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-top: 12px; padding-top: 10px; border-top: 1px dashed #e2e8f0;">
                    <div style="background: #f0fdf4; padding: 10px; border-radius: 8px; text-align: center;">
                        <div style="font-size: 9px; font-weight: 900; color: #166534;">💵 MI CAJA DISPONIBLE</div>
                        <div id="cob-lbl-caja-disp" style="font-size: 18px; font-weight: 900; color: #059669; margin-top: 2px;">$0.00</div>
                    </div>
                    <div style="background: #f8fafc; padding: 10px; border-radius: 8px; text-align: center;">
                        <div style="font-size: 9px; font-weight: 900; color: #475569;">💼 SALDO EN MI RUTA</div>
                        <div id="cob-lbl-saldo-calle" style="font-size: 18px; font-weight: 900; color: #0f172a; margin-top: 2px;">$0.00</div>
                    </div>
                </div>
            </div>

            <!-- CARRUSEL 1: MI RUTA DE COBRO (HOY) -->
            <div style="background: white; border-radius: 16px; border: 1px solid #10b981; margin-bottom: 18px; overflow: hidden; box-shadow: 0 4px 10px rgba(0,0,0,0.03);">
                <div style="background: #f0fdf4; padding: 14px 16px; display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #10b981;">
                    <h3 style="margin: 0; font-size: 14px; color: #047857;">🗺️ Mi Ruta de Cobro (Hoy)</h3>
                    <span id="cob-contador-ruta" style="background: #10b981; color: white; padding: 4px 10px; border-radius: 20px; font-size: 11px; font-weight: bold;">0 Visitas</span>
                </div>
                <div style="padding: 14px 0 14px 14px;">
                    <div style="padding-right: 14px;">
                        <input type="text" id="buscador-ruta-cob-movil" onkeyup="filtrarListaMovil('lista-ruta-cob-movil', this.value)" placeholder="🔍 Buscar cliente en mi ruta..." style="width: 100%; padding: 11px; border: 1px solid #cbd5e1; border-radius: 8px; background: #f8fafc; font-size: 13px; outline: none; margin-bottom: 12px; box-sizing: border-box;">
                    </div>
                    <div id="lista-ruta-cob-movil" class="contenedor-carrusel">
                        <div style="text-align: center; padding: 20px; color: #94a3b8; font-size: 12px; min-width: 100%;">⏳ Calculando tu ruta...</div>
                    </div>
                </div>
            </div>

            <!-- CARRUSEL 2: ALERTAS DE MI CARTERA (SOLO LECTURA + COBRAR) -->
            <div style="background: white; border-radius: 16px; border: 1px solid #ef4444; margin-bottom: 18px; overflow: hidden; box-shadow: 0 4px 10px rgba(0,0,0,0.03);">
                <div style="background: #fef2f2; padding: 14px 16px; display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #ef4444;">
                    <h3 style="margin: 0; font-size: 14px; color: #b91c1c;">🔔 Alertas de Mi Cartera</h3>
                    <span id="cob-contador-alertas" style="background: #fca5a5; color: #7f1d1d; padding: 4px 10px; border-radius: 20px; font-size: 11px; font-weight: bold;">0 Vencidos</span>
                </div>
                <div style="padding: 14px 0 14px 14px;">
                    <div style="padding-right: 14px;">
                        <input type="text" id="buscador-alertas-cob-movil" onkeyup="filtrarListaMovil('lista-alertas-cob-movil', this.value)" placeholder="🔍 Buscar vencido..." style="width: 100%; padding: 11px; border: 1px solid #cbd5e1; border-radius: 8px; background: #f8fafc; font-size: 13px; outline: none; margin-bottom: 12px; box-sizing: border-box;">
                    </div>
                    <div id="lista-alertas-cob-movil" class="contenedor-carrusel">
                        <div style="text-align: center; padding: 20px; color: #94a3b8; font-size: 12px; min-width: 100%;">⏳ Revisando vencimientos...</div>
                    </div>
                </div>
            </div>
        </div>
    `;

    await window.cargarRutaYAlertasCobradorMovil();
};

window.cargarRutaYAlertasCobradorMovil = async function() {
    if (!esCobradorMatrizMovil()) return;
    const sesion = obtenerSesionMatrizMovil();
    const divRuta = document.getElementById('lista-ruta-cob-movil');
    const divAlertas = document.getElementById('lista-alertas-cob-movil');

    try {
        const supa = window.supabaseClient;
        if (!supa) throw new Error("Supabase no conectado.");

        const [resPerf, resHist, resCred] = await Promise.all([
            supa.from('personal').select('saldo_caja').eq('id', sesion.id).maybeSingle(),
            supa.from('creditos').select('id, cliente_id').eq('cobrador_id', sesion.id).order('id', { ascending: true }),
            supa.from('creditos')
                .select('id, cobrador_id, numero_credito_ruta, monto_capital, total_pagar, monto_mora, valor_cuota, total_interes, estado, acuerdo_pago, fecha_emision, num_cuotas, frecuencia_pago, clientes(nombres, apellidos, cedula, perfil_cobro), historial_pagos(abono_total), fecha_vencimiento_actual')
                .eq('cobrador_id', sesion.id)
                .in('estado', ['activo', 'congelado'])
        ]);

        const saldoCaja = parseFloat(resPerf.data?.saldo_caja || 0);
        const mapLocal = {};
        const conteo = {};
        (resHist.data || []).forEach(c => {
            conteo[c.cliente_id] = (conteo[c.cliente_id] || 0) + 1;
            mapLocal[c.id] = conteo[c.cliente_id];
        });

        const res = procesarCarteraRutaYAlertasMovil(resCred.data || [], mapLocal);

        const elCaja = document.getElementById('cob-lbl-caja-disp');
        const elCalle = document.getElementById('cob-lbl-saldo-calle');
        const elMeta = document.getElementById('cob-lbl-meta-hoy');
        if (elCaja) elCaja.innerText = `$${saldoCaja.toFixed(2)}`;
        if (elCalle) elCalle.innerText = `$${res.capitalEnLaCalle.toFixed(2)}`;
        if (elMeta) elMeta.innerText = `$${res.metaHoy.toFixed(2)}`;

        const cRuta = document.getElementById('cob-contador-ruta');
        const cAlert = document.getElementById('cob-contador-alertas');
        if (cRuta) cRuta.innerText = `${res.rutaCobroDia.length} Visita(s)`;
        if (cAlert) cAlert.innerText = `${res.alertasVencimiento.length} Vencido(s)`;

        if (divRuta) {
            divRuta.innerHTML = res.rutaCobroDia.length > 0
                ? res.rutaCobroDia.map(construirTarjetaRutaMovil).join('')
                : `<div style="text-align: center; padding: 24px 14px; color: #10b981; font-size: 13px; font-weight: bold; min-width: 100%;">☕ Sin visitas especiales pendientes hoy.</div>`;
        }

        if (divAlertas) {
            divAlertas.innerHTML = res.alertasVencimiento.length > 0
                ? res.alertasVencimiento.map(a => construirTarjetaAlertaMovil(a, true)).join('')
                : `<div style="text-align: center; padding: 24px 14px; color: #10b981; font-size: 13px; font-weight: bold; min-width: 100%;">✅ ¡Cartera al día! No tienes créditos vencidos.</div>`;
        }

        window.actualizarContadorRutaCobradorMovil();
    } catch (e) {
        console.error("Error Ruta Cobrador Móvil:", e);
        if (divRuta) divRuta.innerHTML = `<div style="text-align: center; padding: 20px; color: #ef4444; font-size: 12px; min-width: 100%;">❌ Error al cargar tu ruta.</div>`;
        if (divAlertas) divAlertas.innerHTML = `<div style="text-align: center; padding: 20px; color: #ef4444; font-size: 12px; min-width: 100%;">❌ Error al cargar alertas.</div>`;
    }
};

// =========================================================
// 🚀 PUENTE MÓVIL: SALTO DIRECTO DE RUTA / ALERTA A REGISTRAR PAGO
// =========================================================
window.irACobrarDesdeRutaMovil = async function(idCredito) {
    try {
        const supa = window.supabaseClient;
        if (!supa) return;

        const sesion = obtenerSesionMatrizMovil();
        const esCob = esCobradorMatrizMovil();

        const { data: cred, error } = await supa
            .from('creditos')
            .select('cobrador_id, clientes(cedula, nombres, apellidos)')
            .eq('id', idCredito)
            .single();

        if (error || !cred || !cred.clientes || !cred.clientes.cedula) {
            alert("⚠️ No se pudo ubicar al cliente de este crédito.");
            return;
        }

        if (esCob && String(cred.cobrador_id) !== String(sesion.id)) {
            alert("🔒 Acceso denegado: este crédito no pertenece a tu ruta.");
            return;
        }

        if (typeof abrirModulo === 'function') {
            abrirModulo('pago');
            window.vinoDesdeRutaMovil = true;
            window.scrollTo({ top: 0, behavior: 'smooth' });
        }

        const cedulaTarget = cred.clientes.cedula.trim();
        const nombreTarget = `${cred.clientes.nombres || ''} ${cred.clientes.apellidos || ''}`.trim().toUpperCase();

        let intentos = 0;
        let selectorCliente = document.getElementById('selector-cliente-recaudacion');
        while (intentos < 30) {
            selectorCliente = document.getElementById('selector-cliente-recaudacion');
            if (selectorCliente && !selectorCliente.innerHTML.includes('Conectando')) break;
            await new Promise(r => setTimeout(r, 150));
            intentos++;
        }

        if (!selectorCliente) return;

        const existe = Array.from(selectorCliente.options).some(opt => opt.value === cedulaTarget);
        if (!existe) {
            selectorCliente.add(new Option(nombreTarget, cedulaTarget, true, true));
        }
        selectorCliente.value = cedulaTarget;

        if (typeof buscarCreditoMovil === 'function') {
            await buscarCreditoMovil();
        }

        const selectorMulti = document.getElementById('selector-multicredito');
        if (selectorMulti && selectorMulti.options.length > 1) {
            selectorMulti.value = String(idCredito);
            if (typeof cargarEstadoCuentaCreditoMovil === 'function') {
                await cargarEstadoCuentaCreditoMovil(idCredito);
            }
        }
    } catch (err) {
        console.error("Error al saltar a cobros desde la ruta:", err);
        alert("❌ Error al abrir el cobro: " + err.message);
    }
};