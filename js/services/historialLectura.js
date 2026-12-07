import { supabase } from "../config/supabaseClient.js";

const pilaHistorial = new window.PilaHistorial();
const contenedor = document.getElementById("listaLeidos");

function obtenerLecturas() {
    return pilaHistorial.recorrer();
}

function crearTarjeta(libro) {
    const tarjeta = document.createElement("article");
    tarjeta.className = "reading-history-item";
    const imagen = document.createElement("img");
    imagen.src = libro.portada || "../assets/img/libro-default.png";
    imagen.alt = `Portada de ${libro.titulo || "libro"}`;
    imagen.loading = "lazy";
    const informacion = document.createElement("div");
    const titulo = document.createElement("h3");
    titulo.textContent = libro.titulo || "Título no disponible";
    const autor = document.createElement("p");
    autor.textContent = libro.autor || "Autor desconocido";
    const fecha = document.createElement("small");
    fecha.textContent = libro.fechaLectura
        ? `Leído el ${new Date(libro.fechaLectura).toLocaleDateString("es-HN")}`
        : "Fecha no disponible";
    const acciones = document.createElement("div");
    acciones.className = "reading-history-actions";
    const consultar = document.createElement("a");
    consultar.className = "btn-secondary";
    consultar.href = `detalle-libro.html?id=${encodeURIComponent(libro.id)}`;
    consultar.textContent = "Consultar libro";
    acciones.appendChild(consultar);
    informacion.append(titulo, autor, fecha, acciones);
    tarjeta.append(imagen, informacion);
    return tarjeta;
}

function mostrarHistorial() {
    if (!contenedor) return;
    const libros = obtenerLecturas();
    contenedor.replaceChildren();
    if (libros.length === 0) {
        const vacio = document.createElement("div");
        vacio.className = "empty-state";
        vacio.innerHTML = "<i class=\"fa-solid fa-book-open\"></i><h3>Todavía no hay lecturas completadas</h3><p>Cuando termines un libro, podrás encontrarlo aquí.</p>";
        contenedor.appendChild(vacio);
        return;
    }
    libros.forEach((libro) => contenedor.appendChild(crearTarjeta(libro)));
}

async function consultarHistorialCompleto(userId) {
    const registros = [];
    const tamanoPagina = 500;
    for (let desde = 0; ; desde += tamanoPagina) {
        const { data, error } = await supabase
            .from("reading_history")
            .select("id, book_id, read_at")
            .eq("user_id", userId)
            .order("read_at", { ascending: false })
            .order("id", { ascending: true })
            .range(desde, desde + tamanoPagina - 1);
        if (error) throw error;
        registros.push(...data);
        if (data.length < tamanoPagina) return registros;
    }
}

async function cargarHistorial() {
    const { data: usuarioData, error: errorUsuario } = await supabase.auth.getUser();
    if (errorUsuario) throw errorUsuario;
    if (!usuarioData.user) throw new Error("Debes iniciar sesión para consultar tu historial.");

    const registros = await consultarHistorialCompleto(usuarioData.user.id);

    const ids = registros.map((registro) => registro.book_id);
    let librosPorId = new Map();
    if (ids.length > 0) {
        for (let desde = 0; desde < ids.length; desde += 100) {
            const loteIds = ids.slice(desde, desde + 100);
            const { data: libros, error: errorLibros } = await supabase
                .from("books")
                .select("id, title, author, cover_path")
                .in("id", loteIds);
            if (errorLibros) throw errorLibros;
            libros.forEach((libro) => librosPorId.set(String(libro.id), libro));
        }
    }

    const lecturas = registros.flatMap((registro) => {
        const libro = librosPorId.get(String(registro.book_id));
        if (!libro) return [];
        const portada = libro.cover_path
            ? (/^https?:\/\//i.test(libro.cover_path)
                ? libro.cover_path
                : supabase.storage.from("book-covers").getPublicUrl(libro.cover_path).data.publicUrl)
            : null;
        return [{
            id: libro.id,
            titulo: libro.title,
            autor: libro.author,
            portada,
            fechaLectura: registro.read_at
        }];
    });

    pilaHistorial.vaciar();
    [...lecturas].reverse().forEach((lectura) => pilaHistorial.push(lectura));
    mostrarHistorial();
    return obtenerLecturas();
}

function mostrarError(error) {
    console.error("No se pudo cargar el historial de lectura:", error);
    if (contenedor) {
        contenedor.textContent = "No fue posible cargar el historial. Inténtalo nuevamente.";
    }
}

window.historialLectura = {
    cargarHistorial,
    obtenerLecturas,
    obtenerUltimaLectura: () => pilaHistorial.peek(),
    historialVacio: () => pilaHistorial.isEmpty()
};

window.addEventListener("historial-lectura-actualizado", () => {
    cargarHistorial().catch(mostrarError);
});

cargarHistorial().catch(mostrarError);
