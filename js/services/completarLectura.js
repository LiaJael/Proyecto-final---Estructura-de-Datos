import { supabase } from "../config/supabaseClient.js";
import { listasUsuario } from "./listasUsuarioLocal.js";

// Punto de activación: cambiar a true solo después de revisar y aplicar la migración FIFO.
export const COMPLETAR_LECTURA_HABILITADO = false;
let sincronizacionPendiente = null;

export async function sincronizarLectura(idLibro) {
    try {
        await listasUsuario.recargar();
        await window.historialLectura.cargarHistorial();
        sincronizacionPendiente = null;
        window.dispatchEvent(new CustomEvent("lectura-completada"));
        return { synchronized: true, bookId: idLibro };
    } catch (error) {
        sincronizacionPendiente = idLibro;
        console.error("La lectura se completó, pero falló la sincronización local:", error);
        return { synchronized: false, bookId: idLibro, syncError: error };
    }
}

export async function reintentarSincronizacionLectura() {
    if (!sincronizacionPendiente) return { synchronized: true, bookId: null };
    return sincronizarLectura(sincronizacionPendiente);
}

export async function completarLectura(idLibro) {
    await listasUsuario.inicializar();
    const primeroPendiente = listasUsuario.obtener().pendientes[0];
    if (String(primeroPendiente?.id) !== String(idLibro)) {
        throw new Error("Debes completar primero el libro que encabeza tu lista de pendientes.");
    }

    const { error } = await supabase.rpc("complete_reading", { p_book_id: idLibro });
    if (error) {
        const remoto = new Error("No se pudo completar la lectura en Supabase.", { cause: error });
        remoto.fase = "remota";
        remoto.remoteSucceeded = false;
        throw remoto;
    }

    // Los TDA se reconstruyen únicamente después de confirmar el éxito remoto.
    const sincronizacion = await sincronizarLectura(idLibro);
    return {
        remoteSucceeded: true,
        synchronized: sincronizacion.synchronized,
        syncError: sincronizacion.syncError || null,
        bookId: idLibro
    };
}
