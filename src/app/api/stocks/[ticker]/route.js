import { getServerSession } from "next-auth/next";
import { authOptions } from "@/app/api/auth/[...nextauth]/route";
import { NextResponse } from "next/server";
import { getStockFolderFiles, getFileContent } from "@/services/driveService";
import { 
  parseMarkdownSections, 
  parseIndustryPrimerMetadata, 
  extractChartData,
  parseGrowthTriggers
} from "@/services/parserService";

export async function GET(request, { params }) {
  const session = await getServerSession(authOptions);
  
  // Dev mode bypass: allow access if in development and Google OAuth is not set up yet
  const isDevBypass = process.env.NODE_ENV === "development" && !process.env.GOOGLE_CLIENT_ID;
  
  if (!session && !isDevBypass) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Next.js App Router dynamic params are available in params.ticker
  const { ticker } = await params;

  try {
    // 1. Get files inside the stock folder
    const files = await getStockFolderFiles(ticker);
    
    // Track file entries for UI links
    const pdfFiles = files.filter(f => f.mimeType === "application/pdf" || f.name.endsWith(".pdf"));
    const htmlDashboards = files.filter(f => f.name.endsWith("_dashboard.html") || f.name.endsWith("dashboard.html"));

    // Find specific markdown files by name
    const ledgerFile = files.find(f => f.name.toLowerCase() === "ledger.md");
    const primerFile = files.find(f => f.name.toLowerCase() === "industry_primer.md");
    const bullFile = files.find(f => f.name.toLowerCase() === "bull_case_memo.md");
    const bearFile = files.find(f => f.name.toLowerCase() === "bear_case_memo.md");
    const growthTriggersFile = files.find(f => f.name.toLowerCase() === "growth_triggers.md");

    let metadata = { sector: "Unknown", archetype: "N/A", framework: "Techno-Funda" };
    let ledgerSections = [];
    let metricsTable = null;
    let kpiTable = null;
    let chartData = [];
    let bullCase = null;
    let bearCase = null;
    let growthTriggers = null;

    // 2. Fetch and parse Industry Primer (for Sector/Archetype)
    if (primerFile) {
      try {
        const primerText = await getFileContent(primerFile.id, ticker);
        metadata = parseIndustryPrimerMetadata(primerText);
      } catch (err) {
        console.error("Error parsing primer for " + ticker + ":", err);
      }
    }

    // 3. Fetch and parse Ledger
    if (ledgerFile) {
      try {
        const ledgerText = await getFileContent(ledgerFile.id, ticker);
        ledgerSections = parseMarkdownSections(ledgerText);
        
        // Find metrics tracker table (usually in the first section or has headers like Q1/Q2/Q3/Q4)
        for (const section of ledgerSections) {
          if (section.tables && section.tables.length > 0) {
            const table = section.tables[0];
            const firstCol = table.headers[0]?.toLowerCase() || "";
            if (firstCol.includes("metric") || firstCol.includes("kpi") || firstCol.includes("timeframe") || firstCol.includes("quarter") || firstCol.includes("period")) {
              metricsTable = table;
              chartData = extractChartData(table);
              break;
            }
          }
        }

        // Find KPI table specifically (by section title)
        for (const section of ledgerSections) {
          const title = section.title.toLowerCase();
          if (title.includes("kpi") || title.includes("targets & monitoring") || title.includes("kpis to track")) {
            if (section.tables && section.tables.length > 0) {
              kpiTable = section.tables[0];
              break;
            }
          }
        }
      } catch (err) {
        console.error("Error parsing ledger for " + ticker + ":", err);
      }
    }

    // 4. Fetch and parse Bull/Bear memos
    if (bullFile) {
      try {
        const text = await getFileContent(bullFile.id, ticker);
        bullCase = parseMarkdownSections(text);
      } catch (err) {
        console.error("Error parsing bull case for " + ticker + ":", err);
      }
    }
    
    if (bearFile) {
      try {
        const text = await getFileContent(bearFile.id, ticker);
        bearCase = parseMarkdownSections(text);
      } catch (err) {
        console.error("Error parsing bear case for " + ticker + ":", err);
      }
    }

    if (growthTriggersFile) {
      try {
        const text = await getFileContent(growthTriggersFile.id, ticker);
        growthTriggers = parseGrowthTriggers(text);
      } catch (err) {
        console.error("Error parsing growth triggers for " + ticker + ":", err);
      }
    }

    // 5. Aggregate responses
    return NextResponse.json({
      ticker,
      metadata,
      pdfFiles,
      htmlDashboards,
      ledgerExists: !!ledgerFile,
      ledgerSections,
      metricsTable,
      kpiTable,
      chartData,
      bullCase,
      bearCase,
      growthTriggers
    });

  } catch (error) {
    console.error(`API error for stock ${ticker}:`, error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
