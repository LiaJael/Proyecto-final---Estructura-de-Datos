/** Nodo individual de la lista enlazada. */
class Nodo {
    constructor(dato) {
        this.dato = dato;
        this.siguiente = null;
    }
}

/**
 * Lista enlazada simple para mantener los libros cargados en memoria.
 * PostgreSQL continúa siendo la fuente persistente de los datos.
 */
export class ListaEnlazada {
    constructor() {
        this.cabeza = null;
        this.cantidad = 0;
    }

    insertar(dato) {
        const nuevoNodo = new Nodo(dato);

        if (this.cabeza === null) {
            this.cabeza = nuevoNodo;
        } else {
            let actual = this.cabeza;
            while (actual.siguiente !== null) {
                actual = actual.siguiente;
            }
            actual.siguiente = nuevoNodo;
        }

        this.cantidad++;
        return nuevoNodo;
    }

    buscarPorId(id) {
        let actual = this.cabeza;

        while (actual !== null) {
            if (actual.dato.id === id) {
                return actual.dato;
            }
            actual = actual.siguiente;
        }

        return null;
    }

    buscarPorTitulo(titulo) {
        const termino = String(titulo).trim().toLocaleLowerCase("es");
        const encontrados = [];
        let actual = this.cabeza;

        while (actual !== null) {
            if (actual.dato.titulo.toLocaleLowerCase("es").includes(termino)) {
                encontrados.push(actual.dato);
            }
            actual = actual.siguiente;
        }

        return encontrados;
    }

    eliminar(id) {
        if (this.cabeza === null) return false;

        if (this.cabeza.dato.id === id) {
            this.cabeza = this.cabeza.siguiente;
            this.cantidad--;
            return true;
        }

        let actual = this.cabeza;

        while (actual.siguiente !== null) {
            if (actual.siguiente.dato.id === id) {
                actual.siguiente = actual.siguiente.siguiente;
                this.cantidad--;
                return true;
            }
            actual = actual.siguiente;
        }

        return false;
    }

    recorrer() {
        const elementos = [];
        let actual = this.cabeza;

        while (actual !== null) {
            elementos.push(actual.dato);
            actual = actual.siguiente;
        }

        return elementos;
    }

    estaVacia() {
        return this.cabeza === null;
    }

    get longitud() {
        return this.cantidad;
    }
}
