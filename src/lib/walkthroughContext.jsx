// @ts-nocheck -- intentionally excluded from typecheck (jsconfig.json), see TECHNICAL_DEBT_REGISTER.md
import { createContext, useContext, useState, useRef, useCallback, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import Walkthrough from '@/components/ooh/Walkthrough';

const WalkthroughCtx = createContext(null);

export function useWalkthrough() {
  const ctx = useContext(WalkthroughCtx);
  if (!ctx) {
    return { startTour() {}, registerSteps() {}, closeTour() {} };
  }
  return ctx;
}

export function WalkthroughProvider({ children }) {
  const [open, setOpen] = useState(false);
  const [steps, setSteps] = useState([]);
  const stepsRef = useRef({ path: '', steps: [] });

  const registerSteps = useCallback((s) => {
    stepsRef.current = { path: window.location.pathname, steps: s || [] };
  }, []);

  const startTour = useCallback(() => {
    const { path, steps: own } = stepsRef.current;
    setSteps(path === window.location.pathname ? own : []);
    setOpen(true);
  }, []);

  const closeTour = useCallback(() => setOpen(false), []);

  // A tour belongs to the page that started it.
  const { pathname } = useLocation();
  useEffect(() => setOpen(false), [pathname]);

  return (
    <WalkthroughCtx.Provider value={{ registerSteps, startTour, closeTour }}>
      {children}
      <Walkthrough open={open} onClose={closeTour} steps={steps} />
    </WalkthroughCtx.Provider>
  );
}
