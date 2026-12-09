import { useEffect, useRef, useState, type FormEvent } from "react";
import { Eye, EyeOff } from "lucide-react";
import { authService } from "@/auth/services/auth.service";
import { http } from "@/api/client/client";
import { API_ENDPOINTS } from "@/api/client/endpoints";
import { isApiError } from "@/api/client/errors";
import { PageContainer } from "@/components/page-container";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { normalizeUser, useAuth, type AuthUser } from "@/lib/auth";

const destination = "https://dimisilearning.vercel.app/";

async function checkSession(user: AuthUser, signal: AbortSignal) {
  // Use Ops' authenticated client, but suppress its automatic token refresh on a 401.
  const config = {
    signal,
    _retried: true,
    adapter: "fetch",
    fetchOptions: { cache: "no-store" as const, redirect: "error" as const },
  };
  const { preferences } = await http.get<{
    preferences: { userId: string | { _id: string; email: string } };
  }>(API_ENDPOINTS.settings.preferences, config);
  const owner = preferences.userId;
  if (typeof owner !== "object" || owner?._id !== user.id) return false;
  if (owner.email?.toLowerCase() !== user.email.toLowerCase()) return false;

  if (user.role === "admin") {
    const { admin } = await http.get<{ admin: { _id: string; role: string; email: string } }>(
      API_ENDPOINTS.admins.detail(encodeURIComponent(user.id)),
      config,
    );
    return (
      admin._id === user.id &&
      admin.role === "admin" &&
      admin.email.toLowerCase() === user.email.toLowerCase()
    );
  }
  // This endpoint permits the Employee role only, including when the panel also admits interns.
  const deadlines = await http.get<{ todayTasks: unknown[] }>(
    API_ENDPOINTS.employeeDashboard.tasksDeadlines,
    config,
  );
  return Array.isArray(deadlines.todayTasks);
}

export function LearningsPage() {
  const { user, loading } = useAuth();
  if (loading || !user) return null;
  return (
    <LearningsAccount
      key={JSON.stringify([user.id, user.email, user.role, user.isActive])}
      user={user}
    />
  );
}

function LearningsAccount({ user }: { user: AuthUser }) {
  const { setUser, signInWith } = useAuth();
  const [challenge, setChallenge] = useState<"email" | "authenticator" | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [visible, setVisible] = useState(false);
  const [otp, setOtp] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const request = useRef<AbortController | null>(null);
  const allowed =
    !!user.id &&
    !!user.email &&
    user.isActive !== false &&
    (user.role === "admin" || user.role === "employee");

  useEffect(() => () => request.current?.abort(), []);

  async function validateSession(signal: AbortSignal) {
    try {
      const matches = await checkSession(user, signal);
      if (signal.aborted) return false;
      if (!matches) setError("Your account could not be confirmed. Check your Dimisi-Ops session.");
      return matches;
    } catch (err) {
      if (!signal.aborted) {
        if (isApiError(err) && err.status === 401) setUser(null);
        else setError("Could not confirm your Dimisi-Ops session. Please try again.");
      }
      return false;
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!allowed || request.current) return;
    if (email.trim().toLowerCase() !== user.email.trim().toLowerCase()) {
      setError("Enter the email address of your signed-in Dimisi-Ops account.");
      return;
    }
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    setError("");
    try {
      if (!(await validateSession(controller.signal)) || controller.signal.aborted) return;
      // Both steps use the email checked against the server, never a form field.
      if (!challenge) {
        const result = await authService.login({ email: user.email, password });
        if (controller.signal.aborted) return;
        const method = result && "method" in result ? result.method : undefined;
        if (result?.status !== "success" || (method !== "email" && method !== "authenticator")) {
          setError("The login service did not confirm a verification method. Please try again.");
          return;
        }
        setChallenge(method);
        return;
      }

      const result = await authService.verifyLogin({ email: user.email, otp });
      if (controller.signal.aborted) return;
      const account = result?.user;
      if (
        !account ||
        (account._id || account.id) !== user.id ||
        account.email?.toLowerCase() !== user.email.toLowerCase() ||
        account.role !== user.role ||
        account.isActive === false
      ) {
        setError("The renewed session could not be matched to your signed-in account.");
        setChallenge(null);
        return;
      }
      if (!(await validateSession(controller.signal)) || controller.signal.aborted) return;
      signInWith(normalizeUser(account));
      window.location.assign(destination);
    } catch (err) {
      if (controller.signal.aborted) return;
      if (isApiError(err) && err.status === 401) {
        setError(
          challenge ? "Invalid or expired verification code." : "Invalid email or password.",
        );
      } else if (isApiError(err) && err.status === 429) {
        setError("Too many attempts. Please try again later.");
      } else if (challenge && isApiError(err) && err.status === 400) {
        setError("Invalid or expired verification code.");
      } else {
        setError("Authentication could not be completed. Please try again.");
      }
    } finally {
      if (!controller.signal.aborted) {
        setPassword("");
        setVisible(false);
        setOtp("");
        setBusy(false);
      }
      request.current = null;
    }
  }

  return (
    <PageContainer size="narrow">
      {!challenge && allowed && (
        <h1 className="mx-auto max-w-md text-center font-display text-2xl font-semibold text-foreground">
          Welcome to Dimisi Learnings Enter the login ID and password
        </h1>
      )}
      <Card className="mx-auto w-full max-w-md">
        <CardContent className="pt-6">
          <form onSubmit={submit} aria-busy={busy} className="space-y-5">
            <div className="space-y-2">
              <Label htmlFor="learnings-email">Email address</Label>
              <Input
                id="learnings-email"
                type="email"
                autoComplete="off"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                readOnly={!!challenge}
                disabled={busy || !allowed}
              />
            </div>
            {allowed ? (
              challenge ? (
                <div className="space-y-2">
                  <Label htmlFor="learnings-otp">
                    {challenge === "email" ? "Code sent to your email" : "Authenticator app code"}
                  </Label>
                  <Input
                    id="learnings-otp"
                    key="otp"
                    autoComplete="one-time-code"
                    inputMode="numeric"
                    pattern="[0-9]{6}"
                    maxLength={6}
                    title="Enter the six-digit verification code"
                    required
                    autoFocus
                    disabled={busy}
                    value={otp}
                    onChange={(e) => setOtp(e.target.value)}
                  />
                </div>
              ) : (
                <div className="space-y-2">
                  <Label htmlFor="learnings-password">Password</Label>
                  <div className="relative">
                    <Input
                      id="learnings-password"
                      type={visible ? "text" : "password"}
                      autoComplete="current-password"
                      required
                      disabled={busy}
                      className="pr-12"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      disabled={busy}
                      className="absolute right-1 top-1/2 size-8 -translate-y-1/2"
                      aria-label={visible ? "Hide password" : "Show password"}
                      onClick={() => setVisible(!visible)}
                    >
                      {visible ? <EyeOff /> : <Eye />}
                    </Button>
                  </div>
                </div>
              )
            ) : (
              <p role="status">This account does not have access to Dimisi-Learnings.</p>
            )}
            {error && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}
            <Button type="submit" className="w-full" disabled={!allowed || busy}>
              {busy
                ? "Authenticating…"
                : challenge
                  ? "Verify & Continue"
                  : "Authenticate & Continue"}
            </Button>
            {challenge && (
              <Button
                type="button"
                variant="ghost"
                disabled={busy}
                className="w-full"
                onClick={() => {
                  setChallenge(null);
                  setOtp("");
                  setError("");
                }}
              >
                Back to password
              </Button>
            )}
          </form>
        </CardContent>
      </Card>
    </PageContainer>
  );
}
