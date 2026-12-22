import type { PipelineDefinition, Reduction, TraceEvent, Value } from '@/engine/stream/simulation/types';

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
    case 'flatMap':
      return event.outputs.length === 0
        ? `${opCode(event.stage)} convierte ${formatValue(event.input.value)} en un stream vacío: de este elemento no sale nada.`
        : `${opCode(event.stage)} convierte ${formatValue(event.input.value)} en un stream de ${event.outputs.length} ${event.outputs.length === 1 ? 'elemento' : 'elementos'}: ${formatList(event.outputs.map((o) => o.value))}.`;
    case 'flat-emit':
      return `flatMap entrega ${formatValue(event.item.value)} (${event.index + 1} de ${event.total}) al resto del pipeline.`;
    case 'peek':
      return `${opCode(event.stage)} ve ${formatValue(event.item.value)} e imprime "${event.printed}". El elemento sigue sin cambios.`;
    case 'consume':
      return `${def.terminal.code} consume ${formatValue(event.item.value)} e imprime "${event.printed}".`;
    case 'buffer':
      return `${opCode(event.stage)} guarda ${formatValue(event.item.value)}. No puede emitir nada hasta haber visto todos los elementos.`;
    case 'sort':
      return `La fuente se ha agotado: ${opCode(event.stage)} ordena su buffer ${formatList(event.items.map((i) => i.value))} y empieza a emitir.`;
    case 'limit':
      return event.passed
        ? `${opCode(event.stage)} deja pasar ${formatValue(event.item.value)}. Quedan ${event.remaining}.`
        : `${opCode(event.stage)} ya alcanzó el máximo: descarta ${formatValue(event.item.value)}.`;
    case 'cancel':
      if (event.stage === -1) return 'Cortocircuito: ya no se necesitan más elementos, la fuente deja de leer.';
      return def.ops[event.stage]?.kind === 'flatMap'
        ? `Cortocircuito: ${opCode(event.stage)} deja de entregar lo que le queda de su stream interno porque ya no se necesitan más elementos.`
        : `Cortocircuito: ${opCode(event.stage)} deja de emitir porque ya no se necesitan más elementos.`;
    case 'collect':
      return `${def.terminal.code} añade ${formatValue(event.item.value)} al resultado.`;
    case 'reduce-init':
      return `${def.terminal.code} prepara el acumulador con el valor identidad ${formatValue(event.value)}, antes de leer ningún elemento.`;
    case 'reduce-first':
      return `Sin valor identidad, el primer elemento (${formatValue(event.item.value)}) pasa a ser el acumulador. Todavía no se llama al BinaryOperator.`;
    case 'accumulate':
      return `Se llama al BinaryOperator con (${formatValue(event.before)}, ${formatValue(event.item.value)}) y devuelve ${formatValue(event.after)}: es el nuevo acumulador.`;
    case 'end':
      if (def.terminal.kind === 'forEach') return 'Fin. forEach devuelve void: el único efecto es lo que hizo el Consumer.';
      if (event.reduction) return `Fin. ${def.terminal.code} devuelve ${formatReduction(event.reduction)}.`;
      return `Fin. Resultado: ${formatList(event.result)}.`;
  }
}

/** Como lo imprimiría Java: `10`, `Optional[10]` u `Optional.empty`. */
export function formatReduction(r: Reduction): string {
  if (r.kind === 'value') return formatValue(r.value);
  // Optional.toString() no pone comillas a los String: Optional[Ana]
  return r.value === null ? 'Optional.empty' : `Optional[${r.value}]`;
}
