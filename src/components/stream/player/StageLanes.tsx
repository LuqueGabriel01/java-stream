import {
  formatReduction,
  formatValue,
  type PipelineDefinition,
  type Snapshot,
  type StageIndex,
  type Token,
} from '@/engine/stream';
import { Stable } from '@/components/common/Stable';
import styles from './StageLanes.module.css';

interface Props {
  definition: PipelineDefinition;
  snapshot: Snapshot;
  /** Estado en cada paso de la traza: sirve para reservar el alto máximo de cada carril. */
  allSnapshots: readonly Snapshot[];
}

const STATUS_TEXT: Record<Token['status'], string> = {
  arriving: 'entra',
  passed: '✓ pasa',
  dropped: '✗ descartado',
  transformed: '→ transformado',
  peeked: '◉ observado, sigue igual',
  collected: '✓ recogido',
  consumed: '✓ consumido',
  accumulated: '⊕ acumulado',
  expanded: '→ se convierte en un stream',
  emitted: '→ sale del flatMap',
};

function statusText(token: Token): string {
  if (token.status !== 'expanded') return STATUS_TEXT[token.status];
  const n = token.count ?? 0;
  return n === 0 ? '✗ stream vacío: no sale nada' : `→ se convierte en ${n} ${n === 1 ? 'elemento' : 'elementos'}`;
}

function TokenChip({ token }: { token: Token }) {
  return (
    <div className={`${styles.token} ${styles[`token_${token.status}`]}`}>
      <span className={styles.tokenValue}>
        {token.previous ? (
          <>
            <span className={styles.tokenPrevious}>{formatValue(token.previous.value)}</span>
            <span aria-hidden="true"> → </span>
            <span className="sr-only"> se convierte en </span>
          </>
        ) : null}
        {formatValue(token.item.value)}
      </span>
      <span className={styles.tokenStatus}>{statusText(token)}</span>
    </div>
  );
}

/** Ficha del elemento en curso, si está en esta etapa. `key={step}` relanza la animación al cambiar de paso. */
function Slot({ snapshot, stage }: { snapshot: Snapshot; stage: StageIndex }) {
  const { token, step } = snapshot;
  return (
    <div className={styles.slot} key={token?.stage === stage ? step : 'empty'}>
      {token?.stage === stage ? <TokenChip token={token} /> : null}
    </div>
  );
}

/** Lo que identifica visualmente la ficha de una etapa (para no duplicar copias iguales). */
function tokenKey(s: Snapshot, stage: StageIndex): string {
  const t = s.token;
  return t?.stage === stage ? `${t.status}:${t.item.value}:${t.previous?.value ?? ''}` : '-';
}
const ids = (items: readonly { id: number }[]) => items.map((i) => i.id).join(',');

function SourceBody({ s, definition }: { s: Snapshot; definition: PipelineDefinition }) {
  return (
    <>
      <ul className={styles.chips} aria-label="Elementos pendientes de leer">
        {s.pending.map((item) => (
          <li key={item.id} className={s.cancelled ? `${styles.chip} ${styles.chipUnread}` : styles.chip}>
            {formatValue(item.value)}
          </li>
        ))}
      </ul>
      {s.cancelled && s.pending.length > 0 ? <p className={styles.laneNote}>Nunca se leerán (cortocircuito)</p> : null}
      {s.pending.length === 0 ? (
        <p className={styles.laneNote}>{definition.source.length === 0 ? 'Stream vacío' : 'Fuente agotada'}</p>
      ) : null}
      <Slot snapshot={s} stage={-1} />
    </>
  );
}

function OpBody({ s, stage, isFlatMap }: { s: Snapshot; stage: StageIndex; isFlatMap: boolean }) {
  const buffer = s.buffers.get(stage);
  const cut = s.cancelledStages.has(stage);
  return (
    <>
      {isFlatMap && buffer && buffer.length > 0 && !cut ? (
        <p className={styles.laneNote}>Por entregar del stream interno:</p>
      ) : null}
      {buffer ? (
        <ul className={styles.chips} aria-label={isFlatMap ? 'Elementos del stream interno por entregar' : 'Buffer de sorted'}>
          {buffer.map((item) => (
            <li key={item.id} className={cut ? `${styles.chip} ${styles.chipUnread}` : styles.chip}>
              {formatValue(item.value)}
            </li>
          ))}
        </ul>
      ) : null}
      {cut && buffer && buffer.length > 0 ? <p className={styles.laneNote}>Nunca se entregarán (cortocircuito)</p> : null}
      <Slot snapshot={s} stage={stage} />
    </>
  );
}

/** Carril de `reduce`: el acumulador y la última llamada al BinaryOperator. */
function ReduceBody({ s }: { s: Snapshot }) {
  const { current, accumulator, step } = s;
  const reduction = current?.type === 'end' ? current.reduction : null;
  return (
    <>
      <p className={styles.accumulator}>
        <span className={styles.laneNote}>Acumulador</span>
        <span className={styles.accumulatorValue} key={`acc-${step}`}>
          {accumulator === null ? '—' : formatValue(accumulator)}
        </span>
      </p>
      {current?.type === 'accumulate' ? (
        <p className={styles.formula} key={`f-${step}`}>
          op({formatValue(current.before)}, {formatValue(current.item.value)}) = {formatValue(current.after)}
        </p>
      ) : null}
      {current?.type === 'reduce-first' ? (
        <p className={styles.formula} key={`f-${step}`}>
          primer elemento → acumulador (sin llamar a op)
        </p>
      ) : null}
      {reduction ? (
        <p className={styles.laneNote}>
          Devuelve <strong>{formatReduction(reduction)}</strong>
        </p>
      ) : null}
    </>
  );
}

function TerminalBody({ s, definition }: { s: Snapshot; definition: PipelineDefinition }) {
  const stage = definition.ops.length;
  switch (definition.terminal.kind) {
    case 'toList':
      return (
        <>
          <ul className={styles.chips} aria-label="Resultado">
            {s.collected.map((item) => (
              <li key={item.id} className={`${styles.chip} ${styles.chipCollected}`}>
                {formatValue(item.value)}
              </li>
            ))}
          </ul>
          {s.collected.length === 0 ? <p className={styles.laneNote}>Lista vacía</p> : null}
        </>
      );
    case 'forEach':
      return (
        <>
          <Slot snapshot={s} stage={stage} />
          <p className={styles.laneNote}>Devuelve void: no hay resultado</p>
        </>
      );
    case 'reduce':
    case 'reduceOptional':
      return <ReduceBody s={s} />;
  }
}

function terminalKey(s: Snapshot, definition: PipelineDefinition): string {
  const stage = definition.ops.length;
  const c = s.current;
  const formula =
    c?.type === 'accumulate' ? `${c.before},${c.item.value},${c.after}` : c?.type === 'reduce-first' ? 'first' : '';
  const end = c?.type === 'end' && c.reduction ? formatReduction(c.reduction) : '';
  return `${ids(s.collected)}|${tokenKey(s, stage)}|${s.accumulator ?? ''}|${formula}|${end}`;
}

/**
 * Una columna por etapa: fuente, operaciones intermedias y terminal.
 * El contenido de cada carril va en un <Stable>: mide siempre lo que su estado más grande
 * en toda la traza, para que los controles del visor no se muevan al avanzar.
 */
export function StageLanes({ definition, snapshot, allSnapshots }: Props) {
  const activeStage = snapshot.token?.stage ?? null;
  const terminalStage = definition.ops.length;
  const laneClass = (stage: number) => (stage === activeStage ? `${styles.lane} ${styles.laneActive}` : styles.lane);

  return (
    <ol className={styles.lanes} aria-label="Etapas del pipeline">
      <li className={laneClass(-1)}>
        <h3 className={styles.laneTitle}>Fuente</h3>
        <Stable
          className={styles.laneBody}
          all={allSnapshots}
          current={snapshot}
          keyOf={(s) => `${ids(s.pending)}|${s.cancelled}|${tokenKey(s, -1)}`}
          render={(s) => <SourceBody s={s} definition={definition} />}
        />
      </li>

      {definition.ops.map((op, i) => (
        <li key={i} className={laneClass(i)}>
          <h3 className={styles.laneTitle}>
            <code>{op.code}</code>
          </h3>
          <Stable
            className={styles.laneBody}
            all={allSnapshots}
            current={snapshot}
            keyOf={(s) => `${ids(s.buffers.get(i) ?? [])}|${s.cancelledStages.has(i)}|${tokenKey(s, i)}`}
            render={(s) => <OpBody s={s} stage={i} isFlatMap={op.kind === 'flatMap'} />}
          />
        </li>
      ))}

      <li className={laneClass(terminalStage)}>
        <h3 className={styles.laneTitle}>
          <code>{definition.terminal.code}</code>
        </h3>
        <Stable
          className={styles.laneBody}
          all={allSnapshots}
          current={snapshot}
          keyOf={(s) => terminalKey(s, definition)}
          render={(s) => <TerminalBody s={s} definition={definition} />}
        />
      </li>
    </ol>
  );
}
