// Sign-in and create-account form (one form, two modes).
import { useState } from "react";
import { useAuth } from "../auth.jsx";

export default function AuthPage() {
  const { signIn, register } = useAuth();
  const [mode, setMode] = useState("signin"); // "signin" or "register"
  const [form, setForm] = useState({ email: "", displayName: "", password: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const isRegister = mode === "register";
  const update = (field) => (e) => setForm({ ...form, [field]: e.target.value });

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      if (isRegister) {
        await register(form.email, form.displayName, form.password);
      } else {
        await signIn(form.email, form.password);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card auth">
      <h1>Writing Feedback</h1>
      <p className="muted">Get feedback on your drafts before you submit them.</p>
      <form onSubmit={handleSubmit}>
        <label>
          Email
          <input type="email" value={form.email} onChange={update("email")} required />
        </label>
        {isRegister && (
          <label>
            Name
            <input value={form.displayName} onChange={update("displayName")} required />
          </label>
        )}
        <label>
          Password
          <input
            type="password"
            value={form.password}
            onChange={update("password")}
            minLength={isRegister ? 8 : undefined}
            autoComplete={isRegister ? "new-password" : "current-password"}
            required
          />
        </label>
        {error && <p className="error">{error}</p>}
        <button disabled={busy}>{isRegister ? "Create account" : "Sign in"}</button>
      </form>
      <button className="link" onClick={() => setMode(isRegister ? "signin" : "register")}>
        {isRegister ? "Already have an account? Sign in" : "New here? Create an account"}
      </button>
      <p className="muted notice">
        This is a student portfolio project. Please don't submit personal or sensitive
        writing. What you do in the app (not your writing) is logged to show how the
        dashboard works, and you can ask for your account to be deleted at any time.
      </p>
    </div>
  );
}
