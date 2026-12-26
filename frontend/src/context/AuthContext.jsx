import { createContext, useContext, useMemo, useState } from "react";
import { client } from "../api/client.js";
const AuthContext = createContext(null);
export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => { try { return JSON.parse(localStorage.getItem("krikbuzz-user")); } catch { return null; } });
  const authenticate = async (path, values) => {
    const { data } = await client.post(`/auth/${path}`, values);
    localStorage.setItem("krikbuzz-token", data.token); localStorage.setItem("krikbuzz-user", JSON.stringify(data.user)); setUser(data.user);
    return data.user;
  };
  const logout = () => { localStorage.removeItem("krikbuzz-token"); localStorage.removeItem("krikbuzz-user"); setUser(null); };
  const value = useMemo(() => ({ user, login: (data) => authenticate("login", data), signup: (data) => authenticate("signup", data), logout }), [user]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
export const useAuth = () => useContext(AuthContext);
