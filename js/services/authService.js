import { supabase } from "../config/supabaseClient.js";

// REGISTRAR UN NUEVO USUARIO
export async function registrarUsuario({ nombre, email, password }) {

    const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password: password,
        options: {
            data: {display_name: nombre.trim()},
            emailRedirectTo: `${window.location.origin}/pages/login.html`
        }
    });

    if (error) {
        throw error;
    }

    return data;
}

// INICIAR SESIÓN
export async function iniciarSesion({ email, password }) {
    const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password: password });
    if (error) {
        throw error;
    }

    return data;
}

// CERRAR SESIÓN
export async function cerrarSesion() {
    const { error } = await supabase.auth.signOut();
    if (error) {
        throw error;
    }
}

// OBTENER SESIÓN ACTUAL
export async function obtenerSesionActual() {
    const { data, error } = await supabase.auth.getSession();
    if (error) {
        throw error;
    }

    return data.session;
}
