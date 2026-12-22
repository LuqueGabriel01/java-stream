/**
 * `Collectors` simulados: construyen un `SimCollector` con su código Java y sus lambdas.
 * Se usan con `SimStream.collect(...)`, igual que en Java: `stream.collect(Collectors.joining(", "))`.
 * TS puro: sin React ni DOM.
 */
import type {
  CollectorState,
  Key,
  MapValue,
  SimBinaryOperator,
  SimCollector,
  Value,
} from '@/engine/stream/simulation/types';

/** Literal Java de un String (los textos de la web no llevan caracteres raros). */
const javaString = (s: string) => JSON.stringify(s);

export const Collectors = {
  /** `groupingBy(classifier)` → `Map<K, List<T>>`; con `'counting'`, `groupingBy(classifier, counting())` → `Map<K, Long>`. */
  groupingBy(
    classifierCode: string,
    classifier: (v: Value) => Key,
    downstream: 'toList' | 'counting' = 'toList',
  ): SimCollector {
    const extra = downstream === 'counting' ? ', Collectors.counting()' : '';
    return {
      kind: 'groupingBy',
      code: `Collectors.groupingBy(${classifierCode}${extra})`,
      classifierCode,
      classifier,
      downstream,
    };
  },

  /** `partitioningBy(predicate)` → `Map<Boolean, List<T>>` con las claves `false` y `true` siempre. */
  partitioningBy(predicateCode: string, predicate: (v: Value) => boolean): SimCollector {
    return { kind: 'partitioningBy', code: `Collectors.partitioningBy(${predicateCode})`, predicateCode, predicate };
  },

  /** `joining()`, `joining(delimiter)` o `joining(delimiter, prefix, suffix)` → `String`. */
  joining(delimiter?: string, prefix?: string, suffix?: string): SimCollector {
    const args =
      delimiter === undefined
        ? ''
        : prefix === undefined || suffix === undefined
          ? javaString(delimiter)
          : [delimiter, prefix, suffix].map(javaString).join(', ');
    return {
      kind: 'joining',
      code: `Collectors.joining(${args})`,
      delimiter: delimiter ?? '',
      prefix: prefix ?? '',
      suffix: suffix ?? '',
    };
  },

  /** `toMap(keyMapper, valueMapper)` o, con merge, `toMap(keyMapper, valueMapper, mergeFunction)` → `Map<K, V>`. */
  toMap(
    keyCode: string,
    keyMapper: (v: Value) => Key,
    valueCode: string,
    valueMapper: (v: Value) => Value,
    merge?: { readonly code: string; readonly fn: SimBinaryOperator },
  ): SimCollector {
    const mergeArg = merge ? `, ${merge.code}` : '';
    return {
      kind: 'toMap',
      code: `Collectors.toMap(${keyCode}, ${valueCode}${mergeArg})`,
      keyCode,
      keyMapper,
      valueCode,
      valueMapper,
      ...(merge ? { merge } : {}),
    };
  },
};

/** Clave como la imprime Java (`toString()`): sin comillas. */
function javaKey(key: Key): string {
  return String(key);
}

/** Valor como lo imprime Java: `Ana`, `3` o `[Ana, Bea]`. */
export function javaMapValue(value: MapValue): string {
  return Array.isArray(value) ? `[${value.join(', ')}]` : String(value);
}

/** Lo que imprimiría `System.out.println(result)`: `{3=[Ana, Bea], 4=[Luis]}` o el String de joining. */
export function formatCollection(state: CollectorState): string {
  if (state.kind === 'text') return state.text;
  return `{${state.entries.map((e) => `${javaKey(e.key)}=${javaMapValue(e.value)}`).join(', ')}}`;
}

/** Tipo Java de una clave o valor simple. */
export function javaTypeOf(value: Key): string {
  if (typeof value === 'boolean') return 'Boolean';
  return typeof value === 'string' ? 'String' : 'Integer';
}
