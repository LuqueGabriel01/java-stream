import { simulate } from './simulate';
import type {
  IntermediateOp,
  PipelineDefinition,
  SimBinaryOperator,
  SimCollector,
  SimConsumer,
  TerminalOp,
  Trace,
  Value,
} from './types';

/**
 * API fluida parecida a `java.util.stream.Stream`.
 *
 * Igual que en Java, las operaciones intermedias solo *describen* el pipeline
 * (devuelven un objeto nuevo e inmutable) y no ejecutan ninguna lambda.
 * Todo el trabajo ocurre al llamar a una operación terminal (`toList()`, `forEach()`, `reduce()` o `collect()`).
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

  /**
   * Stream vacío. Se muestra como `Stream.<Integer>empty()` porque en Java
   * `Stream.of()` sin argumentos infiere `Object` y operaciones como
   * `reduce(Integer::sum)` no compilarían.
   */
  static empty(javaType: 'Integer' | 'String' = 'Integer'): SimStream {
    return new SimStream([], `Stream.<${javaType}>empty()`, []);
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

  /**
   * `flatMap`: cada elemento se convierte en un stream interno (aquí, la lista de sus elementos)
   * y todos ellos siguen por el pipeline, uno a uno.
   */
  flatMap(lambda: string, mapper: (v: Value) => readonly Value[]): SimStream {
    return this.with({ kind: 'flatMap', code: `flatMap(${lambda})`, mapper });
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

  reduceDefinition(identity: Value, lambda: string, accumulator: SimBinaryOperator): PipelineDefinition {
    const id = typeof identity === 'string' ? JSON.stringify(identity) : String(identity);
    return this.definition({ kind: 'reduce', code: `reduce(${id}, ${lambda})`, identity, accumulator });
  }

  /** `T reduce(T identity, BinaryOperator<T> accumulator)`: resultado en `trace.reduction`. */
  reduce(identity: Value, lambda: string, accumulator: SimBinaryOperator): Trace {
    return simulate(this.reduceDefinition(identity, lambda, accumulator));
  }

  reduceOptionalDefinition(lambda: string, accumulator: SimBinaryOperator): PipelineDefinition {
    return this.definition({ kind: 'reduceOptional', code: `reduce(${lambda})`, accumulator });
  }

  /**
   * `Optional<T> reduce(BinaryOperator<T> accumulator)`. En Java ambas se llaman `reduce`;
   * aquí tienen nombres distintos porque TypeScript no distingue bien esas sobrecargas.
   */
  reduceOptional(lambda: string, accumulator: SimBinaryOperator): Trace {
    return simulate(this.reduceOptionalDefinition(lambda, accumulator));
  }

  collectDefinition(collector: SimCollector): PipelineDefinition {
    return this.definition({ kind: 'collect', code: `collect(${collector.code})`, collector });
  }

  /**
   * `<R, A> R collect(Collector<? super T, A, R> collector)`: resultado en `trace.collection`.
   * Los Collectors se construyen con `Collectors` (engine/stream/collectors/collectors.ts).
   */
  collect(collector: SimCollector): Trace {
    return simulate(this.collectDefinition(collector));
  }
}
