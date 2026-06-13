"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import { Search, TrendingUp, Folder, ArrowRight } from "lucide-react";

export default function Home() {
  const [stocksData, setStocksData] = useState({ isCategorized: false, stocks: [], categories: [] });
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
        if (data.isCategorized) {
          setStocksData({ isCategorized: true, categories: data.categories, stocks: [] });
        } else {
          setStocksData({ isCategorized: false, categories: [], stocks: data.stocks || [] });
        }
      } catch (err) {
        console.error("Error loading stocks:", err);
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }
    fetchStocks();
  }, []);

  // Filter categorized list
  const filteredCategories = stocksData.isCategorized
    ? stocksData.categories.map(category => ({
        ...category,
        stocks: category.stocks.filter(stock =>
          stock.displayName.toLowerCase().includes(searchTerm.toLowerCase()) ||
          stock.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
          stock.archetype.toLowerCase().includes(searchTerm.toLowerCase())
        )
      })).filter(category => category.stocks.length > 0)
    : [];

  // Filter flat list
  const filteredStocks = !stocksData.isCategorized
    ? stocksData.stocks.filter(stock =>
        stock.name.toLowerCase().includes(searchTerm.toLowerCase())
      )
    : [];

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
          <Search size={18} style={{ color: "var(--text-secondary)", marginRight: "10px" }} />
          <input
            type="text"
            placeholder="Search stock ticker, name, or archetype..."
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

        {!loading && !error && (
          stocksData.isCategorized ? (
            filteredCategories.length === 0 ? (
              <div className="glass" style={{ padding: "30px", textAlign: "center" }}>
                <p>No matching stocks found.</p>
              </div>
            ) : (
              filteredCategories.map((category) => (
                <div key={category.name} style={{ marginBottom: "36px" }}>
                  <h2 style={{ 
                    fontSize: "1.25rem", 
                    fontWeight: "600", 
                    color: "var(--accent-color)", 
                    borderBottom: "1px solid rgba(255, 255, 255, 0.1)", 
                    paddingBottom: "8px", 
                    marginBottom: "16px",
                    display: "flex",
                    alignItems: "center",
                    gap: "8px"
                  }}>
                    {category.name}
                  </h2>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(320px, 1fr))", gap: "16px" }}>
                    {category.stocks.map((stock) => (
                      <Link
                        key={stock.id}
                        href={`/stocks/${stock.name}`}
                        style={{ textDecoration: "none" }}
                      >
                        <div className="card glass card-hover" style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", height: "100%", padding: "20px" }}>
                          <div>
                            <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "12px" }}>
                              <div
                                style={{
                                  background: "rgba(59, 130, 246, 0.1)",
                                  borderRadius: "8px",
                                  padding: "8px",
                                  display: "flex",
                                  alignItems: "center",
                                  justifyContent: "center",
                                }}
                              >
                                <Folder style={{ color: "var(--accent-color)" }} size={18} />
                              </div>
                              <h3 style={{ fontSize: "1.1rem", color: "var(--text-primary)", fontWeight: "600" }}>
                                {stock.displayName}
                              </h3>
                            </div>
                            
                            <p style={{ fontSize: "0.85rem", color: "var(--text-secondary)", marginBottom: "4px", lineHeight: "1.4" }}>
                              <strong>Archetype:</strong> {stock.archetype}
                            </p>
                          </div>
                          
                          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: "16px", paddingTop: "12px", borderTop: "1px solid rgba(255, 255, 255, 0.05)" }}>
                            <span style={{ fontSize: "0.75rem", color: "var(--accent-color)", textTransform: "uppercase", fontWeight: "600", letterSpacing: "0.5px" }}>
                              {stock.name}
                            </span>
                            <div style={{ display: "flex", alignItems: "center", gap: "4px", fontSize: "0.8rem", color: "var(--text-secondary)" }}>
                              <span>Explore</span>
                              <ArrowRight size={14} />
                            </div>
                          </div>
                        </div>
                      </Link>
                    ))}
                  </div>
                </div>
              ))
            )
          ) : (
            // Old Flat Fallback Rendering
            filteredStocks.length === 0 ? (
              <div className="glass" style={{ padding: "30px", textAlign: "center" }}>
                <p>No stock folders found.</p>
              </div>
            ) : (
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
                          <p style={{ fontSize: "0.8rem", color: "var(--text-secondary)", marginTop: "2px" }}>
                            View Accountability Ledger & Documents
                          </p>
                        </div>
                      </div>
                      <ArrowRight size={18} style={{ color: "var(--text-secondary)" }} />
                    </div>
                  </Link>
                ))}
              </div>
            )
          )
        )}
      </div>
    </div>
  );
}
