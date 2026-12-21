import { simulate } from './simulate';
import type { IntermediateOp, PipelineDefinition, SimConsumer, TerminalOp, Trace, Value } from './types';

/**
 * API fluida parecida a `java.util.stream.Stream`.
 *
 * Igual que en Java, las operaciones intermedias solo *describen* el pipeline
 * (devuelven un objeto nuevo e inmutable) y no ejecutan ninguna lambda.
 * Todo el trabajo ocurre al llamar a una operación terminal (`toList()` o `forEach()`).
 *
 * El primer argumento de cada operación es la lambda tal como se escribiría
 * en Java, para mostrarla en el código resaltado.
 */
export class SimStream {
  private constructor(
    private readonly source: readonly Value[],
    private readonly sourceCode: string,
    private readonly ops: readonly IntermediateOp[],
  ) {}

  static of(...values: Value[]): SimStream {
    const args = values.map((v) => (typeof v === 'string' ? JSON.stringify(v) : String(v))).join(', ');
    return new SimStream(values, `Stream.of(${args})`, []);
  }

  private with(op: IntermediateOp): SimStream {
    return new SimStream(this.source, this.sourceCode, [...this.ops, op]);
  }

  filter(lambda: string, predicate: (v: Value) => boolean): SimStream {
    return this.with({ kind: 'filter', code: `filter(${lambda})`, predicate });
  }

  map(lambda: string, mapper: (v: Value) => Value): SimStream {
    return this.with({ kind: 'map', code: `map(${lambda})`, mapper });
  }

  /** Operación intermedia que ejecuta un Consumer sobre cada elemento sin modificarlo. */
  peek(lambda: string, action: SimConsumer): SimStream {
    return this.with({ kind: 'peek', code: `peek(${lambda})`, action });
  }

  sorted(comparatorCode?: string, comparator?: (a: Value, b: Value) => number): SimStream {
    const code = comparatorCode ? `sorted(${comparatorCode})` : 'sorted()';
    return this.with(comparator ? { kind: 'sorted', code, comparator } : { kind: 'sorted', code });
  }

  limit(maxSize: number): SimStream {
    return this.with({ kind: 'limit', code: `limit(${maxSize})`, maxSize });
  }

  private definition(terminal: TerminalOp): PipelineDefinition {
    return { source: this.source, sourceCode: this.sourceCode, ops: this.ops, terminal };
  }

  /** Definición del pipeline sin ejecutarlo (útil para la UI). */
  toListDefinition(): PipelineDefinition {
    return this.definition({ kind: 'toList', code: 'toList()' });
  }

  forEachDefinition(lambda: string, action: SimConsumer): PipelineDefinition {
    return this.definition({ kind: 'forEach', code: `forEach(${lambda})`, action });
  }

  /** Operación terminal: ahora sí se ejecuta el pipeline. */
  toList(): Trace {
    return simulate(this.toListDefinition());
  }

  /** Operación terminal que entrega cada elemento a un Consumer. Devuelve void (traza sin resultado). */
  forEach(lambda: string, action: SimConsumer): Trace {
    return simulate(this.forEachDefinition(lambda, action));
  }
}
