/**
 * Reglas para componer un pipeline con las piezas del playground, como lo haría Java:
 *  - después de la operación terminal no se puede añadir nada (el stream ya está consumido);
 *  - cada pieza necesita un tipo de elemento concreto (Integer o String);
 *  - solo se puede ejecutar si hay terminal y todas las piezas encajan.
 * Funciones puras sobre un borrador inmutable. TS puro: sin React ni DOM.
 */
import { SimStream } from '@/engine/stream/simulation/stream';
import type { Trace } from '@/engine/stream/simulation/types';
import {
  findBlock,
  findSource,
  type Block,
  type ElementType,
  type Source,
  type TerminalBlock,
} from '@/engine/stream/playground/blocks';

export const MAX_INTERMEDIATE = 6;

/** Lo que el usuario ha montado: una fuente y una lista de piezas (la terminal, si existe, va la última). */
export interface Draft {
  readonly sourceId: string;
  readonly blockIds: readonly string[];
}

export interface Issue {
  /** Posición de la pieza con problema en `blockIds`. */
  readonly index: number;
  readonly message: string;
}

export interface Analysis {
  readonly source: Source;
  readonly blocks: readonly Block[];
  /** Tipo de elemento antes de cada pieza y al final: types[i] es lo que recibe blocks[i]. */
  readonly types: readonly ElementType[];
  readonly terminal: TerminalBlock | null;
  readonly issues: readonly Issue[];
  readonly canRun: boolean;
}

export type Availability = { readonly ok: true } | { readonly ok: false; readonly reason: string };

const stream = (t: ElementType) => `Stream<${t}>`;

export function analyze(draft: Draft): Analysis {
  const source = findSource(draft.sourceId);
  if (!source) throw new Error(`Fuente desconocida: ${draft.sourceId}`);
  const blocks = draft.blockIds.map((id) => {
    const b = findBlock(id);
    if (!b) throw new Error(`Pieza desconocida: ${id}`);
    return b;
  });

  const types: ElementType[] = [source.type];
  const issues: Issue[] = [];
  let current = source.type;
  let terminal: TerminalBlock | null = null;

  blocks.forEach((b, index) => {
    if (terminal) {
      issues.push({ index, message: 'Va después de la operación terminal: el stream ya está consumido.' });
    } else if (b.accepts !== 'any' && b.accepts !== current) {
      issues.push({ index, message: `Necesita un ${stream(b.accepts)}, pero aquí el stream es ${stream(current)}.` });
    }
    if (b.kind === 'terminal') terminal ??= b;
    else if (b.produces !== 'same') current = b.produces;
    types.push(current);
  });

  return { source, blocks, types, terminal, issues, canRun: terminal !== null && issues.length === 0 };
}

/** ¿Se puede añadir esta pieza al final del borrador? Si no, por qué. */
export function availability(draft: Draft, blockId: string): Availability {
  const a = analyze(draft);
  const block = findBlock(blockId);
  if (!block) return { ok: false, reason: 'Pieza desconocida.' };
  if (a.terminal) {
    return {
      ok: false,
      reason: `Ya hay una operación terminal (${a.terminal.code}). Después de ella el stream está consumido: quítala si quieres añadir más piezas.`,
    };
  }
  if (a.issues.length > 0) return { ok: false, reason: 'Primero arregla la pieza marcada en rojo.' };
  const current = a.types.at(-1)!;
  if (block.accepts !== 'any' && block.accepts !== current) {
    return { ok: false, reason: `Necesita un ${stream(block.accepts)} y ahora tienes un ${stream(current)}.` };
  }
  const intermediates = a.blocks.filter((b) => b.kind === 'intermediate').length;
  if (block.kind === 'intermediate' && intermediates >= MAX_INTERMEDIATE) {
    return { ok: false, reason: `Como mucho ${MAX_INTERMEDIATE} operaciones intermedias en este taller.` };
  }
  return { ok: true };
}

export function addBlock(draft: Draft, blockId: string): Draft {
  const av = availability(draft, blockId);
  if (!av.ok) throw new Error(av.reason);
  return { ...draft, blockIds: [...draft.blockIds, blockId] };
}

export function removeBlock(draft: Draft, index: number): Draft {
  return { ...draft, blockIds: draft.blockIds.filter((_, i) => i !== index) };
}

/** Tipo de los elementos al llegar a la terminal (para el código Java mostrado). */
export function elementTypeAtEnd(draft: Draft): ElementType {
  const a = analyze(draft);
  const terminalIndex = a.blocks.findIndex((b) => b.kind === 'terminal');
  return a.types[terminalIndex >= 0 ? terminalIndex : a.types.length - 1]!;
}

/**
 * Tipo Java del resultado según la pieza terminal (p. ej. `Map<Integer, List<String>>`), o
 * undefined si no hay terminal o es `void`. Lo fija la pieza, como el compilador: no depende de los datos.
 */
export function resultTypeAtEnd(draft: Draft): string | undefined {
  const { terminal } = analyze(draft);
  return terminal?.resultType(elementTypeAtEnd(draft)) ?? undefined;
}

/** Ejecuta el pipeline en el simulador. Solo si `analyze(draft).canRun`. */
export function run(draft: Draft): Trace {
  const a = analyze(draft);
  if (!a.canRun || !a.terminal) throw new Error('El pipeline no se puede ejecutar todavía.');
  let s = SimStream.of(...a.source.values);
  for (const b of a.blocks) if (b.kind === 'intermediate') s = b.apply(s);
  return a.terminal.run(s);
}

/** Clave estable del borrador (para reiniciar el visor cuando cambia). */
export function draftKey(draft: Draft): string {
  return `${draft.sourceId}:${draft.blockIds.join('>')}`;
}
