# Arquitectura

El taller vive en `src/features/geocrochet/` y se carga bajo demanda en `/#/geocrochet`. Comparte la cabecera, la navegación y las variables de color y tipografía de Fontex. Sigue el tema activo y funciona con o sin cuenta. Los proyectos y el avance de la academia se guardan en este navegador. Usa la exportación JSON para llevar los proyectos a otro dispositivo.

| Módulo | Responsabilidad |
| --- | --- |
| `src/features/geocrochet/core/geometry.ts` | Semillas, generación, entidades canónicas, validación topológica, transformaciones, métricas |
| `src/features/geocrochet/core/unfolding.ts` | Proyección de caras, grafo dual, solapamientos, desarrollos y plantillas analíticas |
| `src/features/geocrochet/core/crochet.ts` | Densidad, discretización, compilación, verificación de consumos, viabilidad, ensamblaje y diagramas |
| `src/features/geocrochet/workers/net.ts` | Búsqueda combinatoria fuera del hilo principal. Un cálculo nuevo cancela el trabajador anterior y la interfaz asocia cada resultado con su solicitud |
| `src/features/geocrochet/workspace.ts` | Configuración serializable y selección de cara y arista compartidas por Zustand |
| `src/features/geocrochet/rendering/` | Visor React Three Fiber, plegado, materiales y SVG interactivo |
| `src/features/geocrochet/features/` | Academia, PDF, plantillas a escala, serialización, GLB e IndexedDB |
| `e2e/geocrochet.spec.ts` | Pruebas de usuario con Chromium y Playwright |

Las unidades del núcleo son centímetros y grados. El grafo topológico se deriva de los índices de los vértices y conserva identificadores deterministas para caras y aristas. La malla describe la geometría. La configuración de fibra y color se guarda por separado para poder cambiar la apariencia sin recalcular la topología. Para un cuerpo curvo, el perfil analítico gobierna las medidas y el tejido, mientras una malla teselada produce el visor.

La interfaz obtiene una malla desde los parámetros y la secuencia de operadores. Las propiedades y el patrón se derivan de esa malla. El SVG y el visor reciben los mismos identificadores, y el ensamblaje enlaza todas las apariciones de una arista. El JSON versionado guarda los parámetros para reconstruir el estado e incluye resultados calculados como referencia. IndexedDB guarda únicamente la configuración. El prototipo funciona sin servicio de aplicación ni base de datos remota.

Para sumar una figura, registra el nombre, categoría e identificador en el catálogo y crea una semilla o parametrización con anillos y caras planas compatibles. Ejecuta la validación de malla y añade pruebas de topología, escala y patrón. Con la estrategia por caras, los exportadores y el visor pueden consumir la figura sin un componente nuevo. Los perfiles curvos nuevos necesitan su propia fórmula, muestreo y plan de vueltas.
