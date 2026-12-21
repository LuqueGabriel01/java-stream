import { useId, useMemo, type KeyboardEvent } from 'react';
import { describeEvent, snapshotAt, stageOfEvent, toJavaLines } from '@/engine/stream';
import { examples, type ExampleId } from '@/data/streamExamples';
import { CodePanel } from './CodePanel';
import { StageLanes } from './StageLanes';
import { SPEEDS, usePlayer } from './usePlayer';
import styles from './PipelinePlayer.module.css';

interface Props {
  exampleId: ExampleId;
}

/**
 * Visor paso a paso de un pipeline.
 * Toda la simulación ocurre en el motor (`src/engine`); aquí solo se pinta.
 */
export default function PipelinePlayer({ exampleId }: Props) {
  const example = examples[exampleId];
  // La traza se calcula una sola vez: reproducir = moverse por esta lista.
  const trace = useMemo(() => example.run(), [example]);
  const lines = useMemo(() => toJavaLines(trace), [trace]);
  const player = usePlayer(trace.events.length);
  const snapshot = snapshotAt(trace, player.step);
  const terminalStage = trace.definition.ops.length;
  const speedId = useId();

  const activeStage = snapshot.current ? stageOfEvent(snapshot.current, terminalStage) : null;
  // Panel de consola solo si algún Consumer imprime (peek / forEach).
  const printsToConsole = trace.events.some((e) => e.type === 'peek' || e.type === 'consume');
  const printedNow = snapshot.current?.type === 'peek' || snapshot.current?.type === 'consume';
  const narration = snapshot.current
    ? describeEvent(snapshot.current, trace.definition)
    : 'Pulsa «Reproducir» o «Siguiente». Todavía no ha ocurrido nada: sin operación terminal, un stream no hace ningún trabajo.';

  function onKeyDown(e: KeyboardEvent<HTMLElement>) {
    if (e.target instanceof HTMLSelectElement) return;
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      player.next();
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      player.prev();
    }
  }

  return (
    <section className={styles.player} aria-label={`Visor del pipeline ${example.title}`} onKeyDown={onKeyDown}>
      <div className={styles.top}>
        <CodePanel lines={lines} activeStage={activeStage} />
        <div className={styles.narration}>
          <p className={styles.panelTitle}>Qué está pasando</p>
          {/* Mientras se reproduce solo se anuncia al pausar, para no saturar el lector de pantalla. */}
          <p aria-live={player.playing ? 'off' : 'polite'} aria-atomic="true" className={styles.narrationText}>
            {narration}
          </p>
        </div>
      </div>

      <StageLanes definition={trace.definition} snapshot={snapshot} />

      {printsToConsole ? (
        <div className={styles.consolePanel}>
          <p className={styles.panelTitle}>Consola (System.out)</p>
          {snapshot.printed.length === 0 ? (
            <p className={styles.consoleEmpty}>(todavía no se ha impreso nada)</p>
          ) : (
            <ol className={styles.console}>
              {snapshot.printed.map((line, i) => (
                <li key={i} className={i === snapshot.printed.length - 1 && printedNow ? styles.consoleFresh : undefined}>
                  {line}
                </li>
              ))}
            </ol>
          )}
        </div>
      ) : null}

      <div className={styles.controls} role="group" aria-label="Controles de reproducción">
        <button type="button" onClick={player.reset} disabled={player.step === 0} aria-label="Reiniciar">
          <span aria-hidden="true">⏮</span>
        </button>
        <button type="button" onClick={player.prev} disabled={player.step === 0} aria-label="Paso anterior">
          <span aria-hidden="true">◀</span>
        </button>
        <button type="button" className={styles.primary} onClick={player.toggle} aria-pressed={player.playing}>
          <span aria-hidden="true">{player.playing ? '⏸' : '▶'}</span>{' '}
          {player.playing ? 'Pausa' : player.atEnd ? 'Repetir' : 'Reproducir'}
        </button>
        <button type="button" onClick={player.next} disabled={player.atEnd} aria-label="Paso siguiente">
          <span aria-hidden="true">▶▏</span>
        </button>

        <label className={styles.speed} htmlFor={speedId}>
          Velocidad
          <select id={speedId} value={player.speedMs} onChange={(e) => player.setSpeedMs(Number(e.target.value))}>
            {SPEEDS.map((s) => (
              <option key={s.ms} value={s.ms}>
                {s.label}
              </option>
            ))}
          </select>
        </label>

        <div className={styles.progress}>
          <span>
            Paso {snapshot.step} de {snapshot.total}
          </span>
          <progress max={snapshot.total} value={snapshot.step} aria-label="Progreso" />
        </div>
      </div>
      <p className={styles.hint}>
        Consejo: con el foco en el visor, usa las flechas <kbd>←</kbd> <kbd>→</kbd> para moverte paso a paso.
      </p>
    </section>
  );
}
