// =========================================================================
// 📡 CENTRAL UNIFICADA DE COMUNICACIONES — SISTEMA ALPHA
// Unifica WhatsApp (Termux/Supabase) + SMS (MacroDroid) para PC y Móvil
// =========================================================================

const ALPHA_MACRODROID_URL = "https://trigger.macrodroid.com/554f217c-000a-4581-896c-551d96459fb2/sms_credito";
const ALPHA_NUMERO_GERENTE = "0939836191";

// -------------------------------------------------------------------------
// 🔌 Esperar conexión a Supabase (compatible con PC y Móvil)
// -------------------------------------------------------------------------
async function obtenerSupabaseComunicaciones() {
    let intentos = 0;
    while (!window.supabaseClient && intentos < 30) {
        await new Promise(r => setTimeout(r, 100));
        intentos++;
    }
    return window.supabaseClient || null;
}

// -------------------------------------------------------------------------
// 🔔 Aviso flotante limpio (no estorba ni bloquea la pantalla)
// -------------------------------------------------------------------------
window.mostrarToastAlpha = function(texto, tipo = 'ok') {
    const colores = {
        ok: '#059669',
        info: '#0284c7',
        warn: '#d97706',
        error: '#dc2626'
    };

    const toast = document.createElement('div');
    toast.textContent = texto;
    toast.style.cssText = `
        position: fixed;
        bottom: 24px;
        left: 50%;
        transform: translateX(-50%);
        background: ${colores[tipo] || colores.ok};
        color: #ffffff;
        padding: 12px 20px;
        border-radius: 12px;
        font-family: system-ui, -apple-system, Arial, sans-serif;
        font-size: 13px;
        font-weight: 700;
        box-shadow: 0 10px 25px rgba(15, 23, 42, 0.35);
        z-index: 1000000;
        max-width: 90%;
        text-align: center;
        opacity: 0;
        transition: opacity 0.25s ease;
    `;

    document.body.appendChild(toast);
    requestAnimationFrame(() => { toast.style.opacity = '1'; });

    setTimeout(() => {
        toast.style.opacity = '0';
        setTimeout(() => toast.remove(), 300);
    }, 3200);
};

// -------------------------------------------------------------------------
// 🪟 VENTANA PROPIA DE 4 BOTONES (Reemplaza a prompt / confirm)
// Devuelve: 'whatsapp' | 'sms' | 'ambos' | 'ninguno'
// -------------------------------------------------------------------------
window.elegirCanalComunicacionAlpha = function(opciones = {}) {
    return new Promise((resolve) => {
        const previo = document.getElementById('modal-canal-alpha');
        if (previo) previo.remove();

        const titulo = opciones.titulo || '¿Cómo deseas notificar al cliente?';
        const subtitulo = opciones.subtitulo || '';
        const conImagen = Boolean(opciones.conImagen);
        const textoBtnWA = conImagen
            ? '🖼️ WhatsApp (Imagen Comprobante)'
            : '💬 WhatsApp (Mensaje de Texto)';

        const overlay = document.createElement('div');
        overlay.id = 'modal-canal-alpha';
        overlay.style.cssText = `
            position: fixed;
            inset: 0;
            background: rgba(15, 23, 42, 0.68);
            backdrop-filter: blur(3px);
            display: flex;
            align-items: center;
            justify-content: center;
            padding: 16px;
            z-index: 999999;
            font-family: system-ui, -apple-system, Arial, sans-serif;
        `;

        overlay.innerHTML = `
            <div style="
                background: #ffffff;
                width: 100%;
                max-width: 390px;
                border-radius: 18px;
                overflow: hidden;
                box-shadow: 0 20px 45px rgba(0, 0, 0, 0.35);
                animation: alphaPopIn 0.16s ease-out;
            ">
                <div style="background: #0f172a; padding: 16px 20px; color: #ffffff;">
                    <div style="font-size: 10px; font-weight: 800; letter-spacing: 1px; color: #38bdf8; text-transform: uppercase;">
                        SISTEMA ALPHA • CANAL DE ENVÍO
                    </div>
                    <div style="font-size: 16px; font-weight: 800; margin-top: 4px;">
                        ${titulo}
                    </div>
                    ${subtitulo ? `<div style="font-size: 12px; color: #cbd5e1; margin-top: 4px;">${subtitulo}</div>` : ''}
                </div>

                <div style="padding: 18px; display: flex; flex-direction: column; gap: 10px;">
                    <button type="button" data-canal="whatsapp" style="
                        width: 100%; padding: 14px 16px; border: none; border-radius: 12px;
                        background: linear-gradient(135deg, #22c55e 0%, #16a34a 100%);
                        color: #ffffff; font-size: 14px; font-weight: 800; cursor: pointer;
                        box-shadow: 0 4px 10px rgba(22, 163, 74, 0.28); text-align: left;
                    ">${textoBtnWA}</button>

                    <button type="button" data-canal="sms" style="
                        width: 100%; padding: 14px 16px; border: none; border-radius: 12px;
                        background: linear-gradient(135deg, #0ea5e9 0%, #0284c7 100%);
                        color: #ffffff; font-size: 14px; font-weight: 800; cursor: pointer;
                        box-shadow: 0 4px 10px rgba(2, 132, 199, 0.28); text-align: left;
                    ">📲 SMS (MacroDroid)</button>

                    <button type="button" data-canal="ambos" style="
                        width: 100%; padding: 14px 16px; border: none; border-radius: 12px;
                        background: linear-gradient(135deg, #8b5cf6 0%, #6d28d9 100%);
                        color: #ffffff; font-size: 14px; font-weight: 800; cursor: pointer;
                        box-shadow: 0 4px 10px rgba(109, 40, 217, 0.28); text-align: left;
                    ">🚀 Ambos (WhatsApp + SMS)</button>

                    <button type="button" data-canal="ninguno" style="
                        width: 100%; padding: 12px 16px; border: 1px solid #cbd5e1; border-radius: 12px;
                        background: #f8fafc; color: #475569; font-size: 13px; font-weight: 700;
                        cursor: pointer; margin-top: 2px;
                    ">🚫 No enviar nada (Solo cartilla / Registro)</button>
                </div>
            </div>
        `;

        overlay.querySelectorAll('button[data-canal]').forEach(btn => {
            btn.addEventListener('click', () => {
                const elegido = btn.getAttribute('data-canal');
                overlay.remove();
                resolve(elegido);
            });
        });

        document.body.appendChild(overlay);
    });
};

// -------------------------------------------------------------------------
// 📡 Antena interna de SMS (MacroDroid)
// -------------------------------------------------------------------------
async function dispararSMSAlpha(numero, mensaje) {
    try {
        if (typeof window.enviarSMSAutomatico === 'function') {
            await window.enviarSMSAutomatico(numero, mensaje);
            return true;
        }
        const url = `${ALPHA_MACRODROID_URL}?numero=${encodeURIComponent(numero)}&mensaje=${encodeURIComponent(mensaje)}`;
        await fetch(url, { mode: 'no-cors' });
        return true;
    } catch (error) {
        console.error('Error enviando SMS MacroDroid:', error);
        return false;
    }
}

// -------------------------------------------------------------------------
// 🤖 Antena interna de WhatsApp (Supabase -> Bot Termux)
// -------------------------------------------------------------------------
async function encolarWhatsAppCentralAlpha(telefono, mensaje, imagenBase64 = null) {
    try {
        const supa = await obtenerSupabaseComunicaciones();
        if (!supa) throw new Error('Sin conexión a Supabase');

        const { error } = await supa
            .from('cola_whatsapp')
            .insert([{
                telefono: telefono.toString().trim(),
                mensaje: mensaje || '',
                imagen_base64: imagenBase64 || null
            }]);

        if (error) throw error;
        return true;
    } catch (error) {
        console.error('Error encolando WhatsApp:', error);
        return false;
    }
}

// -------------------------------------------------------------------------
// 🚀 DESPACHADOR MAESTRO (Lo llaman todos los módulos: Clientes, Créditos, Pagos, Mora)
// -------------------------------------------------------------------------
window.enviarComunicacionAlpha = async function(config = {}) {
    let canal = config.canal;

    // Si el módulo no preguntó antes, abrimos el menú de 4 botones aquí mismo
    if (!canal) {
        canal = await window.elegirCanalComunicacionAlpha({
            titulo: config.tituloModal || '¿Cómo deseas notificar al cliente?',
            subtitulo: config.subtituloModal || (config.nombreCliente ? `👤 ${config.nombreCliente}` : ''),
            conImagen: Boolean(config.imagenBase64)
        });
    }

    if (canal === 'ninguno' || !canal) {
        return { enviado: false, canal: 'ninguno', okWA: false, okSMS: false };
    }

    const telefono = (config.telefono || '').toString().trim();
    if (!telefono) {
        window.mostrarToastAlpha('⚠️ Este cliente no tiene número registrado.', 'warn');
        return { enviado: false, canal, okWA: false, okSMS: false, motivo: 'sin_telefono' };
    }

    let okWA = false;
    let okSMS = false;

    const mensajeSMS = config.mensajeSMS || config.mensajeWA || '';
    const mensajeWA = config.mensajeWA || config.mensajeSMS || '';

    // 1. Envío por WhatsApp (Texto o Imagen según corresponda)
    if (canal === 'whatsapp' || canal === 'ambos') {
        okWA = await encolarWhatsAppCentralAlpha(telefono, mensajeWA, config.imagenBase64 || null);
    }

    // 2. Envío por SMS (MacroDroid) + Copia silenciosa al Gerente si aplica
    if (canal === 'sms' || canal === 'ambos') {
        okSMS = await dispararSMSAlpha(telefono, mensajeSMS);

        const enviarCopia = config.copiaGerenteSMS !== false;
        if (okSMS && enviarCopia && telefono !== ALPHA_NUMERO_GERENTE) {
            setTimeout(() => {
                const etiqueta = config.etiquetaCopiaGerente || '[COPIA SISTEMA ALPHA]';
                dispararSMSAlpha(ALPHA_NUMERO_GERENTE, `${etiqueta}\n\n${mensajeSMS}`);
            }, 2000);
        }
    }

    // 3. Feedback limpio en pantalla
    if (canal === 'ambos') {
        window.mostrarToastAlpha(
            okWA && okSMS ? '🚀 Enviado por WhatsApp y SMS.' : '⚠️ Envío parcial: revise conexión.',
            okWA && okSMS ? 'ok' : 'warn'
        );
    } else if (canal === 'whatsapp') {
        window.mostrarToastAlpha(
            okWA ? '✅ Encolado en WhatsApp Bot.' : '❌ No se pudo encolar el WhatsApp.',
            okWA ? 'ok' : 'error'
        );
    } else if (canal === 'sms') {
        window.mostrarToastAlpha(
            okSMS ? '📲 SMS enviado a MacroDroid.' : '❌ Error al contactar MacroDroid.',
            okSMS ? 'info' : 'error'
        );
    }

    return { enviado: okWA || okSMS, canal, okWA, okSMS };
};