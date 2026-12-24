import { soundSupported } from '../audio/Ambience';
import { useApp } from '../store/settings';
import { Button } from './Button';

export function SoundButton() {
  const { sound, toggleSound } = useApp();
  if (!soundSupported()) return null;
  return (
    <div className="fixed left-4 safe-top">
      <Button
        filled={sound}
        aria-pressed={sound}
        aria-label="Som"
        title={sound ? 'Desligar o som' : 'Ligar o som'}
        className="grid w-11 place-items-center px-0! max-sm:px-0!"
        onClick={toggleSound}
      >
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5Z" fill="currentColor" />
          {sound ? <path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11" /> : <path d="m16 9.5 5 5m0-5-5 5" />}
        </svg>
      </Button>
    </div>
  );
}
