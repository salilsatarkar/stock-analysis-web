"use client";

import { signOut, useSession } from "next-auth/react";
import { LogOut, User, LayoutDashboard } from "lucide-react";
import Link from "next/link";

export default function Navbar() {
  const { data: session } = useSession();

  return (
    <nav className="navbar">
      <Link href="/" className="nav-brand">
        <LayoutDashboard size={24} style={{ color: "var(--accent-color)" }} />
        <span style={{ fontSize: "1.1rem" }}>Stock Vault</span>
      </Link>

      {session && (
        <div className="nav-user">
          <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
            <User size={16} style={{ color: "var(--text-secondary)" }} />
            <span className="user-email">{session.user.email}</span>
          </div>
          <button
            onClick={() => signOut({ callbackUrl: "/auth/signin" })}
            className="btn btn-secondary"
            style={{
              padding: "6px 12px",
              fontSize: "0.8rem",
              borderRadius: "8px",
              display: "flex",
              alignItems: "center",
              gap: "4px",
            }}
          >
            <LogOut size={12} />
            <span>Sign Out</span>
          </button>
        </div>
      )}
    </nav>
  );
}
