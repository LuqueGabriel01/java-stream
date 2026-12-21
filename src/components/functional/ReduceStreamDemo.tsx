import { useId, useState } from 'react';
import PipelinePlayer from '../pipeline/PipelinePlayer';
import type { ExampleId } from '../../examples';
import styles from './Functional.module.css';

const VARIANTS: readonly { id: ExampleId; label: string; code: string }[] = [
  { id: 'reduce-identity', label: 'Con identidad', code: 'reduce(0, Integer::sum)' },
  { id: 'reduce-optional', label: 'Sin identidad', code: 'reduce(Integer::sum)' },
  { id: 'reduce-empty', label: 'Stream vacío, sin identidad', code: 'reduce(Integer::sum)' },
];

/** Selector de variantes de reduce sobre el visor paso a paso (la traza sale del motor). */
export default function ReduceStreamDemo() {
  const [variant, setVariant] = useState<ExampleId>('reduce-identity');
  const groupName = useId();

  return (
    <div className={styles.reduceDemo}>
      <fieldset className={styles.choices}>
        <legend>Elige la variante de reduce</legend>
        {VARIANTS.map((v) => (
          <label key={v.id} className={styles.choice}>
            <input
              type="radio"
              name={groupName}
              value={v.id}
              checked={variant === v.id}
              onChange={() => setVariant(v.id)}
            />
            <span>
              <strong>{v.label}</strong>
              <code>{v.code}</code>
            </span>
          </label>
        ))}
      </fieldset>
      {/* key: al cambiar de variante el visor se reinicia desde el paso 0 */}
      <PipelinePlayer key={variant} exampleId={variant} />
    </div>
  );
}
