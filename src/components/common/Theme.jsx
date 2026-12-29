import { createContext, useContext, useEffect, useState } from "react";
import { FiMoon, FiSun } from "react-icons/fi";

const ThemeContext = createContext(null);
export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(() => {
    try { return localStorage.getItem("amb-theme") === "dark" ? "dark" : "light"; }
    catch { return "light"; }
  });
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try { localStorage.setItem("amb-theme", theme); } catch { /* storage unavailable */ }
  }, [theme]);
  return <ThemeContext.Provider value={{ theme, toggle: () => setTheme(v => v === "dark" ? "light" : "dark") }}>{children}</ThemeContext.Provider>;
}
export const useTheme = () => useContext(ThemeContext);
export function ThemeButton() {
  const { theme, toggle } = useTheme();
  return <button type="button" className="amb-button theme-switch" aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"} onClick={toggle}>
    {theme === "dark" ? <FiSun /> : <FiMoon />}<span>{theme === "dark" ? "Light" : "Dark"}</span>
  </button>;
}
