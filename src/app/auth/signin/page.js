"use client";

import { signIn } from "next-auth/react";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { LogIn, ShieldAlert } from "lucide-react";

// Separated component to use search parameters
function SignInForm() {
  const searchParams = useSearchParams();
  const error = searchParams.get("error");
  const callbackUrl = searchParams.get("callbackUrl") || "/";

  // Maps NextAuth error codes to readable messages
  const getErrorMessage = (err) => {
    switch (err) {
      case "AccessDenied":
        return "Access denied. Your Google account is not on the authorized whitelist for this application.";
      case "Configuration":
        return "Server configuration error. Please check your environment variables.";
      case "OAuthSignin":
      case "OAuthCallback":
      case "OAuthCreateAccount":
      case "EmailCreateAccount":
      case "Callback":
        return "Google login failed. Please try again.";
      case "OAuthAccountNotLinked":
        return "This email is already associated with another account.";
      default:
        return "An unexpected error occurred during login. Please try again.";
    }
  };

  return (
    <div className="signin-card glass">
      <div className="signin-logo">📊 Stock Vault</div>
      <h2 style={{ fontSize: "1.25rem", marginBottom: "8px", fontWeight: "600" }}>
        Equity Accountability Ledger
      </h2>
      <p style={{ fontSize: "0.9rem", marginBottom: "24px" }}>
        Secure portal to access long-term equity research and management execution metrics.
      </p>

      {error && (
        <div className="error-banner">
          <div style={{ display: "flex", gap: "8px", alignItems: "center", fontWeight: "600", marginBottom: "4px" }}>
            <ShieldAlert size={16} />
            <span>Unauthorized Access</span>
          </div>
          <p style={{ color: "#fca5a5", fontSize: "0.8rem", lineHeight: "1.3" }}>
            {getErrorMessage(error)}
          </p>
        </div>
      )}

      <button
        onClick={() => signIn("google", { callbackUrl })}
        className="btn btn-primary"
        style={{ width: "100%", padding: "14px", fontSize: "1rem" }}
      >
        <LogIn size={20} />
        Sign in with Google
      </button>

      <div style={{ marginTop: "24px", fontSize: "0.75rem", color: "var(--text-secondary)", lineHeight: "1.4" }}>
        🔓 Access is strictly restricted. Only pre-authorized Google Accounts will be granted access token sessions.
      </div>
    </div>
  );
}

// Main page component wrapped in Suspense for Next.js App Router compliance
export default function SignInPage() {
  return (
    <div className="signin-wrapper">
      <Suspense fallback={<div className="spinner"></div>}>
        <SignInForm />
      </Suspense>
    </div>
  );
}
