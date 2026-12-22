export const round = (value: number | null) =>
  value === null ? '–' : value.toLocaleString('pt-BR', { maximumFractionDigits: 0 });
