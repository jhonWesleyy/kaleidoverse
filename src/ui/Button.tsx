import type { ButtonHTMLAttributes } from 'react';

const SIZES = {
  normal: 'min-h-11 px-4 text-[15px] max-sm:px-3 max-sm:text-sm',
  small: 'min-h-11 px-1 text-sm',
  large: 'min-h-13 px-6 text-base',
};

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** Preenchido: ação principal ou opção ativa. */
  filled?: boolean;
  size?: keyof typeof SIZES;
}

export function Button({ filled = false, size = 'normal', className = '', ...props }: Props) {
  const tone = filled ? 'border-ink bg-ink text-night' : 'border-line bg-panel text-ink hover:border-ink';
  return (
    <button
      type="button"
      className={`rounded-full border leading-none font-medium ${SIZES[size]} ${tone} ${className}`}
      {...props}
    />
  );
}
