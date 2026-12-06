class GrafoComunidad extends Grafo {
    agregarVertice(vertice) {
        this.añadirVertice(String(vertice));
    }

    agregarArista(origen, destino) {
        const desde = String(origen);
        const hacia = String(destino);
        this.añadirVertice(desde);
        this.añadirVertice(hacia);
        this.vertices[desde][hacia] = 1;
    }

    eliminarArista(origen, destino) {
        const desde = String(origen);
        const hacia = String(destino);
        if (this.vertices[desde]) {
            delete this.vertices[desde][hacia];
        }
    }

    obtenerVecinos(vertice) {
        const clave = String(vertice);
        return this.vertices[clave] ? Object.keys(this.vertices[clave]) : [];
    }

    recorridoBFS(inicio) {
        const origen = String(inicio);
        if (!this.vertices[origen]) return [];

        const visitados = new Set([origen]);
        const cola = [origen];
        const recorrido = [];

        while (cola.length > 0) {
            const actual = cola.shift();
            recorrido.push(actual);

            for (const vecino of this.obtenerVecinos(actual)) {
                if (!visitados.has(vecino)) {
                    visitados.add(vecino);
                    cola.push(vecino);
                }
            }
        }

        return recorrido;
    }
}

window.GrafoComunidad = GrafoComunidad;
