import {useEffect, useRef, useState} from 'react';
import {Check, Copy} from 'lucide-react';

export function CopyButton({
  value,
  label = 'Copy',
}: {
  value: string;
  label?: string;
}) {
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle');
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timer.current) {
        clearTimeout(timer.current);
      }
    };
  }, []);

  const copy = async () => {
    if (!value || value.length < 16) {
      return;
    }
    let copied = false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(value);
        copied = true;
      }
    } catch {
      copied = false;
    }
    if (!copied) {
      try {
        const area = document.createElement('textarea');
        area.value = value;
        area.setAttribute('readonly', '');
        area.style.position = 'fixed';
        area.style.opacity = '0';
        document.body.appendChild(area);
        area.select();
        copied = document.execCommand('copy');
        document.body.removeChild(area);
      } catch {
        copied = false;
      }
    }
    setState(copied ? 'copied' : 'failed');
    if (timer.current) {
      clearTimeout(timer.current);
    }
    timer.current = setTimeout(() => setState('idle'), 2200);
  };

  return (
    <button
      type="button"
      className="copy-btn"
      onClick={() => void copy()}
      disabled={!value || value.length < 16}
      aria-label={state === 'copied' ? 'Checksum copied' : 'Copy SHA-256 checksum'}>
      {state === 'copied' ? <Check size={12} /> : <Copy size={12} />}
      <span aria-live="polite">
        {state === 'copied' ? 'Copied' : state === 'failed' ? 'Select & copy' : label}
      </span>
    </button>
  );
}
