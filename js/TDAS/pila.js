class nodo {
    constructor(dato) {
        this.dato = dato;
        this.next = null;
    }
}
 

class Pila {
    constructor() {
        this.topnodo = null;
    }
 

    push(value) {
        const nodonuevo = new nodo(value);
        if (this.topnodo) {
            nodonuevo.next = this.topnodo;
        }
        this.topnodo = nodonuevo;
    }
 

    pop() {
        if (this.topnodo) {
            const poppedValue = this.topnodo.dato;
            this.topnodo = this.topnodo.next;
            return poppedValue;
        }
        return null;
    }
 

    top() {
        return this.topnodo ? this.topnodo.dato : null;
    }
 

    estaVacia() {
        return this.topnodo === null;
    }
 

    vaciar() {
        this.topnodo = null;
    }
 

    imprimirpila() {
        let nodoactual = this.topnodo;
        const values = [];
        while (nodoactual) {
            values.push(nodoactual.dato);
            nodoactual = nodoactual.next;
        }
        return values.join(" -> ");
    }
}