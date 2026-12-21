import { describe, expect, it } from 'vitest';
import { sameObject, supplierExamples } from './supplier';
import { runFallback } from './optionalFallback';

describe('Supplier', () => {
  it('no ejecuta nada hasta llamar a get()', () => {
    for (const example of Object.values(supplierExamples)) {
      expect(example.calls(0)).toEqual([]);
    }
  });

  it('valor constante: mismo valor y mismo objeto en cada llamada', () => {
    const out = supplierExamples.constant.calls(3);
    expect(out.map((o) => o.text)).toEqual(['"¡Hola!"', '"¡Hola!"', '"¡Hola!"']);
    expect(sameObject(out[0]!, out[2]!)).toBe(true);
  });

  it('contador: cada get() avanza el estado externo', () => {
    expect(supplierExamples.counter.calls(4).map((o) => o.text)).toEqual(['1', '2', '3', '4']);
  });

  it('ArrayList::new: se ven iguales pero son objetos distintos', () => {
    const [a, b] = supplierExamples.newList.calls(2);
    expect(a!.text).toBe(b!.text);
    expect(sameObject(a!, b!)).toBe(false);
  });

  it('es determinista: repetir calls(n) da el mismo resultado', () => {
    expect(supplierExamples.counter.calls(3)).toEqual(supplierExamples.counter.calls(3));
  });

  it('genera el código Java de cada llamada', () => {
    expect(supplierExamples.counter.calls(2).map((o) => o.callCode)).toEqual([
      'Integer r1 = siguiente.get();',
      'Integer r2 = siguiente.get();',
    ]);
  });

  it('genera la declaración Java a partir del tipo, la variable y la lambda', () => {
    expect(supplierExamples.newList.declaration).toBe('Supplier<List<String>> nuevaLista = ArrayList::new;');
  });

  it('rechaza un número de llamadas inválido', () => {
    expect(() => supplierExamples.constant.calls(-1)).toThrow(RangeError);
  });
});

describe('orElse vs orElseGet', () => {
  it('orElse evalúa el valor por defecto aunque el Optional tenga valor', () => {
    const run = runFallback('orElse', true);
    expect(run.defaultComputed).toBe(true);
    expect(run.defaultUsed).toBe(false);
    expect(run.result).toBe('Ana');
    // El cálculo ocurre ANTES de que orElse mire el Optional.
    expect(run.log[0]).toMatch(/nombrePorDefecto/);
  });

  it('orElseGet no llama al Supplier si el Optional tiene valor', () => {
    const run = runFallback('orElseGet', true);
    expect(run.defaultComputed).toBe(false);
    expect(run.result).toBe('Ana');
    expect(run.log.some((l) => l.includes('nombrePorDefecto'))).toBe(false);
  });

  it('con Optional vacío ambos calculan y usan el valor por defecto', () => {
    for (const method of ['orElse', 'orElseGet'] as const) {
      const run = runFallback(method, false);
      expect(run.defaultComputed).toBe(true);
      expect(run.defaultUsed).toBe(true);
      expect(run.result).toBe('Invitado');
    }
  });

  it('orElseGet con Optional vacío consulta primero el Optional y luego llama a get()', () => {
    const run = runFallback('orElseGet', false);
    expect(run.log[0]).toMatch(/orElseGet/);
    expect(run.log[1]).toMatch(/nombrePorDefecto/);
  });
});
