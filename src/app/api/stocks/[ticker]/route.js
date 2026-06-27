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
    const valuationFile = files.find(f => f.name.toLowerCase() === "valuation_framework.md" || f.name.toLowerCase() === "valuation_approach.md");

    let metadata = { sector: "Unknown", archetype: "N/A", framework: "Techno-Funda" };
    let ledgerSections = [];
    let metricsTable = null;
    let kpiTable = null;
    let chartData = [];
    let bullCase = null;
    let bearCase = null;
    let growthTriggers = null;
    let valuationData = null;

    // 2. Fetch all file content in parallel using Promise.all to optimize load times
    const fetchPromises = [];
    const fileKeys = [];

    if (primerFile) {
      fetchPromises.push(getFileContent(primerFile.id, ticker).catch(err => {
        console.error("Error fetching primer for " + ticker + ":", err);
        return null;
      }));
      fileKeys.push("primer");
    }
    if (ledgerFile) {
      fetchPromises.push(getFileContent(ledgerFile.id, ticker).catch(err => {
        console.error("Error fetching ledger for " + ticker + ":", err);
        return null;
      }));
      fileKeys.push("ledger");
    }
    if (bullFile) {
      fetchPromises.push(getFileContent(bullFile.id, ticker).catch(err => {
        console.error("Error fetching bull case for " + ticker + ":", err);
        return null;
      }));
      fileKeys.push("bull");
    }
    if (bearFile) {
      fetchPromises.push(getFileContent(bearFile.id, ticker).catch(err => {
        console.error("Error fetching bear case for " + ticker + ":", err);
        return null;
      }));
      fileKeys.push("bear");
    }
    if (growthTriggersFile) {
      fetchPromises.push(getFileContent(growthTriggersFile.id, ticker).catch(err => {
        console.error("Error fetching growth triggers for " + ticker + ":", err);
        return null;
      }));
      fileKeys.push("growthTriggers");
    }
    if (valuationFile) {
      fetchPromises.push(getFileContent(valuationFile.id, ticker).catch(err => {
        console.error("Error fetching valuation for " + ticker + ":", err);
        return null;
      }));
      fileKeys.push("valuation");
    }

    const fetchedContents = await Promise.all(fetchPromises);
    const contentMap = {};
    fileKeys.forEach((key, index) => {
      contentMap[key] = fetchedContents[index];
    });

    // 3. Parse fetched contents
    if (contentMap.primer) {
      try {
        metadata = parseIndustryPrimerMetadata(contentMap.primer);
      } catch (err) {
        console.error("Error parsing primer for " + ticker + ":", err);
      }
    }

    if (contentMap.ledger) {
      try {
        const ledgerText = contentMap.ledger;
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

    if (contentMap.bull) {
      try {
        bullCase = parseMarkdownSections(contentMap.bull);
      } catch (err) {
        console.error("Error parsing bull case for " + ticker + ":", err);
      }
    }

    if (contentMap.bear) {
      try {
        bearCase = parseMarkdownSections(contentMap.bear);
      } catch (err) {
        console.error("Error parsing bear case for " + ticker + ":", err);
      }
    }

    if (contentMap.growthTriggers) {
      try {
        growthTriggers = parseGrowthTriggers(contentMap.growthTriggers);
      } catch (err) {
        console.error("Error parsing growth triggers for " + ticker + ":", err);
      }
    }

    if (contentMap.valuation) {
      try {
        valuationData = parseMarkdownSections(contentMap.valuation);
      } catch (err) {
        console.error("Error parsing valuation for " + ticker + ":", err);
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
      growthTriggers,
      valuationData
    });

  } catch (error) {
    console.error(`API error for stock ${ticker}:`, error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
