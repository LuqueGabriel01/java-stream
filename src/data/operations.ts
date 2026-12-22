import type { ExampleVariant } from './streamExamples';

/**
 * Catálogo de la sección "Operaciones". Cada entrada genera una página
 * (src/pages/operaciones/[slug].astro). En los textos, lo que va entre
 * `acentos graves` se pinta como código (ver components/common/RichText.astro).
 */

export type OperationKind = 'intermedia' | 'terminal';

export type OperationTrait = 'perezosa' | 'sin estado' | 'con estado' | 'cortocircuito' | 'devuelve void';

export interface OperationLesson {
  readonly slug: string;
  readonly name: string;
  readonly kind: OperationKind;
  readonly traits: readonly OperationTrait[];
  /** Firma simplificada del JDK. Si hay sobrecargas, una por línea (separadas con `\n`). */
  readonly signature: string;
  /** Interfaz funcional que recibe, si tiene lección propia. */
  readonly receives?: { readonly name: string; readonly slug: string };
  /** Una frase: qué hace. */
  readonly summary: string;
  /** Ideas clave (texto con `código`). */
  readonly points: readonly string[];
  /** Ejemplos del visor principal. Vacío si la página se organiza en `sections`. */
  readonly variants: readonly ExampleVariant[];
  /** Apartados con su propio visor (p. ej. un Collector por apartado en `collect`). */
  readonly sections?: readonly OperationSection[];
}

/** Un apartado de una página de operación: firma, explicación y su visor con ejemplos. */
export interface OperationSection {
  /** id del encabezado (ancla de la página). */
  readonly id: string;
  readonly name: string;
  readonly signature: string;
  readonly receives?: { readonly name: string; readonly slug: string };
  readonly summary: string;
  readonly points: readonly string[];
  readonly variants: readonly ExampleVariant[];
}

export const reduceVariants: readonly ExampleVariant[] = [
  { id: 'reduce-identity', label: 'Con identidad', code: 'reduce(0, Integer::sum)' },
  { id: 'reduce-optional', label: 'Sin identidad', code: 'reduce(Integer::sum)' },
  { id: 'reduce-empty', label: 'Stream vacío, sin identidad', code: 'reduce(Integer::sum)' },
];

export const operations: readonly OperationLesson[] = [
  // ---------- Intermedias ----------
  {
    slug: 'filter',
    name: 'filter',
    kind: 'intermedia',
    traits: ['perezosa', 'sin estado'],
    signature: 'Stream<T> filter(Predicate<? super T> predicate)',
    receives: { name: 'Predicate', slug: 'predicate' },
    summary: 'Deja pasar solo los elementos que cumplen una condición.',
    points: [
      'No modifica los elementos: solo decide si siguen adelante o se descartan.',
      'Cada elemento se evalúa y, si pasa, continúa por el pipeline antes de que la fuente entregue el siguiente.',
      'Encadenar `filter(a).filter(b)` equivale a `filter(a.and(b))`: el segundo filtro solo ve lo que dejó pasar el primero.',
    ],
    variants: [
      { id: 'filter-only', label: 'Quedarse con los pares', code: 'filter(n -> n % 2 == 0)' },
      { id: 'two-filters', label: 'Dos filtros encadenados', code: 'filter(…).filter(…)' },
    ],
  },
  {
    slug: 'map',
    name: 'map',
    kind: 'intermedia',
    traits: ['perezosa', 'sin estado'],
    signature: '<R> Stream<R> map(Function<? super T, ? extends R> mapper)',
    receives: { name: 'Function', slug: 'function' },
    summary: 'Transforma cada elemento en otro, que puede ser de otro tipo.',
    points: [
      'Sale exactamente el mismo número de elementos que entra: uno por uno.',
      'El tipo puede cambiar: `map(String::length)` convierte un `Stream<String>` en un `Stream<Integer>`.',
      'Para números existen `mapToInt`, `mapToLong` y `mapToDouble`: trabajan con primitivos (`int`, `long`, `double`), así que no hay que envolver cada número en un objeto (`Integer`…), lo que se llama boxing.',
    ],
    variants: [
      { id: 'map-only', label: 'Elevar al cuadrado', code: 'map(n -> n * n)' },
      { id: 'two-maps', label: 'Cambiar de tipo', code: 'map(String::length).map(…)' },
    ],
  },
  {
    slug: 'flat-map',
    name: 'flatMap',
    kind: 'intermedia',
    traits: ['perezosa', 'sin estado'],
    signature: '<R> Stream<R> flatMap(Function<? super T, ? extends Stream<? extends R>> mapper)',
    receives: { name: 'Function', slug: 'function' },
    summary: 'Convierte cada elemento en un stream y los une todos en uno solo.',
    points: [
      'A diferencia de `map`, de cada elemento pueden salir cero, uno o varios. La `Function` devuelve un `Stream`, y `flatMap` lo «aplana» dentro del stream principal.',
      'Uso típico: aplanar colecciones anidadas, como `pedidos.stream().flatMap(p -> p.lineas().stream())`.',
      'Si el stream interno está vacío, de ese elemento no sale nada: `flatMap` también puede hacer de filtro.',
      'Sigue siendo elemento a elemento: todo el stream interno de un elemento recorre el pipeline antes de que la fuente entregue el siguiente.',
      'Desde Java 10, con un `limit` detrás deja de entregar su stream interno en cuanto no hacen falta más elementos. En Java 8 y 9 los entregaba todos.',
      'Para primitivos existen `flatMapToInt`, `flatMapToLong` y `flatMapToDouble`, y desde Java 16 `mapMulti` como alternativa.',
    ],
    variants: [
      { id: 'flatmap-split', label: 'Aplanar texto', code: 'flatMap(s -> Arrays.stream(s.split(",")))' },
      { id: 'flatmap-empty', label: 'Cero o varios', code: 'n % 2 == 0 ? Stream.of(n, n * 10) : Stream.empty()' },
      { id: 'flatmap-limit', label: 'Con limit detrás', code: 'flatMap(…).limit(2)' },
    ],
  },
  {
    slug: 'peek',
    name: 'peek',
    kind: 'intermedia',
    traits: ['perezosa', 'sin estado'],
    signature: 'Stream<T> peek(Consumer<? super T> action)',
    receives: { name: 'Consumer', slug: 'consumer' },
    summary: 'Ejecuta una acción con cada elemento y lo deja pasar sin tocarlo.',
    points: [
      'Pensada para depurar: ver qué elementos pasan por un punto del pipeline.',
      'Es perezosa: sin operación terminal no se ejecuta, y con `limit` solo ve los elementos que se llegan a leer.',
      'Desde Java 9, si `count()` puede saber el tamaño sin recorrer el stream, puede no ejecutar `peek` en absoluto. No pongas lógica importante dentro.',
    ],
    variants: [{ id: 'peek-filter-toList', label: 'Observar antes de filtrar', code: 'peek(…).filter(…)' }],
  },
  {
    slug: 'sorted',
    name: 'sorted',
    kind: 'intermedia',
    traits: ['perezosa', 'con estado'],
    signature: 'Stream<T> sorted()\nStream<T> sorted(Comparator<? super T> comparator)',
    receives: { name: 'Comparator', slug: 'comparator' },
    summary: 'Ordena los elementos, por orden natural o con un Comparator.',
    points: [
      'Es una operación con estado: no puede emitir nada hasta haber visto todos los elementos, así que los guarda en un buffer.',
      'Rompe el procesamiento elemento a elemento: todo lo que hay antes de `sorted` termina antes de que empiece lo que hay después.',
      'Aunque haya un `limit` detrás, `sorted` lee la fuente completa: para saber cuáles son los 2 menores tiene que verlos todos.',
      'En streams ordenados es estable: los elementos que empatan conservan su orden original.',
      '`sorted()` sin argumentos usa el orden natural, así que los elementos deben implementar `Comparable`: si no, lanza `ClassCastException` (al ejecutar, no al compilar). Para otros tipos, pásale un `Comparator`: `sorted(Comparator.comparing(Persona::getEdad))`.',
    ],
    variants: [
      { id: 'sorted-map', label: 'Ordenar y transformar', code: 'sorted().map(n -> n * 10)' },
      { id: 'sorted-limit', label: 'Ordenar y quedarse con 2', code: 'sorted().limit(2)' },
      { id: 'sorted-by-length', label: 'Con un Comparator', code: 'sorted(Comparator.comparing(String::length))' },
    ],
  },
  {
    slug: 'limit',
    name: 'limit',
    kind: 'intermedia',
    traits: ['perezosa', 'con estado', 'cortocircuito'],
    signature: 'Stream<T> limit(long maxSize)',
    summary: 'Deja pasar como mucho N elementos y luego corta.',
    points: [
      'Es de cortocircuito: en cuanto tiene sus N elementos, la fuente deja de leer. Los que quedan nunca se procesan.',
      'Por eso funciona con streams infinitos: `Stream.iterate(1, n -> n + 1).limit(5)`.',
      'El orden importa: `limit(3).sorted()` ordena solo los 3 primeros, mientras que `sorted().limit(3)` lee todo y se queda con los 3 menores.',
      '`limit(0)` no lee ningún elemento y un tamaño negativo lanza `IllegalArgumentException`.',
    ],
    variants: [
      { id: 'filter-limit', label: 'Los 2 primeros pares', code: 'filter(…).limit(2)' },
      { id: 'limit-sorted', label: 'Cortar y luego ordenar', code: 'limit(3).sorted()' },
      { id: 'sorted-limit', label: 'Ordenar y luego cortar', code: 'sorted().limit(2)' },
    ],
  },

  // ---------- Terminales ----------
  {
    slug: 'to-list',
    name: 'toList',
    kind: 'terminal',
    traits: [],
    signature: 'List<T> toList()',
    summary: 'Recoge los elementos que llegan al final en una lista.',
    points: [
      'Al invocarla empieza todo el trabajo: hasta entonces las operaciones intermedias solo estaban apuntadas.',
      'Existe desde Java 16 y devuelve una lista no modificable. Antes se usaba `collect(Collectors.toList())`, que no garantiza que lo sea.',
      'Los elementos se añaden en orden de llegada, que en un stream secuencial es el orden de la fuente.',
    ],
    variants: [{ id: 'filter-map-toList', label: 'filter → map → toList', code: 'filter(…).map(…).toList()' }],
  },
  {
    slug: 'for-each',
    name: 'forEach',
    kind: 'terminal',
    traits: ['devuelve void'],
    signature: 'void forEach(Consumer<? super T> action)',
    receives: { name: 'Consumer', slug: 'consumer' },
    summary: 'Ejecuta una acción con cada elemento que llega al final. No devuelve nada.',
    points: [
      'Su único efecto es lo que haga el Consumer: imprimir, guardar, enviar… Mira la consola debajo de las etapas.',
      'Cada elemento llega a `forEach` en cuanto termina de recorrer el pipeline, no al final de todo.',
      'En streams paralelos no garantiza el orden; si lo necesitas, usa `forEachOrdered`.',
      'No lo uses para construir colecciones (`forEach(lista::add)`): usa `toList()` o `collect`.',
    ],
    variants: [
      { id: 'forEach-print', label: 'Imprimir cada elemento', code: 'forEach(System.out::println)' },
      { id: 'filter-forEach', label: 'Filtrar e imprimir', code: 'filter(…).forEach(…)' },
    ],
  },
  {
    slug: 'reduce',
    name: 'reduce',
    kind: 'terminal',
    traits: [],
    signature: 'T reduce(T identity, BinaryOperator<T> op)\nOptional<T> reduce(BinaryOperator<T> op)',
    receives: { name: 'BinaryOperator', slug: 'binary-operator' },
    summary: 'Resume todos los elementos en un único valor, combinándolos de dos en dos.',
    points: [
      'Mantiene un acumulador: en cada paso llama a `op(acumulador, elemento)` y el resultado pasa a ser el nuevo acumulador.',
      'Con identidad empieza por ella y llama al operador una vez por elemento. Si el stream está vacío, devuelve la identidad.',
      'Sin identidad, el primer elemento se convierte en el acumulador sin llamar al operador, y devuelve un `Optional` (vacío si no había elementos).',
      'El operador debe ser asociativo y la identidad neutra (`0` para sumar, `1` para multiplicar) para que funcione también en paralelo.',
    ],
    variants: reduceVariants,
  },
  {
    slug: 'collect',
    name: 'collect',
    kind: 'terminal',
    traits: [],
    signature: '<R, A> R collect(Collector<? super T, A, R> collector)',
    summary: 'Acumula los elementos en un contenedor (un Map, un String…) siguiendo la receta de un Collector.',
    points: [
      'Un `Collector` es una receta de cuatro funciones: el `supplier` crea el contenedor vacío (al invocar `collect`, antes de leer nada), el `accumulator` mete en él cada elemento, el `combiner` une contenedores parciales (solo en streams paralelos) y el `finisher` lo convierte en el resultado final.',
      'No hace falta escribirlos a mano: la clase `Collectors` trae los habituales. Aquí verás `groupingBy`, `partitioningBy`, `joining` y `toMap`.',
      'Sigue siendo elemento a elemento: cada uno llega al `accumulator` en cuanto termina de recorrer el pipeline.',
      'Antes de Java 16 la forma de obtener una lista era `collect(Collectors.toList())`. Hoy suele bastar con `toList()`.',
    ],
    variants: [],
    sections: [
      {
        id: 'grouping-by',
        name: 'groupingBy',
        signature:
          'groupingBy(Function<? super T, ? extends K> classifier)\ngroupingBy(Function<? super T, ? extends K> classifier, Collector<? super T, A, D> downstream)',
        receives: { name: 'Function', slug: 'function' },
        summary: 'Agrupa los elementos en un Map según una clave que calcula una Function.',
        points: [
          'El clasificador (una `Function`) calcula la clave de cada elemento. El primero de cada clave crea su grupo; los siguientes se añaden al final de su lista.',
          'Devuelve un `Map<K, List<T>>`. Con un segundo Collector (el downstream) decides qué se guarda en cada grupo: con `Collectors.counting()` obtienes un `Map<K, Long>` con cuántos hay. También existen `mapping`, `toSet`, `summingInt`…',
          'Es un `HashMap`: las claves salen en el orden de su tabla interna (según su `hashCode`), no en el de llegada. Si necesitas las claves ordenadas: `groupingBy(f, TreeMap::new, Collectors.toList())`.',
        ],
        variants: [
          { id: 'collect-grouping', label: 'Agrupar por longitud', code: 'groupingBy(String::length)' },
          { id: 'collect-grouping-counting', label: 'Contar por grupo', code: 'groupingBy(String::length, counting())' },
        ],
      },
      {
        id: 'partitioning-by',
        name: 'partitioningBy',
        signature: 'partitioningBy(Predicate<? super T> predicate)',
        receives: { name: 'Predicate', slug: 'predicate' },
        summary: 'Divide los elementos en dos listas: los que cumplen un Predicate y los que no.',
        points: [
          'Es un caso especial de agrupar con clave `Boolean`: devuelve un `Map<Boolean, List<T>>`.',
          'A diferencia de `groupingBy(n -> n > 4)`, las dos claves (`false` y `true`) existen desde el principio y aparecen siempre, aunque una lista quede vacía.',
          'También admite un downstream: `partitioningBy(p, Collectors.counting())` cuenta cuántos cumplen y cuántos no.',
        ],
        variants: [
          { id: 'collect-partitioning', label: 'Mayores que 4', code: 'partitioningBy(n -> n > 4)' },
          { id: 'collect-partitioning-empty', label: 'Una lista vacía', code: 'partitioningBy(n -> n > 10)' },
        ],
      },
      {
        id: 'joining',
        name: 'joining',
        signature: 'joining()\njoining(CharSequence delimiter)\njoining(CharSequence delimiter, CharSequence prefix, CharSequence suffix)',
        summary: 'Une los elementos, que deben ser texto, en un único String.',
        points: [
          'Solo funciona con un `Stream<String>` (o de otro `CharSequence`): con números no compila. Conviértelos antes con `map(String::valueOf)`.',
          'El delimitador va entre elementos: nunca delante del primero ni detrás del último.',
          'El prefijo y el sufijo los añade el finisher al terminar, así que aparecen aunque el stream esté vacío: el resultado sería `"[]"`.',
          'Por dentro va llenando un único `StringJoiner`. Es mucho más eficiente que `reduce("", (a, b) -> a + b)`, que crea un String nuevo en cada paso.',
        ],
        variants: [
          { id: 'collect-joining', label: 'Con delimitador', code: 'joining(", ")' },
          { id: 'collect-joining-prefix', label: 'Con prefijo y sufijo', code: 'joining(", ", "[", "]")' },
        ],
      },
      {
        id: 'to-map',
        name: 'toMap',
        signature:
          'toMap(Function<? super T, ? extends K> keyMapper, Function<? super T, ? extends U> valueMapper)\ntoMap(Function<…> keyMapper, Function<…> valueMapper, BinaryOperator<U> mergeFunction)',
        receives: { name: 'Function', slug: 'function' },
        summary: 'Construye un Map calculando una clave y un valor para cada elemento.',
        points: [
          'Recibe dos `Function`: una calcula la clave y la otra el valor.',
          'Si dos elementos dan la misma clave y no hay función de merge, lanza `IllegalStateException: Duplicate key…` en ese mismo momento: el stream se corta y no hay resultado.',
          'Con un tercer argumento, un `BinaryOperator` (la función de merge), decides qué valor queda: `(a, b) -> a` conserva el primero, `Integer::sum` los suma…',
          'Ningún valor puede ser `null` (lanza `NullPointerException`). Devuelve un `HashMap`; con un cuarto argumento eliges otro tipo de Map: `LinkedHashMap::new` conserva el orden de llegada.',
        ],
        variants: [
          { id: 'collect-tomap', label: 'Nombre → longitud', code: 'toMap(s -> s, String::length)' },
          { id: 'collect-tomap-duplicate', label: 'Clave repetida', code: 'toMap(String::length, s -> s)' },
          { id: 'collect-tomap-merge', label: 'Con función de merge', code: 'toMap(…, (a, b) -> a + "-" + b)' },
        ],
      },
    ],
  },
];

export const intermediateOps = operations.filter((op) => op.kind === 'intermedia');
export const terminalOps = operations.filter((op) => op.kind === 'terminal');
