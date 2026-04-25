import { useState, useCallback, useRef } from 'react';

export function useUndoRedo<T>(initialState: T, maxHistory: number = 50) {
  const [state, setState] = useState<T>(initialState);
  const historyRef = useRef<T[]>([initialState]);
  const indexRef = useRef(0);

  const pushState = useCallback((newState: T | ((prev: T) => T)) => {
    setState((prev) => {
      const resolved = typeof newState === 'function' ? (newState as Function)(prev) : newState;
      
      // Remove future history if we're not at the end
      historyRef.current = historyRef.current.slice(0, indexRef.current + 1);
      
      historyRef.current.push(resolved);
      if (historyRef.current.length > maxHistory) {
        historyRef.current.shift();
      } else {
        indexRef.current++;
      }
      
      return resolved;
    });
  }, []);

  const undo = useCallback(() => {
    if (indexRef.current > 0) {
      indexRef.current--;
      setState(historyRef.current[indexRef.current]);
    }
  }, []);

  const redo = useCallback(() => {
    if (indexRef.current < historyRef.current.length - 1) {
      indexRef.current++;
      setState(historyRef.current[indexRef.current]);
    }
  }, []);

  const canUndo = indexRef.current > 0;
  const canRedo = indexRef.current < historyRef.current.length - 1;

  return { state, setState: pushState, undo, redo, canUndo, canRedo };
}
