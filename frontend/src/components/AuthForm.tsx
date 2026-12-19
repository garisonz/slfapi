import { useState, type FormEvent } from "react";
import { ArrowRight, Eye, EyeOff } from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router";
import { getReturnPath } from "../auth/returnPath";
import Button from "./Button";

type AuthFormProps = {
  mode: "login" | "signup";
  authenticate: (email: string, password: string) => Promise<void>;
};

export default function AuthForm({ mode, authenticate }: AuthFormProps) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [visible, setVisible] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const isSignup = mode === "signup";

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      await authenticate(email, password);
      setPassword("");
      void navigate(getReturnPath(location.state), { replace: true });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to sign in. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} aria-busy={busy}>
      <label htmlFor="email">Email</label>
      <input
        id="email"
        name="email"
        type="email"
        placeholder="you@example.com"
        autoComplete="email"
        required
        maxLength={320}
        value={email}
        onChange={(event) => setEmail(event.target.value)}
        disabled={busy}
      />
      <label htmlFor="password">Password</label>
      <div className="password-input">
        <input
          id="password"
          name="password"
          type={visible ? "text" : "password"}
          placeholder={isSignup ? "Create a password" : "Enter your password"}
          required
          minLength={isSignup ? 12 : 1}
          maxLength={128}
          autoComplete={isSignup ? "new-password" : "current-password"}
          aria-describedby={isSignup ? "password-hint" : undefined}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          disabled={busy}
        />
        <Button aria-label={visible ? "Hide password" : "Show password"} onClick={() => setVisible(!visible)}>
          {visible ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
        </Button>
      </div>
      {isSignup && <p id="password-hint" className="form-hint">Use at least 12 characters.</p>}
      {error && <p role="alert">{error}</p>}
      <Button type="submit" disabled={busy}>
        {busy ? "Please wait…" : isSignup ? "Create account" : "Sign in"}
        <ArrowRight size={18} aria-hidden="true" />
      </Button>
      <p className="form-footer">
        {isSignup ? "Already have an account? " : "New to SELF API? "}
        <Link to={isSignup ? "/login" : "/signup"} state={location.state}>
          {isSignup ? "Sign in" : "Create an account"}
        </Link>
      </p>
    </form>
  );
}
