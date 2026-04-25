import { useEffect } from 'react';

interface Shortcuts {
  [key: string]: (e: KeyboardEvent) => void;
}

export function useKeyboardShortcuts(shortcuts: Shortcuts, deps: any[] = []) {
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const key = [
        e.ctrlKey || e.metaKey ? 'ctrl+' : '',
        e.shiftKey ? 'shift+' : '',
        e.altKey ? 'alt+' : '',
        e.key.toLowerCase(),
      ].join('');

      if (shortcuts[key]) {
        e.preventDefault();
        shortcuts[key](e);
      }
    };

    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, deps);
}
