/** The seven selectable perspectives of the contextual translation module. */
export const PERSPECTIVES = [
  { value: 'normal', label: 'Normal', description: 'Neutral, everyday wording' },
  { value: 'casual', label: 'Casual', description: 'Relaxed, spoken style' },
  { value: 'formal', label: 'Formal', description: 'Polite, official register' },
  { value: 'friendly', label: 'Friendly', description: 'Warm and approachable' },
  { value: 'professional', label: 'Professional', description: 'Workplace tone' },
  { value: 'respectful', label: 'Respectful', description: 'Shows respect to the listener' },
  { value: 'emotional', label: 'Emotional', description: 'Carries feeling and emphasis' },
];

export const PERSPECTIVE_LABELS = Object.fromEntries(PERSPECTIVES.map((p) => [p.value, p.label]));

/** The four alternatives the explanation returns. */
export const ALTERNATIVE_KINDS = [
  { key: 'simple', label: 'Simple' },
  { key: 'natural', label: 'Natural' },
  { key: 'formal', label: 'Formal' },
  { key: 'casual', label: 'Casual' },
];
