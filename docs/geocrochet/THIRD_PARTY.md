# Investigación y licencias de terceros

Auditoría del 2 de diciembre de 2026. Se clonaron repositorios de código con profundidad 1 en un directorio temporal fuera del proyecto. La revisión de Three.js usó un clon disperso para reducir la transferencia. Las fechas corresponden al último commit observado en las ramas predeterminadas y sirven como señal de actividad. Los SHA de esta tabla identifican lo inspeccionado. Las versiones de las dependencias efectivamente instaladas se fijan en el `package-lock.json` de Fontex.

## Geometría y desarrollos

| Origen | Commit y actividad observada | Licencia | Archivos y utilidad evaluada | Decisión |
|---|---|---|---|---|
| [polyhedronisme](https://github.com/levskaya/polyhedronisme) | `dd5f304adf967564232e60ab8072bc5f381ae600`, 25/10/2026 | MIT | `readme.md`, `src/topo_operators.js`, `src/geo_operators.js`, `src/recipes.js`, `src/polyhedron.js`. Operadores Conway y composición de recetas. | Referencia de nomenclatura y topología. La implementación usa tipos y validaciones propios. Sin archivos reutilizados ni modificaciones de origen. |
| [NetFolderBuilderPro](https://github.com/herma48852/NetFolderBuilderPro) | `1cdde45300136fb333ef9c3d02fbdb951b8a2d1c`, 29/09/2026 | Sin licencia explícita localizada | README, notas de revisión y pruebas. `js/GeometryEngine.js`, `js/LayoutManager.js`, `js/FoldingRenderer.js`. Separación de colocación y renderizado. | Referencia conceptual. Sin archivos reutilizados ni modificaciones de origen. |
| [platonic-solids](https://github.com/evoluteur/platonic-solids) | `48f8152d2e6a3f93c72b362b3b69f1271454c7ce`, 07/11/2026 | MIT | README, `solids.js`, `js/ps.js`, `nets.html`. Catálogo, duales y redes de los cinco platónicos. | Referencia para contrastar topología y comportamiento de la vista. Sin archivos reutilizados ni modificaciones de origen. |
| [PolyNet](https://github.com/davbachman/PolyNet) | `312e1009432c7ae21016c6c7f40dc6b56e557160`, 15/03/2026 | MIT | README, `src/geometry/adjacency.ts`, `src/geometry/unfoldTree.ts`, `src/geometry/modelOps.ts`, `src/geometry/transforms.ts`. Adyacencia, bisagras, árboles candidatos e intersección convexa. El código de despliegue depende de vectores Three.js. | Alternativa permisiva a NetFolderBuilderPro. La implementación mantiene el núcleo independiente del renderizador. Sin archivos reutilizados ni modificaciones de origen. |
| [Antiprism](https://github.com/antiprism/antiprism) | `7805b34d3f8860857fb9ac10a1917d1bf4c7888d`, 27/08/2024 | Permisiva con atribución, MIT y variantes por archivo en `COPYING` | `README`, `src/conway.cc`, `src/conway.1`, `base/dual.cc`. Alternativa para contrastar operadores y dualidad. | Referencia conceptual. Integrar el ejecutable o portar C++ añadiría un coste innecesario. Sin archivos reutilizados ni modificaciones de origen. |
| [d3-polygon](https://github.com/d3/d3-polygon) | `cde6c67cb8e8638b3f77219c4316f38457937d34`, 02/11/2026 | ISC | README y `src/{area,contains,hull}.js`. Alternativa mantenida para operaciones 2D básicas. | Sin dependencia. El núcleo ya necesita sus propias tolerancias y un criterio de intersección de área positiva. Sin archivos reutilizados ni modificaciones de origen. |

## Crochet y simbología

| Origen | Commit y actividad observada | Licencia | Archivos y utilidad evaluada | Decisión |
|---|---|---|---|---|
| [AmiGo](https://github.com/karinsifri/AmiGo) | `38c2e6f9d8e216f24727a86873f61f7a089bac6c`, 12/07/2026 | CC BY-NC-SA 4.0 | README, `src/crochet_graph.py`, `src/instructions/create_instructions.py`, `src/instructions/loop_folding.py`. Malla triangular a grafo de puntos. El README excluye mallas ramificadas. | Referencia conceptual para investigación futura. Las restricciones no comerciales y de compartir igual limitan su incorporación a Fontex. Sin archivos reutilizados ni modificaciones de origen. |
| [crochet-simulator](https://github.com/timhutton/crochet-simulator) | `b6e1ba1341f9258c7581ae1ebf02d5c56ff22c5b`, 13/11/2023 | GPL-3.0, texto del repositorio | README con ejemplos y `index.html`. Predice una forma a partir de la conectividad de un patrón. | Referencia conceptual para renderizar puntos y explorar el problema inverso. Sin archivos reutilizados ni modificaciones de origen. |
| [amigurumi-pattern-generator](https://github.com/Niennis/amigurumi-pattern-generator) | `b33ddd781bb1d70830a029d4cf41974b6bb3a274`, 18/02/2026 | Sin licencia explícita localizada | README, `src/engine/gauge.ts`, `src/engine/pattern-generator.ts`, `src/engine/shapes/`. Calibración, rondas y representación de patrones. | Referencia conceptual. Sin archivos reutilizados ni modificaciones de origen. |
| [Amigurumi-Generator](https://github.com/kaisalepajoe/Amigurumi-Generator) | `43fcb3f3e2856b17fde6d98fc5162bd17337773d`, 01/10/2020 | MIT | README y `generator.py`. Alternativa permisiva para repertorio de conos y tubos. | Referencia conceptual. Su flujo de escritorio y antigüedad reducen su utilidad como dependencia. Sin archivos reutilizados ni modificaciones de origen. |
| [Craft Yarn Council, Crochet Chart Symbols](https://craftyarncouncil.com/standards/crochet-chart-symbols) | Página verificada. Sin commit público aplicable. | Sin licencia abierta localizada para las láminas del sitio | Leyenda documental para cadeneta, punto bajo, deslizado y puntos altos. Los dibujos del prototipo se trazan localmente. | Se consultan convenciones de simbología. Sin imágenes, texto ni archivos copiados. |

## Renderizado y materiales

| Origen | Commit y actividad observada | Licencia | Archivos y utilidad evaluada | Decisión |
|---|---|---|---|---|
| [Three.js](https://github.com/mrdoob/three.js) | `0992325457251e7935a427a0bd38a9773a7cb134`, 02/12/2026 | MIT | `src/core/BufferGeometry.js`, `examples/jsm/controls/OrbitControls.js`, `examples/jsm/exporters/GLTFExporter.js`. Adaptación visual de la malla y API de interacción. | Dependencia npm sin modificaciones al código de origen. |
| [React Three Fiber](https://github.com/pmndrs/react-three-fiber) | `d74622ea8ed717f7212d7e19d65ff3e325508389`, 14/10/2026 | MIT | Documentación y `packages/fiber/`. Ciclo de renderizado de Three.js integrado con React. | API publicada vía npm cuando figura en el manifiesto. Sin archivos copiados ni modificaciones de origen. |
| [Drei](https://github.com/pmndrs/drei) | `bf6f4addf47467d3885de272d94ca5127f6ef68f`, 30/09/2026 | MIT | Documentación y `src/core/OrbitControls.tsx`. Controles de órbita para Fiber. | API publicada vía npm cuando figura en el manifiesto. Sin archivos copiados ni modificaciones de origen. |
| [Poly Haven, sitio](https://github.com/Poly-Haven/polyhaven.com) | `f8edb680ff82bade8b80f5da859ddbe397b4e159`, 30/11/2026 | AGPL-3.0 para el código del sitio | README, licencia y publicación de materiales PBR. | Se revisó la diferencia entre código y recursos. Sin archivos reutilizados ni modificaciones de origen. |
| [Poly Haven, complemento de Blender](https://github.com/Poly-Haven/polyhavenassets) | `014da32f2e3a3ac81782451c802efbdc5a00de93`, 01/12/2026 | GPL-3.0 | README y `operators/`. Importación de materiales al editor Blender. | Sin utilidad como dependencia web. Sin archivos reutilizados ni modificaciones de origen. |
| [Poly Haven, Knitted Fleece](https://polyhaven.com/a/knitted_fleece) | Recurso verificado en la API. Sin commit público aplicable. | [CC0 1.0](https://polyhaven.com/license) | Candidato de material con mapas PBR. La estructura visual de un tejido comercial no representa la secuencia de puntos del patrón. | Referencia visual. Sin archivos descargados al proyecto. |
| [ambientCG, Fabric087](https://ambientcg.com/a/Fabric087) | Recurso verificado en la API. Sin commit público aplicable. | [CC0 1.0](https://docs.ambientcg.com/license/) | Alternativa PBR para material textil. | Referencia visual. Sin archivos descargados al proyecto. |

## Dependencias distribuidas e implementación local

Las dependencias se instalan desde npm según el manifiesto y el lockfile. Se usan sus API publicadas. El repositorio no incorpora clones ni copia archivos fuente de los proyectos investigados. Los algoritmos, diagramas y recursos procedurales del prototipo se escriben en el proyecto. Los archivos de licencia que acompañan a los paquetes se conservan en la instalación. Los commits de auditoría no sustituyen las versiones publicadas fijadas en el lockfile.

| Dependencia de ejecución | Origen y versión instalada | Commit de publicación | Licencia y función |
|---|---|---|---|
| `three` | [Three.js](https://github.com/mrdoob/three.js), 0.183.2 | `1939c35f2d92a4c870568da011aab54dabdfdd30` | MIT. Escena, cámara, materiales y texturas. |
| `@react-three/fiber` | [React Three Fiber](https://github.com/pmndrs/react-three-fiber), 9.8.2 | `e6ec3506ebf7879c26bd5ac27986b5d4421f3254` | MIT. Integración de la escena con React. |
| `@react-three/drei` | [Drei](https://github.com/pmndrs/drei), 10.7.9 | `66b9bda91eee0ae98837e16c053888c34341421e` | MIT. Controles para explorar la escena. |
| `react`, `react-dom` | [React](https://github.com/react/react), 19.3.0 | `1d34f91dfde6bba84d08b683aaba164c7194dacb` | MIT. Componentes e interfaz. |
| `zustand` | [Zustand](https://github.com/pmndrs/zustand), 5.1.0 | `9fed2eb2f3af672da9f7bf694b996df3831fc207` | MIT. Estado de trabajo. |
| `jspdf` | [jsPDF](https://github.com/parallax/jsPDF), 4.2.1 | `4562ce8aa35bd5ecd98cd5e262e3da2af96476f6` | MIT. Documentos PDF imprimibles. |
| `lucide-react` | [Lucide](https://github.com/lucide-icons/lucide), 0.553.0 | Etiqueta `0.553.0` | ISC, con avisos MIT para iconos derivados de Feather. Iconos de interfaz. |

Los identificadores de publicación provienen de `gitHead` de npm o de la etiqueta de Git correspondiente. Los recursos textiles del visualizador se generan localmente con color, rugosidad y relieve procedurales.

## Integración en Fontex

El módulo conserva el código original del prototipo de GeoCrochet (commit local `f9131a1`) y adapta la navegación, el empaquetado y los colores a Fontex. Reutiliza las tipografías declaradas por Fontex en su sistema de diseño. Las fuentes DM Sans e Instrument Serif del prototipo independiente no se distribuyen con este módulo.
