// Keeps track of who is signed in, and shares it with every page.
//
//   const { user, signIn, register, signOut } = useAuth();
import { createContext, useContext, useEffect, useState } from "react";
import { api, tokenStore } from "./api.js";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(true);

  // On page load, use a saved token (if any) to find out who is signed in.
  useEffect(() => {
    if (!tokenStore.get()) {
      setChecking(false);
      return;
    }
    api("/auth/me")
      .then((data) => setUser(data.user))
      .catch(() => tokenStore.clear())
      .finally(() => setChecking(false));
  }, []);

  function handleSession({ token, user }) {
    tokenStore.set(token);
    setUser(user);
  }

  const value = {
    user,
    checking,
    signIn: (email, password) =>
      api("/auth/login", { method: "POST", body: { email, password } }).then(handleSession),
    register: (email, displayName, password) =>
      api("/auth/register", { method: "POST", body: { email, displayName, password } }).then(
        handleSession,
      ),
    signOut: () => {
      tokenStore.clear();
      setUser(null);
    },
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
