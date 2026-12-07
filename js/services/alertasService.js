const TITULOS_PREDETERMINADOS = Object.freeze({
    success: "¡Listo!",
    error: "No se pudo completar",
    warning: "Advertencia",
    info: "Información"
});

const ID_TOAST_FALLBACK = "alertas-toast-fallback";
const DURACION_TOAST_PREDETERMINADA = 3000;
let temporizadorToastFallback;

function construirOpciones(mensaje, valoresPredeterminados = {}, opciones = {}) {
    return {
        ...valoresPredeterminados,
        text: mensaje,
        ...opciones
    };
}

function textoParaAlertaNativa(opciones, mensaje) {
    return [opciones.title, opciones.text || mensaje]
        .filter(Boolean)
        .join("\n");
}

function ejecutarAlerta(mensaje, opciones) {
    if (window.Swal?.fire) {
        return window.Swal.fire(opciones);
    }

    window.alert(textoParaAlertaNativa(opciones, mensaje));
    return undefined;
}

export function mostrar(mensaje, opciones = {}) {
    return ejecutarAlerta(mensaje, construirOpciones(mensaje, {}, opciones));
}

export function exito(mensaje, opciones = {}) {
    return ejecutarAlerta(
        mensaje,
        construirOpciones(mensaje, {
            icon: "success",
            title: TITULOS_PREDETERMINADOS.success
        }, opciones)
    );
}

export function error(mensaje, opciones = {}) {
    return ejecutarAlerta(
        mensaje,
        construirOpciones(mensaje, {
            icon: "error",
            title: TITULOS_PREDETERMINADOS.error
        }, opciones)
    );
}

export function advertencia(mensaje, opciones = {}) {
    return ejecutarAlerta(
        mensaje,
        construirOpciones(mensaje, {
            icon: "warning",
            title: TITULOS_PREDETERMINADOS.warning
        }, opciones)
    );
}

export function informacion(mensaje, opciones = {}) {
    return ejecutarAlerta(
        mensaje,
        construirOpciones(mensaje, {
            icon: "info",
            title: TITULOS_PREDETERMINADOS.info
        }, opciones)
    );
}

export async function confirmar(mensaje, opciones = {}) {
    const configuracion = construirOpciones(mensaje, {
        icon: "warning",
        title: "¿Estás seguro?",
        showCancelButton: true,
        confirmButtonText: "Confirmar",
        cancelButtonText: "Cancelar",
        reverseButtons: true
    }, opciones);

    if (window.Swal?.fire) {
        const resultado = await window.Swal.fire(configuracion);
        return resultado.isConfirmed === true;
    }

    return window.confirm(textoParaAlertaNativa(configuracion, mensaje));
}

function mostrarToastFallback(mensaje, opciones) {
    let aviso = document.getElementById(ID_TOAST_FALLBACK);

    if (!aviso) {
        aviso = document.createElement("div");
        aviso.id = ID_TOAST_FALLBACK;
        aviso.setAttribute("role", "status");
        aviso.setAttribute("aria-live", "polite");
        aviso.setAttribute("aria-atomic", "true");
        aviso.style.position = "fixed";
        aviso.style.top = "1rem";
        aviso.style.right = "1rem";
        aviso.style.zIndex = "9999";
        aviso.style.maxWidth = "min(24rem, calc(100vw - 2rem))";
        aviso.style.padding = "0.75rem 1rem";
        aviso.style.borderRadius = "0.5rem";
        aviso.style.backgroundColor = "#2f241f";
        aviso.style.color = "#fff";
        aviso.style.boxShadow = "0 0.5rem 1.5rem rgb(0 0 0 / 20%)";
        aviso.style.pointerEvents = "none";
        document.body.appendChild(aviso);
    }

    aviso.textContent = mensaje;
    clearTimeout(temporizadorToastFallback);

    const duracion = Number.isFinite(opciones.timer) && opciones.timer > 0
        ? opciones.timer
        : DURACION_TOAST_PREDETERMINADA;

    temporizadorToastFallback = window.setTimeout(() => {
        aviso.remove();
        temporizadorToastFallback = undefined;
    }, duracion);
}

export function toast(mensaje, opciones = {}) {
    if (!window.Swal?.fire) {
        mostrarToastFallback(mensaje, opciones);
        return undefined;
    }

    return ejecutarAlerta(
        mensaje,
        construirOpciones(mensaje, {
            toast: true,
            position: "top-end",
            icon: "info",
            showConfirmButton: false,
            timer: 3000,
            timerProgressBar: true
        }, opciones)
    );
}
