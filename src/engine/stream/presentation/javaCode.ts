import type { StageIndex, Trace, TraceEvent, Value } from '@/engine/stream/simulation/types';

export interface CodeLine {
  /** Etapa del pipeline a la que corresponde la línea (para resaltarla). */
  readonly stage: StageIndex;
  readonly text: string;
}

function javaType(value: Value | undefined): string {
  return typeof value === 'string' ? 'String' : 'Integer';
}

/** Genera el código Java del pipeline, una línea por etapa. */
export function toJavaLines(trace: Trace): CodeLine[] {
  const { definition, result } = trace;
  const sample = result[0] ?? definition.source[0];
  // El tipo de la variable depende de la operación terminal.
  const elementType = javaType(definition.terminal.kind.startsWith('reduce') ? definition.source[0] : sample);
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
