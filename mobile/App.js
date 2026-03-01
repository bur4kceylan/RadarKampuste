import { useEffect, useState } from "react";
import { Platform } from "react-native";
import { NavigationContainer } from "@react-navigation/native";
import AppNavigator from "./src/navigation/AppNavigator";
import { loadSession } from "./src/services/session";

export default function App() {
  const [ready, setReady] = useState(false);
  const [isAuthed, setIsAuthed] = useState(false);

  useEffect(() => {
    loadSession()
      .then((session) => setIsAuthed(!!session?.token))
      .finally(() => setReady(true));
  }, []);

  useEffect(() => {
    if (Platform.OS !== "web") return;
    const style = document.createElement("style");
    style.setAttribute("data-scrollbar", "true");
    style.textContent = `
      * { scrollbar-width: thin; scrollbar-color: #475569 transparent; }
      *::-webkit-scrollbar { width: 8px; height: 8px; }
      *::-webkit-scrollbar-track { background: transparent; }
      *::-webkit-scrollbar-thumb { background: #475569; border-radius: 8px; }
      *::-webkit-scrollbar-thumb:hover { background: #64748b; }
    `;
    document.head.appendChild(style);
    return () => {
      document.head.removeChild(style);
    };
  }, []);

  if (!ready) return null;

  return (
    <NavigationContainer>
      <AppNavigator isAuthed={isAuthed} />
    </NavigationContainer>
  );
}
