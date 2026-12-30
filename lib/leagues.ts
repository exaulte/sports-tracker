export const LEAGUES = {
  soccer: [
    { id: '4328', name: 'Premier League' },
    { id: '4335', name: 'La Liga' },
  ],
  basketball: [
    { id: '4387', name: 'NBA' },
  ],
} as const;

export type SportKey = keyof typeof LEAGUES;

export function isSportKey(value: string | null): value is SportKey {
  return value !== null && value in LEAGUES;
}
