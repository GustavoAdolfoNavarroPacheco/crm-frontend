const GUIA_DELAYS = [
  'delay-0',
  'delay-75',
  'delay-100',
  'delay-150',
  'delay-200',
  'delay-300',
  'delay-500',
  'delay-700',
  'delay-1000',
];

export function guiaDelay(i: number): string {
  return GUIA_DELAYS[Math.min(i, GUIA_DELAYS.length - 1)];
}
