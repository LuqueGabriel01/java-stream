import { formatCollection } from '@/engine/stream/collectors/collectors';
import type {
  CollectorState,
  Key,
  PipelineDefinition,
  Reduction,
  SimCollector,
  TraceEvent,
  Value,
} from '@/engine/stream/simulation/types';

export function formatValue(v: Value): string {
  return typeof v === 'string' ? `"${v}"` : String(v);
}

/** Clave de un Map en la web: como un valor (`"Ana"`, `3`) o `true`/`false`. */
export function formatKey(k: Key): string {
  return typeof k === 'boolean' ? String(k) : formatValue(k);
}

export function formatList(values: readonly Value[]): string {
  return `[${values.map(formatValue).join(', ')}]`;
}

/** Narración en español de cada evento (se usa en pantalla y en la región aria-live). */
export function describeEvent(event: TraceEvent, def: PipelineDefinition): string {
  const opCode = (stage: number) => def.ops[stage]?.code ?? def.terminal.code;
  switch (event.type) {
    case 'begin':
      return `Se invoca ${def.terminal.code}. Hasta ahora no se había ejecutado nada: el stream es perezoso.`;
    case 'pull':
      return `La fuente entrega el elemento ${formatValue(event.item.value)}.`;
    case 'filter':
      return event.passed
        ? `${formatValue(event.item.value)} cumple el predicado de ${opCode(event.stage)}: pasa.`
        : `${formatValue(event.item.value)} no cumple el predicado de ${opCode(event.stage)}: se descarta.`;
    case 'map':
      return `${opCode(event.stage)} transforma ${formatValue(event.input.value)} en ${formatValue(event.output.value)}.`;
    case 'flatMap':
      return event.outputs.length === 0
        ? `${opCode(event.stage)} convierte ${formatValue(event.input.value)} en un stream vacío: de este elemento no sale nada.`
        : `${opCode(event.stage)} convierte ${formatValue(event.input.value)} en un stream de ${event.outputs.length} ${event.outputs.length === 1 ? 'elemento' : 'elementos'}: ${formatList(event.outputs.map((o) => o.value))}.`;
    case 'flat-emit':
      return `flatMap entrega ${formatValue(event.item.value)} (${event.index + 1} de ${event.total}) al resto del pipeline.`;
    case 'peek':
      return `${opCode(event.stage)} ve ${formatValue(event.item.value)} e imprime "${event.printed}". El elemento sigue sin cambios.`;
    case 'consume':
      return `${def.terminal.code} consume ${formatValue(event.item.value)} e imprime "${event.printed}".`;
    case 'buffer':
      return `${opCode(event.stage)} guarda ${formatValue(event.item.value)}. No puede emitir nada hasta haber visto todos los elementos.`;
    case 'sort':
      return `La fuente se ha agotado: ${opCode(event.stage)} ordena su buffer ${formatList(event.items.map((i) => i.value))} y empieza a emitir.`;
    case 'limit':
      return event.passed
        ? `${opCode(event.stage)} deja pasar ${formatValue(event.item.value)}. Quedan ${event.remaining}.`
        : `${opCode(event.stage)} ya alcanzó el máximo: descarta ${formatValue(event.item.value)}.`;
    case 'cancel':
      if (event.stage === -1) return 'Cortocircuito: ya no se necesitan más elementos, la fuente deja de leer.';
      return def.ops[event.stage]?.kind === 'flatMap'
        ? `Cortocircuito: ${opCode(event.stage)} deja de entregar lo que le queda de su stream interno porque ya no se necesitan más elementos.`
        : `Cortocircuito: ${opCode(event.stage)} deja de emitir porque ya no se necesitan más elementos.`;
    case 'collect':
      return `${def.terminal.code} añade ${formatValue(event.item.value)} al resultado.`;
    case 'reduce-init':
      return `${def.terminal.code} prepara el acumulador con el valor identidad ${formatValue(event.value)}, antes de leer ningún elemento.`;
    case 'reduce-first':
      return `Sin valor identidad, el primer elemento (${formatValue(event.item.value)}) pasa a ser el acumulador. Todavía no se llama al BinaryOperator.`;
    case 'accumulate':
      return `Se llama al BinaryOperator con (${formatValue(event.before)}, ${formatValue(event.item.value)}) y devuelve ${formatValue(event.after)}: es el nuevo acumulador.`;
    case 'collector-init':
    case 'collector-accept':
    case 'collector-finish':
      return def.terminal.kind === 'collect' ? describeCollectorEvent(event, def.terminal.collector) : '';
    case 'throw': {
      const why =
        def.terminal.kind === 'collect' && def.terminal.collector.kind === 'toMap'
          ? `${formatValue(event.item.value)} da una clave que ya está en el mapa y toMap no tiene función de merge para decidir qué valor queda. `
          : '';
      return `${why}Se lanza ${exceptionName(event.exception)}: ${exceptionMessage(event.exception)}. El stream se interrumpe: no se leen más elementos y no hay resultado.`;
    }
    case 'end':
      if (def.terminal.kind === 'forEach') return 'Fin. forEach devuelve void: el único efecto es lo que hizo el Consumer.';
      if (event.reduction) return `Fin. ${def.terminal.code} devuelve ${formatReduction(event.reduction)}.`;
      if (event.collection) return `Fin. collect devuelve ${formatCollectedResult(event.collection)}.`;
      return `Fin. Resultado: ${formatList(event.result)}.`;
  }
}

/** `java.lang.IllegalStateException: Duplicate key…` → `IllegalStateException`. */
export function exceptionName(exception: string): string {
  return exception.split(':')[0]!.split('.').at(-1)!;
}

/** `java.lang.IllegalStateException: Duplicate key…` → `Duplicate key…`. */
export function exceptionMessage(exception: string): string {
  return exception.slice(exception.indexOf(':') + 1).trim();
}

/** Resultado de collect en la narración: un String de joining va entre comillas; un Map, como lo imprime Java. */
export function formatCollectedResult(state: CollectorState): string {
  return state.kind === 'text' ? `"${state.text}"` : formatCollection(state);
}

function collectorEventInit(collector: SimCollector): string {
  switch (collector.kind) {
    case 'groupingBy':
      return 'collect llama al supplier del Collector: crea un HashMap vacío. Cada grupo se creará cuando aparezca su primer elemento.';
    case 'partitioningBy':
      return 'collect llama al supplier del Collector: crea un mapa con las dos particiones, false y true, vacías. Las dos aparecerán siempre en el resultado, aunque a alguna no le toque ningún elemento.';
    case 'joining':
      return 'collect llama al supplier del Collector: crea un StringJoiner vacío donde irá juntando el texto.';
    case 'toMap':
      return 'collect llama al supplier del Collector: crea un HashMap vacío.';
  }
}

function describeCollectorEvent(
  event: Extract<TraceEvent, { type: 'collector-init' | 'collector-accept' | 'collector-finish' }>,
  collector: SimCollector,
): string {
  if (event.type === 'collector-init') return collectorEventInit(collector);
  if (event.type === 'collector-finish') {
    const text = event.state.kind === 'text' ? event.state.text : '';
    return collector.kind === 'joining' && (collector.prefix || collector.suffix)
      ? `La fuente se ha agotado: el finisher convierte el StringJoiner en String y añade el prefijo y el sufijo: "${text}".`
      : `La fuente se ha agotado: el finisher convierte el StringJoiner en el String "${text}".`;
  }
  const v = formatValue(event.item.value);
  const { step } = event;
  switch (step.kind) {
    case 'group':
      if (collector.kind !== 'groupingBy') return '';
      if (collector.downstream === 'counting') {
        return step.created
          ? `El clasificador ${collector.classifierCode} da ${formatKey(step.key)} para ${v}. Ese grupo no existía: se crea con el contador a 1.`
          : `El clasificador ${collector.classifierCode} da ${formatKey(step.key)} para ${v}. El grupo ya existe: su contador sube a ${countOf(event.state, step.key)}.`;
      }
      return step.created
        ? `El clasificador ${collector.classifierCode} da ${formatKey(step.key)} para ${v}. Ese grupo no existía: se crea con una lista nueva y ${v} entra en ella.`
        : `El clasificador ${collector.classifierCode} da ${formatKey(step.key)} para ${v}. El grupo ya existe: ${v} se añade al final de su lista.`;
    case 'partition':
      return collector.kind === 'partitioningBy'
        ? `El predicado ${collector.predicateCode} da ${step.key} para ${v}: va a la lista de ${step.key}.`
        : '';
    case 'join':
      return step.first
        ? `joining añade ${v}. Es el primero, así que no lleva delimitador delante.`
        : `joining añade el delimitador ${formatValue(joinDelimiter(collector))} y después ${v}.`;
    case 'put':
      return collector.kind === 'toMap'
        ? `toMap calcula la clave con ${collector.keyCode} (${formatKey(step.key)}) y el valor con ${collector.valueCode} (${formatValue(step.value)}). La clave es nueva: se guarda ${formatKey(step.key)} → ${formatValue(step.value)}.`
        : '';
    case 'merge':
      return collector.kind === 'toMap' && collector.merge
        ? `toMap calcula la clave ${formatKey(step.key)} y el valor ${formatValue(step.value)}, pero esa clave ya tiene ${formatValue(step.before)}. Se llama a la función de merge ${collector.merge.code} con (${formatValue(step.before)}, ${formatValue(step.value)}) y se guarda ${formatValue(step.after)}.`
        : '';
  }
}

function joinDelimiter(collector: SimCollector): string {
  return collector.kind === 'joining' ? collector.delimiter : '';
}

function countOf(state: CollectorState, key: Key): string {
  const entry = state.kind === 'map' ? state.entries.find((e) => e.key === key) : undefined;
  return entry ? String(entry.value) : '?';
}

/**
 * Fórmula corta de lo que acaba de hacer el accumulator, para el carril de collect:
 * `String::length("Ana") = 3 → grupo nuevo`, `n -> n > 4 → true`, `merge(1, 4) = 5`…
 */
export function collectorFormula(event: TraceEvent, collector: SimCollector): string | null {
  if (event.type !== 'collector-accept') return null;
  const v = formatValue(event.item.value);
  const { step } = event;
  switch (step.kind) {
    case 'group':
      return collector.kind === 'groupingBy'
        ? `${collector.classifierCode} → ${formatKey(step.key)}${step.created ? ' (grupo nuevo)' : ''}`
        : null;
    case 'partition':
      return collector.kind === 'partitioningBy' ? `${collector.predicateCode} → ${step.key}` : null;
    case 'join':
      return step.first ? `+ ${v}` : `+ ${formatValue(joinDelimiter(collector))} + ${v}`;
    case 'put':
      return `${formatKey(step.key)} → ${formatValue(step.value)} (clave nueva)`;
    case 'merge':
      return collector.kind === 'toMap' && collector.merge
        ? `${collector.merge.code}(${formatValue(step.before)}, ${formatValue(step.value)}) = ${formatValue(step.after)}`
        : null;
  }
}

/** Como lo imprimiría Java: `10`, `Optional[10]` u `Optional.empty`. */
export function formatReduction(r: Reduction): string {
  if (r.kind === 'value') return formatValue(r.value);
  // Optional.toString() no pone comillas a los String: Optional[Ana]
  return r.value === null ? 'Optional.empty' : `Optional[${r.value}]`;
}
