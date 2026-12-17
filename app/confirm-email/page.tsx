"use client";
import { useEffect, useState } from "react";
import { api } from "../../lib/api";
import AuthShell from "../../components/AuthShell";

export default function ConfirmEmail() {
  const [state, setState] = useState<"working" | "done" | "failed">("working");
  const [message, setMessage] = useState("");
  useEffect(() => {
    const token = new URLSearchParams(location.search).get("token");
    history.replaceState(null, "", "/confirm-email");
    if (!token) { setMessage("This link is not complete."); setState("failed"); return; }
    api("/email/verify", "POST", { token }).then(() => setState("done"))
      .catch((e) => { setMessage((e as Error).message); setState("failed"); });
  }, []);
  return (
    <AuthShell heading="One quick step">
      <div className="auth-card">
        <h1>{state === "done" ? "Email confirmed" : state === "failed" ? "We could not confirm it" : "Confirming your email"}</h1>
        {state === "working" && <p className="muted">One moment.</p>}
        {state === "done" && (<><p>Thank you. Your account is ready for everything.</p><a className="bt" href="/account">Go to my account</a></>)}
        {state === "failed" && (<><p className="err" role="alert">{message}</p><a className="bt" href="/account">Open my account to get a new link</a></>)}
      </div>
    </AuthShell>
  );
}
