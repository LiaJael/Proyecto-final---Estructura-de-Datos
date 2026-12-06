class PilaHistorial extends Pila {
    constructor() {
        super();
    }

    peek() {
        return this.top();
    }

    isEmpty() {
        return this.estaVacia();
    }

    recorrer() {
        const elementos = [];
        let actual = this.topnodo;

        while (actual !== null) {
            elementos.push(actual.dato);
            actual = actual.next;
        }

        return elementos;
    }
}

window.PilaHistorial = PilaHistorial;
