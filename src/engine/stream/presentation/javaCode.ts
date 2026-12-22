import { javaTypeOf } from '@/engine/stream/collectors/collectors';
import type { CollectStep, SimCollector, StageIndex, Trace, TraceEvent, Value } from '@/engine/stream/simulation/types';

export interface CodeLine {
  /** Etapa del pipeline a la que corresponde la línea (para resaltarla). */
  readonly stage: StageIndex;
  readonly text: string;
}

function javaType(value: Value | undefined): string {
  return typeof value === 'string' ? 'String' : 'Integer';
}

/**
 * Tipo de los elementos al llegar a la terminal, deducido de la traza: el de algún elemento que
 * llegó a ella o, si no llegó ninguno, el de la fuente. Puede fallar si un `map` cambia el tipo y
 * no pasa ningún elemento: en ese caso quien construye el pipeline debe pasar `elementType`.
 */
function inferElementType(trace: Trace): string {
  const terminalStage = trace.definition.ops.length;
  for (const e of trace.events) {
    if (
      (e.type === 'collect' ||
        e.type === 'consume' ||
        e.type === 'accumulate' ||
        e.type === 'reduce-first' ||
        e.type === 'collector-accept' ||
        e.type === 'throw') &&
      e.stage === terminalStage
    ) {
      return javaType(e.item.value);
    }
  }
  return javaType(trace.definition.source[0]);
}

/**
 * Tipo del resultado de `collect`. Las claves y valores de `groupingBy`/`toMap` se deducen del
 * primer elemento que llegó al Collector; si no llegó ninguno, se asume Integer (o el tipo del elemento).
 */
function collectResultType(collector: SimCollector, trace: Trace, elementType: string): string {
  let step: CollectStep | undefined;
  for (const e of trace.events) {
    if (e.type === 'collector-accept') {
      step = e.step;
      break;
    }
  }
  const keyType = step && 'key' in step ? javaTypeOf(step.key) : 'Integer';
  switch (collector.kind) {
    case 'groupingBy':
      return `Map<${keyType}, ${collector.downstream === 'counting' ? 'Long' : `List<${elementType}>`}>`;
    case 'partitioningBy':
      return `Map<Boolean, List<${elementType}>>`;
    case 'joining':
      return 'String';
    case 'toMap': {
      const valueType = step && 'value' in step ? javaTypeOf(step.value) : elementType;
      return `Map<${keyType}, ${valueType}>`;
    }
  }
}

/**
 * Genera el código Java del pipeline, una línea por etapa.
 * `elementType`: tipo de los elementos al llegar a la terminal, si se conoce (p. ej. en el playground).
 * `resultType`: tipo de la variable `result`, si se conoce de antemano. Hace falta cuando la traza no
 * basta para deducirlo: p. ej. `toMap` sobre un stream que se queda vacío no dice de qué tipo son los valores.
 */
export function toJavaLines(
  trace: Trace,
  elementType: string = inferElementType(trace),
  resultType?: string,
): CodeLine[] {
  const { definition } = trace;
  const { terminal } = definition;
  // El tipo de la variable depende de la operación terminal.
  const declaration: Record<typeof terminal.kind, string | null> = {
    toList: `List<${elementType}> result = `,
    forEach: null, // void: no hay variable donde guardar el resultado
    reduce: `${elementType} result = `,
    reduceOptional: `Optional<${elementType}> result = `,
    collect: terminal.kind === 'collect' ? `${collectResultType(terminal.collector, trace, elementType)} result = ` : null,
  };
  const variable = resultType && terminal.kind !== 'forEach' ? `${resultType} result = ` : declaration[terminal.kind];
  const head = `${variable ?? ''}${definition.sourceCode}`;
  const lines: CodeLine[] = [
    { stage: -1, text: head },
    ...definition.ops.map((op, i) => ({ stage: i, text: `        .${op.code}` })),
    { stage: definition.ops.length, text: `        .${definition.terminal.code};` },
  ];
  return lines;
}

/** Etapa que debe resaltarse en el código para un evento. */
export function stageOfEvent(event: TraceEvent, terminalStage: StageIndex): StageIndex | null {
  switch (event.type) {
    case 'begin':
    case 'end':
      return terminalStage;
    default:
      return event.stage;
  }
}
