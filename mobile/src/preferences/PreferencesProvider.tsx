import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

const SOUND_KEY = 'sweeple-sound';
const HIGH_CONTRAST_KEY = 'sweeple-high-contrast';

type PreferencesValue = {
  soundEnabled: boolean;
  highContrast: boolean;
  setSoundEnabled: (enabled: boolean) => void;
  setHighContrast: (enabled: boolean) => void;
};

const PreferencesContext = createContext<PreferencesValue | null>(null);

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const [soundEnabled, setSoundState] = useState(true);
  const [highContrast, setHighContrastState] = useState(false);

  useEffect(() => {
    let active = true;
    AsyncStorage.multiGet([SOUND_KEY, HIGH_CONTRAST_KEY])
      .then((entries) => {
        if (!active) return;
        const saved = Object.fromEntries(entries);
        setSoundState(saved[SOUND_KEY] !== 'false');
        setHighContrastState(saved[HIGH_CONTRAST_KEY] === 'true');
      })
      .catch(() => undefined);
    return () => { active = false; };
  }, []);

  function setSoundEnabled(enabled: boolean) {
    setSoundState(enabled);
    void AsyncStorage.setItem(SOUND_KEY, String(enabled)).catch(() => undefined);
  }

  function setHighContrast(enabled: boolean) {
    setHighContrastState(enabled);
    void AsyncStorage.setItem(HIGH_CONTRAST_KEY, String(enabled)).catch(() => undefined);
  }

  const value = useMemo(() => ({
    soundEnabled,
    highContrast,
    setSoundEnabled,
    setHighContrast,
  }), [soundEnabled, highContrast]);

  return <PreferencesContext.Provider value={value}>{children}</PreferencesContext.Provider>;
}

export function usePreferences() {
  const value = useContext(PreferencesContext);
  if (!value) throw new Error('usePreferences must be used inside PreferencesProvider');
  return value;
}
