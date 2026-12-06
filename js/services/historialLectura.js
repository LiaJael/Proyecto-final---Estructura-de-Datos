// Historial de lectura respaldado por el TDA Pila del ingeniero.
// La persistencia se hace en el navegador para no modificar el esquema de Supabase.
(() => {
    const CLAVE_STORAGE = "oliva_historial_lectura";
    const pilaHistorial = new window.PilaHistorial();
    const contenedor = document.getElementById("listaLeidos");

    function obtenerLecturas() { return pilaHistorial.recorrer(); }

    function guardarStorage() {
        localStorage.setItem(CLAVE_STORAGE, JSON.stringify(obtenerLecturas()));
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
        informacion.append(titulo, autor, fecha);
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
            vacio.innerHTML = `<i class="fa-solid fa-book-open"></i><h3>Todavía no hay lecturas completadas</h3><p>Cuando termines un libro, podrás encontrarlo aquí.</p>`;
            contenedor.appendChild(vacio);
            return;
        }
        libros.forEach((libro) => contenedor.appendChild(crearTarjeta(libro)));
    }

    function cargarHistorial(registros = []) {
        pilaHistorial.vaciar();
        [...registros].reverse().forEach((registro) => pilaHistorial.push(registro));
        mostrarHistorial();
    }

    function agregarLectura(libro) {
        if (!libro || !libro.id) throw new Error("Se necesita un libro válido para agregarlo al historial.");
        if (obtenerLecturas().some((item) => String(item.id) === String(libro.id))) return;
        pilaHistorial.push({
            id: libro.id,
            titulo: libro.titulo,
            autor: libro.autor,
            portada: libro.portada || null,
            fechaLectura: new Date().toISOString()
        });
        guardarStorage();
        mostrarHistorial();
    }

    function obtenerUltimaLectura() { return pilaHistorial.peek(); }
    function historialVacio() { return pilaHistorial.isEmpty(); }

    function iniciar() {
        try {
            const registros = JSON.parse(localStorage.getItem(CLAVE_STORAGE) || "[]");
            cargarHistorial(Array.isArray(registros) ? registros : []);
        } catch (error) {
            console.error("No se pudo recuperar el historial:", error);
            cargarHistorial([]);
        }
    }

    window.historialLectura = {
        cargarHistorial, agregarLectura, obtenerUltimaLectura,
        obtenerLecturas, historialVacio
    };
    iniciar();
})();
