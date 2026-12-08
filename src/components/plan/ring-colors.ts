/** Logo colours, resolved by the active theme: rose copper = strength, deep copper = cardio, ink tone = food. */
const THEMED = {
  strength: "var(--color-ring-strength)",
  cardio: "var(--color-ring-cardio)",
  food: "var(--color-ring-food)",
} as const;

export const RING_COLORS = { dark: THEMED, light: THEMED } as const;

/** Translucent version of a theme colour, for fills and heat maps. */
export const tint = (color: string, amount: number) => `color-mix(in srgb, ${color} ${Math.round(amount * 100)}%, transparent)`;
