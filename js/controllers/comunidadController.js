import { supabase } from "../config/supabaseClient.js";

const contenedor = document.getElementById("listaLectores");
const filtro = document.getElementById("filtroLectores");
const busqueda = document.getElementById("buscarLector");

if (contenedor && window.GrafoComunidad) {
    let usuarios = [];
    let usuarioActualId = null;
    const grafo = new window.GrafoComunidad();

    function mostrarError(mensaje) {
        if (window.Swal?.fire) {
            window.Swal.fire({ icon: "error", title: "No se pudo actualizar la comunidad", text: mensaje });
        } else {
            window.alert(`No se pudo actualizar la comunidad: ${mensaje}`);
        }
    }

    function obtenerUrlAvatar(ruta) {
        if (!ruta) return "";
        if (/^https?:\/\//i.test(ruta)) return ruta;
        return supabase.storage.from("avatars").getPublicUrl(ruta).data.publicUrl;
    }

    function crearTarjeta(usuario) {
        const tarjeta = document.createElement("article");
        tarjeta.className = "reader-card";
        tarjeta.dataset.readerId = usuario.id;
        tarjeta.dataset.readerName = usuario.display_name.toLocaleLowerCase("es");
        tarjeta.dataset.createdAt = usuario.created_at || "";

        const contenedorAvatar = document.createElement("div");
        contenedorAvatar.className = "reader-avatar";
        const urlAvatar = obtenerUrlAvatar(usuario.avatar_path);
        if (urlAvatar) {
            const imagen = document.createElement("img");
            imagen.src = urlAvatar;
            imagen.alt = `Fotografía de ${usuario.display_name}`;
            imagen.loading = "lazy";
            contenedorAvatar.appendChild(imagen);
        } else {
            const icono = document.createElement("i");
            icono.className = "fa-regular fa-user";
            icono.setAttribute("aria-hidden", "true");
            contenedorAvatar.appendChild(icono);
        }

        const nombre = document.createElement("h3");
        nombre.textContent = usuario.display_name;
        const biografia = document.createElement("p");
        biografia.textContent = usuario.bio || "Este lector todavía no ha agregado una biografía.";
        const boton = document.createElement("button");
        boton.type = "button";
        boton.className = "btn-secondary follow-button";
        boton.dataset.readerId = usuario.id;
        actualizarBoton(boton, grafo.obtenerVecinos(usuarioActualId).includes(usuario.id));
        tarjeta.append(contenedorAvatar, nombre, biografia, boton);
        return tarjeta;
    }

    function actualizarBoton(boton, siguiendo) {
        boton.classList.toggle("following", siguiendo);
        boton.innerHTML = siguiendo
            ? '<i class="fa-solid fa-user-check" aria-hidden="true"></i> Siguiendo'
            : '<i class="fa-solid fa-user-plus" aria-hidden="true"></i> Seguir lector';
        boton.setAttribute("aria-pressed", String(siguiendo));
    }

    function renderizarUsuarios(lista = usuarios) {
        contenedor.replaceChildren();
        if (lista.length === 0) {
            const vacio = document.createElement("p");
            vacio.className = "empty-message";
            vacio.textContent = "No hay otros lectores para mostrar todavía.";
            contenedor.appendChild(vacio);
            return;
        }
        lista.forEach((usuario) => contenedor.appendChild(crearTarjeta(usuario)));
    }

    function filtrarUsuarios() {
        const termino = (busqueda?.value || "").trim().toLocaleLowerCase("es");
        let resultado = usuarios.filter((usuario) =>
            usuario.display_name.toLocaleLowerCase("es").includes(termino)
        );
        if (filtro?.value === "recientes") {
            resultado = [...resultado].sort((a, b) =>
                new Date(b.created_at || 0) - new Date(a.created_at || 0)
            );
        }
        renderizarUsuarios(resultado);
    }

    async function consultarPerfiles() {
        const perfiles = [];
        const tamanoPagina = 500;
        for (let desde = 0; ; desde += tamanoPagina) {
            const { data, error } = await supabase
                .from("profiles")
                .select("id, display_name, bio, avatar_path, created_at")
                .order("created_at", { ascending: false })
                .order("id", { ascending: true })
                .range(desde, desde + tamanoPagina - 1);
            if (error) throw error;
            perfiles.push(...data);
            if (data.length < tamanoPagina) return perfiles;
        }
    }

    async function consultarAristas() {
        const aristas = [];
        const tamanoPagina = 500;
        for (let desde = 0; ; desde += tamanoPagina) {
            const { data, error } = await supabase
                .from("follows")
                .select("follower_id, followed_id")
                .order("follower_id", { ascending: true })
                .order("followed_id", { ascending: true })
                .range(desde, desde + tamanoPagina - 1);
            if (error) throw error;
            aristas.push(...data);
            if (data.length < tamanoPagina) return aristas;
        }
    }

    async function cargarComunidad() {
        const { data: sesion, error: errorSesion } = await supabase.auth.getUser();
        if (errorSesion) throw errorSesion;
        if (!sesion.user) throw new Error("Debes iniciar sesión para consultar la comunidad.");
        usuarioActualId = sesion.user.id;

        const [perfiles, aristas] = await Promise.all([
            consultarPerfiles(),
            consultarAristas()
        ]);

        grafo.agregarVertice(usuarioActualId);
        perfiles.forEach((perfil) => grafo.agregarVertice(perfil.id));
        aristas.forEach(({ follower_id, followed_id }) => {
            grafo.agregarArista(follower_id, followed_id);
        });

        usuarios = perfiles
            .filter((perfil) => perfil.id !== usuarioActualId)
            .map((perfil) => ({
                ...perfil,
                display_name: perfil.display_name || "Lector"
            }));
        renderizarUsuarios();
    }

    contenedor.addEventListener("click", async (evento) => {
        const boton = evento.target.closest(".follow-button");
        if (!boton) return;
        const seguidoId = boton.dataset.readerId;
        if (!seguidoId || seguidoId === usuarioActualId) return;
        const siguiendo = grafo.obtenerVecinos(usuarioActualId).includes(seguidoId);
        boton.disabled = true;

        try {
            if (siguiendo) {
                const { data, error } = await supabase
                    .from("follows")
                    .delete()
                    .eq("follower_id", usuarioActualId)
                    .eq("followed_id", seguidoId)
                    .select("followed_id")
                    .maybeSingle();
                if (error) throw error;
                if (!data) throw new Error("La relación de seguimiento ya no existe.");
                grafo.eliminarArista(usuarioActualId, seguidoId);
            } else {
                const { error } = await supabase
                    .from("follows")
                    .insert({ follower_id: usuarioActualId, followed_id: seguidoId });
                if (error) throw error;
                grafo.agregarArista(usuarioActualId, seguidoId);
            }
            actualizarBoton(boton, !siguiendo);
        } catch (error) {
            console.error("No se pudo guardar el seguimiento:", error);
            mostrarError(error.message);
        } finally {
            boton.disabled = false;
        }
    });

    busqueda?.addEventListener("input", filtrarUsuarios);
    filtro?.addEventListener("change", filtrarUsuarios);

    const filtroIntereses = filtro?.querySelector('option[value="intereses"]');
    if (filtroIntereses) {
        filtroIntereses.disabled = true;
        filtroIntereses.textContent = "Intereses similares (no disponibles)";
        filtroIntereses.title = "Los intereses de otros lectores son privados según las políticas actuales.";
    }

    cargarComunidad()
        .then(() => {
            window.comunidad = {
                grafo,
                seguir: async (id) => {
                    if (!grafo.obtenerVecinos(usuarioActualId).includes(String(id))) {
                        const { error } = await supabase.from("follows").insert({
                            follower_id: usuarioActualId,
                            followed_id: String(id)
                        });
                        if (error) throw error;
                        grafo.agregarArista(usuarioActualId, String(id));
                        filtrarUsuarios();
                    }
                },
                dejarDeSeguir: async (id) => {
                    const { error } = await supabase
                        .from("follows")
                        .delete()
                        .eq("follower_id", usuarioActualId)
                        .eq("followed_id", String(id));
                    if (error) throw error;
                    grafo.eliminarArista(usuarioActualId, String(id));
                    filtrarUsuarios();
                },
                obtenerSeguidos: () => grafo.obtenerVecinos(usuarioActualId),
                recorridoBFS: () => grafo.recorridoBFS(usuarioActualId)
            };
        })
        .catch((error) => {
            console.error("No se pudo cargar la comunidad:", error);
            contenedor.textContent = "No fue posible cargar los lectores. Comprueba tu conexión e inténtalo nuevamente.";
            mostrarError(error.message);
        });
}
