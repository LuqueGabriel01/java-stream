import { useId, useState } from 'react';
import { captureScenarios } from '@/engine/lambda/lambdaContent';
import { InlineCode } from '@/components/common/InlineCode';
import ui from './shared.module.css';
import styles from './CaptureDemo.module.css';

/** Variables capturadas: qué compila y qué no, con el error real de javac. */
export default function CaptureDemo() {
  const [selected, setSelected] = useState(captureScenarios[0]!.id);
  const groupName = useId();
  const scenario = captureScenarios.find((s) => s.id === selected) ?? captureScenarios[0]!;

  return (
    <section className={ui.panel} aria-label="Variables capturadas">
      <fieldset className={styles.tabs}>
        <legend className="sr-only">Elige un caso</legend>
        {captureScenarios.map((s) => (
          <label key={s.id} className={styles.tab}>
            <input
              type="radio"
              name={groupName}
              value={s.id}
              checked={selected === s.id}
              onChange={() => setSelected(s.id)}
            />
            <span>{s.title}</span>
          </label>
        ))}
      </fieldset>

      <div className={styles.columns}>
        <div>
          <pre className={scenario.compiles ? ui.code : `${ui.code} ${styles.codeError}`}>
            <code>{scenario.code}</code>
          </pre>
          <p className={scenario.compiles ? styles.compileOk : styles.compileError} aria-live="polite">
            {scenario.compiles ? '✓ Compila' : '✗ No compila'}
          </p>
          {scenario.error ? (
            <pre className={styles.javacError}>
              <code>error: {scenario.error}</code>
            </pre>
          ) : null}
        </div>
        <div className={styles.side}>
          <p>
            <InlineCode text={scenario.explanation} />
          </p>
          {scenario.fix ? (
            <>
              <p className={ui.caption}>En su lugar</p>
              <pre className={`${ui.code} ${styles.codeOk}`}>
                <code>{scenario.fix}</code>
              </pre>
            </>
          ) : null}
        </div>
      </div>
    </section>
  );
}
