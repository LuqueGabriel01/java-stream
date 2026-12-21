import { Fragment } from 'react';

const MAX_NOWRAP = 28;

/**
 * Versión React de RichText.astro: lo que va entre `acentos graves` se pinta
 * como <code>. Los fragmentos cortos no se parten entre líneas (evita cortes como "n -" / ">");
 * los largos sí pueden partirse para no desbordar en móvil.
 */
export function InlineCode({ text }: { text: string }) {
  return (
    <>
      {text.split('`').map((part, i) =>
        i % 2 === 1 ? (
          <code key={i} style={part.length <= MAX_NOWRAP ? { whiteSpace: 'nowrap' } : undefined}>
            {part}
          </code>
        ) : (
          <Fragment key={i}>{part}</Fragment>
        ),
      )}
    </>
  );
}
