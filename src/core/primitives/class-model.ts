import { organizePrimitiveScene } from "./layout.ts";
import { createPrimitive, newPrimitiveScene, parsePrimitiveScene, type Primitive } from "./schema.ts";

export const classTopics = [
  { id: "cilindro", title: "Volumen y capacidad del cilindro", skill: "Justificar cómo cambia el volumen al variar el radio." },
  { id: "cuadraticas", title: "Raíces de una ecuación cuadrática", skill: "Relacionar factorización, gráfica y sustitución." },
  { id: "porcentajes", title: "Porcentajes y descuentos", skill: "Calcular el precio final y explicar dos descuentos sucesivos." },
  { id: "datos", title: "Media, mediana y valores extremos", skill: "Explicar qué cambia cuando un dato se vuelve extremo." },
] as const;

export type ClassTopic = typeof classTopics[number];
export const classSolutionStep = 2;

export function classModelScene(topic: ClassTopic) {
  const scene = newPrimitiveScene(topic.title);
  scene.level = "secundaria";
  scene.variables = [];
  function add<K extends Primitive["kind"]>(kind: K, configure: (primitive: Extract<Primitive, { kind: K }>) => void) {
    const primitive = createPrimitive(kind, scene);
    configure(primitive);
    scene.primitives.push(primitive);
    return primitive;
  }
  function explain(markdownContent: string, presentationStep = 1) {
    add("math_block", (p) => {
      p.presentationStep = presentationStep;
      p.data.markdownContent = markdownContent;
    });
  }
  function control(name: string, label: string, value: number, min: number, max: number, unit: string) {
    scene.variables.push({ name, value, min, max, step: 1, unit });
    add("control_slider", (p) => {
      p.label = label;
      p.data.variableName = name;
      p.interaction = { fields: ["var:" + name] };
    });
  }
  function answer(prompt: string) {
    add("answer_field", (p) => { p.data.prompt = prompt; });
  }

  switch (topic.id) {
    case "cilindro":
      explain("## Predice y prueba\nUna lata tiene radio interior de 3 cm y altura de 10 cm. Si duplicas el radio, ¿cuántas veces aumenta la capacidad? Escribe tu predicción y cambia solo el radio a 6 cm. Después usa 4 cm y 12 cm para el reto.");
      control("r", "Radio interior", 3, 1, 12, "cm");
      control("h", "Altura interior", 10, 1, 20, "cm");
      add("solid_3d", (p) => {
        p.data.solid = "cylinder";
        p.data.radiusExpr = "r";
        p.data.heightExpr = "h";
      });
      explain("En el modelo, **V = πr²h = {{r^2*h}}π cm³**, aproximadamente **{{round(pi*r^2*h,2)}} mL**.");
      answer("Con radio interior de 4 cm y altura de 12 cm, ¿caben 600 mL? Escribe la sustitución, el resultado y las unidades.");
      explain("## Resuelve paso a paso\n1. El área de la base circular es πr². El volumen se obtiene al multiplicarla por la altura.\n2. Con r = 3 y h = 10 resulta V = π × 3² × 10 = 90π cm³ ≈ 282,74 mL. Con r = 6 y la misma altura, V = 360π cm³ ≈ 1 130,97 mL.\n3. El cociente es 360/90 = 4. Como (2r)² = 4r², el factor 4 proviene del área de la base.\n4. En el reto, V = π × 4² × 12 = 192π cm³ ≈ 603,19 mL. Sí caben 600 mL en el cilindro ideal y sobran unos 3,19 mL.", classSolutionStep);
      break;
    case "cuadraticas": {
      explain("## Predice y comprueba\nEncuentra las raíces de f(x) = x² − 5x + 6. Factoriza primero en papel. Luego mueve el punto de prueba y observa dónde la curva llega a y = 0.");
      control("t", "Valor de x para probar", 0, -2, 7, "");
      const plane = add("coordinate_canvas", (p) => {
        p.data.domainX = ["-2", "7"];
        p.data.rangeY = ["-2", "9"];
      });
      add("function_region", (p) => {
        p.data.canvasId = plane.id;
        p.data.expression = "x^2-5*x+6";
        p.data.pointXs = ["t"];
        p.data.showArea = false;
      });
      explain("Valor de prueba: **f({{t}}) = {{t^2-5*t+6}}**.");
      answer("Ahora resuelve x² − 9x + 20 = 0. Explica cómo factorizar y comprueba una raíz.");
      explain("## Resuelve paso a paso\n1. Busca dos números que multipliquen 6 y sumen −5: −2 y −3. Entonces f(x) = (x − 2)(x − 3).\n2. Un producto vale cero cuando al menos un factor vale cero. Por eso x = 2 o x = 3. En la gráfica son los puntos (2, 0) y (3, 0).\n3. En el reto, x² − 9x + 20 = (x − 4)(x − 5). Las raíces son 4 y 5. Por ejemplo, 4² − 9 × 4 + 20 = 0.", classSolutionStep);
      break;
    }
    case "porcentajes":
      explain("## Predice y prueba\nUn producto de S/ 200 tiene un descuento del 25 %. Estima el precio final antes de usar el control. Cada punto representa un 1 % del precio original.");
      control("d", "Porcentaje de descuento", 25, 0, 100, "%");
      add("stamp_grid", (p) => {
        p.data.rowsExpr = "10";
        p.data.colsExpr = "10";
        p.data.activeCountExpr = "d";
        p.data.icon = "circle";
      });
      explain("Descuento: **S/ {{2*d}}**. Precio final: **S/ {{200-2*d}}**.");
      answer("Un artículo de S/ 200 baja primero un 25 % y luego otro 10 %. ¿Cuánto se paga y sobre qué cantidad se aplica el segundo descuento?");
      explain("## Resuelve paso a paso\n1. Convierte 25 % en 25/100 = 1/4. La cuarta parte de S/ 200 es S/ 50.\n2. Resta el descuento: S/ 200 − S/ 50 = S/ 150. Otra forma es multiplicar por 0,75.\n3. En el reto, el 10 % se calcula sobre S/ 150: equivale a S/ 15. El precio final es S/ 135.", classSolutionStep);
      break;
    case "datos":
      explain("## Predice y prueba\nSe registran los tiempos 1, 2, 2, 4 y 6 minutos. Predice qué pasará con la media y la mediana si el último tiempo sube de 6 a 11. Cambia solo ese dato.");
      control("n", "Último tiempo", 6, 4, 25, "min");
      add("data_chart", (p) => {
        p.data.chartType = "bar";
        p.data.rows = ["1", "2", "2", "4", "n"].map((valueExpr, index) => ({
          label: "Dato " + (index + 1), xExpr: String(index + 1), valueExpr,
        }));
      });
      explain("Suma: **{{9+n}} min**. Media: **{{round((9+n)/5,2)}} min**. Mediana: **2 min**.");
      answer("Si el último dato sube a 16, ¿cuánto vale cada medida? ¿Cuál describe mejor un tiempo típico en este grupo y por qué?");
      explain("## Resuelve paso a paso\n1. Con el 6, la suma es 15 y 15 ÷ 5 = 3 minutos. La mediana es el tercer valor ordenado, 2 minutos.\n2. Con el 11, la suma sube a 20 y la media a 4 minutos. El tercer valor sigue siendo 2 minutos.\n3. En el reto, la suma es 25 y la media es 5 minutos. La mediana sigue en 2 minutos y representa mejor el centro de estos datos cuando hay un valor extremo.", classSolutionStep);
      break;
  }

  return parsePrimitiveScene(organizePrimitiveScene(scene));
}
