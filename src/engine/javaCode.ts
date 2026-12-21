import type { StageIndex, Trace, TraceEvent, Value } from './types';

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
  const lines: CodeLine[] = [
    { stage: -1, text: `List<${javaType(sample)}> result = ${definition.sourceCode}` },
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
