# Motor de crochet

El compilador en `src/features/geocrochet/core/crochet.ts` recibe una malla canónica en centímetros y una muestra de tejido. Devuelve piezas equivalentes, filas o rondas con operaciones estructuradas, conteos útiles, desviaciones dimensionales, un plan de construcción y un diagnóstico configurable. El diagrama SVG usa los mismos datos que las instrucciones y se puede generar para un intervalo de filas.

## Muestra y unidades

Teje una muestra con el hilo, ganchillo, punto y tensión del proyecto. Déjala reposar en plano y mide la parte central sin distorsionar los bordes. Cuenta puntos y filas completos dentro de las dos longitudes medidas. Si una muestra tiene 18 puntos en 9 cm y 24 filas en 12 cm, ambas densidades son 20 por 10 cm. En general, el número que se introduce se obtiene multiplicando el conteo por diez y dividiéndolo por la medida en centímetros.

`stitchesPer10cm / 10` aproxima la cantidad de puntos por centímetro de ancho. `rowsPer10cm / 10` aproxima las filas por centímetro de altura. Se conservan ambos valores para calcular el modelo. Grosor, tamaño de ganchillo y fibra son parámetros descriptivos de la muestra. El grosor participa además en la evaluación.

## Piezas planas

Se proyecta cada cara en su plano. Una arista larga define el eje de lectura de filas. Dos caras se agrupan comparando las longitudes y los ángulos consecutivos, con rotaciones e inversiones del orden de recorrido. Se generan patrones de cuadrados, rectángulos, triángulos, trapecios y otros polígonos convexos con la misma intersección horizontal. El generador identifica anchos constantes para marcar el caso rectangular.

Para cada fila se intersecta el contorno en el centro de una franja. El ancho en centímetros se multiplica por la densidad horizontal y se redondea al entero más próximo, con mínimo de un punto. La cantidad de filas se obtiene de la altura y la densidad vertical. Se calcula la desviación como medida efectiva menos medida objetivo. Con margen de costura, se suma el doble del margen al ancho de cada fila y a la altura total. Esta aproximación al margen es rectangular y puede desplazar aristas inclinadas.

La primera fila empieza con un nudo corredizo y una base de cadenetas. A los puntos útiles se añade una cadeneta para punto bajo, dos para punto medio alto y tres para punto alto. El patrón aplica esa misma cantidad al girar en las filas siguientes. Cada cadeneta de elevación queda fuera del conteo útil. La nota de arranque indica en qué cadeneta insertar el ganchillo.

Un punto normal consume uno y produce uno. Un aumento consume uno y produce dos. Una disminución consume dos y produce uno. El patrón limita cada transición a los conteos que estas operaciones permiten. Distribuye aumentos o disminuciones entre extremos en filas y los intercala en vueltas. El modelado por ancho puede aproximar caras simétricas. Un contorno con desplazamiento lateral significativo dispara una nota de precisión, pues el algoritmo centra el modelado. Las curvas con varios segmentos por fila y los polígonos cóncavos requieren otra estrategia.

Con 20 pb y 22 filas por 10 cm, una cara cuadrada de 10 cm arranca con 21 cadenetas y 20 puntos bajos. Se repite giro, una cadeneta y 20 puntos bajos durante las 21 filas restantes. La pieza suma 440 puntos útiles y tiene remate separado.

## Espiral y arcos

El motor ofrece patrones continuos de punto bajo para la esfera, el cilindro, el cono y el tronco de cono. Las vueltas se muestrean a pasos de longitud de meridiano, a partir de la densidad vertical. El radio local determina la circunferencia ideal `2πr`, y esta a su vez el conteo de puntos. En la esfera se usa un perfil sinusoidal sobre un meridiano de largo `πR`. En cilindro, cono y tronco de cono se recorren discos radiales y una pared de generatriz recta. Se inicia en el extremo menor, con anillo mágico, y se continúa con marcador.

Las vueltas de borde por hebra trasera marcan la transición entre disco y pared. Las disminuciones se distribuyen antes de fruncir la última vuelta. Se limita el ritmo de cambios para mantener el conteo realizable, aun cuando eso altere el perfil, y se añade información de relleno y remate. El ancho estimado es un diámetro derivado de la mayor circunferencia. La otra medida estimada corresponde a la longitud de recorrido en la superficie.

El API incluye un círculo tejido desde el centro y un sector de hasta 180° aproximado como polígono. Estas funciones reciben radio y densidad y se pueden reutilizar al añadir flujos de aprendizaje. Los patrones curvos todavía requieren muestras físicas y la densidad debe medirse con el punto bajo usado en el patrón.

## Piezas y costuras

El grafo de caras sirve para incorporar una pieza cada vez. Se cosen después las aristas que cierran ciclos, reservando una arista con un conteo amplio para introducir el relleno. Cada costura conserva el identificador de arista de la malla y ambos identificadores de cara. Los apoyos se estiman con las componentes horizontal y vertical de la arista en el tejido. En resultados muy distintos, la guía pide ajustar o comprobar los bordes antes de coser.

Las etiquetas de caras, aristas y patrones se conservan en todas las vistas. La trama del diagrama usa símbolos de crochet dibujados con SVG original. En patrones grandes se usa una vista condensada y se conserva la secuencia completa de operaciones en la tabla.

## Añadir un punto

1. Agrega su abreviatura al tipo `Stitch` y su explicación al diccionario `stitchNames`.
2. Define las cadenetas de elevación según la técnica concreta. Documenta si cuentan como punto útil.
3. Dibuja el símbolo del diagrama y amplía la leyenda.
4. Si el nuevo punto consume o produce una cantidad distinta de un punto, introduce una operación con su regla y amplía el compilador y el validador.
5. Prueba una muestra del punto antes de combinarlo con geometrías nuevas. Añade las instrucciones a la academia y conserva la validación física por configuración.
