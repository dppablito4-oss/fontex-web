# Validación de patrones

La geometría ideal y la posibilidad de construir una pieza se evalúan por separado. Los patrones tienen validación de conteos y el estado de tejido físico está pendiente para todo el catálogo.

## Comprobaciones computacionales

- La malla de partida es cerrada y las caras son convexas y planas. Las aristas tienen dos caras incidentes.
- Cada pieza tiene filas o vueltas consecutivas y conteos enteros positivos. El validador comprueba producción por fila y consumo de la fila previa, además de la base y las cadenetas de giro o el anillo mágico.
- Las piezas de un mismo tipo se agrupan por longitudes y ángulos. El proyecto conserva la referencia de cada ejemplar a una cara concreta.
- La guía utiliza una costura por arista. Identifica la abertura de relleno y su paso de cierre.
- Las pruebas cubren densidades desiguales, un cubo de 10 cm, la regeneración tras cambiar densidad y margen, círculos, sectores y los sólidos del catálogo completo.

**Generado automáticamente** identifica patrones rectangulares en punto bajo. **Experimental** identifica aproximaciones poligonales, alturas de punto alternativas o tejido continuo. En ambos casos se verifican los conteos en el programa. En los casos experimentales se necesita medir una muestra para comprobar el perfil de la pieza.

## Heurísticas de viabilidad

Estas reglas son valores iniciales configurables en `feasibilityThresholds`. Se eligieron para mostrar señales fáciles de entender durante una actividad de aula y requieren ajuste con datos físicos.

| Condición inicial | Interpretación |
| --- | --- |
| Menos de tres apoyos en una arista o menos de tres filas en una pieza | Es probable que el detalle sea difícil de reproducir |
| Área inferior a unas seis celdas de tejido | La pieza tiene poca resolución bajo la densidad escogida |
| Más del 15 % de desviación en una dimensión | Conviene revisar tamaño o densidad |
| Ángulo interior inferior a 30° | La punta puede redondearse |
| Diferencia de apoyos mayor al 12 % del borde con menos apoyos, con tolerancia mínima de uno | Conviene medir los bordes y comprobar cómo se reparte la costura |
| Grosor del hilo mayor que el 22 % de la dimensión relevante | El hilo puede ocupar una proporción alta de la forma |
| Más de 18 caras o más de 30 costuras | El ensamblaje demanda más preparación |

Los diagnósticos se clasifican en **Viable preliminarmente**, **Requiere ajustes**, **Experimental** y **No recomendado con la configuración actual**. El análisis combina la densidad, desviaciones y dificultad del montaje. Al rellenar, las superficies pueden abombarse, los bordes perder definición y cambiar el volumen. No se aplica un factor fijo de conversión entre volumen matemático y volumen tejido.

## Procedimiento de validación física

1. Registra hilo, gancho, tipo de punto, tensión, muestra, medidas nominales y versión del generador.
2. Mide una pieza reposada en los dos ejes y registra el conteo efectivo de los bordes. Comprueba los ángulos cuando formen parte de la lección.
3. En una versión por caras, prueba cada grupo de costuras y documenta los ajustes. En una versión en espiral, mide el diámetro en varias vueltas y registra si la forma se mantiene al rellenar.
4. Fotografía el sólido final y mide sus dimensiones con el relleno elegido. Conserva las desviaciones, la tolerancia aceptada y cualquier cambio al patrón.
5. Repite el procedimiento con otra persona y conserva la configuración que supera la prueba. Una futura etiqueta de tejido físico debe referirse a esa combinación de medidas, muestra, hilo y técnica.
