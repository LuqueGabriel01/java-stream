import type { CodeLine, StageIndex } from '@/engine/stream';
import styles from './PipelinePlayer.module.css';

interface Props {
  lines: readonly CodeLine[];
  activeStage: StageIndex | null;
}

/** Código Java del pipeline con la línea de la etapa activa resaltada. */
export function CodePanel({ lines, activeStage }: Props) {
  return (
    <figure className={styles.code}>
      <figcaption className={styles.panelTitle}>Código Java</figcaption>
      <pre tabIndex={0} aria-label="Código Java del pipeline">
        <code>
          {lines.map((line) => {
            const active = line.stage === activeStage;
            return (
              <span
                key={line.stage}
                className={active ? `${styles.codeLine} ${styles.codeLineActive}` : styles.codeLine}
                aria-current={active ? 'step' : undefined}
              >
                <span className={styles.codeMarker} aria-hidden="true">
                  {active ? '▶' : ' '}
                </span>
                {line.text}
                {'\n'}
              </span>
            );
          })}
        </code>
      </pre>
    </figure>
  );
}
