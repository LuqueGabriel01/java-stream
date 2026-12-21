import { useId, useMemo, useState } from 'react';
import { SimStream, printedLines, type Value } from '@/engine/stream';
import styles from './Functional.module.css';

const PEEK = 's -> System.out.println("peek: " + s)';
const FILTER = 's -> s.length() > 3';
const FOR_EACH = 's -> System.out.println("forEach: " + s)';

const pipeline = SimStream.of('Ana', 'Luis', 'Marta')
  .peek(PEEK, (s: Value) => `peek: ${s}`)
  .filter(FILTER, (s: Value) => String(s).length > 3);

/**
 * peek y forEach reciben un Consumer. La salida de consola la calcula el motor de
 * streams, así que respeta la pereza y el orden elemento a elemento de Java.
 */
export default function ConsumerStreamDemo() {
  const [withTerminal, setWithTerminal] = useState(true);
  const toggleId = useId();

  const printed = useMemo(
    () => (withTerminal ? printedLines(pipeline.forEach(FOR_EACH, (s: Value) => `forEach: ${s}`).events) : []),
    [withTerminal],
  );

  const code = [
    'Stream.of("Ana", "Luis", "Marta")',
    `      .peek(${PEEK})`,
    withTerminal ? `      .filter(${FILTER})` : `      .filter(${FILTER});`,
    ...(withTerminal ? [`      .forEach(${FOR_EACH});`] : []),
  ];

  return (
    <div className={styles.playground}>
      <div className={styles.actions}>
        <label htmlFor={toggleId} className={styles.toggle}>
          <input
            id={toggleId}
            type="checkbox"
            checked={withTerminal}
            onChange={(e) => setWithTerminal(e.target.checked)}
          />
          Incluir la operación terminal <code>forEach</code>
        </label>
      </div>

      <div className={styles.columns}>
        <figure className={styles.codeFigure}>
          <figcaption className={styles.caption}>Código Java</figcaption>
          <pre tabIndex={0} aria-label="Código Java del stream">
            <code>
              {code.map((line, i) => (
                <span key={i} className={styles.line}>
                  {line}
                  {'\n'}
                </span>
              ))}
            </code>
          </pre>
        </figure>

        <div className={styles.effectPanel}>
          <p className={styles.caption}>Consola</p>
          {printed.length === 0 ? (
            <p className={styles.effectEmpty}>
              (vacía) Sin operación terminal el stream no se ejecuta, así que el Consumer de <code>peek</code> nunca se
              llama.
            </p>
          ) : (
            <ol className={styles.console}>
              {printed.map((line, i) => (
                <li key={i}>{line}</li>
              ))}
            </ol>
          )}
        </div>
      </div>

      {withTerminal ? (
        <p className={styles.note}>
          Fíjate en el orden: <code>peek: Luis</code> va seguido de <code>forEach: Luis</code> antes de que aparezca{' '}
          <code>Marta</code>. Cada nombre recorre todo el pipeline antes de que entre el siguiente. <code>Ana</code> no
          pasa el filtro, así que solo aparece en <code>peek</code>.
        </p>
      ) : null}

      <p className="sr-only" aria-live="polite" aria-atomic="true">
        {withTerminal ? `La consola muestra: ${printed.join(', ')}.` : 'Sin forEach la consola queda vacía.'}
      </p>
    </div>
  );
}
