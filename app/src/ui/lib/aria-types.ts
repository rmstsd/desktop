/** Preserve existing relationships between desktop controls and their labels. */
export function controlAttributes(
  values: Partial<Record<'label' | 'labelledby' | 'describedby' | 'controls' |
    'pressed' | 'expanded' | 'hidden' | 'haspopup', string | boolean>>
) {
  return Object.fromEntries(Object.entries(values).map(([key, value]) => [
    `aria-${key}`, value,
  ]))
}
