import {
  collectorFormula,
  exceptionMessage,
  exceptionName,
  formatCollection,
  formatKey,
  formatList,
  formatReduction,
  formatValue,
  type Key,
  type PipelineDefinition,
  type SimCollector,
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
  thrown: '✗ lanza una excepción',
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
  // Tras un cortocircuito o una excepción, lo que queda en la fuente ya no se leerá nunca.
  const unread = s.cancelled || s.exception !== null;
  return (
    <>
      <ul className={styles.chips} aria-label="Elementos pendientes de leer">
        {s.pending.map((item) => (
          <li key={item.id} className={unread ? `${styles.chip} ${styles.chipUnread}` : styles.chip}>
            {formatValue(item.value)}
          </li>
        ))}
      </ul>
      {unread && s.pending.length > 0 ? (
        <p className={styles.laneNote}>
          {s.cancelled ? 'Nunca se leerán (cortocircuito)' : 'Nunca se leerán (se lanzó una excepción)'}
        </p>
      ) : null}
      {s.pending.length === 0 ? (
        <p className={styles.laneNote}>{definition.source.length === 0 ? 'Stream vacío' : 'Fuente agotada'}</p>
      ) : null}
      <Slot snapshot={s} stage={-1} />
    </>
  );
}

function OpBody({ s, stage, isFlatMap }: { s: Snapshot; stage: StageIndex; isFlatMap: boolean }) {
  const buffer = s.buffers.get(stage);
  const cancelled = s.cancelledStages.has(stage);
  // Tras un cortocircuito o una excepción, lo que queda en el buffer ya no se entregará.
  const cut = cancelled || s.exception !== null;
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
      {cut && buffer && buffer.length > 0 ? (
        <p className={styles.laneNote}>
          {cancelled ? 'Nunca se entregarán (cortocircuito)' : 'Nunca se entregarán (se lanzó una excepción)'}
        </p>
      ) : null}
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

const CONTAINER: Record<SimCollector['kind'], string> = {
  groupingBy: 'HashMap (clave → grupo)',
  partitioningBy: 'Particiones false / true',
  joining: 'StringJoiner',
  toMap: 'HashMap (clave → valor)',
};

/** Clave que acaba de tocar el accumulator (para resaltar su entrada), si la hay. */
function touchedKey(s: Snapshot): Key | undefined {
  const c = s.current;
  return c?.type === 'collector-accept' && 'key' in c.step ? c.step.key : undefined;
}

/** Carril de `collect`: el contenedor del Collector (mapa o texto) y la última operación del accumulator. */
function CollectBody({ s, collector }: { s: Snapshot; collector: SimCollector }) {
  const { current, collector: state, step } = s;
  const formula = current ? collectorFormula(current, collector) : null;
  const touched = touchedKey(s);
  const result = current?.type === 'end' ? current.collection : null;
  return (
    <>
      <p className={styles.laneNote}>{CONTAINER[collector.kind]}</p>
      {state === null ? (
        <p className={styles.laneNote}>— (aún no existe: lo crea el supplier al empezar)</p>
      ) : state.kind === 'text' ? (
        <p className={styles.accumulatorValue} key={`txt-${step}`}>
          {`"${state.text}"`}
        </p>
      ) : state.entries.length === 0 ? (
        <p className={styles.laneNote}>Mapa vacío: {'{}'}</p>
      ) : (
        <ul className={styles.mapEntries} aria-label="Contenido del mapa">
          {state.entries.map((e) => {
            const active = e.key === touched;
            return (
              <li
                key={`${typeof e.key}:${String(e.key)}`}
                className={active ? `${styles.mapEntry} ${styles.mapEntryActive}` : styles.mapEntry}
              >
                <span className={styles.mapKey}>{formatKey(e.key)}</span>
                <span aria-hidden="true"> → </span>
                <span className="sr-only">: </span>
                <span>{Array.isArray(e.value) ? formatList(e.value) : formatValue(e.value as string | number)}</span>
                {active ? <span className="sr-only"> (acaba de cambiar)</span> : null}
              </li>
            );
          })}
        </ul>
      )}
      {formula ? (
        <p className={styles.formula} key={`f-${step}`}>
          {formula}
        </p>
      ) : null}
      {s.exception ? (
        <p className={styles.exception} key={`e-${step}`}>
          <strong>✗ {exceptionName(s.exception)}</strong>
          <span className={styles.exceptionMessage}>{exceptionMessage(s.exception)}</span>
          <span>No hay resultado.</span>
        </p>
      ) : null}
      {result ? (
        <p className={styles.laneNote}>
          Devuelve <strong>{formatCollection(result)}</strong>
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
    case 'collect':
      return <CollectBody s={s} collector={definition.terminal.collector} />;
  }
}

function terminalKey(s: Snapshot, definition: PipelineDefinition): string {
  const stage = definition.ops.length;
  const c = s.current;
  const { terminal } = definition;
  const formula =
    c?.type === 'accumulate'
      ? `${c.before},${c.item.value},${c.after}`
      : c?.type === 'reduce-first'
        ? 'first'
        : terminal.kind === 'collect' && c
          ? (collectorFormula(c, terminal.collector) ?? '')
          : '';
  const end =
    c?.type === 'end' && c.reduction
      ? formatReduction(c.reduction)
      : c?.type === 'end' && c.collection
        ? formatCollection(c.collection)
        : '';
  const collector = s.collector ? `${JSON.stringify(s.collector)}|${String(touchedKey(s))}` : '';
  return `${ids(s.collected)}|${tokenKey(s, stage)}|${s.accumulator ?? ''}|${formula}|${end}|${collector}|${s.exception ?? ''}`;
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
          keyOf={(s) => `${ids(s.pending)}|${s.cancelled}|${s.exception !== null}|${tokenKey(s, -1)}`}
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
            keyOf={(s) => `${ids(s.buffers.get(i) ?? [])}|${s.cancelledStages.has(i)}|${s.exception !== null}|${tokenKey(s, i)}`}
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
