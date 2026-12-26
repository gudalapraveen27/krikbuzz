import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { errorText } from "../api/client.js";
export default function AuthPage({ mode }) {
  const signup = mode === "signup"; const auth = useAuth(); const navigate = useNavigate();
  const [form, setForm] = useState({ name: "", email: "", password: "" }); const [error, setError] = useState(""); const [busy, setBusy] = useState(false);
  const submit = async (event) => { event.preventDefault(); setBusy(true); setError(""); try { await auth[signup ? "signup" : "login"](form); navigate("/"); } catch (e) { setError(errorText(e)); } finally { setBusy(false); } };
  return <section className="auth-wrap"><p className="eyebrow">YOUR SEAT IS WAITING</p><h1>{signup ? "Join the crowd." : "Welcome back."}</h1><p className="muted">{signup ? "Create an account to predict, chat and follow every ball." : "Sign in to pick up where the match left off."}</p><form className="auth-form" onSubmit={submit}>{signup && <label>Name<input required minLength="2" maxLength="24" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>}<label>Email<input required type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></label><label>Password<input required type="password" minLength="8" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></label>{error && <p className="form-error">{error}</p>}<button disabled={busy} className="button primary full">{busy ? "Please wait…" : signup ? "Create account" : "Log in"}</button></form><p className="auth-switch">{signup ? "Already a member?" : "New to Krikbuzz?"} <Link to={signup ? "/login" : "/signup"}>{signup ? "Log in" : "Create an account"}</Link></p></section>;
}
