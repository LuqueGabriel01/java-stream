import { formatReduction, formatValue, type PipelineDefinition, type Snapshot, type Token } from '@/engine/stream';
import styles from './PipelinePlayer.module.css';

interface Props {
  definition: PipelineDefinition;
  snapshot: Snapshot;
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
};

/** Carril de `reduce`: muestra el acumulador y la última llamada al BinaryOperator. */
function ReduceLane({ snapshot }: { snapshot: Snapshot }) {
  const { current, accumulator, step } = snapshot;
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

function TokenChip({ token, step }: { token: Token; step: number }) {
  return (
    // `key={step}` en el padre fuerza a React a recrear la ficha y relanzar la animación CSS.
    <div className={`${styles.token} ${styles[`token_${token.status}`]}`} data-step={step}>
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
      <span className={styles.tokenStatus}>{STATUS_TEXT[token.status]}</span>
    </div>
  );
}

/** Una columna por etapa: fuente, operaciones intermedias y terminal. */
export function StageLanes({ definition, snapshot }: Props) {
  const { token, step } = snapshot;
  const terminalStage = definition.ops.length;
  const activeStage = token?.stage ?? null;
  const laneClass = (stage: number) =>
    stage === activeStage ? `${styles.lane} ${styles.laneActive}` : styles.lane;

  return (
    <ol className={styles.lanes} aria-label="Etapas del pipeline">
      <li className={laneClass(-1)}>
        <h3 className={styles.laneTitle}>Fuente</h3>
        <ul className={styles.chips} aria-label="Elementos pendientes de leer">
          {snapshot.pending.map((item) => (
            <li key={item.id} className={snapshot.cancelled ? `${styles.chip} ${styles.chipUnread}` : styles.chip}>
              {formatValue(item.value)}
            </li>
          ))}
        </ul>
        {snapshot.cancelled && snapshot.pending.length > 0 ? (
          <p className={styles.laneNote}>Nunca se leerán (cortocircuito)</p>
        ) : null}
        {snapshot.pending.length === 0 ? (
          <p className={styles.laneNote}>{definition.source.length === 0 ? 'Stream vacío' : 'Fuente agotada'}</p>
        ) : null}
        {token?.stage === -1 ? (
          <div className={styles.slot} key={step}>
            <TokenChip token={token} step={step} />
          </div>
        ) : null}
      </li>

      {definition.ops.map((op, i) => {
        const buffer = snapshot.buffers.get(i);
        return (
          <li key={i} className={laneClass(i)}>
            <h3 className={styles.laneTitle}>
              <code>{op.code}</code>
            </h3>
            {buffer ? (
              <ul className={styles.chips} aria-label="Buffer de sorted">
                {buffer.map((item) => (
                  <li key={item.id} className={styles.chip}>
                    {formatValue(item.value)}
                  </li>
                ))}
              </ul>
            ) : null}
            <div className={styles.slot} key={token?.stage === i ? step : 'empty'}>
              {token?.stage === i ? <TokenChip token={token} step={step} /> : null}
            </div>
          </li>
        );
      })}

      <li className={laneClass(terminalStage)}>
        <h3 className={styles.laneTitle}>
          <code>{definition.terminal.code}</code>
        </h3>
        {definition.terminal.kind === 'toList' ? (
          <>
            <ul className={styles.chips} aria-label="Resultado">
              {snapshot.collected.map((item) => (
                <li key={item.id} className={`${styles.chip} ${styles.chipCollected}`}>
                  {formatValue(item.value)}
                </li>
              ))}
            </ul>
            {snapshot.collected.length === 0 ? <p className={styles.laneNote}>Lista vacía</p> : null}
          </>
        ) : definition.terminal.kind === 'forEach' ? (
          <>
            {token?.stage === terminalStage ? (
              <div className={styles.slot} key={step}>
                <TokenChip token={token} step={step} />
              </div>
            ) : null}
            <p className={styles.laneNote}>Devuelve void: no hay resultado</p>
          </>
        ) : (
          <ReduceLane snapshot={snapshot} />
        )}
      </li>
    </ol>
  );
}
