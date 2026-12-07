import { obtenerLibros } from "../services/libroService.js";
import { supabase } from "../config/supabaseClient.js";

const panel = document.querySelector(".recommendation-panel");

function portadaUrl(ruta) {
    if (!ruta) return "";
    if (/^https?:\/\//i.test(ruta)) return ruta;
    return supabase.storage.from("book-covers").getPublicUrl(ruta).data.publicUrl;
}

function crearTarjeta(libro) {
    const tarjeta = document.createElement("article");
    tarjeta.className = "book-card recommendation-card";
    const enlace = document.createElement("a");
    enlace.className = "book-card-cover";
    enlace.href = `detalle-libro.html?id=${encodeURIComponent(libro.id)}`;
    const url = portadaUrl(libro.portada);
    if (url) {
        const imagen = document.createElement("img");
        imagen.src = url;
        imagen.alt = `Portada de ${libro.titulo}`;
        imagen.loading = "lazy";
        enlace.appendChild(imagen);
    } else {
        const marcador = document.createElement("span");
        marcador.className = "book-cover-placeholder";
        marcador.innerHTML = '<i class="fa-solid fa-book-open" aria-hidden="true"></i>';
        enlace.appendChild(marcador);
    }

    const informacion = document.createElement("div");
    informacion.className = "book-card-info";
    const genero = document.createElement("span");
    genero.className = "book-category";
    genero.textContent = libro.nombreGenero.toLocaleUpperCase("es");
    const titulo = document.createElement("h3");
    const enlaceTitulo = document.createElement("a");
    enlaceTitulo.href = enlace.href;
    enlaceTitulo.textContent = libro.titulo;
    titulo.appendChild(enlaceTitulo);
    const autor = document.createElement("p");
    autor.textContent = libro.autor;
    const acciones = document.createElement("div");
    acciones.className = "book-card-actions";
    const consultar = document.createElement("a");
    consultar.href = enlace.href;
    consultar.className = "btn-secondary";
    consultar.textContent = "Consultar libro";
    acciones.appendChild(consultar);
    informacion.append(genero, titulo, autor, acciones);
    tarjeta.append(enlace, informacion);
    return tarjeta;
}

async function consultarResenasPublicas() {
    const resenas = [];
    const tamanoPagina = 500;
    for (let desde = 0; ; desde += tamanoPagina) {
        const { data, error } = await supabase
            .from("book_reviews")
            .select("id, user_id, book_id, rating, created_at")
            .order("created_at", { ascending: false })
            .order("id", { ascending: true })
            .range(desde, desde + tamanoPagina - 1);
        if (error) throw error;
        resenas.push(...data);
        if (data.length < tamanoPagina) return resenas;
    }
}

async function consultarIdsUsuario(tabla, campo, campoPropietario, userId) {
    const registros = [];
    const tamanoPagina = 500;
    for (let desde = 0; ; desde += tamanoPagina) {
        const { data, error } = await supabase
            .from(tabla)
            .select(campo)
            .eq(campoPropietario, userId)
            .order(campo, { ascending: true })
            .range(desde, desde + tamanoPagina - 1);
        if (error) throw error;
        registros.push(...data);
        if (data.length < tamanoPagina) return registros;
    }
}

async function cargarDatosUsuario(userId) {
    const [respuestaPerfil, respuestaIntereses, respuestaSeguimientos,
        respuestaHistorial, respuestaFavoritos, respuestaCola, resenas] = await Promise.all([
        supabase.from("profiles").select("favorite_authors").eq("id", userId).maybeSingle(),
        supabase.from("user_interests").select("category_id").eq("user_id", userId),
        consultarIdsUsuario("follows", "followed_id", "follower_id", userId),
        consultarIdsUsuario("reading_history", "book_id", "user_id", userId),
        consultarIdsUsuario("favorites", "book_id", "user_id", userId),
        consultarIdsUsuario("reading_queue", "book_id", "user_id", userId),
        consultarResenasPublicas()
    ]);

    for (const respuesta of [respuestaPerfil, respuestaIntereses]) {
        if (respuesta.error) throw respuesta.error;
    }

    const idsIntereses = respuestaIntereses.data.map((interes) => interes.category_id);
    let nombresIntereses = [];
    if (idsIntereses.length > 0) {
        const { data, error } = await supabase
            .from("categories")
            .select("id, name")
            .in("id", idsIntereses);
        if (error) throw error;
        nombresIntereses = data.map((categoria) => categoria.name.toLocaleLowerCase("es"));
    }

    return {
        autores: (respuestaPerfil.data?.favorite_authors || [])
            .map((autor) => autor.toLocaleLowerCase("es")),
        intereses: new Set(nombresIntereses),
        seguidos: new Set(respuestaSeguimientos.map((fila) => fila.followed_id)),
        excluidos: new Set([
            ...respuestaHistorial.map((fila) => String(fila.book_id)),
            ...respuestaFavoritos.map((fila) => String(fila.book_id)),
            ...respuestaCola.map((fila) => String(fila.book_id)),
            ...resenas
                .filter((resena) => resena.user_id === userId)
                .map((resena) => String(resena.book_id))
        ]),
        resenas
    };
}

function crearPuntajesComunidad(preferencias, userId) {
    const puntuaciones = new Map();
    const lectoresSimilares = new Set();
    const resenasPropiasPositivas = preferencias.resenas.filter((resena) =>
        resena.user_id === userId && resena.rating >= 4
    );
    const propiosPorLibro = new Set(
        preferencias.resenas
            .filter((resena) => resena.user_id === userId)
            .map((resena) => String(resena.book_id))
    );
    const otrosLectoresPorLibro = new Map();

    preferencias.resenas.forEach((resena) => {
        if (!otrosLectoresPorLibro.has(String(resena.book_id))) {
            otrosLectoresPorLibro.set(String(resena.book_id), []);
        }
        otrosLectoresPorLibro.get(String(resena.book_id)).push(resena);
    });

    resenasPropiasPositivas.forEach((propia) => {
        for (const resena of otrosLectoresPorLibro.get(String(propia.book_id)) || []) {
            if (resena.user_id !== propia.user_id && resena.rating >= 4) {
                lectoresSimilares.add(resena.user_id);
            }
        }
    });

    preferencias.resenas.forEach((resena) => {
        if (resena.rating < 4) return;
        let puntos = 0;
        if (preferencias.seguidos.has(resena.user_id)) puntos += 3;
        else if (lectoresSimilares.has(resena.user_id)) puntos += 1.5;
        if (puntos > 0) {
            const id = String(resena.book_id);
            puntuaciones.set(id, (puntuaciones.get(id) || 0) + puntos);
        }
    });
    return { puntuaciones, propiosPorLibro };
}

function calcularPuntaje(libro, preferencias, puntosComunidad, estadisticasResenas) {
    let puntaje = puntosComunidad.get(String(libro.id)) || 0;
    const categorias = (libro.categorias || []).map((categoria) =>
        categoria.name.toLocaleLowerCase("es")
    );
    if (categorias.some((nombre) => preferencias.intereses.has(nombre))) puntaje += 4;

    const autor = (libro.autor || "").toLocaleLowerCase("es");
    if (preferencias.autores.some((preferido) => autor.includes(preferido))) puntaje += 3;

    const estadistica = estadisticasResenas.get(String(libro.id));
    if (estadistica) {
        puntaje += (estadistica.promedio - 3) * 0.8 +
            Math.min(estadistica.cantidad, 10) * 0.1;
    }

    const diasDesdePublicacion = Math.max(
        0,
        (Date.now() - new Date(libro.fechaCreacion || 0).getTime()) / 86400000
    );
    puntaje += 1 / (1 + diasDesdePublicacion / 90);
    return puntaje;
}

async function iniciarRecomendaciones() {
    if (!panel) return;
    const grid = document.getElementById("recomendacionesLibros");
    const texto = document.getElementById("textoRecomendaciones");
    if (!grid || !texto) return;

    try {
        const { data: usuarioData, error: errorUsuario } = await supabase.auth.getUser();
        if (errorUsuario) throw errorUsuario;
        if (!usuarioData.user) throw new Error("Debes iniciar sesión para recibir recomendaciones.");

        const [libros, preferencias] = await Promise.all([
            obtenerLibros(),
            cargarDatosUsuario(usuarioData.user.id)
        ]);
        const { puntuaciones: puntosComunidad, propiosPorLibro } =
            crearPuntajesComunidad(preferencias, usuarioData.user.id);
        const estadisticasResenas = new Map();
        preferencias.resenas.forEach((resena) => {
            const id = String(resena.book_id);
            const estadistica = estadisticasResenas.get(id) || { cantidad: 0, suma: 0 };
            estadistica.cantidad += 1;
            estadistica.suma += resena.rating;
            estadisticasResenas.set(id, estadistica);
        });
        estadisticasResenas.forEach((estadistica) => {
            estadistica.promedio = estadistica.suma / estadistica.cantidad;
        });

        const candidatas = libros
            .filter((libro) => !preferencias.excluidos.has(String(libro.id)))
            .map((libro) => ({
                libro,
                puntaje: calcularPuntaje(libro, preferencias, puntosComunidad, estadisticasResenas),
                yaResenadoPorUsuario: propiosPorLibro.has(String(libro.id))
            }))
            .filter((item) => !item.yaResenadoPorUsuario)
            .sort((a, b) => b.puntaje - a.puntaje || a.libro.titulo.localeCompare(b.libro.titulo, "es"))
            .slice(0, 3)
            .map((item) => item.libro);

        grid.replaceChildren();
        candidatas.forEach((libro) => grid.appendChild(crearTarjeta(libro)));
        if (!candidatas.length) {
            const vacio = document.createElement("p");
            vacio.className = "recommendation-empty";
            vacio.textContent = libros.length
                ? "Ya exploraste las lecturas disponibles. Vuelve cuando haya nuevos libros."
                : "Todavía no hay libros disponibles para recomendar.";
            grid.appendChild(vacio);
        }

        const tienePreferencias = preferencias.intereses.size > 0 || preferencias.autores.length > 0;
        texto.textContent = tienePreferencias
            ? "Priorizamos tus géneros y autores favoritos, junto con valoraciones públicas, lectores que sigues y novedades."
            : "Priorizamos libros bien valorados, lecturas recientes y recomendaciones de lectores que sigues. Guarda intereses en tu perfil para personalizarlas.";
    } catch (error) {
        console.error("No se pudieron cargar las recomendaciones:", error);
        texto.textContent = `No fue posible cargar las recomendaciones: ${error.message}`;
        grid.replaceChildren();
    }
}

iniciarRecomendaciones();
