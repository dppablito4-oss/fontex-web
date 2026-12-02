# Fontex GeoCrochet

Laboratorio educativo local para explorar sólidos, convertir sus medidas en patrones de crochet y construirlos con hilo y relleno. El catálogo reúne 26 sólidos y familias paramétricas. El flujo inicial cubre tetraedro, cubo, octaedro, prisma triangular, pirámide cuadrangular, cilindro, esfera y cono. También genera patrones experimentales para otros sólidos y para el tronco de cono.

## Inicio

Requiere Node.js 22.12 o superior y un navegador moderno. WebGL 2 habilita el visor interactivo.

```sh
npm ci
npm run dev
```

Desde la URL que imprime Vite, abre **GeoCrochet** en la navegación de Fontex o ve a `/#/geocrochet`. El taller arranca con un cubo de arista 10 cm y densidad de 20 puntos y 22 filas por 10 cm. Selecciona una cara en el visor o el desarrollo para consultar su patrón. En **Tejido**, calibra con una muestra del mismo punto, fibra y ganchillo. En **Construir**, consulta el orden de unión, la abertura de relleno y el cierre.

**Mis proyectos** guarda la configuración en IndexedDB. Exporta JSON para trasladar un proyecto a otro navegador. El menú **Exportar** ofrece PDF, SVG de plantilla, SVG de puntos, JSON, GLB y PNG. En plantillas PDF, usa **tamaño real / 100 %** y comprueba la escala impresa antes de utilizarlas.

## Comprobaciones

```sh
npm run lint
npm run typecheck
npm test -- src/features/geocrochet
npx playwright install chromium
npm run test:e2e -- e2e/geocrochet.spec.ts
npm run build
```

## Alcance de la validación

Los conteos de puntos y la topología se verifican por software. Las dimensiones del tejido y la viabilidad son estimaciones. Cada transición por rondas aproxima un perfil continuo. La esfera carece de una plantilla plana isométrica. La apariencia de crochet usa mapas procedurales y las costuras requieren comprobación con una muestra. La validación física y el volumen de relleno medido quedan pendientes.

Consulta [arquitectura](ARCHITECTURE.md), [modelo matemático](MATHEMATICAL_MODEL.md), [motor de crochet](CROCHET_ENGINE.md), [validación de patrones](PATTERN_VALIDATION.md), [auditoría de terceros](THIRD_PARTY.md) y [hoja de ruta](ROADMAP.md).
