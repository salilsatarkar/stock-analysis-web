"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import { Search, TrendingUp, Folder, ArrowRight } from "lucide-react";

export default function Home() {
  const [stocks, setStocks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");

  useEffect(() => {
    async function fetchStocks() {
      try {
        const res = await fetch("/api/stocks");
        if (!res.ok) {
          throw new Error("Failed to load stocks folder contents.");
        }
        const data = await res.json();
        setStocks(data);
      } catch (err) {
        console.error("Error loading stocks:", err);
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }
    fetchStocks();
  }, []);

  const filteredStocks = stocks.filter(stock =>
    stock.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div>
      <Navbar />
      <div className="container">
        <div style={{ marginBottom: "28px", marginTop: "12px" }}>
          <h1 style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <TrendingUp style={{ color: "var(--accent-color)" }} />
            <span>Stock Vault</span>
          </h1>
          <p>Long-Term Equity Accountability Ledgers & Narrative Drift Logs</p>
        </div>

        {/* Search input */}
        <div
          className="glass"
          style={{
            display: "flex",
            alignItems: "center",
            padding: "8px 16px",
            marginBottom: "24px",
            borderRadius: "12px",
          }}
        >
          <Search size={18} style={{ color: "var(--text-muted)", marginRight: "10px" }} />
          <input
            type="text"
            placeholder="Search stock ticker..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            suppressHydrationWarning
            style={{
              background: "transparent",
              border: "none",
              color: "white",
              fontSize: "0.95rem",
              width: "100%",
              outline: "none",
            }}
          />
        </div>

        {loading && (
          <div style={{ display: "flex", justifyContent: "center", padding: "60px 0" }}>
            <div className="spinner"></div>
          </div>
        )}

        {error && (
          <div className="glass" style={{ padding: "20px", borderLeft: "4px solid var(--danger-color)" }}>
            <h3 style={{ color: "var(--danger-color)", marginBottom: "4px" }}>Error Loading Data</h3>
            <p style={{ fontSize: "0.9rem" }}>{error}</p>
          </div>
        )}

        {!loading && !error && filteredStocks.length === 0 && (
          <div className="glass" style={{ padding: "30px", textCenter: "center" }}>
            <p style={{ textAlign: "center" }}>No stock folders found.</p>
          </div>
        )}

        {!loading && !error && filteredStocks.length > 0 && (
          <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
            {filteredStocks.map((stock) => (
              <Link
                key={stock.id}
                href={`/stocks/${stock.name}`}
                style={{ textDecoration: "none" }}
              >
                <div className="card glass card-hover" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "18px 20px" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
                    <div
                      style={{
                        background: "rgba(59, 130, 246, 0.1)",
                        borderRadius: "10px",
                        padding: "10px",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      <Folder style={{ color: "var(--accent-color)" }} size={20} />
                    </div>
                    <div>
                      <h3 style={{ fontSize: "1.15rem", color: "var(--text-primary)", fontWeight: "600", textTransform: "uppercase" }}>
                        {stock.name}
                      </h3>
                      <p style={{ fontSize: "0.8rem", color: "var(--text-muted)", marginTop: "2px" }}>
                        View Accountability Ledger & Documents
                      </p>
                    </div>
                  </div>
                  <ArrowRight size={18} style={{ color: "var(--text-muted)" }} />
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
