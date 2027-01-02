// =========================================================================
// 💸 MÓDULO DE GASTOS VARIOS (MÓVIL AISLADO POR ROL Y GAVETA V2)
// Archivo: modulos_movil/gastos_movil.js
// =========================================================================

window.listaGastosHoyCacheMovil = [];
window.filtroCarteraGastosMovil = 'gerencia'; // Para Gerencia: 'gerencia' | 'rutas' | 'todos'

function obtenerSesionGastosMovilAlpha() {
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

function esCobradorGastosMovilAlpha() {
    const s = obtenerSesionGastosMovilAlpha();
    return !!(s && s.rol === 'cobrador' && s.id);
}

function escaparHtmlGastosMovil(txt) {
    return String(txt || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

function renderizarBarraCarteraGastosMovil() {
    const contenedorLista = document.getElementById('lista-gastos-hoy-movil');
    if (!contenedorLista || !contenedorLista.parentNode) return;

    const barraExistente = document.getElementById('barra-filtro-cartera-gastos-movil');
    if (esCobradorGastosMovilAlpha()) {
        if (barraExistente) barraExistente.remove();
        return;
    }

    const todos = window.listaGastosHoyCacheMovil || [];
    const cantMios = todos.filter(g => g.cobrador_id === null || g.cobrador_id === undefined).length;
    const cantRutas = todos.length - cantMios;

    let barra = barraExistente;
    if (!barra) {
        barra = document.createElement('div');
        barra.id = 'barra-filtro-cartera-gastos-movil';
        barra.style.cssText = 'display:grid; grid-template-columns:repeat(3, 1fr); gap:6px; margin-bottom:12px;';
        contenedorLista.parentNode.insertBefore(barra, contenedorLista);
    }

    const modo = window.filtroCarteraGastosMovil || 'gerencia';
    const estiloBtn = (activo) => activo
        ? 'padding:8px 6px; border:none; border-radius:8px; font-size:11px; font-weight:900; background:#0f172a; color:#ffffff; cursor:pointer;'
        : 'padding:8px 6px; border:1px solid #cbd5e1; border-radius:8px; font-size:11px; font-weight:800; background:#ffffff; color:#475569; cursor:pointer;';

    barra.innerHTML = `
        <button type="button" onclick="cambiarFiltroCarteraGastosMovil('gerencia')" style="${estiloBtn(modo === 'gerencia')}">👑 Míos (${cantMios})</button>
        <button type="button" onclick="cambiarFiltroCarteraGastosMovil('rutas')" style="${estiloBtn(modo === 'rutas')}">🏍️ Rutas (${cantRutas})</button>
        <button type="button" onclick="cambiarFiltroCarteraGastosMovil('todos')" style="${estiloBtn(modo === 'todos')}">🌐 Todos (${todos.length})</button>
    `;
}

window.cambiarFiltroCarteraGastosMovil = function(modo) {
    window.filtroCarteraGastosMovil = modo || 'gerencia';
    renderizarBarraCarteraGastosMovil();
    renderizarListaGastosHoyMovil();
};

function renderizarListaGastosHoyMovil() {
    const contenedorLista = document.getElementById('lista-gastos-hoy-movil');
    const lblTotal = document.getElementById('total-gastos-hoy-txt-movil');
    if (!contenedorLista) return;

    const esCobrador = esCobradorGastosMovilAlpha();
    let lista = window.listaGastosHoyCacheMovil || [];

    if (!esCobrador) {
        if (window.filtroCarteraGastosMovil === 'gerencia') {
            lista = lista.filter(g => g.cobrador_id === null || g.cobrador_id === undefined);
        } else if (window.filtroCarteraGastosMovil === 'rutas') {
            lista = lista.filter(g => g.cobrador_id !== null && g.cobrador_id !== undefined);
        }
    }

    if (lista.length === 0) {
        if (lblTotal) lblTotal.innerText = '$0.00';
        contenedorLista.innerHTML = esCobrador
            ? '<div style="text-align: center; padding: 20px; color: #10b981; font-weight: bold; font-size: 13px;">✨ No has registrado gastos hoy en tu ruta.</div>'
            : '<div style="text-align: center; padding: 20px; color: #10b981; font-weight: bold; font-size: 13px;">✨ No hay gastos registrados hoy en esta cartera.</div>';
        return;
    }

    let html = '';
    let total = 0;

    lista.forEach(gasto => {
        const montoNum = parseFloat(gasto.monto || 0);
        total += montoNum;
        const fechaFormat = new Date(gasto.fecha_gasto).toLocaleTimeString('es-EC', { hour: '2-digit', minute: '2-digit' });

        const badgeRuta = (!esCobrador && gasto.cobrador_id)
            ? `<div style="margin-top:4px;"><span style="display:inline-block; background:#fff7ed; color:#c2410c; border:1px solid #fdba74; padding:2px 7px; border-radius:8px; font-size:10px; font-weight:800;">🏍️ ${escaparHtmlGastosMovil(gasto.registrado_por || ('Cobrador #' + gasto.cobrador_id))}</span></div>`
            : '';

        html += `
        <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-left: 4px solid #ef4444; padding: 12px; border-radius: 10px; margin-bottom: 10px; display: flex; justify-content: space-between; align-items: center; gap: 10px;">
            <div style="min-width: 0;">
                <div style="font-size: 10px; color: #0284c7; font-weight: 900; margin-bottom: 3px; text-transform: uppercase;">${escaparHtmlGastosMovil(gasto.categoria)}</div>
                <div style="font-size: 13px; color: #0f172a; font-weight: 700; word-break: break-word;">${escaparHtmlGastosMovil(gasto.concepto)}</div>
                <div style="font-size: 11px; color: #64748b; margin-top: 3px;">🕒 Registrado a las ${fechaFormat}</div>
                ${badgeRuta}
            </div>
            <div style="font-size: 16px; font-weight: 900; color: #ef4444; white-space: nowrap;">
                -$${montoNum.toFixed(2)}
            </div>
        </div>`;
    });

    contenedorLista.innerHTML = html;
    if (lblTotal) lblTotal.innerText = `$${total.toFixed(2)}`;
}

window.cargarGastosDeHoyMovil = async function() {
    const contenedorLista = document.getElementById('lista-gastos-hoy-movil');
    const lblTotal = document.getElementById('total-gastos-hoy-txt-movil');
    if (!contenedorLista) return;

    contenedorLista.innerHTML = '<div style="text-align: center; padding: 20px; color: #94a3b8; font-size: 13px;">⏳ Buscando gastos del día...</div>';
    if (lblTotal) lblTotal.innerText = '$0.00';

    try {
        const supa = window.supabaseClient;
        if (!supa) throw new Error("Base de datos no conectada.");

        const sesion = obtenerSesionGastosMovilAlpha();
        const esCobrador = esCobradorGastosMovilAlpha();

        const hoy = new Date();
        hoy.setHours(0, 0, 0, 0);
        const inicioDiaISO = hoy.toISOString();

        let consulta = supa
            .from('gastos_varios')
            .select('*')
            .gte('fecha_gasto', inicioDiaISO)
            .order('fecha_gasto', { ascending: false });

        // 🔒 AISLAMIENTO ESTRICTO: El cobrador SOLO descarga sus propios gastos
        if (esCobrador) {
            consulta = consulta.eq('cobrador_id', sesion.id);
        }

        const { data, error } = await consulta;
        if (error) throw error;

        window.listaGastosHoyCacheMovil = data || [];
        renderizarBarraCarteraGastosMovil();
        renderizarListaGastosHoyMovil();

    } catch (error) {
        console.error("Error al cargar gastos:", error);
        contenedorLista.innerHTML = '<div style="color: #ef4444; text-align: center; padding: 15px; font-size: 13px;">❌ Error de conexión con la Bóveda.</div>';
    }
};

window.registrarGastoDiarioMovil = async function() {
    const categoria = document.getElementById('gasto-categoria-movil').value;
    const monto = parseFloat(document.getElementById('gasto-monto-movil').value);
    const concepto = document.getElementById('gasto-concepto-movil').value.trim();

    if (!categoria) {
        alert("⚠️ Es obligatorio seleccionar una categoría para clasificar el gasto.");
        return;
    }
    if (isNaN(monto) || monto <= 0) {
        alert("⚠️ El monto debe ser un valor numérico superior a $0.00.");
        return;
    }
    if (concepto === "") {
        alert("⚠️ Ingrese un detalle exacto para la auditoría (Ej: Compra de llanta trasera).");
        return;
    }

    if (!confirm(`¿Autoriza registrar un egreso de $${monto.toFixed(2)} por "${concepto}"?`)) return;

    try {
        const supa = window.supabaseClient;
        const sesion = obtenerSesionGastosMovilAlpha();
        const esCobrador = esCobradorGastosMovilAlpha();

        const nombreOperador = esCobrador
            ? (`${sesion.nombres || ''} ${sesion.apellidos || ''}`.trim() || sesion.usuario || 'COBRADOR').toUpperCase()
            : 'ADMINISTRACIÓN (MÓVIL)';

        const { error } = await supa
            .from('gastos_varios')
            .insert([{
                categoria: categoria,
                monto: monto,
                concepto: concepto,
                registrado_por: nombreOperador,
                cobrador_id: esCobrador ? sesion.id : null
            }]);

        if (error) throw error;

        alert("✅ Egreso procesado correctamente. Este valor se deducirá en el Cierre de Caja del día.");

        document.getElementById('gasto-categoria-movil').value = "";
        document.getElementById('gasto-monto-movil').value = "";
        document.getElementById('gasto-concepto-movil').value = "";

        window.cargarGastosDeHoyMovil();

    } catch (error) {
        console.error("Error al procesar el egreso:", error);
        alert("❌ Falla en el servidor: " + error.message);
    }
};