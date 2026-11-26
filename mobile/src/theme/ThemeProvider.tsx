import { createContext, useContext, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';

import { palette, type Colors } from './tokens';

const ThemeContext = createContext<{ colors: Colors; scheme: 'light' | 'dark' }>({ colors: palette.light, scheme: 'light' });

export function ThemeProvider({ children }: { children: ReactNode }) {
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  return <ThemeContext.Provider value={{ colors: palette[scheme], scheme }}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  return useContext(ThemeContext);
}
