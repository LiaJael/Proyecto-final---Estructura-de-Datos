// ==========================================
// HISTORIAL DE LECTURA - OLIVA & PERGAMINO
// Utiliza el TDA Pila
// ==========================================

const pilaHistorial = new Pila();


// Cargar los registros del historial en la pila
function cargarHistorial(registros) {

    pilaHistorial.vaciar();

    registros.forEach(registro => {
        pilaHistorial.push(registro);
    });

    mostrarHistorial();
}


// Agregar un libro al historial
function agregarLectura(registro) {

    pilaHistorial.push(registro);

    mostrarHistorial();
}


// Consultar el último libro agregado
function obtenerUltimaLectura() {

    return pilaHistorial.top();
}


// Obtener todos los libros de la pila
function obtenerLecturas() {

    const libros = [];
    let actual = pilaHistorial.topnodo;

    while (actual !== null) {

        libros.push(actual.dato);

        actual = actual.next;
    }

    return libros;
}


// Mostrar el historial en la interfaz
function mostrarHistorial() {

    const contenedor = document.getElementById("listaLeidos");

    if (!contenedor) return;

    const libros = obtenerLecturas();

    contenedor.innerHTML = "";

    if (libros.length === 0) {

        contenedor.innerHTML = `
            <div class="empty-state">
                <i class="fa-solid fa-book-open"></i>
                <h3>Todavía no hay lecturas completadas</h3>
                <p>Cuando termines un libro, podrás encontrarlo aquí.</p>
            </div>
        `;

        return;
    }

    libros.forEach(libro => {

        const tarjeta = document.createElement("article");

        const imagen = document.createElement("img");
        imagen.src = libro.portada || "../assets/img/libro-default.png";
        imagen.alt = `Portada de ${libro.titulo || "libro"}`;

        const informacion = document.createElement("div");

        const titulo = document.createElement("h3");
        titulo.textContent = libro.titulo || "Título no disponible";

        const autor = document.createElement("p");
        autor.textContent = libro.autor || "Autor desconocido";

        const fecha = document.createElement("p");
        fecha.textContent = libro.fechaLectura
            ? `Fecha de lectura: ${libro.fechaLectura}`
            : "";

        informacion.append(titulo, autor, fecha);
        tarjeta.append(imagen, informacion);

        contenedor.appendChild(tarjeta);
    });
}


// Consultar si el historial está vacío
function historialVacio() {

    return pilaHistorial.estaVacia();
}


// Exponer las funciones para utilizarlas desde otros archivos
window.historialLectura = {
    cargarHistorial,
    agregarLectura,
    obtenerUltimaLectura,
    obtenerLecturas,
    historialVacio
};