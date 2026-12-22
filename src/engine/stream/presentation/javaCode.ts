import type { StageIndex, Trace, TraceEvent, Value } from '@/engine/stream/simulation/types';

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
    if ((e.type === 'collect' || e.type === 'consume' || e.type === 'accumulate' || e.type === 'reduce-first') && e.stage === terminalStage) {
      return javaType(e.item.value);
    }
  }
  return javaType(trace.definition.source[0]);
}

/**
 * Genera el código Java del pipeline, una línea por etapa.
 * `elementType`: tipo de los elementos al llegar a la terminal, si se conoce (p. ej. en el playground).
 */
export function toJavaLines(trace: Trace, elementType: string = inferElementType(trace)): CodeLine[] {
  const { definition } = trace;
  // El tipo de la variable depende de la operación terminal.
  const declaration: Record<typeof definition.terminal.kind, string | null> = {
    toList: `List<${elementType}> result = `,
    forEach: null, // void: no hay variable donde guardar el resultado
    reduce: `${elementType} result = `,
    reduceOptional: `Optional<${elementType}> result = `,
  };
  const head = `${declaration[definition.terminal.kind] ?? ''}${definition.sourceCode}`;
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
