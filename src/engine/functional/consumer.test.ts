import { describe, expect, it } from 'vitest';
import { CONSUMER_INPUTS, EMPTY_WORLD, andThen, consumerExamples } from './consumer';

describe('Consumer', () => {
  it('declararlo no tiene efectos: sin llamadas el mundo sigue vacío', () => {
    for (const example of Object.values(consumerExamples)) {
      expect(example.calls(0)).toEqual([]);
    }
  });

  it('System.out::println solo escribe en la consola', () => {
    const calls = consumerExamples.print.calls(2);
    expect(calls.at(-1)!.world).toEqual({ console: ['Ana', 'Luis'], list: [] });
    expect(calls.map((c) => c.callCode)).toEqual(['imprimir.accept("Ana");', 'imprimir.accept("Luis");']);
  });

  it('invitados::add modifica la lista externa y descarta el boolean de List.add', () => {
    const calls = consumerExamples.addToList.calls(3);
    expect(calls.at(-1)!.world).toEqual({ console: [], list: ['Ana', 'Luis', 'Marta'] });
    expect(calls[0]!.effects[0]).toMatch(/descarta/);
  });

  it('andThen ejecuta los dos Consumers en orden y con el mismo argumento', () => {
    const [first] = consumerExamples.andThen.calls(1);
    expect(first!.effects).toHaveLength(2);
    expect(first!.effects[0]).toMatch(/^System\.out\.println\("Ana"\)/);
    expect(first!.effects[1]).toMatch(/^invitados\.add\("Ana"\)/);
    expect(first!.world).toEqual({ console: ['Ana'], list: ['Ana'] });
  });

  it('andThen respeta el orden de composición', () => {
    const log = (tag: string) => (w: typeof EMPTY_WORLD, t: string) => ({
      world: { ...w, console: [...w.console, `${tag}:${t}`] },
      effects: [tag],
    });
    expect(andThen(log('A'), log('B'))(EMPTY_WORLD, 'x').world.console).toEqual(['A:x', 'B:x']);
    expect(andThen(log('B'), log('A'))(EMPTY_WORLD, 'x').world.console).toEqual(['B:x', 'A:x']);
  });

  it('cada llamada guarda una foto del mundo (estados anteriores intactos)', () => {
    const calls = consumerExamples.addToList.calls(2);
    expect(calls[0]!.world.list).toEqual(['Ana']);
    expect(calls[1]!.world.list).toEqual(['Ana', 'Luis']);
  });

  it('genera la declaración Java', () => {
    expect(consumerExamples.andThen.declaration).toBe('Consumer<String> ambos = imprimir.andThen(apuntar);');
  });

  it('rechaza más llamadas que entradas disponibles', () => {
    expect(() => consumerExamples.print.calls(CONSUMER_INPUTS.length + 1)).toThrow(RangeError);
  });
});
