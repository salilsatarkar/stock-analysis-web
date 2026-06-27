"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import Script from "next/script";
import { 
  ArrowLeft, 
  TrendingUp, 
  Layers,
  PieChart,
  BookOpen,
  Activity,
  AlertTriangle,
  CheckCircle,
  Zap
} from "lucide-react";
import { 
  LineChart, 
  Line, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  Legend, 
  ResponsiveContainer 
} from "recharts";

const Mermaid = ({ chartCode, mermaidReady }) => {
  const [svg, setSvg] = useState("");
  const [error, setError] = useState(null);
  const elementId = "mermaid-" + Math.random().toString(36).substring(2, 11);

  useEffect(() => {
    let isCancelled = false;
    
    const renderDiagram = async () => {
      if (typeof window === "undefined" || !window.mermaid || !mermaidReady) {
        return;
      }

      try {
        const { svg: svgCode } = await window.mermaid.render(elementId, chartCode);
        if (!isCancelled) {
          setSvg(svgCode);
          setError(null);
        }
      } catch (err) {
        console.error("Mermaid compilation error:", err);
        if (!isCancelled) {
          setError(err.message || "Failed to parse diagram syntax");
        }
      }
    };

    renderDiagram();

    return () => {
      isCancelled = true;
    };
  }, [chartCode, mermaidReady]);

  if (error) {
    return (
      <pre style={{ background: "rgba(220, 38, 38, 0.1)", border: "1px solid var(--danger)", padding: "12px", borderRadius: "8px", color: "var(--danger)", fontSize: "0.85rem", overflowX: "auto", width: "100%" }}>
        <code>{error}</code>
      </pre>
    );
  }

  if (!svg) {
    return (
      <div style={{ display: "flex", justifyContent: "center", padding: "20px", width: "100%" }}>
        <div style={{ width: "20px", height: "20px", border: "2px solid rgba(255,255,255,0.1)", borderTop: "2px solid var(--primary)", borderRadius: "50%", animation: "spin 1s linear infinite" }}></div>
        <style>{`
          @keyframes spin {
            0% { transform: rotate(0deg); }
            100% { transform: rotate(360deg); }
          }
        `}</style>
      </div>
    );
  }

  return (
    <div 
      className="mermaid-svg-container"
      dangerouslySetInnerHTML={{ __html: svg }} 
      style={{ display: "flex", justifyContent: "center", width: "100%", overflowX: "auto" }}
    />
  );
};

export default function StockDetail({ params }) {
  const { ticker } = use(params);
  
  const [stockData, setStockData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [activeTab, setActiveTab] = useState("overview"); 
  const [selectedMetric, setSelectedMetric] = useState("");
  const [chartKeys, setChartKeys] = useState([]);
  const [mounted, setMounted] = useState(false);
  const [mermaidReady, setMermaidReady] = useState(false);

  useEffect(() => {
    setMounted(true);
    if (typeof window !== "undefined" && window.mermaid) {
      setMermaidReady(true);
    }
    
    async function fetchStockDetail() {
      try {
        const res = await fetch(`/api/stocks/${ticker}`);
        if (!res.ok) {
          throw new Error("Failed to load stock data details.");
        }
        const data = await res.json();
        setStockData(data);

        if (data.chartData && data.chartData.length > 0) {
          const firstPoint = data.chartData[0];
          const keys = Object.keys(firstPoint).filter(k => k !== "name");
          setChartKeys(keys);
          if (keys.length > 0) {
            setSelectedMetric(keys[0]);
          }
        }
      } catch (err) {
        console.error("Error loading stock detail:", err);
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }
    
    fetchStockDetail();
  }, [ticker]);



  const stripBold = (text) => {
    if (typeof text !== "string") return text;
    return text.replace(/\*\*?/g, "");
  };

  const renderHeader = (headerText) => {
    if (typeof headerText !== "string") return headerText;
    const cleanText = stripBold(headerText);
    const parts = cleanText.split(/<br\s*\/?>/i);
    return parts.map((part, idx) => (
      <span key={idx}>
        {idx > 0 && <br />}
        {part}
      </span>
    ));
  };

  const getValueWithUnit = (val, headerText) => {
    if (!val || val === "-") return val;
    if (val.includes("%")) return val;
    const match = headerText.match(/\(([^)]+)\)/);
    if (match) {
      const unit = match[1].trim();
      if (!val.toLowerCase().includes(unit.toLowerCase())) {
        return `${val} ${unit}`;
      }
    }
    return val;
  };

  const getLatestTimeframeRow = (rows, metricCol) => {
    if (!rows || rows.length === 0) return null;
    const fyRows = rows.filter(row => {
      const tf = (row[metricCol] || "").toLowerCase();
      return (tf.includes("fy") || tf.includes("full year")) && 
             !tf.includes("q1") && !tf.includes("q2") && !tf.includes("q3") && !tf.includes("q4");
    });
    if (fyRows.length > 0) {
      const adjustedFy = fyRows.find(row => (row[metricCol] || "").toLowerCase().includes("adjusted"));
      if (adjustedFy) return adjustedFy;
      const gaapAdjFy = fyRows.find(row => (row[metricCol] || "").toLowerCase().includes("adj"));
      if (gaapAdjFy) return gaapAdjFy;
      return fyRows[0];
    }
    for (const q of ["q4", "q3", "q2", "q1"]) {
      const qRows = rows.filter(row => (row[metricCol] || "").toLowerCase().includes(q));
      if (qRows.length > 0) {
        const adjustedQ = qRows.find(row => (row[metricCol] || "").toLowerCase().includes("adjusted"));
        if (adjustedQ) return adjustedQ;
        const gaapAdjQ = qRows.find(row => (row[metricCol] || "").toLowerCase().includes("adj"));
        if (gaapAdjQ) return gaapAdjQ;
        return qRows[0];
      }
    }
    return rows[0];
  };

  const getLatestTimeframeCol = (headers, metricCol) => {
    const candidateCols = headers.filter(h => {
      const lh = h.toLowerCase();
      return lh !== metricCol.toLowerCase() && 
             lh !== "units" && 
             !lh.includes("target") && 
             !lh.includes("guidance") && 
             !lh.includes("summary") && 
             !lh.includes("comment") && 
             !lh.includes("description") && 
             lh !== "trend";
    });
    if (candidateCols.length === 0) return "";
    const fyCols = candidateCols.filter(col => {
      const lc = col.toLowerCase();
      return (lc.includes("full year") || lc.includes("fy")) && 
             !lc.includes("q1") && !lc.includes("q2") && !lc.includes("q3") && !lc.includes("q4");
    });
    if (fyCols.length > 0) {
      const adjusted = fyCols.find(col => col.toLowerCase().includes("adjusted"));
      if (adjusted) return adjusted;
      const adj = fyCols.find(col => col.toLowerCase().includes("adj"));
      if (adj) return adj;
      return fyCols[fyCols.length - 1];
    }
    return candidateCols[candidateCols.length - 1];
  };

  const renderMarkdown = (text) => {
    if (typeof text !== "string") return text;
    const lines = text.split(/<br\s*\/?>/i);
    return lines.map((line, lIdx) => {
      const boldParts = line.split("**");
      const renderedLine = boldParts.map((boldPart, bIdx) => {
        const isBold = bIdx % 2 === 1;
        const italicParts = boldPart.split("*");
        const renderedContent = italicParts.map((part, iIdx) => {
          const isItalic = iIdx % 2 === 1;
          if (isItalic) {
            return <em key={iIdx} style={{ fontStyle: "italic" }}>{part}</em>;
          }
          return part;
        });
        if (isBold) {
          return <strong key={bIdx} style={{ fontWeight: "700" }}>{renderedContent}</strong>;
        }
        return <span key={bIdx}>{renderedContent}</span>;
      });
      return (
        <span key={lIdx}>
          {lIdx > 0 && <br />}
          {renderedLine}
        </span>
      );
    });
  };

  const renderTrendCell = (cellText) => {
    if (!cellText) return "-";
    const cleanCellText = stripBold(cellText);
    const textLower = cleanCellText.toLowerCase();

    if (textLower.includes("✅") || textLower.includes("success") || textLower.includes("improved") || textLower.includes("delivered") || textLower.includes("stable") || textLower.includes("achieved") || textLower.includes("exceeded")) {
      return <span className="badge badge-success">{cleanCellText}</span>;
    }
    
    if (textLower.includes("❌") || textLower.includes("failed") || textLower.includes("red flag") || textLower.includes("avoidance") || textLower.includes("bad") || textLower.includes("missed") || textLower.includes("delayed")) {
      return <span className="badge badge-danger">{cleanCellText}</span>;
    }

    if (textLower.includes("⚠️") || textLower.includes("drift") || textLower.includes("warning") || textLower.includes("shift") || textLower.includes("warn") || textLower.includes("monitor") || textLower.includes("watch")) {
      return <span className="badge badge-warning">{cleanCellText}</span>;
    }

    return cleanCellText;
  };

  const getSummaryCards = () => {
    if (!stockData || !stockData.metricsTable) return [];
    
    const table = stockData.metricsTable;
    const metricCol = table.headers[0];
    const isTimeframeRows = metricCol.toLowerCase() === "timeframe" || 
                            metricCol.toLowerCase() === "quarter" || 
                            metricCol.toLowerCase() === "period";

    if (isTimeframeRows) {
      const latestRow = getLatestTimeframeRow(table.rows, metricCol);
      if (!latestRow) return [];

      const timeframeName = stripBold(latestRow[metricCol] || "");
      const mode = stripBold(latestRow["Metric Mode"] || "");
      const period = `${timeframeName}${mode ? ` (${mode})` : ""}`;

      const metricHeaders = table.headers.filter(h => {
        const lh = h.toLowerCase();
        return h !== metricCol && 
               lh !== "metric mode" && 
               lh !== "execution grade" && 
               !lh.includes("summary") && 
               !lh.includes("comment") && 
               !lh.includes("note");
      });

      return metricHeaders.slice(0, 4).map((h) => {
        const metricName = h.replace(/\s*\(.*\)/, "").trim();
        const rawVal = stripBold(latestRow[h] || "-");
        const val = getValueWithUnit(rawVal, h);
        return { name: metricName, value: val, period };
      });
    }

    const latestQ = getLatestTimeframeCol(table.headers, metricCol);
    const cleanPeriod = stripBold(latestQ.replace(/<br\s*\/?>/gi, " ").replace(/\s+/g, " ").trim());

    return table.rows.slice(0, 4).map((row) => {
      const metricName = stripBold(row[metricCol] || "");
      const rawVal = stripBold(row[latestQ] || "-");
      const val = getValueWithUnit(rawVal, metricCol);
      return { name: metricName, value: val, period: cleanPeriod };
    });
  };

  const getDriftSection = () => {
    if (!stockData || !stockData.ledgerSections) return null;
    return stockData.ledgerSections.find(sec => {
      const title = sec.title.toLowerCase();
      return title.includes("avoidance") || title.includes("drift");
    });
  };

  const renderLedgerDeepDive = () => {
    if (!stockData || !stockData.ledgerSections) return null;
    return (
      <div className="panel ledger-view">
        <div className="panel-title">
          <span>ledger.md Document Viewer</span>
        </div>
        
        {stockData.ledgerSections.map((section, sIdx) => (
          <div key={sIdx} style={{ marginBottom: "28px" }}>
            <h3 style={{ 
              fontSize: section.level === 1 ? "1.5rem" : section.level === 2 ? "1.25rem" : "1.1rem", 
              color: "var(--primary)", 
              borderBottom: section.level === 1 ? "1px solid var(--card-border)" : "none",
              paddingBottom: section.level === 1 ? "6px" : "0",
              marginTop: "20px",
              marginBottom: "12px"
            }}>
              {section.title}
            </h3>

            {section.content.map((p, pIdx) => (
              <p key={pIdx} style={{ fontSize: "0.95rem", color: "var(--text-secondary)", marginBottom: "10px" }}>
                {renderMarkdown(p)}
              </p>
            ))}

            {section.bullets.length > 0 && (
              <ul style={{ marginBottom: "16px", paddingLeft: "20px" }}>
                {section.bullets.map((b, bIdx) => (
                  <li key={bIdx} style={{ fontSize: "0.95rem", color: "var(--text-secondary)", marginBottom: "6px" }}>
                    {renderMarkdown(b)}
                  </li>
                ))}
              </ul>
            )}

            {section.codeBlocks && section.codeBlocks.map((code, cIdx) => (
              <pre key={cIdx} style={{ background: "rgba(0, 0, 0, 0.3)", padding: "12px", borderRadius: "8px", overflowX: "auto", fontSize: "0.85rem", color: "#e2e8f0", border: "1px solid var(--card-border)", marginBottom: "16px", fontFamily: "monospace" }}>
                <code>{code}</code>
              </pre>
            ))}

            {section.mermaids && section.mermaids.map((mermaidCode, mIdx) => (
              <div key={mIdx} className="mermaid-container" style={{ margin: "20px 0", background: "rgba(17, 24, 39, 0.4)", padding: "20px", borderRadius: "12px", border: "1px solid rgba(255, 255, 255, 0.05)", display: "flex", justifyContent: "center", width: "100%" }}>
                <Mermaid chartCode={mermaidCode} mermaidReady={mermaidReady} />
              </div>
            ))}

            {section.tables.map((table, tIdx) => (
              <div key={tIdx} className="table-container" style={{ marginBottom: "16px" }}>
                <table>
                  <thead>
                    <tr>
                      {table.headers.map((h, i) => (
                        <th key={i}>{renderHeader(h)}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {table.rows.map((row, rIdx) => (
                      <tr key={rIdx}>
                        {table.headers.map((h, cIdx) => {
                          const val = row[h];
                          const isFirstCol = cIdx === 0;
                          const isBadgeCol = h.toLowerCase().includes("trend") || h.toLowerCase().includes("status") || val?.toLowerCase().includes("drift") || val?.toLowerCase().includes("avoidance");
                          return (
                            <td key={cIdx} style={isFirstCol ? { fontWeight: "600" } : {}}>
                              {isBadgeCol ? renderTrendCell(val) : renderMarkdown(val)}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ))}
          </div>
        ))}
      </div>
    );
  };

  const renderValuationFramework = () => {
    if (!stockData || !stockData.valuationData) {
      return (
        <div className="panel" style={{ textAlign: "center", padding: "40px" }}>
          <TrendingUp size={48} style={{ color: "var(--text-secondary)", marginBottom: "16px", opacity: 0.5 }} />
          <h3 style={{ color: "white", marginBottom: "8px" }}>Valuation Data is Not Available</h3>
          <p style={{ color: "var(--text-secondary)", maxWidth: "500px", margin: "0 auto" }}>
            Valuation data is not available for this stock.
          </p>
        </div>
      );
    }

    return (
      <div className="panel valuation-view">
        <div className="panel-title" style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <TrendingUp size={20} style={{ color: "var(--accent)" }} />
          <span>valuation_framework.md Document Viewer</span>
        </div>
        
        {stockData.valuationData.map((section, sIdx) => (
          <div key={sIdx} style={{ marginBottom: "28px" }}>
            <h3 style={{ 
              fontSize: section.level === 1 ? "1.5rem" : section.level === 2 ? "1.25rem" : "1.1rem", 
              color: "var(--primary)", 
              borderBottom: section.level === 1 ? "1px solid var(--card-border)" : "none",
              paddingBottom: section.level === 1 ? "6px" : "0",
              marginTop: "20px",
              marginBottom: "12px"
            }}>
              {section.title}
            </h3>

            {section.content.map((p, pIdx) => (
              <p key={pIdx} style={{ fontSize: "0.95rem", color: "var(--text-secondary)", marginBottom: "10px" }}>
                {renderMarkdown(p)}
              </p>
            ))}

            {section.bullets.length > 0 && (
              <ul style={{ marginBottom: "16px", paddingLeft: "20px" }}>
                {section.bullets.map((b, bIdx) => (
                  <li key={bIdx} style={{ fontSize: "0.95rem", color: "var(--text-secondary)", marginBottom: "6px" }}>
                    {renderMarkdown(b)}
                  </li>
                ))}
              </ul>
            )}

            {section.codeBlocks && section.codeBlocks.map((code, cIdx) => (
              <pre key={cIdx} style={{ background: "rgba(0, 0, 0, 0.3)", padding: "12px", borderRadius: "8px", overflowX: "auto", fontSize: "0.85rem", color: "#e2e8f0", border: "1px solid var(--card-border)", marginBottom: "16px", fontFamily: "monospace" }}>
                <code>{code}</code>
              </pre>
            ))}

            {section.mermaids && section.mermaids.map((mermaidCode, mIdx) => (
              <div key={mIdx} className="mermaid-container" style={{ margin: "20px 0", background: "rgba(17, 24, 39, 0.4)", padding: "20px", borderRadius: "12px", border: "1px solid rgba(255, 255, 255, 0.05)", display: "flex", justifyContent: "center", width: "100%" }}>
                <Mermaid chartCode={mermaidCode} mermaidReady={mermaidReady} />
              </div>
            ))}

            {section.tables.map((table, tIdx) => (
              <div key={tIdx} className="table-container" style={{ marginBottom: "16px" }}>
                <table>
                  <thead>
                    <tr>
                      {table.headers.map((h, i) => (
                        <th key={i}>{renderHeader(h)}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {table.rows.map((row, rIdx) => (
                      <tr key={rIdx}>
                        {table.headers.map((h, cIdx) => {
                          const val = row[h];
                          const isFirstCol = cIdx === 0;
                          return (
                            <td key={cIdx} style={isFirstCol ? { fontWeight: "600" } : {}}>
                              {renderMarkdown(val)}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ))}
          </div>
        ))}
      </div>
    );
  };

  const renderGrowthTriggers = () => {
    if (!stockData || !stockData.growthTriggers) {
      return (
        <div className="panel" style={{ textAlign: "center", padding: "40px" }}>
          <Zap size={48} style={{ color: "var(--text-secondary)", marginBottom: "16px", opacity: 0.5 }} />
          <h3 style={{ color: "white", marginBottom: "8px" }}>No Growth Triggers Found</h3>
          <p style={{ color: "var(--text-secondary)", maxWidth: "500px", margin: "0 auto" }}>
            Create a <code>growth_triggers.md</code> file in the ticker's folder to generate a high-density, 90-second conviction note for this stock.
          </p>
        </div>
      );
    }

    return (
      <div className="panel growth-triggers-view">
        <div className="panel-title" style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <Zap size={20} style={{ color: "var(--accent)" }} />
          <span>One-Pager Growth Triggers & Conviction Thesis</span>
        </div>
        
        {stockData.growthTriggers.map((section, sIdx) => {
          const titleLower = section.title.toLowerCase();
          
          // Render Section 1 (Snapshot) in a prominent box
          if (titleLower.includes("snapshot") || titleLower.includes("section 1")) {
            return (
              <div key={sIdx} className="trigger-snapshot-box" style={{
                background: "rgba(99, 102, 241, 0.05)",
                border: "1px solid rgba(99, 102, 241, 0.2)",
                borderRadius: "12px",
                padding: "20px",
                marginBottom: "24px",
                boxShadow: "0 4px 20px rgba(99, 102, 241, 0.05)"
              }}>
                <h3 style={{ color: "var(--primary)", marginTop: 0, marginBottom: "12px", fontSize: "1.2rem", display: "flex", alignItems: "center", gap: "8px" }}>
                  <Layers size={18} /> {section.title}
                </h3>
                {section.content.map((p, pIdx) => (
                  <p key={pIdx} style={{ color: "var(--text-primary)", fontSize: "0.95rem", lineHeight: "1.6", margin: "0 0 10px 0" }}>
                    {renderMarkdown(p)}
                  </p>
                ))}
                {section.bullets.length > 0 && (
                  <ul style={{ margin: "10px 0 0 0", paddingLeft: "20px", color: "var(--text-secondary)", fontSize: "0.95rem" }}>
                    {section.bullets.map((b, bIdx) => (
                      <li key={bIdx} style={{ marginBottom: "6px" }}>{renderMarkdown(b)}</li>
                    ))}
                  </ul>
                )}
              </div>
            );
          }

          // Render Section 2 (Core Growth Triggers) in a cards grid
          if (titleLower.includes("growth triggers") || titleLower.includes("section 2")) {
            const hasTriggers = section.triggers && section.triggers.length > 0;
            return (
              <div key={sIdx} style={{ marginBottom: "28px" }}>
                <h3 style={{ color: "var(--primary)", borderBottom: "1px solid var(--card-border)", paddingBottom: "8px", marginBottom: "16px", fontSize: "1.25rem" }}>
                  {section.title}
                </h3>
                
                {hasTriggers ? (
                  <div style={{ display: "grid", gridTemplateColumns: "1fr", gap: "16px", marginBottom: "20px" }}>
                    {section.triggers.map((trigger, tIdx) => {
                      const allBulletsText = trigger.bullets.join(" ").toLowerCase();
                      const isHigh = allBulletsText.includes("high conviction") || allBulletsText.includes("high");
                      const isMed = allBulletsText.includes("medium conviction") || allBulletsText.includes("med conviction") || allBulletsText.includes("medium");
                      const isOpt = allBulletsText.includes("optionality");
                      
                      let badge = null;
                      if (isHigh) badge = <span className="badge badge-success" style={{ textTransform: "uppercase", fontSize: "0.75rem" }}>High Conviction</span>;
                      else if (isMed) badge = <span className="badge badge-warning" style={{ textTransform: "uppercase", fontSize: "0.75rem" }}>Medium Conviction</span>;
                      else if (isOpt) badge = <span className="badge badge-info" style={{ background: "rgba(14, 165, 233, 0.2)", color: "#38bdf8", border: "1px solid rgba(14, 165, 233, 0.3)", textTransform: "uppercase", fontSize: "0.75rem" }}>Optionality</span>;

                      return (
                        <div key={tIdx} style={{
                          background: "var(--card-bg)",
                          border: "1px solid var(--card-border)",
                          borderRadius: "12px",
                          padding: "16px",
                          borderLeft: isHigh ? "4px solid var(--success)" : isMed ? "4px solid var(--warning)" : isOpt ? "4px solid #38bdf8" : "1px solid var(--card-border)",
                          transition: "var(--transition)"
                        }} className="trigger-card">
                          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "12px", marginBottom: "12px" }}>
                            <div style={{ fontWeight: "600", fontSize: "1.05rem", color: "white" }}>
                              Trigger #{tIdx + 1}: {stripBold(trigger.title)}
                            </div>
                            {badge}
                          </div>
                          {trigger.content && trigger.content.length > 0 && (
                            <div style={{ marginBottom: "12px", color: "var(--text-secondary)", fontSize: "0.9rem", lineHeight: "1.5" }}>
                              {trigger.content.map((p, pIdx) => (
                                <p key={pIdx} style={{ margin: "0 0 8px 0" }}>
                                  {renderMarkdown(p)}
                                </p>
                              ))}
                            </div>
                          )}
                          <ul style={{ margin: 0, paddingLeft: "20px", color: "var(--text-secondary)", fontSize: "0.9rem", lineHeight: "1.6" }}>
                            {trigger.bullets.map((b, bIdx) => (
                              <li key={bIdx} style={{ marginBottom: "6px" }}>
                                {renderMarkdown(b)}
                              </li>
                            ))}
                          </ul>
                        </div>
                      );
                    })}
                  </div>
                ) : section.bullets.length > 0 ? (
                  <div style={{ display: "grid", gridTemplateColumns: "1fr", gap: "16px", marginBottom: "20px" }}>
                    {section.bullets.map((b, bIdx) => {
                      const isHigh = b.toLowerCase().includes("high conviction");
                      const isMed = b.toLowerCase().includes("medium conviction") || b.toLowerCase().includes("med conviction");
                      const isOpt = b.toLowerCase().includes("optionality");
                      
                      let badge = null;
                      if (isHigh) badge = <span className="badge badge-success" style={{ textTransform: "uppercase", fontSize: "0.75rem" }}>High Conviction</span>;
                      else if (isMed) badge = <span className="badge badge-warning" style={{ textTransform: "uppercase", fontSize: "0.75rem" }}>Medium Conviction</span>;
                      else if (isOpt) badge = <span className="badge badge-info" style={{ background: "rgba(14, 165, 233, 0.2)", color: "#38bdf8", border: "1px solid rgba(14, 165, 233, 0.3)", textTransform: "uppercase", fontSize: "0.75rem" }}>Optionality</span>;

                      return (
                        <div key={bIdx} style={{
                          background: "var(--card-bg)",
                          border: "1px solid var(--card-border)",
                          borderRadius: "12px",
                          padding: "16px",
                          borderLeft: isHigh ? "4px solid var(--success)" : isMed ? "4px solid var(--warning)" : isOpt ? "4px solid #38bdf8" : "1px solid var(--card-border)",
                          transition: "var(--transition)"
                        }} className="trigger-card">
                          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "12px", marginBottom: "8px" }}>
                            <div style={{ fontWeight: "600", fontSize: "1rem", color: "white" }}>
                              Trigger #{bIdx + 1}
                            </div>
                            {badge}
                          </div>
                          <div style={{ color: "var(--text-secondary)", fontSize: "0.9rem", lineHeight: "1.5" }}>
                            {renderMarkdown(b)}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div>
                    {section.content.map((p, pIdx) => {
                      const isHigh = p.toLowerCase().includes("high conviction");
                      const isMed = p.toLowerCase().includes("medium conviction") || p.toLowerCase().includes("med conviction");
                      const isOpt = p.toLowerCase().includes("optionality");
                      
                      let borderStyle = "1px solid var(--card-border)";
                      if (isHigh) borderStyle = "left 4px solid var(--success)";
                      else if (isMed) borderStyle = "left 4px solid var(--warning)";
                      else if (isOpt) borderStyle = "left 4px solid #38bdf8";

                      return (
                        <p key={pIdx} style={{
                          background: "var(--card-bg)",
                          border: borderStyle,
                          borderRadius: "8px",
                          padding: "12px 16px",
                          fontSize: "0.95rem",
                          color: "var(--text-secondary)",
                          marginBottom: "12px"
                        }}>
                          {renderMarkdown(p)}
                        </p>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          }

          // Section 5 (Scoreboard Table)
          if (titleLower.includes("scoreboard") || titleLower.includes("section 5") || section.tables.length > 0) {
            return (
              <div key={sIdx} style={{ marginBottom: "28px" }}>
                <h3 style={{ color: "var(--primary)", borderBottom: "1px solid var(--card-border)", paddingBottom: "8px", marginBottom: "16px", fontSize: "1.25rem" }}>
                  {section.title}
                </h3>
                
                {section.content.map((p, pIdx) => (
                  <p key={pIdx} style={{ fontSize: "0.95rem", color: "var(--text-secondary)", marginBottom: "10px" }}>
                    {renderMarkdown(p)}
                  </p>
                ))}

                {section.tables.map((table, tIdx) => (
                  <div key={tIdx} className="table-container" style={{ marginBottom: "16px" }}>
                    <table>
                      <thead>
                        <tr>
                          {table.headers.map((h, i) => (
                            <th key={i}>{renderHeader(h)}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {table.rows.map((row, rIdx) => (
                          <tr key={rIdx}>
                            {table.headers.map((h, cIdx) => {
                              const val = row[h];
                              const isFirstCol = cIdx === 0;
                              const valLower = val?.toLowerCase() || "";
                              const isHighConv = valLower.includes("high");
                              const isMedConv = valLower.includes("medium") || valLower.includes("med");
                              const isOptConv = valLower.includes("optionality");
                              
                              let content = renderMarkdown(val);
                              if (isHighConv) {
                                content = <span className="badge badge-success">HIGH</span>;
                              } else if (isMedConv) {
                                content = <span className="badge badge-warning">MEDIUM</span>;
                              } else if (isOptConv) {
                                content = <span className="badge badge-info" style={{ background: "rgba(14, 165, 233, 0.2)", color: "#38bdf8", border: "1px solid rgba(14, 165, 233, 0.3)" }}>OPTIONALITY</span>;
                              }

                              return (
                                <td key={cIdx} style={isFirstCol ? { fontWeight: "600" } : {}}>
                                  {content}
                                </td>
                              );
                            })}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ))}
              </div>
            );
          }

          // Default rendering for other sections (e.g. Risks, What's Already in the Price)
          return (
            <div key={sIdx} style={{ marginBottom: "28px" }}>
              <h3 style={{ color: "var(--primary)", borderBottom: "1px solid var(--card-border)", paddingBottom: "8px", marginBottom: "16px", fontSize: "1.25rem" }}>
                {section.title}
              </h3>
              {section.content.map((p, pIdx) => (
                <p key={pIdx} style={{ fontSize: "0.95rem", color: "var(--text-secondary)", marginBottom: "10px", lineHeight: "1.6" }}>
                  {renderMarkdown(p)}
                </p>
              ))}
              {section.bullets.length > 0 && (
                <ul style={{ marginBottom: "16px", paddingLeft: "20px" }}>
                  {section.bullets.map((b, bIdx) => (
                    <li key={bIdx} style={{ fontSize: "0.95rem", color: "var(--text-secondary)", marginBottom: "8px", lineHeight: "1.5" }}>
                      {renderMarkdown(b)}
                    </li>
                  ))}
                </ul>
              )}
              {section.tables.map((table, tIdx) => (
                <div key={tIdx} className="table-container" style={{ marginBottom: "16px" }}>
                  <table>
                    <thead>
                      <tr>
                        {table.headers.map((h, i) => (
                          <th key={i}>{renderHeader(h)}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {table.rows.map((row, rIdx) => (
                        <tr key={rIdx}>
                          {table.headers.map((h, cIdx) => {
                            const val = row[h];
                            const isFirstCol = cIdx === 0;
                            return (
                              <td key={cIdx} style={isFirstCol ? { fontWeight: "600" } : {}}>
                                {renderMarkdown(val)}
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ))}
            </div>
          );
        })}
      </div>
    );
  };

  const summaryCards = getSummaryCards();
  const driftSection = getDriftSection();

  return (
    <div>
      <Navbar />
      <div className="container">
        
        <Link href="/" style={{ display: "inline-flex", alignItems: "center", gap: "6px", color: "var(--text-secondary)", textDecoration: "none", marginBottom: "20px", fontSize: "0.9rem" }}>
          <ArrowLeft size={16} />
          <span>Back to Dashboard</span>
        </Link>

        {loading && (
          <div style={{ display: "flex", justifyContent: "center", padding: "80px 0" }}>
            <div className="spinner"></div>
          </div>
        )}

        {error && (
          <div className="panel" style={{ borderLeft: "4px solid var(--danger)" }}>
            <h3 style={{ color: "var(--danger)", marginBottom: "8px" }}>Error Loading Stock</h3>
            <p>{error}</p>
          </div>
        )}

        {stockData && (
          <div>
            {/* Header */}
            <header className="stock-header">
              <div className="header-logo">
                <h1>{stockData.ticker}</h1>
                <p>{stockData.metadata?.sector || "General"} • {stockData.metadata?.archetype || "Unknown"} • {stockData.metadata?.framework || "Fundamental"}</p>
              </div>
              <div className="ticker-pill">{stockData.ticker}</div>
            </header>

            {/* Navigation Tabs */}
            <div className="nav-tabs">
              <button onClick={() => setActiveTab("overview")} className={`nav-tab ${activeTab === "overview" ? "active" : ""}`}>
                <PieChart size={16} /> Overview
              </button>
              <button onClick={() => setActiveTab("segments")} className={`nav-tab ${activeTab === "segments" ? "active" : ""}`}>
                <TrendingUp size={16} /> Segments & Charts
              </button>
              <button onClick={() => setActiveTab("memos")} className={`nav-tab ${activeTab === "memos" ? "active" : ""}`}>
                <BookOpen size={16} /> Investment Memos
              </button>
              <button onClick={() => setActiveTab("triggers")} className={`nav-tab ${activeTab === "triggers" ? "active" : ""}`}>
                <Zap size={16} /> Growth Triggers
              </button>
              <button onClick={() => setActiveTab("kpis")} className={`nav-tab ${activeTab === "kpis" ? "active" : ""}`}>
                <Activity size={16} /> KPI Tracker
              </button>
              <button onClick={() => setActiveTab("valuation")} className={`nav-tab ${activeTab === "valuation" ? "active" : ""}`}>
                <TrendingUp size={16} /> Valuation
              </button>
              <button onClick={() => setActiveTab("ledger")} className={`nav-tab ${activeTab === "ledger" ? "active" : ""}`}>
                <Layers size={16} /> Read Ledger
              </button>
            </div>

            {/* View 1: OVERVIEW */}
            {activeTab === "overview" && (
              <div className="dashboard-view active">
                
                {/* Top Metrics Grid */}
                {summaryCards.length > 0 && (
                  <div className="metrics-grid">
                    {summaryCards.map((card, idx) => {
                      const isUp = card.value && !card.value.includes("-") && (card.value.includes("%") || parseFloat(card.value) > 0);
                      const trendClass = isUp ? "up" : "neutral"; // Just a heuristic
                      return (
                        <div className="metric-card" key={idx}>
                          <div className="metric-label">{card.name}</div>
                          <div className="metric-val">{card.value}</div>
                          <div className={`metric-sub ${trendClass}`}>{card.period}</div>
                        </div>
                      )
                    })}
                  </div>
                )}

                  {/* Financial Table Panel */}
                  {stockData.metricsTable && (
                    <div className="panel">
                      <div className="panel-title">Quarterly Financial Database</div>
                      <div className="table-container">
                        <table>
                          <thead>
                            <tr>
                              {stockData.metricsTable.headers.map((h, i) => (
                                <th key={i}>{renderHeader(h)}</th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {stockData.metricsTable.rows.map((row, rIdx) => (
                              <tr key={rIdx}>
                                {stockData.metricsTable.headers.map((h, cIdx) => {
                                  const val = row[h];
                                  const isFirstCol = cIdx === 0;
                                  const isTrendCol = h.toLowerCase().includes("trend") || h.toLowerCase().includes("status");
                                  return (
                                    <td key={cIdx} style={isFirstCol ? { fontWeight: "600" } : {}}>
                                      {isTrendCol ? renderTrendCell(val) : stripBold(val)}
                                    </td>
                                  );
                                })}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}

                  {/* Strategic Drifts Panel */}
                  {driftSection && (
                    <div className="panel" style={{ borderLeft: "4px solid #f59e0b" }}>
                      <div className="panel-title" style={{ borderLeft: "none", paddingLeft: "0", color: "#f59e0b" }}>
                        <AlertTriangle size={20} style={{ marginRight: "8px" }} /> Strategic Drifts
                      </div>
                      
                      {driftSection.content.map((p, idx) => (
                        <p key={idx} style={{ fontSize: "0.9rem", color: "var(--text-secondary)", marginBottom: "12px" }}>
                          {renderMarkdown(p)}
                        </p>
                      ))}

                      {driftSection.bullets.length > 0 && (
                        <ul style={{ paddingLeft: "20px", marginBottom: "12px" }}>
                          {driftSection.bullets.map((b, idx) => (
                            <li key={idx} style={{ fontSize: "0.9rem", color: "var(--text-primary)", marginBottom: "4px" }}>
                              {renderMarkdown(b)}
                            </li>
                          ))}
                        </ul>
                      )}

                      {driftSection.tables.map((table, tIdx) => (
                        <div key={tIdx} className="table-container">
                          <table>
                            <thead>
                              <tr>
                                {table.headers.map((h, i) => (
                                  <th key={i} style={{ color: "#f59e0b" }}>{renderHeader(h)}</th>
                                ))}
                              </tr>
                            </thead>
                            <tbody>
                              {table.rows.map((row, rIdx) => (
                                <tr key={rIdx}>
                                  {table.headers.map((h, cIdx) => {
                                    const val = row[h];
                                    const isFirstCol = cIdx === 0;
                                    const isBadgeCol = val?.toLowerCase().includes("drift") || val?.toLowerCase().includes("avoidance") || val?.toLowerCase().includes("shift");
                                    return (
                                      <td key={cIdx}>
                                        {isFirstCol ? <strong style={{ color: "var(--secondary)" }}>{stripBold(val)}</strong> : isBadgeCol ? renderTrendCell(val) : renderMarkdown(val)}
                                      </td>
                                    );
                                  })}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      ))}
                    </div>
                  )}
              </div>
            )}

            {/* View 2: SEGMENTS & CHARTS */}
            {activeTab === "segments" && (
              <div className="dashboard-view active">
                <div className="charts-row">
                  {chartKeys.length > 0 ? (
                    <div className="chart-box">
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px" }}>
                        <h4 style={{ borderLeft: "3px solid var(--primary)", paddingLeft: "8px", color: "white" }}>
                          Performance Trajectory
                        </h4>
                        <select 
                          value={selectedMetric} 
                          onChange={(e) => setSelectedMetric(e.target.value)}
                          style={{
                            background: "rgba(255,255,255,0.05)",
                            border: "1px solid var(--card-border)",
                            color: "white",
                            padding: "6px 12px",
                            borderRadius: "8px",
                            outline: "none",
                            fontFamily: "var(--font-display)"
                          }}
                        >
                          {chartKeys.map(k => (
                            <option key={k} value={k} style={{ background: "#0f172a" }}>{k}</option>
                          ))}
                        </select>
                      </div>
                      <div style={{ width: "100%", height: "350px" }}>
                        {mounted && (
                          <ResponsiveContainer width="100%" height="100%">
                            <LineChart data={stockData.chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                              <XAxis dataKey="name" stroke="var(--text-secondary)" fontSize={11} />
                              <YAxis stroke="var(--text-secondary)" fontSize={11} />
                              <Tooltip 
                                contentStyle={{ background: "var(--card-bg)", border: "1px solid var(--card-border)", borderRadius: "8px", backdropFilter: "blur(12px)" }}
                                labelStyle={{ color: "var(--text-primary)", fontWeight: "bold" }}
                                itemStyle={{ color: "var(--accent)" }}
                              />
                              <Legend />
                              <Line 
                                type="monotone" 
                                dataKey={selectedMetric} 
                                stroke="var(--accent)" 
                                activeDot={{ r: 8 }} 
                                strokeWidth={3}
                              />
                            </LineChart>
                          </ResponsiveContainer>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="panel" style={{ textAlign: "center", color: "var(--text-secondary)" }}>
                      No chart data available for this stock.
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* View 3: INVESTMENT MEMOS */}
            {activeTab === "memos" && (
              <div className="dashboard-view active">
                <div className="memo-grid">
                  {/* Bull Case */}
                  <div className="memo-box bull">
                    <div className="memo-box-header">
                      <h3>Bull Case Thesis</h3>
                    </div>
                    {stockData.bullCase ? (
                      stockData.bullCase.map((sec, idx) => (
                        <div className="qa-block" key={idx}>
                          <div className="qa-q">{stripBold(sec.title)}</div>
                          {sec.content.map((text, tIdx) => {
                            if (tIdx === 0 && sec.content.length > 1) {
                              return <div className="qa-quote" key={tIdx}>"{renderMarkdown(text)}"</div>;
                            }
                            return <div className="qa-a" key={tIdx}>{renderMarkdown(text)}</div>;
                          })}
                          {sec.bullets.map((bullet, bIdx) => (
                            <div className="qa-a" key={`b-${bIdx}`}>• {renderMarkdown(bullet)}</div>
                          ))}
                        </div>
                      ))
                    ) : (
                      <div className="qa-a" style={{ color: "var(--text-secondary)" }}>No Bull Case found.</div>
                    )}
                  </div>

                  {/* Bear Case */}
                  <div className="memo-box bear">
                    <div className="memo-box-header">
                      <h3>Bear Case Thesis</h3>
                    </div>
                    {stockData.bearCase ? (
                      stockData.bearCase.map((sec, idx) => (
                        <div className="qa-block" key={idx}>
                          <div className="qa-q">{stripBold(sec.title)}</div>
                          {sec.content.map((text, tIdx) => {
                            if (tIdx === 0 && sec.content.length > 1) {
                              return <div className="qa-quote" key={tIdx}>"{renderMarkdown(text)}"</div>;
                            }
                            return <div className="qa-a" key={tIdx}>{renderMarkdown(text)}</div>;
                          })}
                          {sec.bullets.map((bullet, bIdx) => (
                            <div className="qa-a" key={`b-${bIdx}`}>• {renderMarkdown(bullet)}</div>
                          ))}
                        </div>
                      ))
                    ) : (
                      <div className="qa-a" style={{ color: "var(--text-secondary)" }}>No Bear Case found.</div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* View 4: KPI TRACKER */}
            {activeTab === "kpis" && (
              <div className="dashboard-view active">
                <div className="panel">
                  <div className="panel-title">KPI Targets & Monitoring Tracker</div>
                  
                  {stockData.kpiTable || stockData.metricsTable ? (
                    (() => {
                      const displayTable = stockData.kpiTable || stockData.metricsTable;
                      return (
                        <div className="table-container">
                          <table>
                            <thead>
                              <tr>
                                {displayTable.headers.map((h, i) => (
                                  <th key={i}>{renderHeader(h)}</th>
                                ))}
                              </tr>
                            </thead>
                            <tbody>
                              {displayTable.rows.map((row, rIdx) => (
                                <tr key={rIdx}>
                                  {displayTable.headers.map((h, cIdx) => {
                                    const val = row[h];
                                    const isFirstCol = cIdx === 0;
                                    const isTrendCol = h.toLowerCase().includes("trend") || h.toLowerCase().includes("status") || h.toLowerCase().includes("actionable") || h.toLowerCase().includes("significance") || h.toLowerCase().includes("comment");
                                    
                                    let progressUi = null;
                                    if (!isFirstCol && !isTrendCol && typeof val === "string" && val.includes("%")) {
                                      const num = parseFloat(val.replace(/[^0-9.]/g, ""));
                                      if (!isNaN(num) && num <= 100) {
                                        progressUi = (
                                          <div style={{ display: "flex", alignItems: "center", gap: "8px", marginTop: "4px" }}>
                                            <div className="progress-bar-bg"><div className="progress-bar-fill" style={{ width: `${num}%` }}></div></div>
                                          </div>
                                        );
                                      }
                                    }

                                    return (
                                      <td key={cIdx} style={isFirstCol ? { fontWeight: "600" } : {}}>
                                        {isTrendCol ? renderTrendCell(val) : renderMarkdown(val)}
                                        {progressUi}
                                      </td>
                                    );
                                  })}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      );
                    })()
                  ) : (
                    <p style={{ color: "var(--text-secondary)" }}>No KPI tracking data available.</p>
                  )}
                </div>
              </div>
            )}

            {/* View: VALUATION */}
            {activeTab === "valuation" && (
              <div className="dashboard-view active">
                {renderValuationFramework()}
              </div>
            )}

            {/* View 5: LEDGER */}
            {activeTab === "ledger" && (
              <div className="dashboard-view active">
                {renderLedgerDeepDive()}
              </div>
            )}

            {/* View 6: GROWTH TRIGGERS */}
            {activeTab === "triggers" && (
              <div className="dashboard-view active">
                {renderGrowthTriggers()}
              </div>
            )}
          </div>
        )}
        <Script 
          src="https://cdn.jsdelivr.net/npm/mermaid@10.9.0/dist/mermaid.min.js"
          strategy="afterInteractive"
          onLoad={() => {
            try {
              window.mermaid.initialize({
                startOnLoad: false,
                theme: "dark",
                securityLevel: "loose"
              });
              window.mermaid.contentLoaded();
            } catch (err) {
              console.error("Failed to initialize mermaid CDN:", err);
            }
          }}
        />
      </div>
    </div>
  );
}
