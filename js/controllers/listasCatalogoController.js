import { listasUsuario } from "../services/listasUsuarioLocal.js";

const catalogo = document.getElementById("catalogoLibros");
if (catalogo) {
  function datosTarjeta(tarjeta) {
    const enlace = tarjeta.querySelector('a[href*="detalle-libro.html"]');
    const url = enlace?.getAttribute("href") || "";
    const id = new URL(url, window.location.href).searchParams.get("id");
    if (!id) return null;
    return {
      id,
      titulo: tarjeta.querySelector(".book-card-info h3")?.textContent?.trim(),
      autor: tarjeta.querySelector(".book-card-info > p")?.textContent?.trim(),
      genero: tarjeta.querySelector(".book-category")?.textContent?.trim(),
      portada: tarjeta.querySelector(".book-card-cover img")?.src || "",
      enlace: url
    };
  }

  function prepararTarjeta(tarjeta) {
    if (tarjeta.dataset.listasPreparada === "true") return;
    const libro = datosTarjeta(tarjeta);
    if (!libro) return;
    const acciones = tarjeta.querySelector(".book-card-actions");
    if (!acciones) return;

    const crearBoton = (tipo, texto, icono) => {
      const boton = document.createElement("button");
      boton.type = "button";
      boton.className = "lista-toggle";
      boton.dataset.tipoLista = tipo;
      boton.dataset.libroId = libro.id;
      boton.innerHTML = `<i class="${icono}" aria-hidden="true"></i><span>${texto}</span>`;
      actualizarBoton(boton, tipo, libro.id);
      return boton;
    };

    acciones.append(
      crearBoton("favoritos", "Favorito", "fa-regular fa-heart"),
      crearBoton("pendientes", "Leer después", "fa-regular fa-bookmark")
    );
    tarjeta.dataset.listasPreparada = "true";
  }

  function actualizarBoton(boton, tipo, id) {
    const activo = listasUsuario.contiene(tipo, id);
    boton.classList.toggle("activo", activo);
    const icono = boton.querySelector("i");
    if (icono) icono.className = tipo === "favoritos"
      ? `${activo ? "fa-solid" : "fa-regular"} fa-heart`
      : `${activo ? "fa-solid" : "fa-regular"} fa-bookmark`;
    boton.querySelector("span").textContent = tipo === "favoritos"
      ? (activo ? "En favoritos" : "Favorito")
      : (activo ? "En pendientes" : "Leer después");
    boton.setAttribute("aria-pressed", String(activo));
  }

  function prepararTodas() {
    catalogo.querySelectorAll(".book-card").forEach(prepararTarjeta);
  }

  catalogo.addEventListener("click", (evento) => {
    const boton = evento.target.closest("button[data-tipo-lista]");
    if (!boton) return;
    const tarjeta = boton.closest(".book-card");
    const libro = tarjeta && datosTarjeta(tarjeta);
    if (!libro) return;
    const tipo = boton.dataset.tipoLista;
    const agregado = listasUsuario.alternar(tipo, libro);
    actualizarBoton(boton, tipo, libro.id);
    document.dispatchEvent(new CustomEvent("listas-usuario-actualizadas"));
    const mensaje = tipo === "favoritos"
      ? (agregado ? "Añadido a favoritos" : "Quitado de favoritos")
      : (agregado ? "Añadido a tu lista de lectura" : "Quitado de pendientes");
    mostrarAviso(mensaje);
  });

  let avisoTimer;
  function mostrarAviso(mensaje) {
    let aviso = document.getElementById("avisoListas");
    if (!aviso) {
      aviso = document.createElement("div");
      aviso.id = "avisoListas";
      aviso.className = "lista-toast";
      document.body.appendChild(aviso);
    }
    aviso.textContent = mensaje;
    aviso.classList.add("visible");
    clearTimeout(avisoTimer);
    avisoTimer = setTimeout(() => aviso.classList.remove("visible"), 2200);
  }

  prepararTodas();
  new MutationObserver(prepararTodas).observe(catalogo, { childList: true, subtree: true });
}
