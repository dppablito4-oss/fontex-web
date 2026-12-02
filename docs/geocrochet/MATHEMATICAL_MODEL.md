# Modelo matemático

El núcleo usa centímetros y grados en sus interfaces públicas. El eje vertical es Y. Una malla canónica guarda posiciones, índices de vértices, caras planas con contorno orientado hacia el exterior, normales unitarias, centroides de contornos, áreas, ángulos, materiales y aristas con sus dos caras incidentes. Los identificadores V1, F1 y E1 se obtienen de forma determinista. Los cambios topológicos pueden redefinir los identificadores. El renderizador consume la malla a través de un adaptador.

## Parámetros y generadores

- Para los sólidos regulares y derivados del catálogo, la medida principal es la longitud de la arista resultante. Las fórmulas de truncamiento regular toman la arista original como unidad y luego escalan el sólido.
- Para prismas, pirámides, antiprismas y bipirámides, la medida principal es el lado del polígono regular de base. Su radio es `s/(2 sen(π/n))`. La altura es independiente. En el prisma rectangular se puede controlar también la profundidad en el núcleo.
- La medida principal de una superficie de revolución es su diámetro mayor. La esfera lo usa como única dimensión y los demás cuerpos utilizan además la altura. El tronco de cono admite un cociente entre radios en el núcleo.
- El icosaedro surge de permutaciones cíclicas de `(0, ±1, ±φ)`, donde `φ = (1 + √5)/2`. Las ternas de vértices adyacentes definen sus triángulos. La dualidad polar produce el dodecaedro.

Las familias requieren entre 3 y 24 lados para acotar la generación y la búsqueda de desarrollos interactiva.

## Validación topológica

Para cada cara se comprueba planitud, convexidad estricta, ausencia de índices repetidos y orientación exterior. Se comprueba que todos los vértices estén en el semiespacio interior definido por cada cara. Cada arista pertenece a dos caras que la recorren en sentidos opuestos. El grafo dual debe ser conexo y se comprueba `V − A + C = 2`. Las operaciones que no superen estas pruebas devuelven un error para conservar el estado anterior.

La tolerancia de las comprobaciones de malla es proporcional a la dimensión mayor. Los casos casi degenerados se rechazan antes de generar una red o un patrón.

## Propiedades

Para una cara con vértices ordenados `p_i` y su promedio `c`, se calcula el vector de área con `Σ((p_i − c) × (p_{i+1} − c))/2`. Su norma es el área. El perímetro es la suma de longitudes de sus aristas. Los ángulos de cara provienen del producto escalar de los vectores desde cada vértice a sus dos vecinos. El ángulo diedro interior es `180° − arccos(n_a · n_b)` con las normales exteriores unitarias.

Se triangula cada cara convexa en abanico. Tras expresar sus vértices en un sistema con origen interior, el triángulo `a, b, c` aporta el volumen firmado `a · (b × c)/6`. El centroide volumétrico se obtiene promediando el centroide de cada tetraedro con su volumen. La suma de determinantes obtiene el volumen geométrico ideal. Las dimensiones máximas en X, Y y Z corresponden a la caja envolvente alineada con los ejes. En coordenadas rotadas pueden cambiar aunque el área y el volumen se conserven.

Cuando existe una esfera tangente a todas las caras, su centro y su radio satisfacen `n_i · centro + radio = n_i · p_i`. Para la esfera circunscrita, las distancias del centro a todos los vértices deben ser iguales. El núcleo resuelve ambos sistemas lineales sobredeterminados y descarta soluciones inconsistentes.

Las simetrías se cuentan proponiendo todas las imágenes posibles de un par de vértices contiguos de una cara y validando la transformación ortogonal resultante sobre el conjunto de vértices. El conteo incluye simetrías directas e inversas. Se omite para mallas con más de 120 vértices y para cuerpos de revolución. Estos cuerpos tienen simetría rotacional continua alrededor del eje y la esfera alrededor de cualquier eje por el centro.

| Platónico | V | A | C | Área, arista `s` | Volumen, arista `s` |
| --- | ---: | ---: | ---: | --- | --- |
| Tetraedro | 4 | 6 | 4 | √3·s² | s³/(6√2) |
| Cubo | 8 | 12 | 6 | 6s² | s³ |
| Octaedro | 6 | 12 | 8 | 2√3·s² | √2·s³/3 |
| Dodecaedro | 20 | 30 | 12 | 3√(25 + 10√5)·s² | (15 + 7√5)s³/4 |
| Icosaedro | 12 | 30 | 20 | 5√3·s² | 5(3 + √5)s³/12 |

Para el cubo de 10 cm, se obtienen `6 × (10 cm)² = 600 cm²`, `(10 cm)³ = 1000 cm³` y `8 − 12 + 6 = 2`.

La esfera usa `4πr²` y `4πr³/3`. Con radios inferior y superior `R, r` y altura `h`, las fórmulas unificadas para cono, cilindro y tronco de cono son `π(R² + r² + (R + r)√(h² + (R − r)²))` para el área total y `πh(R² + Rr + r²)/3` para el volumen. La malla renderizada discretiza estas superficies. Sus caras y aristas describen la teselación. Tejer y rellenar altera los contornos y el volumen del objeto físico.

## Operadores

- Escalado uniforme, traslación, rotación alrededor de Y y reflexión en el plano YZ local conservan las incidencias.
- La extrusión genera un prisma a partir de la cara elegida y un desplazamiento positivo en la dirección de la normal.
- La revolución construye anillos a partir de una polilínea meridiana convexa. Desde un sólido existente, calcula la envolvente radial superior de los vértices respecto de su eje Y y la usa como perfil.
- La dualidad polar `d` asocia una cara a un vértice en la dirección de la normal, a una distancia inversa a la del plano. Las incidencias se invierten y se conserva un radio envolvente del mismo tamaño.
- La rectificación `a` sustituye cada arista por su punto medio y conecta puntos según las incidencias originales. El truncamiento `t` usa dos puntos por arista a distancias fraccionarias de cada extremo. Las nuevas tapas se validan como caras planas.
- La ampliación de caras `e` desplaza cada cara a lo largo de su normal, conecta los bordes con cuadriláteros y cubre los vértices originales con tapas. Algunos poliedros producen tapas no coplanares y el motor rechaza ese resultado. El operador es una construcción métrica inspirada en la expansión de Conway.
- La subdivisión agrega un vértice en el promedio de cada contorno y triangula su cara. Las separaciones entre triángulos coplanarios se contabilizan como nuevas aristas.

## Desarrollos

El grafo dual conecta las caras por aristas en común. La raíz se proyecta en una base ortonormal propia. Una cara nueva se proyecta sobre la arista compartida ya colocada, respetando la correspondencia uno a uno de sus extremos. Como las dos caras recorren la arista en sentidos opuestos, quedan en semiplanos opuestos. Cada proyección conserva distancias; la lista de bisagras representa un árbol generador cuando se alcanzan todas las caras.

Se rechazan intersecciones de interior con el teorema de los ejes separadores para polígonos convexos, con un filtro previo por cajas envolventes. Los contactos en fronteras están permitidos. La búsqueda prueba ordenaciones deterministas de raíces y aristas con retroceso y presupuesto acotado. Una variante modifica ese orden. Si la búsqueda agota el presupuesto, el sistema dispone las caras independientes a escala.

El cilindro se desarrolla como rectángulo de ancho `2πR` por altura `h` y dos discos. En el cono, la generatriz `g` es el radio del sector y su ángulo es `2πR/g`. En el tronco, el ancho radial del sector anular es la generatriz y los radios son proporcionales a los radios mayor y menor. Las plantillas expresan estas longitudes en centímetros y discretizan los arcos en segmentos. La esfera carece de desarrollo plano isométrico. Su construcción textil usa rondas.
