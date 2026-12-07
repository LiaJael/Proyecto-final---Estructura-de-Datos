class NodoCola {
    constructor(valor) {
        this.valor = valor;
        this.siguiente = null;
    }
}

export class Cola {
    constructor() {
        this.cabeza = null;
        this.cola = null;
        this.longitud = 0;
    }

    encolar(valor) {
        const nuevoNodo = new NodoCola(valor);
        if (this.cola) {
            this.cola.siguiente = nuevoNodo;
        } else {
            this.cabeza = nuevoNodo;
        }
        this.cola = nuevoNodo;
        this.longitud += 1;
    }

    desencolar() {
        if (!this.cabeza) return null;

        const valor = this.cabeza.valor;
        this.cabeza = this.cabeza.siguiente;
        this.longitud -= 1;
        if (!this.cabeza) this.cola = null;
        return valor;
    }

    descolar() {
        return this.desencolar();
    }

    quitarPrimero() {
        return this.desencolar();
    }

    frente() {
        return this.cabeza?.valor ?? null;
    }

    primero() {
        return this.frente();
    }

    estaVacia() {
        return this.cabeza === null;
    }

    get tamano() {
        return this.longitud;
    }

    recorrer() {
        const elementos = [];
        let actual = this.cabeza;
        while (actual) {
            elementos.push(actual.valor);
            actual = actual.siguiente;
        }
        return elementos;
    }

    imprimir() {
        console.log(this.recorrer().join(", "));
    }

    eliminar(id, obtenerId = (valor) => valor?.id) {
        let anterior = null;
        let actual = this.cabeza;

        while (actual) {
            if (String(obtenerId(actual.valor)) === String(id)) {
                if (anterior) anterior.siguiente = actual.siguiente;
                else this.cabeza = actual.siguiente;
                if (this.cola === actual) this.cola = anterior;
                this.longitud -= 1;
                return actual.valor;
            }
            anterior = actual;
            actual = actual.siguiente;
        }
        return null;
    }

    vaciar() {
        this.cabeza = null;
        this.cola = null;
        this.longitud = 0;
    }
}
