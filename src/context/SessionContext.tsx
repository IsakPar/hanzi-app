import React, { createContext, useContext, useState, ReactNode } from 'react';
import { PracticeType } from '../components/vocabulary/PracticeTypeSelector';

interface SessionContextType {
  startSession: (mode: string, type: PracticeType) => void;
  endSession: () => void;
  sessionConfig: { mode: string; type: PracticeType } | null;
}

const SessionContext = createContext<SessionContextType | undefined>(undefined);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [sessionConfig, setSessionConfig] = useState<{ mode: string; type: PracticeType } | null>(null);

  const startSession = (mode: string, type: PracticeType) => {
    console.log('SessionProvider: startSession', mode, type);
    setSessionConfig({ mode, type });
  };

  const endSession = () => {
    setSessionConfig(null);
  };

  return (
    <SessionContext.Provider value={{ startSession, endSession, sessionConfig }}>
      {children}
    </SessionContext.Provider>
  );
}

export function useSession() {
  const context = useContext(SessionContext);
  if (context === undefined) {
    // Safety fallback to prevent crash during hot reload/init issues
    console.warn('SessionContext is undefined! Ensure SessionProvider wraps the app.');
    return { 
      startSession: () => console.log('Mock startSession'), 
      endSession: () => console.log('Mock endSession'), 
      sessionConfig: null 
    };
  }
  return context;
}
