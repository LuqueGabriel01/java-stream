import { useId, useMemo, useRef, useState } from 'react';
import { intermediateBlocks, sources, terminalBlocks, type Block } from '@/engine/stream/playground/blocks';
import {
  addBlock,
  analyze,
  availability,
  draftKey,
  elementTypeAtEnd,
  resultTypeAtEnd,
  removeBlock,
  run,
  type Draft,
} from '@/engine/stream/playground/compose';
import { PipelineView } from '@/components/stream/player/PipelinePlayer';
import styles from './StreamPlayground.module.css';

const EXAMPLE: Draft = { sourceId: 'numbers', blockIds: ['filter-even', 'map-times10', 'to-list'] };

/**
 * Playground "Construye tu stream": el usuario encadena piezas predefinidas.
 * Las reglas (terminal al final, tipos que encajan) están en engine/stream/playground/compose.ts;
 * aquí solo se pinta y se reacciona a los clics.
 */
export default function StreamPlayground() {
  const [draft, setDraft] = useState<Draft>({ sourceId: 'numbers', blockIds: [] });
  const [announcement, setAnnouncement] = useState('');
  const pipelineHeading = useRef<HTMLHeadingElement>(null);
  const sourceName = useId();

  const analysis = analyze(draft);
  const key = draftKey(draft);
  // Solo se recalcula la traza cuando cambia el pipeline (la clave lo identifica).
  const trace = useMemo(() => (analyze(draft).canRun ? run(draft) : null), [key]);
  const currentType = analysis.types.at(-1)!;
  const locked = analysis.terminal !== null;

  /** Tras un cambio que hace desaparecer el botón pulsado, el foco va al título del pipeline. */
  function focusPipeline() {
    requestAnimationFrame(() => pipelineHeading.current?.focus());
  }

  function add(block: Block) {
    const next = addBlock(draft, block.id);
    setDraft(next);
    const a = analyze(next);
    setAnnouncement(
      block.kind === 'terminal'
        ? `Añadida la operación terminal ${block.code}. El pipeline ya se puede ejecutar y no admite más piezas.`
        : `Añadido ${block.code}. Ahora el stream es Stream<${a.types.at(-1)}>.`,
    );
    if (block.kind === 'terminal') focusPipeline();
  }

  function remove(index: number) {
    const removed = analysis.blocks[index]!;
    const next = removeBlock(draft, index);
    setDraft(next);
    const a = analyze(next);
    setAnnouncement(
      `Quitado ${removed.code}.${a.issues.length ? ' Hay piezas que ya no encajan: están marcadas.' : ''}`,
    );
    focusPipeline();
  }

  function setSource(sourceId: string) {
    setDraft({ sourceId, blockIds: [] });
    setAnnouncement('Fuente cambiada. El pipeline se ha vaciado.');
  }

  const palette = (title: string, blocks: readonly Block[]) => (
    <section className={styles.group} aria-label={title}>
      <h3 className={styles.groupTitle}>{title}</h3>
      <ul className={styles.blocks}>
        {blocks.map((b) => {
          const av = availability(draft, b.id);
          return (
            <li key={b.id}>
              <button
                type="button"
                className={b.kind === 'terminal' ? `${styles.block} ${styles.blockTerminal}` : styles.block}
                disabled={!av.ok}
                onClick={() => add(b)}
              >
                <code>{b.code}</code>
                <span className={styles.blockHint}>{b.hint}</span>
                {/* Si hay terminal, el motivo se explica una sola vez arriba; si no, en cada pieza. */}
                {!av.ok && !locked ? <span className={styles.blockReason}>{av.reason}</span> : null}
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );

  return (
    <div className={styles.playground}>
      <fieldset className={styles.sources}>
        <legend>1. Elige la fuente</legend>
        {sources.map((s) => (
          <label key={s.id} className={styles.source}>
            <input
              type="radio"
              name={sourceName}
              value={s.id}
              checked={draft.sourceId === s.id}
              onChange={() => setSource(s.id)}
            />
            <span>
              <strong>{s.label}</strong>
              <code>Stream&lt;{s.type}&gt;</code>
            </span>
          </label>
        ))}
      </fieldset>

      <section className={styles.pipelineBox} aria-labelledby="tu-pipeline">
        <h3 id="tu-pipeline" className={styles.groupTitle} ref={pipelineHeading} tabIndex={-1}>
          2. Tu pipeline
        </h3>
        <ol className={styles.pipeline}>
          <li className={styles.piece}>
            <code>Stream.of({analysis.source.values.map((v) => (typeof v === 'string' ? `"${v}"` : v)).join(', ')})</code>
          </li>
          {analysis.blocks.map((b, i) => {
            const issue = analysis.issues.find((x) => x.index === i);
            return (
              <li key={`${i}-${b.id}`} className={styles.step}>
                <span className={styles.type}>{`Stream<${analysis.types[i]}>`} →</span>
                <span
                  className={[
                    styles.piece,
                    b.kind === 'terminal' ? styles.pieceTerminal : '',
                    issue ? styles.pieceError : '',
                  ].join(' ')}
                >
                  <code>.{b.code}</code>
                  <button type="button" className={styles.remove} onClick={() => remove(i)} aria-label={`Quitar ${b.code}`}>
                    ✕
                  </button>
                </span>
                {issue ? <span className={styles.issue}>✗ {issue.message}</span> : null}
              </li>
            );
          })}
          {!locked ? (
            <li className={styles.step}>
              <span className={styles.type}>{`Stream<${currentType}>`} →</span>
              <span className={`${styles.piece} ${styles.piecePending}`}>falta la operación terminal</span>
            </li>
          ) : null}
        </ol>
        <div className={styles.actions}>
          <button type="button" onClick={() => setDraft({ ...draft, blockIds: [] })} disabled={draft.blockIds.length === 0}>
            Vaciar
          </button>
          <button
            type="button"
            onClick={() => {
              setDraft(EXAMPLE);
              setAnnouncement('Cargado el ejemplo filter → map → toList.');
            }}
          >
            Cargar ejemplo: filter → map → toList
          </button>
        </div>
      </section>

      <div className={styles.palette}>
        <p className={styles.paletteTitle}>3. Añade piezas</p>
        {locked ? (
          <p className={styles.lockedNote} role="note">
            <strong>El pipeline ya tiene operación terminal ({analysis.terminal!.code}).</strong> En Java, después de la
            operación terminal el stream está consumido y no se puede encadenar nada más. Quita la terminal (✕) si quieres
            seguir añadiendo piezas.
          </p>
        ) : null}
        <div className={styles.groups}>
          {palette('Operaciones intermedias', intermediateBlocks)}
          {palette('Operaciones terminales', terminalBlocks)}
        </div>
      </div>

      <section className={styles.result} aria-label="Ejecución">
        <p className={styles.paletteTitle}>4. Ejecútalo paso a paso</p>
        {trace ? (
          <PipelineView
            key={key}
            trace={trace}
            elementType={elementTypeAtEnd(draft)}
            resultType={resultTypeAtEnd(draft)}
            title="construido por ti"
          />
        ) : (
          <p className={styles.waiting}>
            {analysis.issues.length > 0
              ? 'Hay piezas que no encajan (en rojo): quítalas para poder ejecutar el pipeline.'
              : 'Añade una operación terminal (toList, forEach, reduce o collect) para poner el pipeline en marcha. Sin ella, en Java no se ejecuta nada: las operaciones intermedias son perezosas.'}
          </p>
        )}
      </section>

      <p className="sr-only" aria-live="polite" aria-atomic="true">
        {announcement}
      </p>
    </div>
  );
}
