import { listasUsuario } from "../services/listasUsuarioLocal.js";

const contenedor = document.getElementById("misListasContenido");
if (contenedor) {
  const botones = document.querySelectorAll("[data-ver-lista]");
  let listaActual = "favoritos";

  function crearTarjeta(libro, tipo) {
    const articulo = document.createElement("article");
    articulo.className = "book-card lista-book-card";
    const portada = document.createElement("a");
    portada.className = "book-card-cover";
    portada.href = libro.enlace;
    if (libro.portada) {
      const img = document.createElement("img");
      img.src = libro.portada;
      img.alt = `Portada de ${libro.titulo}`;
      img.loading = "lazy";
      portada.appendChild(img);
    } else {
      portada.innerHTML = '<span class="book-cover-placeholder"><i class="fa-solid fa-book-open"></i></span>';
    }
    const info = document.createElement("div");
    info.className = "book-card-info";
    const genero = document.createElement("span");
    genero.className = "book-category";
    genero.textContent = libro.genero;
    const titulo = document.createElement("h3");
    const linkTitulo = document.createElement("a");
    linkTitulo.href = libro.enlace;
    linkTitulo.textContent = libro.titulo;
    titulo.appendChild(linkTitulo);
    const autor = document.createElement("p");
    autor.textContent = libro.autor;
    const acciones = document.createElement("div");
    acciones.className = "book-card-actions";
    const consultar = document.createElement("a");
    consultar.href = libro.enlace;
    consultar.className = "btn-secondary";
    consultar.textContent = "Consultar libro";
    const quitar = document.createElement("button");
    quitar.type = "button";
    quitar.className = "lista-toggle quitar-lista";
    quitar.dataset.quitarId = libro.id;
    quitar.textContent = "Quitar";
    acciones.append(consultar, quitar);
    info.append(genero, titulo, autor, acciones);
    articulo.append(portada, info);
    return articulo;
  }

  function renderizar() {
    const datos = listasUsuario.obtener();
    const libros = datos[listaActual];
    contenedor.replaceChildren();
    botones.forEach((boton) => {
      const activo = boton.dataset.verLista === listaActual;
      boton.classList.toggle("activo", activo);
      boton.setAttribute("aria-pressed", String(activo));
    });
    if (!libros.length) {
      const vacio = document.createElement("div");
      vacio.className = "empty-state lista-vacia";
      vacio.innerHTML = `<i class="fa-solid ${listaActual === "favoritos" ? "fa-heart" : "fa-bookmark"}"></i><h3>${listaActual === "favoritos" ? "Aún no tienes favoritos" : "Tu lista está vacía"}</h3><p>${listaActual === "favoritos" ? "Guarda aquí los libros que más te interesen." : "Añade libros que quieras leer más adelante."}</p><a class="btn-primary" href="catalogo.html">Explorar catálogo</a>`;
      contenedor.appendChild(vacio);
      return;
    }
    const grid = document.createElement("div");
    grid.className = "book-grid";
    libros.forEach((libro) => grid.appendChild(crearTarjeta(libro, listaActual)));
    contenedor.appendChild(grid);
  }

  botones.forEach((boton) => boton.addEventListener("click", () => {
    listaActual = boton.dataset.verLista;
    renderizar();
  }));

  contenedor.addEventListener("click", (evento) => {
    const boton = evento.target.closest("[data-quitar-id]");
    if (!boton) return;
    listasUsuario.eliminar(listaActual, boton.dataset.quitarId);
    renderizar();
  });

  renderizar();
}
