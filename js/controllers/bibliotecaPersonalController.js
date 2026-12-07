import { supabase } from "../config/supabaseClient.js";
import { listasUsuario } from "../services/listasUsuarioLocal.js";
import { error as mostrarError, toast } from "../services/alertasService.js";

const contenedorPendientes = document.getElementById("listaPendientes");
const contenedorFavoritos = document.getElementById("listaFavoritos");
const contadorPendientes = document.getElementById("contadorPendientes");
const contadorFavoritos = document.getElementById("contadorFavoritos");

if (contenedorPendientes && contenedorFavoritos) {
    const vacios = {
        pendientes: {
            icono: "fa-regular fa-bookmark",
            titulo: "Tu lista está esperando historias",
            descripcion: "Explora el catálogo y guarda libros para leer después."
        },
        favoritos: {
            icono: "fa-regular fa-heart",
            titulo: "Todavía no tienes favoritos",
            descripcion: "Guarda aquí los libros que quieras conservar entre tus preferidos."
        }
    };

    function crearEstadoVacio(tipo) {
        const datos = vacios[tipo];
        const estado = document.createElement("div");
        estado.className = "empty-state library-empty-state";
        const icono = document.createElement("i");
        icono.className = datos.icono;
        const titulo = document.createElement("h3");
        titulo.textContent = datos.titulo;
        const descripcion = document.createElement("p");
        descripcion.textContent = datos.descripcion;
        const explorar = document.createElement("a");
        explorar.className = "btn-primary";
        explorar.href = "catalogo.html";
        explorar.textContent = "Explorar catálogo";
        estado.append(icono, titulo, descripcion, explorar);
        return estado;
    }

    function crearTarjeta(libro, tipo) {
        const articulo = document.createElement("article");
        articulo.className = "book-card personal-library-card";

        const enlacePortada = document.createElement("a");
        enlacePortada.className = "book-card-cover";
        enlacePortada.href = libro.enlace;
        enlacePortada.setAttribute("aria-label", `Consultar ${libro.titulo}`);

        if (libro.portada) {
            const imagen = document.createElement("img");
            imagen.src = libro.portada;
            imagen.alt = `Portada de ${libro.titulo}`;
            imagen.loading = "lazy";
            enlacePortada.appendChild(imagen);
        } else {
            const marcador = document.createElement("span");
            marcador.className = "book-cover-placeholder";
            marcador.innerHTML = '<i class="fa-solid fa-book-open" aria-hidden="true"></i>';
            enlacePortada.appendChild(marcador);
        }

        const informacion = document.createElement("div");
        informacion.className = "book-card-info";

        const categoria = document.createElement("span");
        categoria.className = "book-category";
        categoria.textContent = (libro.genero || "Sin género").toLocaleUpperCase("es");

        const titulo = document.createElement("h3");
        const enlaceTitulo = document.createElement("a");
        enlaceTitulo.href = libro.enlace;
        enlaceTitulo.textContent = libro.titulo;
        titulo.appendChild(enlaceTitulo);

        const autor = document.createElement("p");
        autor.textContent = libro.autor || "Autor desconocido";

        const acciones = document.createElement("div");
        acciones.className = "book-card-actions personal-library-actions";

        const leer = document.createElement("button");
        leer.type = "button";
        leer.className = "btn-primary";
        leer.dataset.leerId = libro.id;
        leer.textContent = libro.tipoRecurso === "none" ? "Ver libro" : "Leer libro";
        leer.setAttribute("aria-label", `${leer.textContent}: ${libro.titulo}`);

        const detalles = document.createElement("a");
        detalles.className = "btn-secondary";
        detalles.href = libro.enlace;
        detalles.textContent = "Detalles";

        const quitar = document.createElement("button");
        quitar.type = "button";
        quitar.className = "btn-text personal-library-remove";
        quitar.dataset.quitarId = libro.id;
        quitar.dataset.tipoLista = tipo;
        quitar.innerHTML = '<i class="fa-regular fa-trash-can" aria-hidden="true"></i><span>Quitar</span>';
        quitar.setAttribute("aria-label", `Quitar ${libro.titulo} de ${tipo}`);

        acciones.append(leer, detalles, quitar);
        informacion.append(categoria, titulo, autor, acciones);
        articulo.append(enlacePortada, informacion);
        return articulo;
    }

    function renderizarLista(contenedor, libros, tipo) {
        contenedor.replaceChildren();
        if (libros.length === 0) {
            contenedor.appendChild(crearEstadoVacio(tipo));
            return;
        }
        libros.forEach((libro) => contenedor.appendChild(crearTarjeta(libro, tipo)));
    }

    function renderizar() {
        const listas = listasUsuario.obtener();
        renderizarLista(contenedorPendientes, listas.pendientes, "pendientes");
        renderizarLista(contenedorFavoritos, listas.favoritos, "favoritos");
        if (contadorPendientes) {
            contadorPendientes.textContent = `${listas.pendientes.length} ${listas.pendientes.length === 1 ? "libro" : "libros"}`;
        }
        if (contadorFavoritos) {
            contadorFavoritos.textContent = `${listas.favoritos.length} ${listas.favoritos.length === 1 ? "libro" : "libros"}`;
        }
    }

    async function abrirLectura(libro) {
        if (libro.tipoRecurso === "external" && libro.urlRecurso) {
            let url;
            try {
                url = new URL(libro.urlRecurso);
            } catch {
                throw new Error("El enlace de lectura guardado no es válido.");
            }
            if (!['http:', 'https:'].includes(url.protocol)) {
                throw new Error("El enlace de lectura debe comenzar con HTTP o HTTPS.");
            }
            const ventana = window.open(url.href, "_blank");
            if (ventana) {
                ventana.opener = null;
            } else {
                window.location.assign(url.href);
            }
            return;
        }

        if (libro.tipoRecurso === "pdf" && libro.rutaRecurso) {
            // Abrir la pestaña durante el clic evita que el navegador bloquee el PDF
            // mientras se solicita a Supabase el enlace temporal autenticado.
            const pestana = window.open("about:blank", "_blank");
            if (!pestana) {
                window.location.assign(libro.enlace);
                return;
            }
            pestana.opener = null;
            pestana.document.title = "Preparando lectura…";
            pestana.document.body.innerHTML = "<main style=\"font-family:Raleway,sans-serif;padding:2rem;color:#1F1B12\">Preparando tu libro…</main>";
            const { data, error } = await supabase.storage
                .from("book-pdfs")
                .createSignedUrl(libro.rutaRecurso, 1800);
            if (error || !data?.signedUrl) {
                pestana.close();
                throw new Error(`No se pudo abrir el PDF: ${error?.message || "Supabase no devolvió un enlace de lectura."}`);
            }
            pestana.location.replace(data.signedUrl);
            return;
        }

        window.location.assign(libro.enlace);
    }

    document.addEventListener("click", async (evento) => {
        const botonLeer = evento.target.closest("[data-leer-id]");
        if (botonLeer) {
            const contenedor = botonLeer.closest(".book-grid");
            const tarjeta = botonLeer.closest(".personal-library-card");
            const tipo = contenedor?.id === "listaPendientes" ? "pendientes" : "favoritos";
            const libro = listasUsuario.obtener()[tipo].find(
                (elemento) => String(elemento.id) === String(botonLeer.dataset.leerId)
            );
            if (!libro) return;
            const textoOriginal = botonLeer.textContent;
            botonLeer.disabled = true;
            botonLeer.textContent = "Abriendo…";
            try {
                await abrirLectura(libro);
            } catch (error) {
                console.error("No se pudo abrir el recurso de lectura:", error);
                mostrarError(error.message);
            } finally {
                if (tarjeta?.isConnected) {
                    botonLeer.disabled = false;
                    botonLeer.textContent = textoOriginal;
                }
            }
            return;
        }

        const botonQuitar = evento.target.closest("[data-quitar-id]");
        if (!botonQuitar) return;
        botonQuitar.disabled = true;
        try {
            await listasUsuario.eliminar(
                botonQuitar.dataset.tipoLista,
                botonQuitar.dataset.quitarId
            );
            renderizar();
            toast("El libro se quitó de tu lista.", { icon: "success" });
            document.dispatchEvent(new CustomEvent("listas-usuario-actualizadas"));
        } catch (error) {
            console.error("No se pudo quitar el libro de la biblioteca:", error);
            mostrarError(error.message);
            botonQuitar.disabled = false;
        }
    });

    async function iniciarBiblioteca() {
        try {
            await listasUsuario.inicializar();
            renderizar();
        } catch (error) {
            console.error("No se pudo cargar la biblioteca personal:", error);
            contenedorPendientes.textContent = "No fue posible cargar tus libros pendientes.";
            contenedorFavoritos.textContent = "No fue posible cargar tus favoritos.";
            mostrarError(error.message);
        }
    }

    const pestañasBiblioteca = document.querySelectorAll(".library-tabs a[href^=\"#\"]");
    pestañasBiblioteca.forEach((pestaña) => {
        pestaña.addEventListener("click", () => {
            pestañasBiblioteca.forEach((otra) => otra.classList.toggle("active", otra === pestaña));
        });
    });

    window.addEventListener("listas-usuario-actualizadas", renderizar);
    window.addEventListener("lectura-completada", async () => {
        try {
            await listasUsuario.recargar();
            renderizar();
        } catch (error) {
            console.error("No se pudo actualizar la biblioteca después de completar una lectura:", error);
        }
    });

    iniciarBiblioteca();
}
