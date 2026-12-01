import type { AssessmentKind, AssessmentQuestionDraft } from "./service";

export interface AssessmentTemplate {
  title: string;
  kind: AssessmentKind;
  description: string;
  questions: AssessmentQuestionDraft[];
}

const familiarityOptions = ["Nada familiar", "Poco familiar", "Algo familiar", "Bastante familiar", "Muy familiar"];
const frequencyOptions = ["Nunca", "Una o dos veces en el mes", "Aproximadamente una vez por semana", "Varias veces por semana", "Todos o casi todos los días"];

export const ticsDiagnosticPretest: AssessmentTemplate = {
  title: "Pretest TICs 2 · Conocimiento y uso",
  kind: "diagnostic",
  description: "Cuéntanos qué tan familiarizado estás con las tecnologías de la información y la comunicación (TIC) y cómo las usas. Para las preguntas de frecuencia, piensa en los últimos 30 días. Todas las respuestas son válidas. Tu nivel resume tu experiencia y tus hábitos de uso en una escala de 1 a 5.",
  questions: [
    ...[
      "¿Qué tan familiarizado estás con lo que son las TIC y cómo se usan en la vida diaria?",
      "¿Qué tan familiarizado estás con aulas virtuales como Google Classroom, Moodle o Microsoft Teams?",
      "¿Qué tan familiarizado estás con herramientas para guardar y compartir archivos en línea, como Google Drive o OneDrive?",
      "¿Qué tan familiarizado estás con formas de comprobar si la información que encuentras en internet es confiable?",
      "¿Qué tan familiarizado estás con las opciones de privacidad y seguridad de tus cuentas digitales?",
    ].map((prompt): AssessmentQuestionDraft => ({ prompt, kind: "choice", options: familiarityOptions })),
    ...[
      "¿Con qué frecuencia usas un aula virtual para revisar materiales o entregar tareas?",
      "¿Con qué frecuencia creas o editas documentos, presentaciones u hojas de cálculo con herramientas digitales?",
      "¿Con qué frecuencia usas correo, mensajería o videollamadas para comunicarte sobre estudios o trabajo?",
      "¿Con qué frecuencia consultas buscadores, videos educativos o bibliotecas digitales para aprender algo?",
      "¿Con qué frecuencia usas aplicaciones para organizar tus actividades, como calendarios, recordatorios o listas de tareas?",
    ].map((prompt): AssessmentQuestionDraft => ({ prompt, kind: "choice", options: frequencyOptions })),
  ],
};

export const secondaryMathPretest: AssessmentTemplate = {
  title: "Pretest de Matemática – Secundaria",
  kind: "pretest",
  description: "Responde antes de comenzar los talleres. Marca una sola alternativa en las preguntas de selección. En las preguntas abiertas, escribe el procedimiento y las unidades cuando correspondan.",
  questions: [
    // Aritmética
    {
      prompt: "¿Qué fracción equivale al 75 %?",
      kind: "choice",
      options: ["1/4", "1/3", "3/4", "7/5"],
    },
    {
      prompt: "En una botella había 1/3 de litro de agua y se añadió 1/6 de litro. ¿Cuánta agua hay ahora?",
      kind: "choice",
      options: ["1/2 de litro", "2/9 de litro", "1/9 de litro", "2/3 de litro"],
    },
    {
      prompt: "Un artículo cuesta S/ 150 y tiene un descuento del 20 %. ¿Cuánto dinero se descuenta?",
      kind: "choice",
      options: ["S/ 15", "S/ 20", "S/ 120", "S/ 30"],
    },
    {
      prompt: "Una mochila cuesta S/ 160 y tiene un descuento del 25 %. Expresa el descuento como fracción del precio y explica cómo calculas el precio final.",
      kind: "text",
      options: [],
    },
    // Álgebra
    {
      prompt: "¿Cuál es la solución de 4x − 3 = 17?",
      kind: "choice",
      options: ["x = 3", "x = 5", "x = 7", "x = 20"],
    },
    {
      prompt: "¿En qué punto corta al eje horizontal la recta y = 3x − 12?",
      kind: "choice",
      options: ["(0, −12)", "(3, 0)", "(4, 0)", "(12, 0)"],
    },
    {
      prompt: "¿Es x = 6 una solución de 2x + 5 = 17? Sustituye el valor y explica cómo lo compruebas.",
      kind: "text",
      options: [],
    },
    {
      prompt: "Resuelve x² − 7x + 12 = 0. Muestra tu procedimiento y comprueba al menos una solución.",
      kind: "text",
      options: [],
    },
    // Geometría y datos
    {
      prompt: "Un cilindro tiene radio de 2 cm y altura de 8 cm. Si su volumen se calcula con V = πr²h, ¿cuál es su volumen exacto?",
      kind: "choice",
      options: ["32π cm³", "16π cm³", "64π cm³", "128π cm³"],
    },
    {
      prompt: "El radio interior de una lata cilíndrica aumenta de 2 cm a 4 cm y su altura se mantiene. ¿Por cuánto se multiplica su volumen? Justifica tu respuesta.",
      kind: "text",
      options: [],
    },
    {
      prompt: "Las cantidades de libros leídos por cinco estudiantes fueron 2, 4, 4, 5 y 10. ¿Cuál es la mediana?",
      kind: "choice",
      options: ["2", "5", "8", "4"],
    },
    {
      prompt: "En el conjunto 1, 3, 3, 5 y 8 se reemplaza el 8 por 13. ¿Cuáles son la nueva media y la nueva mediana?",
      kind: "choice",
      options: ["Media 4 y mediana 3", "Media 5 y mediana 3", "Media 5 y mediana 5", "Media 6 y mediana 3"],
    },
  ],
};
