import { useEffect, useState } from 'react';
import { readState, subscribeToState, type ExtensionState } from '../../storage/store';

export function useExtensionState(initial: ExtensionState): ExtensionState {
  const [state, setState] = useState(initial);
  useEffect(() => {
    const unsubscribe = subscribeToState(setState);
    // Catches a change made between the first read and this subscription.
    void readState().then(setState);
    return unsubscribe;
  }, []);
  return state;
}
