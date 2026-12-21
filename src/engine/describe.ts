import type { PipelineDefinition, TraceEvent, Value } from './types';

export function formatValue(v: Value): string {
  return typeof v === 'string' ? `"${v}"` : String(v);
}

export function formatList(values: readonly Value[]): string {
  return `[${values.map(formatValue).join(', ')}]`;
}

/** Narración en español de cada evento (se usa en pantalla y en la región aria-live). */
export function describeEvent(event: TraceEvent, def: PipelineDefinition): string {
  const opCode = (stage: number) => def.ops[stage]?.code ?? def.terminal.code;
  switch (event.type) {
    case 'begin':
      return `Se invoca ${def.terminal.code}. Hasta ahora no se había ejecutado nada: el stream es perezoso.`;
    case 'pull':
      return `La fuente entrega el elemento ${formatValue(event.item.value)}.`;
    case 'filter':
      return event.passed
        ? `${formatValue(event.item.value)} cumple el predicado de ${opCode(event.stage)}: pasa.`
        : `${formatValue(event.item.value)} no cumple el predicado de ${opCode(event.stage)}: se descarta.`;
    case 'map':
      return `${opCode(event.stage)} transforma ${formatValue(event.input.value)} en ${formatValue(event.output.value)}.`;
    case 'peek':
      return `${opCode(event.stage)} ve ${formatValue(event.item.value)} e imprime "${event.printed}". El elemento sigue sin cambios.`;
    case 'consume':
      return `${def.terminal.code} consume ${formatValue(event.item.value)} e imprime "${event.printed}".`;
    case 'buffer':
      return `sorted() guarda ${formatValue(event.item.value)}. No puede emitir nada hasta haber visto todos los elementos.`;
    case 'sort':
      return `La fuente se ha agotado: sorted() ordena su buffer ${formatList(event.items.map((i) => i.value))} y empieza a emitir.`;
    case 'limit':
      return event.passed
        ? `${opCode(event.stage)} deja pasar ${formatValue(event.item.value)}. Quedan ${event.remaining}.`
        : `${opCode(event.stage)} ya alcanzó el máximo: descarta ${formatValue(event.item.value)}.`;
    case 'cancel':
      return event.stage === -1
        ? 'Cortocircuito: ya no se necesitan más elementos, la fuente deja de leer.'
        : 'Cortocircuito: sorted() deja de emitir porque ya no se necesitan más elementos.';
    case 'collect':
      return `${def.terminal.code} añade ${formatValue(event.item.value)} al resultado.`;
    case 'end':
      return def.terminal.kind === 'forEach'
        ? 'Fin. forEach devuelve void: el único efecto es lo que hizo el Consumer.'
        : `Fin. Resultado: ${formatList(event.result)}.`;
  }
}
