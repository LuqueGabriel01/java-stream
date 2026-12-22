/**
 * Réplica del orden de iteración de `java.util.HashMap` (JDK 17+).
 *
 * `groupingBy` y `toMap` devuelven un HashMap, y lo que imprime Java (`{3=[Ana, Bea], 4=[Luis]}`)
 * sale en el orden de su tabla interna, no en el de inserción. Para que el visor imprima lo mismo
 * que la JVM hay que reproducir:
 *  - el `hashCode()` de Integer, String y Boolean y el "spread" `h ^ (h >>> 16)`;
 *  - la tabla de 16 cubetas que se duplica al superar el 75 % de ocupación (`resize`);
 *  - dónde entra un nodo nuevo en su cubeta: `put`/`putIfAbsent` lo añaden al FINAL, pero
 *    `computeIfAbsent` y `merge` lo ponen al PRINCIPIO (y por eso cambian el orden de las colisiones);
 *  - que `computeIfAbsent` y `merge` redimensionan ANTES de insertar (en la siguiente llamada), y `put` después.
 * Las cubetas con muchas colisiones se convierten en árboles (treeify); eso no se simula y lanza error
 * (con los datos de la web nunca ocurre).
 *
 * TS puro: sin React ni DOM.
 */
import type { Key } from '@/engine/stream/simulation/types';

const DEFAULT_CAPACITY = 16;
const LOAD_FACTOR = 0.75;
const TREEIFY_THRESHOLD = 8;
const MIN_TREEIFY_CAPACITY = 64;

/** `hashCode()` de Java: Integer → su valor, Boolean → 1231/1237, String → s[0]·31^(n-1) + … (int de 32 bits). */
export function javaHashCode(key: Key): number {
  if (typeof key === 'boolean') return key ? 1231 : 1237;
  if (typeof key === 'number') {
    if (!Number.isInteger(key)) throw new TypeError(`Solo se simulan claves Integer: ${key}`);
    return key | 0;
  }
  let h = 0;
  // charCodeAt da unidades UTF-16, igual que los char de Java.
  for (let i = 0; i < key.length; i++) h = (Math.imul(31, h) + key.charCodeAt(i)) | 0;
  return h;
}

/** `HashMap.hash(key)`: mezcla los 16 bits altos en los bajos. */
function spread(h: number): number {
  return (h ^ (h >>> 16)) | 0;
}

interface Node<V> {
  readonly key: Key;
  readonly hash: number;
  value: V;
}

export class JavaHashMap<V> {
  private table: Node<V>[][] = [];
  private size = 0;
  private threshold = 0;

  get capacity(): number {
    return this.table.length;
  }

  get(key: Key): V | undefined {
    return this.find(key)?.value;
  }

  /** `putIfAbsent` (putVal): si la clave existe devuelve su valor y no toca nada; si no, inserta AL FINAL. */
  putIfAbsent(key: Key, value: V): V | undefined {
    if (this.table.length === 0) this.resize();
    const existing = this.find(key);
    if (existing) return existing.value;
    const node: Node<V> = { key, hash: spread(javaHashCode(key)), value };
    const bin = this.binOf(node.hash);
    bin.push(node);
    if (bin.length > TREEIFY_THRESHOLD) this.treeifyBin();
    if (++this.size > this.threshold) this.resize();
    return undefined;
  }

  /** `computeIfAbsent`: redimensiona antes si hace falta; una clave nueva entra AL PRINCIPIO de su cubeta. */
  computeIfAbsent(key: Key, create: () => V): { readonly value: V; readonly created: boolean } {
    if (this.size > this.threshold || this.table.length === 0) this.resize();
    const existing = this.find(key);
    if (existing) return { value: existing.value, created: false };
    const node: Node<V> = { key, hash: spread(javaHashCode(key)), value: create() };
    const bin = this.binOf(node.hash);
    bin.unshift(node);
    if (bin.length >= TREEIFY_THRESHOLD) this.treeifyBin();
    this.size++;
    return { value: node.value, created: true };
  }

  /** Sustituye el valor de una clave que ya existe (equivale a mutar el contenedor de un grupo). */
  replace(key: Key, value: V): void {
    const node = this.find(key);
    if (!node) throw new Error(`La clave ${String(key)} no existe`);
    node.value = value;
  }

  /**
   * `merge(key, value, fn)`: si la clave existe, su valor pasa a ser fn(anterior, value); si no, se
   * inserta AL PRINCIPIO de su cubeta (redimensionando antes, como computeIfAbsent).
   */
  merge(key: Key, value: V, fn: (before: V, value: V) => V): { readonly before: V | undefined; readonly after: V } {
    if (this.size > this.threshold || this.table.length === 0) this.resize();
    const existing = this.find(key);
    if (existing) {
      const before = existing.value;
      existing.value = fn(before, value);
      return { before, after: existing.value };
    }
    const node: Node<V> = { key, hash: spread(javaHashCode(key)), value };
    const bin = this.binOf(node.hash);
    bin.unshift(node);
    if (bin.length >= TREEIFY_THRESHOLD) this.treeifyBin();
    this.size++;
    return { before: undefined, after: value };
  }

  /** Entradas en el orden de iteración de Java: cubeta a cubeta y, dentro, en orden de la lista. */
  entries(): { key: Key; value: V }[] {
    return this.table.flatMap((bin) => bin.map((n) => ({ key: n.key, value: n.value })));
  }

  private find(key: Key): Node<V> | undefined {
    if (this.table.length === 0) return undefined;
    // === distingue 3 de "3" y true de "true", como equals() entre Integer, String y Boolean.
    return this.binOf(spread(javaHashCode(key))).find((n) => n.key === key);
  }

  private binOf(hash: number): Node<V>[] {
    return this.table[hash & (this.table.length - 1)]!;
  }

  /** Crea la tabla (16) o la duplica. Cada cubeta se reparte en dos conservando el orden relativo. */
  private resize(): void {
    const oldTable = this.table;
    const newCap = oldTable.length === 0 ? DEFAULT_CAPACITY : oldTable.length * 2;
    const newTable: Node<V>[][] = Array.from({ length: newCap }, () => []);
    for (const bin of oldTable) for (const node of bin) newTable[node.hash & (newCap - 1)]!.push(node);
    this.table = newTable;
    this.threshold = newCap * LOAD_FACTOR;
  }

  /** Con una tabla pequeña, Java redimensiona en lugar de crear el árbol. */
  private treeifyBin(): void {
    if (this.table.length < MIN_TREEIFY_CAPACITY) this.resize();
    else throw new Error('HashMap: cubeta convertida en árbol (treeify), no simulado');
  }
}
