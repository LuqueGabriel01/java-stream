import { useId, useState } from 'react';
import {
  CONSUMER_INPUTS,
  EMPTY_WORLD,
  consumerExamples,
  type ConsumerExampleId,
} from '@/engine/functional/consumer/consumer';
import { FunctionalMachine } from '@/components/functional/shared/FunctionalMachine';
import ui from '@/components/functional/shared/shared.module.css';
import styles from './Consumer.module.css';

const ORDER: readonly ConsumerExampleId[] = ['print', 'addToList', 'andThen'];

/** Animación de Consumer: entra un valor, no sale nada, pero cambia algo fuera. */
export default function ConsumerPlayground() {
  const [exampleId, setExampleId] = useState<ConsumerExampleId>('print');
  const [count, setCount] = useState(0);
  const groupName = useId();

  const example = consumerExamples[exampleId];
  const calls = example.calls(count);
  const last = calls.at(-1) ?? null;
  const world = last?.world ?? EMPTY_WORLD;
  const nextInput = CONSUMER_INPUTS[count];

  function choose(id: ConsumerExampleId) {
    setExampleId(id);
    setCount(0);
  }

  const lines = [...example.setup, example.declaration, ...calls.map((c) => c.callCode)];

  return (
    <div className={ui.playground}>
      <fieldset className={ui.choices}>
        <legend>Elige un Consumer</legend>
        {ORDER.map((id) => (
          <label key={id} className={ui.choice}>
            <input type="radio" name={groupName} value={id} checked={exampleId === id} onChange={() => choose(id)} />
            <span>
              <strong>{consumerExamples[id].title}</strong>
              <code>{consumerExamples[id].implementation}</code>
            </span>
          </label>
        ))}
      </fieldset>

      <FunctionalMachine
        interfaceName="Consumer<String>"
        method="void accept(String t)"
        implementation={example.implementation}
        inputs={[
          {
            label: last ? `accept() nº ${last.call}` : 'Aún no se ha llamado',
            value: last ? `"${last.input}"` : null,
            animationKey: `${exampleId}-${count}`,
          },
        ]}
        output={null}
        voidText="Nada: devuelve void… pero algo cambia fuera ↓"
        active={count > 0}
      />

      <div className={ui.actions}>
        <button
          type="button"
          className={ui.primary}
          onClick={() => setCount((c) => Math.min(c + 1, CONSUMER_INPUTS.length))}
          disabled={!nextInput}
        >
          {nextInput ? (
            <>
              Llamar <code>{`${example.variable}.accept("${nextInput}")`}</code>
            </>
          ) : (
            'No quedan más nombres'
          )}
        </button>
        <button type="button" onClick={() => setCount(0)} disabled={count === 0}>
          Reiniciar
        </button>
      </div>

      <section aria-label="Efectos secundarios">
        <p className={ui.caption}>Efectos secundarios: lo único observable de un Consumer</p>
        <div className={styles.effects}>
          {example.touches.console ? (
            <div className={styles.effectPanel}>
              <p className={ui.caption}>Consola</p>
              {world.console.length === 0 ? (
                <p className={styles.effectEmpty}>(vacía)</p>
              ) : (
                <ol className={ui.console}>
                  {world.console.map((line, i) => (
                    <li key={`${exampleId}-${i}`} className={i === world.console.length - 1 ? styles.fresh : undefined}>
                      {line}
                    </li>
                  ))}
                </ol>
              )}
            </div>
          ) : null}
          {example.touches.list ? (
            <div className={styles.effectPanel}>
              <p className={ui.caption}>
                Lista externa <code>invitados</code>
              </p>
              <p className={styles.listValue} key={`${exampleId}-${count}`}>
                <span className={count > 0 ? styles.fresh : undefined}>
                  [{world.list.map((s) => `"${s}"`).join(', ')}]
                </span>
              </p>
            </div>
          ) : null}
        </div>
      </section>

      <div className={ui.columns}>
        <figure className={ui.codeFigure}>
          <figcaption className={ui.caption}>Código Java</figcaption>
          <pre tabIndex={0} aria-label="Código Java del ejemplo">
            <code>
              {lines.map((line, i) => (
                <span
                  key={`${exampleId}-${i}`}
                  className={i === lines.length - 1 && count > 0 ? `${ui.line} ${ui.lineActive}` : ui.line}
                >
                  {line}
                  {'\n'}
                </span>
              ))}
            </code>
          </pre>
        </figure>

        <div className={ui.historyBox}>
          <p className={ui.caption}>Qué ha hecho la última llamada</p>
          {last ? (
            <ol className={styles.effectSteps}>
              {last.effects.map((e, i) => (
                <li key={`${count}-${i}`}>{e}</li>
              ))}
            </ol>
          ) : (
            <p className={ui.muted}>
              Declarar el Consumer no hace nada. Pulsa el botón para llamar a <code>accept()</code>.
            </p>
          )}
          <p className={ui.note}>{example.note}</p>
        </div>
      </div>

      <p className="sr-only" aria-live="polite" aria-atomic="true">
        {last ? `accept("${last.input}") no devuelve nada. Efectos: ${last.effects.join('. ')}.` : ''}
      </p>
    </div>
  );
}
