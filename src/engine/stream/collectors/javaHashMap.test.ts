import { describe, expect, it } from 'vitest';
import { JavaHashMap, javaHashCode } from './javaHashMap';

const keys = (m: JavaHashMap<unknown>) => m.entries().map((e) => e.key);

describe('javaHashCode', () => {
  it('replica el hashCode de Integer, Boolean y String (int de 32 bits)', () => {
    expect(javaHashCode(42)).toBe(42);
    expect(javaHashCode(-7)).toBe(-7);
    expect(javaHashCode(true)).toBe(1231);
    expect(javaHashCode(false)).toBe(1237);
    expect(javaHashCode('Ana')).toBe(65972); // 'A'·31² + 'n'·31 + 'a'
    expect(javaHashCode('')).toBe(0);
    // Desborda como un int de Java
    expect(javaHashCode('polygenelubricants')).toBe(-2147483648);
  });
});

describe('JavaHashMap', () => {
  it('recorre por cubetas, no en orden de inserción', () => {
    const m = new JavaHashMap<number>();
    for (const k of [20, 3, 17]) m.putIfAbsent(k, k);
    expect(keys(m)).toEqual([17, 3, 20]); // cubetas 1, 3, 4
  });

  // Comprobado con la JVM: Stream.of(1, 17) → groupingBy {17=[17], 1=[1]}; toMap {1=1, 17=17}.
  it('putIfAbsent añade al final de la cubeta; computeIfAbsent y merge, al principio', () => {
    const tail = new JavaHashMap<number>();
    tail.putIfAbsent(1, 1);
    tail.putIfAbsent(17, 17);
    expect(keys(tail)).toEqual([1, 17]);

    const head = new JavaHashMap<number>();
    head.computeIfAbsent(1, () => 1);
    head.computeIfAbsent(17, () => 17);
    expect(keys(head)).toEqual([17, 1]);

    const merged = new JavaHashMap<number>();
    merged.merge(1, 1, (a, b) => a + b);
    merged.merge(17, 17, (a, b) => a + b);
    expect(keys(merged)).toEqual([17, 1]);
  });

  it('putIfAbsent redimensiona al pasar de 12 elementos', () => {
    const m = new JavaHashMap<number>();
    for (let k = 0; k < 12; k++) m.putIfAbsent(k, k);
    expect(m.capacity).toBe(16);
    m.putIfAbsent(999, 0);
    expect(m.capacity).toBe(32);
  });

  it('computeIfAbsent redimensiona en la llamada SIGUIENTE, aunque la clave ya exista', () => {
    const m = new JavaHashMap<number>();
    for (let k = 0; k < 13; k++) m.computeIfAbsent(k, () => k);
    expect(m.capacity).toBe(16); // 13 > 12, pero todavía no
    expect(m.computeIfAbsent(0, () => -1)).toEqual({ value: 0, created: false });
    expect(m.capacity).toBe(32);
  });

  it('una cubeta con demasiadas colisiones hace crecer la tabla en lugar de crear un árbol', () => {
    const m = new JavaHashMap<number>();
    for (let i = 0; i < 9; i++) m.putIfAbsent(i * 64, i); // todas en la cubeta 0
    expect(m.capacity).toBe(32);
  });

  it('merge combina el valor anterior con el nuevo', () => {
    const m = new JavaHashMap<number>();
    expect(m.merge('a', 1, (x, y) => x + y)).toEqual({ before: undefined, after: 1 });
    expect(m.merge('a', 4, (x, y) => x + y)).toEqual({ before: 1, after: 5 });
    expect(m.get('a')).toBe(5);
  });

  it('distingue 3 de "3" y true de "true", como equals()', () => {
    const m = new JavaHashMap<string>();
    m.putIfAbsent(3, 'int');
    m.putIfAbsent('3', 'str');
    m.putIfAbsent(true, 'bool');
    expect(m.entries()).toHaveLength(3);
  });
});
