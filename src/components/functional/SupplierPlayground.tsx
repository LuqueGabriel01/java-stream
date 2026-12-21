import { useId, useState } from 'react';
import {
  MAX_SUPPLIER_CALLS,
  sameObject,
  supplierExamples,
  type SupplierExampleId,
} from '../../engine/functional/supplier';
import { FunctionalMachine } from './FunctionalMachine';
import styles from './Functional.module.css';

const ORDER: readonly SupplierExampleId[] = ['constant', 'counter', 'newList'];

/** Animación de Supplier: no entra nada y, con cada get(), sale un valor. */
export default function SupplierPlayground() {
  const [exampleId, setExampleId] = useState<SupplierExampleId>('constant');
  const [count, setCount] = useState(0);
  const groupName = useId();

  const example = supplierExamples[exampleId];
  // Toda la lógica está en el motor: aquí solo se pide "qué sale tras N llamadas".
  const outputs = example.calls(count);
  const last = outputs.at(-1) ?? null;
  const first = outputs[0];
  const second = outputs[1];

  function choose(id: SupplierExampleId) {
    setExampleId(id);
    setCount(0);
  }

  const lines = [...example.setup, example.declaration, ...outputs.map((o) => o.callCode)];
  const declarationLine = example.setup.length;

  return (
    <div className={styles.playground}>
      <fieldset className={styles.choices}>
        <legend>Elige un Supplier</legend>
        {ORDER.map((id) => (
          <label key={id} className={styles.choice}>
            <input
              type="radio"
              name={groupName}
              value={id}
              checked={exampleId === id}
              onChange={() => choose(id)}
            />
            <span>
              <strong>{supplierExamples[id].title}</strong>
              <code>{supplierExamples[id].implementation}</code>
            </span>
          </label>
        ))}
      </fieldset>

      <FunctionalMachine
        interfaceName={`Supplier<${example.javaType}>`}
        method={`${example.javaType} get()`}
        implementation={example.implementation}
        inputs={[]}
        output={{
          label: last ? `get() nº ${last.call}` : 'Aún no se ha llamado',
          value: last?.text ?? null,
          animationKey: `${exampleId}-${count}`,
        }}
        active={count > 0}
      />

      <div className={styles.actions}>
        <button
          type="button"
          className={styles.primary}
          onClick={() => setCount((c) => Math.min(c + 1, MAX_SUPPLIER_CALLS))}
          disabled={count >= MAX_SUPPLIER_CALLS}
        >
          Llamar <code>{example.variable}.get()</code>
        </button>
        <button type="button" onClick={() => setCount(0)} disabled={count === 0}>
          Reiniciar
        </button>
      </div>

      <div className={styles.columns}>
        <figure className={styles.codeFigure}>
          <figcaption className={styles.caption}>Código Java</figcaption>
          <pre tabIndex={0} aria-label="Código Java del ejemplo">
            <code>
              {lines.map((line, i) => (
                <span
                  key={`${exampleId}-${i}`}
                  className={i === lines.length - 1 && count > 0 ? `${styles.line} ${styles.lineActive}` : styles.line}
                >
                  {line}
                  {i > declarationLine ? <span className={styles.comment}>{`  // ${outputs[i - declarationLine - 1]!.text}`}</span> : null}
                  {'\n'}
                </span>
              ))}
            </code>
          </pre>
        </figure>

        <div className={styles.historyBox}>
          <p className={styles.caption}>Valores obtenidos</p>
          {outputs.length === 0 ? (
            <p className={styles.muted}>
              Declarar el Supplier no ejecuta nada. Pulsa el botón para llamar a <code>get()</code>.
            </p>
          ) : (
            <ol className={styles.history}>
              {outputs.map((o) => (
                <li key={o.call}>
                  <span className={styles.historyCall}>r{o.call}</span>
                  <code>{o.text}</code>
                </li>
              ))}
            </ol>
          )}
          {first && second ? (
            <p className={styles.identity}>
              <code>r1 == r2</code> → <strong>{String(sameObject(first, second))}</strong>
            </p>
          ) : null}
          <p className={styles.note}>{example.note}</p>
        </div>
      </div>

      <p className="sr-only" aria-live="polite" aria-atomic="true">
        {last ? `La llamada número ${last.call} a get() devuelve ${last.text}.` : ''}
      </p>
    </div>
  );
}
