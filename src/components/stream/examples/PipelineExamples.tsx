import { useId, useState } from 'react';
import PipelinePlayer from '@/components/stream/player/PipelinePlayer';
import type { ExampleId, ExampleVariant } from '@/data/streamExamples';
import styles from './PipelineExamples.module.css';

interface Props {
  /** Solo datos serializables: Astro puede pasarlos como props a la isla. */
  variants: readonly ExampleVariant[];
  legend?: string;
}

/**
 * Visor paso a paso con selector de ejemplos. Si solo hay una variante,
 * muestra el visor directamente sin selector.
 */
export default function PipelineExamples({ variants, legend = 'Elige un ejemplo' }: Props) {
  const [selected, setSelected] = useState<ExampleId | undefined>(variants[0]?.id);
  const groupName = useId();

  if (!selected) return null;

  return (
    <div className={styles.examples}>
      {variants.length > 1 ? (
        <fieldset className={styles.variants}>
          <legend>{legend}</legend>
          {variants.map((v) => (
            <label key={v.id} className={styles.variant}>
              <input
                type="radio"
                name={groupName}
                value={v.id}
                checked={selected === v.id}
                onChange={() => setSelected(v.id)}
              />
              <span>
                <strong>{v.label}</strong>
                <code>{v.code}</code>
              </span>
            </label>
          ))}
        </fieldset>
      ) : null}
      {/* key: al cambiar de ejemplo el visor vuelve al paso 0 */}
      <PipelinePlayer key={selected} exampleId={selected} />
    </div>
  );
}
