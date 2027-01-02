// =========================================================================
// 👁️ MODO PRIVACIDAD BANCARIO (OCULTAR MONTOS $***** EN PC Y MÓVIL)
// Archivo: modulos/privacidad_montos.js
// =========================================================================

(function () {
    const STORAGE_KEY = 'alpha_modo_privacidad_v1';
    const REGEX_DINERO = /\$\s?\d[\d,]*(?:\.\d{1,2})?/g;
    const textosOriginales = new WeakMap();
    let privacidadActiva = localStorage.getItem(STORAGE_KEY) === '1';
    let mutandoInternamente = false;

    function esNodoIgnorable(nodo) {
        if (!nodo || !nodo.parentElement) return true;
        const el = nodo.parentElement;
        const tag = el.tagName;
        if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'NOSCRIPT' || tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || tag === 'OPTION') {
            return true;
        }
        if (el.closest('#btn-privacidad-alpha')) return true;
        return false;
    }

    function procesarNodoTexto(nodo) {
        if (esNodoIgnorable(nodo)) return;
        const actual = nodo.nodeValue || '';

        if (privacidadActiva) {
            if (REGEX_DINERO.test(actual)) {
                REGEX_DINERO.lastIndex = 0;
                textosOriginales.set(nodo, actual);
                nodo.nodeValue = actual.replace(REGEX_DINERO, '$*****');
            }
        } else {
            if (textosOriginales.has(nodo)) {
                const orig = textosOriginales.get(nodo);
                if (actual.includes('$*****')) {
                    nodo.nodeValue = orig;
                }
                textosOriginales.delete(nodo);
            }
        }
    }

    function aplicarPrivacidadEnPantalla(raiz = document.body) {
        if (!raiz) return;
        mutandoInternamente = true;
        try {
            const walker = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT, null);
            let nodo;
            while ((nodo = walker.nextNode())) {
                procesarNodoTexto(nodo);
            }
        } finally {
            mutandoInternamente = false;
        }
    }

    function actualizarEstiloBoton() {
        const btn = document.getElementById('btn-privacidad-alpha');
        if (!btn) return;
        if (privacidadActiva) {
            btn.innerHTML = '🙈 Mostrar $';
            btn.style.background = '#0f172a';
            btn.style.color = '#fbbf24';
            btn.style.borderColor = '#fbbf24';
        } else {
            btn.innerHTML = '👁️ Ocultar $';
            btn.style.background = '#ffffff';
            btn.style.color = '#0f172a';
            btn.style.borderColor = '#cbd5e1';
        }
    }

    window.alternarPrivacidadMontosAlpha = function () {
        privacidadActiva = !privacidadActiva;
        localStorage.setItem(STORAGE_KEY, privacidadActiva ? '1' : '0');
        actualizarEstiloBoton();
        aplicarPrivacidadEnPantalla(document.body);
    };

    function crearBotonPrivacidad() {
        if (document.getElementById('btn-privacidad-alpha')) return;

        const esMovil = window.location.pathname.toLowerCase().includes('movil') || window.innerWidth <= 768;
        const btn = document.createElement('button');
        btn.id = 'btn-privacidad-alpha';
        btn.type = 'button';
        btn.title = 'Ocultar o mostrar montos de dinero';
        btn.onclick = window.alternarPrivacidadMontosAlpha;
        btn.style.cssText = `
            position: fixed;
            ${esMovil ? 'bottom: 78px; right: 14px;' : 'bottom: 20px; right: 20px;'}
            z-index: 9998;
            padding: 9px 13px;
            border-radius: 999px;
            border: 1.5px solid #cbd5e1;
            font-size: 12px;
            font-weight: 900;
            cursor: pointer;
            box-shadow: 0 4px 14px rgba(15, 23, 42, 0.22);
            display: flex;
            align-items: center;
            gap: 5px;
            transition: all 0.2s ease;
        `;

        document.body.appendChild(btn);
        actualizarEstiloBoton();
    }

    function iniciarMotorPrivacidad() {
        crearBotonPrivacidad();

        if (privacidadActiva) {
            aplicarPrivacidadEnPantalla(document.body);
        }

        const obs = new MutationObserver((mutaciones) => {
            if (mutandoInternamente || !privacidadActiva) return;
            mutandoInternamente = true;
            try {
                mutaciones.forEach((m) => {
                    if (m.type === 'characterData') {
                        procesarNodoTexto(m.target);
                    } else if (m.addedNodes && m.addedNodes.length > 0) {
                        m.addedNodes.forEach((n) => {
                            if (n.nodeType === Node.TEXT_NODE) {
                                procesarNodoTexto(n);
                            } else if (n.nodeType === Node.ELEMENT_NODE) {
                                const walker = document.createTreeWalker(n, NodeFilter.SHOW_TEXT, null);
                                let t;
                                while ((t = walker.nextNode())) procesarNodoTexto(t);
                            }
                        });
                    }
                });
            } finally {
                mutandoInternamente = false;
            }
        });

        obs.observe(document.body, {
            childList: true,
            subtree: true,
            characterData: true
        });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', iniciarMotorPrivacidad);
    } else {
        iniciarMotorPrivacidad();
    }
})();