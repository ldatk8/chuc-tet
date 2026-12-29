export interface MessageTypographyMetrics {
  fontSizeCqw: number;
  lineHeight: number;
}

/**
 * Computes proportional typography size in container-width units (cqw) based on
 * BOTH message length (including line breaks) and the template's parchment area.
 * Shared between DOM `TetGreetingCard` and 2D Canvas HD PNG export so output matches.
 */
export function computeMessageFontCqw(
  message: string,
  boxWidthPct: number,
  boxHeightPct: number
): MessageTypographyMetrics {
  const trimmed = message.trim();
  const explicitLines = trimmed.split(/\r?\n/).length;
  // Treat each line break like ~28 extra characters of vertical demand
  const effectiveLength = Math.max(
    trimmed.length,
    trimmed.length + (explicitLines - 1) * 28
  );

  // Normalize against a roomy reference card (thiep-01: 66 * 38 = 2508)
  const area = Math.max(900, boxWidthPct * boxHeightPct);
  const density = effectiveLength / (area / 2508);

  if (density <= 45) return { fontSizeCqw: 5.0, lineHeight: 1.48 };
  if (density <= 90) return { fontSizeCqw: 4.35, lineHeight: 1.44 };
  if (density <= 145) return { fontSizeCqw: 3.85, lineHeight: 1.4 };
  if (density <= 215) return { fontSizeCqw: 3.4, lineHeight: 1.38 };
  if (density <= 300) return { fontSizeCqw: 3.05, lineHeight: 1.35 };
  if (density <= 400) return { fontSizeCqw: 2.75, lineHeight: 1.32 };
  return { fontSizeCqw: 2.5, lineHeight: 1.3 };
}