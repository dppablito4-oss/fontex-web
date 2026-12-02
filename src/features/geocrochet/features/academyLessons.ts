export type Diagram = 'materials' | 'grip' | 'knot' | 'chain' | 'stitch' | 'slip' | 'half' | 'double' | 'turn' | 'count' | 'increase' | 'decrease' | 'round' | 'ring' | 'triangle' | 'square' | 'pentagon' | 'hexagon' | 'join' | 'seam' | 'fill' | 'close' | 'finish' | 'tetra' | 'cube' | 'octa' | 'prism' | 'cylinder' | 'sphere'

export interface Lesson {
  title: string
  goal: string
  materials: string
  steps: [string, string, string]
  error: string
  exercise: string
  diagram: Diagram
  solid?: string
}

export interface Level {
  name: string
  summary: string
  lessons: Lesson[]
}

export const academyLevels: Level[] = [
  {
    name: 'Fundamentos',
    summary: 'Prepara tus materiales y teje tu primera cadeneta.',
    lessons: [
      {
        title: 'Materiales necesarios', diagram: 'materials',
        goal: 'Elige materiales con los que puedas distinguir los puntos y medir una muestra.',
        materials: 'Hilo claro y liso, ganchillo compatible, tijeras, regla, aguja lanera y marcadores.',
        steps: ['Lee la etiqueta del hilo y busca el tamaño de ganchillo sugerido.', 'Prueba ese ganchillo con el hilo. Para un sólido relleno, elige un tejido firme que puedas atravesar sin esfuerzo.', 'Reserva una regla y un marcador. Mide la muestra relajada y cuenta los puntos lejos de los bordes.'],
        error: 'El hilo peludo u oscuro dificulta reconocer la V superior de cada punto.',
        exercise: 'Reúne los utensilios y anota hilo, grosor y tamaño del ganchillo.',
      },
      {
        title: 'Sujetar el ganchillo', diagram: 'grip',
        goal: 'Encuentra un agarre que permita girar el gancho sin tensar la muñeca.',
        materials: 'Ganchillo e hilo de práctica.',
        steps: ['Sujeta el ganchillo como un lápiz o un cuchillo, sobre la parte plana.', 'Acompaña el movimiento con los dedos y orienta la cabeza del gancho hacia el hilo.', 'Al pasar por una lazada, gira la cabeza hacia abajo para evitar enganchar fibras.'],
        error: 'Apretar demasiado el mango reduce la movilidad y dificulta pasar las lazadas.',
        exercise: 'Practica diez giros pequeños con cada agarre y elige el más cómodo.',
      },
      {
        title: 'Sujetar el hilo', diagram: 'grip',
        goal: 'Regula el paso del hilo con la mano que sostiene la labor.',
        materials: 'Hilo liso y ganchillo.',
        steps: ['Pasa el hilo que viene del ovillo por encima del índice de la otra mano.', 'Sujeta la labor con pulgar y dedo medio, cerca del punto de entrada.', 'Deja deslizar el hilo entre los dedos y acerca la labor si la lazada queda demasiado grande.'],
        error: 'Tirar del hilo tras cada movimiento produce eslabones de tamaños dispares.',
        exercise: 'Teje cinco cadenetas, relaja la mano y teje cinco más buscando un ancho constante.',
      },
      {
        title: 'Nudo corredizo inicial', diagram: 'knot',
        goal: 'Coloca en el ganchillo una lazada ajustable.',
        materials: 'Hilo liso y ganchillo.',
        steps: ['Cruza el hilo del ovillo sobre la cola para formar un bucle.', 'Introduce el ganchillo en el bucle y extrae una lazada del hilo del ovillo.', 'Tira de la cola para cerrar el nudo y ajusta el bucle al cuerpo del ganchillo.'],
        error: 'Un nudo fijo no permite ajustar la lazada al cuerpo del ganchillo.',
        exercise: 'Haz tres nudos. En cada uno, verifica que la lazada corra antes de tejer.',
      },
      {
        title: 'Cadeneta', diagram: 'chain',
        goal: 'Forma una cadena de eslabones que sirva de base al tejido.',
        materials: 'Ganchillo e hilo con un nudo corredizo.',
        steps: ['Sostén el nudo con dos dedos y toma el hilo del ovillo con el gancho.', 'Pasa el hilo a través de la lazada que estaba en el ganchillo.', 'Repite. Cuenta cada V de la cadena desde el nudo y deja fuera la lazada activa.'],
        error: 'Una cadeneta muy apretada impide introducir el gancho en la primera fila.',
        exercise: 'Teje y cuenta 12 cadenetas del mismo tamaño.',
      },
      {
        title: 'Reconocer los puntos', diagram: 'count',
        goal: 'Distingue la V superior, sus dos hebras y el poste de un punto.',
        materials: 'Muestra de punto bajo y dos marcadores.',
        steps: ['Mira el canto superior de la fila para ver la sucesión de V.', 'Marca la primera V útil e identifica la hebra delantera y la trasera.', 'Sigue el poste hasta la fila de abajo y marca la última V útil.'],
        error: 'La lazada que permanece en el ganchillo aún no forma un punto completo.',
        exercise: 'Cuenta las V entre ambos marcadores y repite el conteo en sentido inverso.',
      },
    ],
  },
  {
    name: 'Puntos básicos',
    summary: 'Domina los puntos, el giro y el conteo de cada fila.',
    lessons: [
      {
        title: 'Punto bajo', diagram: 'stitch',
        goal: 'Teje el punto bajo que utiliza el generador de patrones.',
        materials: 'Una cadeneta de 11 eslabones, ganchillo y marcador.',
        steps: ['Inserta el gancho en el segundo eslabón desde el ganchillo.', 'Toma hilo y sácalo por el eslabón. Quedan dos lazadas en el gancho.', 'Toma hilo otra vez y pásalo por ambas lazadas. Repite en cada eslabón restante.'],
        error: 'Si comienzas en el primer eslabón, la fila pierde la altura de arranque.',
        exercise: 'Teje 10 puntos bajos. Marca el primero y verifica 10 V al final.',
      },
      {
        title: 'Punto deslizado', diagram: 'slip',
        goal: 'Une o desplaza el ganchillo con un punto de poca altura.',
        materials: 'Ganchillo y una hilera de punto bajo.',
        steps: ['Introduce el gancho bajo ambas hebras de la siguiente V.', 'Toma hilo y sácalo por el punto base.', 'Pasa esa lazada directamente por la lazada que ya estaba en el gancho.'],
        error: 'Apretar el punto deslizado puede contraer el borde.',
        exercise: 'Teje cuatro puntos deslizados y compara su altura con el punto bajo.',
      },
      {
        title: 'Punto medio alto', diagram: 'half',
        goal: 'Teje un punto intermedio entre el punto bajo y el punto alto.',
        materials: 'Ganchillo, cadeneta y marcador.',
        steps: ['Haz una lazada antes de insertar el ganchillo en el punto base.', 'Toma hilo y extrae otra lazada. Quedan tres lazadas en el ganchillo.', 'Toma hilo y pásalo por las tres lazadas en un solo movimiento.'],
        error: 'Cerrar solo dos lazadas cambia la estructura prevista del punto.',
        exercise: 'Teje cinco puntos medios altos y compara su altura con cinco puntos bajos.',
      },
      {
        title: 'Punto alto', diagram: 'double',
        goal: 'Forma un punto alto cerrando dos lazadas por vez.',
        materials: 'Ganchillo e hilo con varios puntos base.',
        steps: ['Haz una lazada, inserta el ganchillo, toma hilo y extrae una lazada. Quedan tres.', 'Toma hilo y pásalo por las dos lazadas más cercanas a la cabeza.', 'Toma hilo de nuevo y pásalo por las dos lazadas restantes.'],
        error: 'Cerrar las tres lazadas de una vez produce un punto medio alto.',
        exercise: 'Teje cinco puntos altos manteniendo la misma altura de poste.',
      },
      {
        title: 'Girar la labor', diagram: 'turn',
        goal: 'Cambia de sentido sin añadir puntos útiles a la fila.',
        materials: 'Muestra de 10 puntos bajos y ganchillo.',
        steps: ['Al finalizar la fila, teje una cadeneta de subida para el punto bajo.', 'Gira la labor para mirar la otra cara. Conserva la lazada en el gancho.', 'Teje el primer punto bajo en el último punto útil de la fila anterior.'],
        error: 'En los patrones de punto bajo de Fontex, la cadeneta de giro queda fuera del conteo útil.',
        exercise: 'Teje cinco filas de 10 puntos y verifica que ningún borde se ensanche.',
      },
      {
        title: 'Contar una fila', diagram: 'count',
        goal: 'Comprueba el número de puntos antes de continuar.',
        materials: 'Muestra rectangular y dos marcadores.',
        steps: ['Marca el primer punto útil inmediatamente después de tejerlo.', 'Cuenta una V por punto y coloca un marcador en la última V útil.', 'Si el total difiere del patrón, revisa la fila antes de avanzar.'],
        error: 'Confundir el borde lateral con la última V añade un punto en cada fila.',
        exercise: 'Cuenta 20 puntos en una muestra y coloca un marcador cada cinco.',
      },
    ],
  },
  {
    name: 'Formas planas',
    summary: 'Cambia el contorno del tejido mediante filas y rondas.',
    lessons: [
      {
        title: 'Aumentos', diagram: 'increase',
        goal: 'Añade un punto útil para ensanchar el tejido.',
        materials: 'Hilo, ganchillo y muestra de punto bajo.',
        steps: ['Localiza el punto señalado para el aumento.', 'Teje un punto bajo en ese punto base.', 'Teje un segundo punto bajo en la misma V de base. Un punto de entrada produce dos.'],
        error: 'Si introduces el ganchillo en la V vecina, tejes dos puntos regulares.',
        exercise: 'En una fila de 8 puntos haz un aumento en el cuarto. Comprueba que hay 9 V.',
      },
      {
        title: 'Disminuciones', diagram: 'decrease',
        goal: 'Une dos puntos base para reducir la anchura en un punto.',
        materials: 'Muestra de punto bajo, hilo y ganchillo.',
        steps: ['Inserta el gancho en el primer punto, toma hilo y extrae una lazada.', 'Inserta el gancho en el segundo punto contiguo, toma hilo y extrae otra lazada.', 'Toma hilo y pásalo por las tres lazadas. Dos bases producen una V.'],
        error: 'Saltar por completo uno de los puntos deja un hueco en el tejido.',
        exercise: 'En una fila de 8 puntos haz una disminución en el centro. Cuenta 7 V.',
      },
      {
        title: 'Tejido circular', diagram: 'round',
        goal: 'Teje en espiral y lleva la cuenta de las rondas.',
        materials: 'Ganchillo, hilo y un marcador removible.',
        steps: ['Teje la primera ronda siguiendo el conteo indicado.', 'Marca el primer punto. Continúa directamente en él al empezar la segunda ronda.', 'Sube el marcador al primer punto de cada nueva ronda y verifica el total.'],
        error: 'Añadir un punto deslizado de unión en una espiral altera el conteo.',
        exercise: 'Teje 6 pb en un anillo, 2 pb por punto en la segunda ronda y alterna 1 pb con un aumento en la tercera.',
      },
      {
        title: 'Anillo mágico', diagram: 'ring',
        goal: 'Cierra el centro de una construcción circular.',
        materials: 'Ganchillo e hilo.',
        steps: ['Forma un anillo con el hilo cruzado y conserva una cola accesible.', 'Saca una lazada del hilo activo y teje los puntos indicados alrededor del anillo y la cola.', 'Tira de la cola hasta cerrar el círculo y escóndela cuando asegures el trabajo.'],
        error: 'Si la cola queda fuera de las puntadas del anillo, puede resultar difícil asegurar el centro.',
        exercise: 'Teje seis puntos bajos dentro de un anillo, ciérralo y mide el diámetro.',
      },
      {
        title: 'Triángulos', diagram: 'triangle',
        goal: 'Aproxima lados inclinados mediante una sucesión de filas más estrechas.',
        materials: 'Ganchillo, hilo, regla y patrón de un triángulo.',
        steps: ['Identifica la base, el vértice y el sentido de las filas en el diagrama.', 'Distribuye las disminuciones según el patrón y mide la altura con la labor relajada.', 'Remata al llegar a la última fila. Verifica los tres lados antes de ensamblar.'],
        error: 'Disminuir siempre en el mismo borde cambia la posición del vértice.',
        exercise: 'Compara la pieza con una plantilla triangular dibujada a escala.',
      },
      {
        title: 'Cuadrados', diagram: 'square',
        goal: 'Iguala la anchura y la altura usando densidades independientes.',
        materials: 'Ganchillo, hilo, regla y muestra medida.',
        steps: ['Convierte el ancho deseado a puntos útiles con la densidad horizontal.', 'Convierte la altura a filas con la densidad vertical. Conserva el conteo útil de cada fila.', 'Mide ambos lados con el tejido relajado y comprueba que las esquinas queden identificables.'],
        error: 'Usar el mismo número de puntos y filas puede producir un rectángulo.',
        exercise: 'Con 20 puntos y 22 filas por 10 cm, teje un cuadrado de 10 cm.',
      },
      {
        title: 'Pentágonos', diagram: 'pentagon',
        goal: 'Relaciona cinco vértices con el perfil de filas de un patrón.',
        materials: 'Plantilla pentagonal, hilo, ganchillo, marcadores y regla.',
        steps: ['Marca la base y los dos niveles donde cambia la pendiente del borde.', 'Sigue los aumentos hasta la zona más ancha y luego las disminuciones hacia el vértice.', 'Compara los cinco lados con la plantilla y marca las esquinas para la costura.'],
        error: 'Algunas combinaciones de escala y densidad no permiten formar bien el vértice.',
        exercise: 'Ensaya un pentágono grande y anota en qué fila alcanza la mayor anchura.',
      },
      {
        title: 'Hexágonos', diagram: 'hexagon',
        goal: 'Lee un contorno hexagonal y reconoce sus seis aristas.',
        materials: 'Plantilla hexagonal, ganchillo, hilo y seis marcadores.',
        steps: ['Identifica dos lados horizontales opuestos y la franja más ancha.', 'Aumenta hasta la franja central y disminuye siguiendo el patrón de filas.', 'Marca los seis vértices y mide cada lado después de relajar la pieza.'],
        error: 'Las filas y los puntos tienen alturas distintas. Una misma variación de conteo puede dar otra pendiente.',
        exercise: 'Mide los seis lados y compara sus desviaciones con la plantilla.',
      },
    ],
  },
  {
    name: 'Ensamblaje',
    summary: 'Une, rellena y cierra piezas tridimensionales.',
    lessons: [
      {
        title: 'Unir caras', diagram: 'join',
        goal: 'Empareja aristas del mismo desarrollo plano.',
        materials: 'Dos caras tejidas, marcadores, aguja lanera e hilo.',
        steps: ['Localiza la etiqueta de arista compartida por las dos caras.', 'Alinea primero sus extremos, respetando la orientación que muestra el modelo.', 'Marca el punto medio, comprueba el largo y cose repartiendo la tensión.'],
        error: 'Unir los dos extremos equivocados puede retorcer una cara.',
        exercise: 'Empareja dos cuadrados de práctica por una arista alineando las esquinas.',
      },
      {
        title: 'Costuras', diagram: 'seam',
        goal: 'Distribuye las puntadas de unión a lo largo de una arista.',
        materials: 'Caras con bordes señalados, hilo y aguja lanera.',
        steps: ['Divide los dos bordes en tramos equivalentes con marcadores.', 'Pasa la aguja alternando un borde y otro en cada tramo.', 'Ajusta el hilo de forma gradual y revisa que el borde conserve su longitud.'],
        error: 'Si los dos bordes tienen conteos muy distintos, compensa tras revisar dimensiones y densidad.',
        exercise: 'Cose dos tramos cortos y comprueba que no queden pliegues ni huecos.',
      },
      {
        title: 'Colocar relleno', diagram: 'fill',
        goal: 'Da volumen a la pieza conservando la forma de sus caras.',
        materials: 'Sólido con abertura, fibra de relleno y utensilio romo.',
        steps: ['Deja libre la arista que indica la guía para introducir el relleno.', 'Añade porciones pequeñas y distribúyelas primero hacia los vértices.', 'Ajusta el volumen y compara la silueta con el modelo antes de cerrar.'],
        error: 'Demasiado relleno abomba las caras y separa las puntadas de las costuras.',
        exercise: 'Llena una pieza de práctica y mide una dimensión antes y después.',
      },
      {
        title: 'Cerrar la abertura', diagram: 'close',
        goal: 'Completa la última unión después de rellenar.',
        materials: 'Pieza rellena, hilo y aguja lanera.',
        steps: ['Retira las fibras que sobresalgan y vuelve a alinear los extremos.', 'Cose la abertura por tramos mientras compruebas el contorno.', 'Asegura el cierre con una puntada de retorno y deja cola para esconderla.'],
        error: 'Atrapar relleno al coser deja fibras visibles en la junta.',
        exercise: 'Cierra una abertura corta y pasa el dedo para detectar huecos o bultos.',
      },
      {
        title: 'Rematar y esconder hebras', diagram: 'finish',
        goal: 'Bloquea la última lazada y oculta la cola de hilo.',
        materials: 'Tijeras, aguja lanera y labor terminada.',
        steps: ['Corta el hilo dejando una cola suficiente para el remate.', 'Pasa la cola por la última lazada y tira suavemente para fijarla.', 'Con la aguja, pasa la cola bajo varias hebras, vuelve en otra dirección y recorta.'],
        error: 'Cortar al ras antes de esconder la cola puede aflojar el cierre.',
        exercise: 'Remata una muestra y comprueba que el último punto no se deshaga al estirar suavemente.',
      },
    ],
  },
  {
    name: 'Construcción de sólidos',
    summary: 'Aplica las técnicas al modelo, el patrón y la guía del taller.',
    lessons: [
      {
        title: 'Tetraedro', diagram: 'tetra', solid: 'tetrahedron',
        goal: 'Forma un sólido de cuatro caras triangulares.',
        materials: 'Cuatro triángulos iguales, marcadores, aguja lanera y relleno.',
        steps: ['Abre el tetraedro y compara sus cuatro triángulos con el desarrollo.', 'Cose las tres caras laterales al triángulo de base. Une los lados según sus etiquetas.', 'Deja abierta una arista, distribuye relleno hacia los vértices y cierra.'],
        error: 'Al juntar demasiadas hebras junto a un vértice puede hacerse un bulto.',
        exercise: 'Antes de tejer, localiza seis correspondencias de arista en la guía.',
      },
      {
        title: 'Cubo', diagram: 'cube', solid: 'cube',
        goal: 'Ensambla seis cuadrados y relaciona las costuras con sus doce aristas.',
        materials: 'Seis cuadrados calibrados, hilo, aguja, marcadores y relleno.',
        steps: ['Genera un cubo de 10 cm. Con una densidad de 20 puntos y 22 filas por 10 cm, prepara seis cuadrados de 20 × 22.', 'Une las caras siguiendo las etiquetas. Reparte los 22 extremos de fila frente a los 20 puntos cuando corresponda.', 'Deja una abertura, añade relleno sin abombar las caras y termina la última arista.'],
        error: 'Forzar una costura punto por punto con bordes de conteos distintos deforma la pieza.',
        exercise: 'Verifica 600 cm² de superficie y 1 000 cm³ de volumen en el modelo.',
      },
      {
        title: 'Octaedro', diagram: 'octa', solid: 'octahedron',
        goal: 'Arma dos grupos de cuatro triángulos con una unión ecuatorial.',
        materials: 'Ocho triángulos iguales, hilo, aguja y relleno.',
        steps: ['Localiza las ocho caras triangulares y sus correspondencias.', 'Arma dos grupos de cuatro caras alrededor de los vértices opuestos.', 'Alinea las cuatro aristas del ecuador, rellena por la abertura y cose el tramo final.'],
        error: 'Coser el ecuador con los vértices desplazados retuerce las dos mitades.',
        exercise: 'Marca un vértice y cuenta cuántas caras llegan a él.',
      },
      {
        title: 'Prisma triangular', diagram: 'prism', solid: 'triangular-prism',
        goal: 'Une dos triángulos mediante tres caras rectangulares.',
        materials: 'Dos triángulos, tres rectángulos, hilo y relleno.',
        steps: ['Distingue los lados que corresponden al perímetro de las bases de los que corresponden a la altura.', 'Une los tres rectángulos alrededor de una base. Coloca el segundo triángulo según las etiquetas.', 'Introduce relleno y cierra la abertura que indica la guía.'],
        error: 'Confundir el lado corto del rectángulo con el largo puede desalinear una base.',
        exercise: 'Mide la altura del prisma y explica qué aristas tienen esa longitud.',
      },
      {
        title: 'Cilindro', diagram: 'cylinder', solid: 'cylinder',
        goal: 'Relaciona el perímetro de una ronda con la circunferencia del cilindro.',
        materials: 'Hilo, ganchillo, aguja, marcador de rondas y relleno.',
        steps: ['Comienza con el anillo y sigue los aumentos hasta obtener la base.', 'Mantén el conteo de puntos en la pared para conservar la circunferencia.', 'Sigue la secuencia de cierre, añade relleno antes de las disminuciones finales y remata.'],
        error: 'Mover el marcador tarde puede desplazar la transición de base a pared.',
        exercise: 'Calcula 2πr y compáralo con el perímetro estimado a partir de los puntos de la pared.',
      },
      {
        title: 'Esfera', diagram: 'sphere', solid: 'sphere',
        goal: 'Aumenta hacia el ecuador y reduce la circunferencia hacia el otro polo.',
        materials: 'Ganchillo, hilo, marcador, aguja y relleno.',
        steps: ['Inicia en un polo. Marca el principio de ronda y cuenta al completar cada vuelta.', 'Identifica el máximo conteo cerca del ecuador y sigue las disminuciones del patrón.', 'Antes del cierre, introduce pequeñas porciones de relleno y ajusta la forma.'],
        error: 'Alinear todos los aumentos sobre la misma longitud puede acentuar ángulos visibles.',
        exercise: 'Compara las rondas que están a igual distancia de los polos.',
      },
    ],
  },
]
