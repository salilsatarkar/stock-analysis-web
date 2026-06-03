/**
 * Parses markdown tables into structured JSON.
 */
export function parseMarkdownTable(markdownLines) {
  if (!markdownLines || markdownLines.length < 2) return null;

  // Header row
  const headers = markdownLines[0]
    .split("|")
    .map(h => h.trim())
    .filter((_, idx, arr) => idx > 0 && idx < arr.length - 1)
    .map(h => h.replace(/\*\*?/g, "")); // strip bold stars

  // Skip delimiter row (index 1)
  const rows = [];
  for (let i = 2; i < markdownLines.length; i++) {
    const line = markdownLines[i].trim();
    if (!line.startsWith("|")) continue;
    
    const cells = line
      .split("|")
      .map(c => c.trim())
      .filter((_, idx, arr) => idx > 0 && idx < arr.length - 1);
      
    const row = {};
    headers.forEach((header, index) => {
      row[header] = cells[index] || "";
    });
    
    // Check if the row actually has content
    if (Object.values(row).some(v => v !== "")) {
      rows.push(row);
    }
  }

  return { headers, rows };
}

/**
 * Parses a generic markdown file into sections based on headings (H1, H2, H3).
 */
export function parseMarkdownSections(markdownText) {
  if (!markdownText) return [];

  const lines = markdownText.split("\n");
  const sections = [];
  let currentSection = {
    title: "Introduction",
    level: 2,
    content: [],
    bullets: [],
    tables: []
  };

  let i = 0;
  while (i < lines.length) {
    const line = lines[i].trim();

    // Check for headings
    const headingMatch = line.match(/^(#{1,6})\s+(.*)$/);
    if (headingMatch) {
      // Save previous section if it has content
      if (currentSection.content.length > 0 || currentSection.bullets.length > 0 || currentSection.tables.length > 0) {
        sections.push(currentSection);
      }

      currentSection = {
        title: headingMatch[2].replace(/\*\*?/g, "").trim(),
        level: headingMatch[1].length,
        content: [],
        bullets: [],
        tables: []
      };
      i++;
      continue;
    }

    // Check for tables
    if (line.startsWith("|")) {
      const tableLines = [];
      while (i < lines.length && lines[i].trim().startsWith("|")) {
        tableLines.push(lines[i].trim());
        i++;
      }
      
      const parsedTable = parseMarkdownTable(tableLines);
      if (parsedTable) {
        currentSection.tables.push(parsedTable);
      }
      continue;
    }

    // Check for bullet lists
    const bulletMatch = line.match(/^[\*\-\+]\s+(.*)$/);
    if (bulletMatch) {
      currentSection.bullets.push(bulletMatch[1].trim());
    } else if (line !== "") {
      currentSection.content.push(line);
    }

    i++;
  }

  // Push final section
  if (currentSection.content.length > 0 || currentSection.bullets.length > 0 || currentSection.tables.length > 0) {
    sections.push(currentSection);
  }

  return sections;
}

/**
 * Extracts metadata from industry_primer.md
 * Example line: [Sector: Banking | Archetype: Regional MSME Lender | Framework: Techno-Funda]
 */
export function parseIndustryPrimerMetadata(primerText) {
  const metadata = {
    sector: "Unknown Sector",
    archetype: "General Archetype",
    framework: "Techno-Funda"
  };

  if (!primerText) return metadata;

  const lines = primerText.split("\n");
  for (const line of lines) {
    const match = line.match(/\[Sector:\s*([^|]+)\|\s*Archetype:\s*([^|]+)\|\s*Framework:\s*([^\]]+)\]/i);
    if (match) {
      metadata.sector = match[1].trim();
      metadata.archetype = match[2].trim();
      metadata.framework = match[3].trim();
      break;
    }
  }

  return metadata;
}

/**
 * Formats the raw Key Metrics table in ledger.md into structured data points for charts.
 * Expects the metrics table where quarters are the columns.
 */
export function extractChartData(metricsTable) {
  if (!metricsTable || !metricsTable.rows || metricsTable.rows.length === 0) return [];

  const headers = metricsTable.headers;
  const firstCol = headers[0]; // e.g., "Metric", "KPI", or "Timeframe"
  
  // Detect if the table is structured with Timeframes as rows (e.g. Sansera)
  const isTimeframeRows = firstCol.toLowerCase() === "timeframe" || 
                          firstCol.toLowerCase() === "quarter" || 
                          firstCol.toLowerCase() === "period";

  if (isTimeframeRows) {
    // Format: Rows are quarters/years, Columns are metrics (like Sansera)
    // Filter to lines representing quarters to avoid totals (like FY26 totals) skewing the charts
    return metricsTable.rows
      .filter(row => {
        const tf = row[firstCol]?.toLowerCase() || "";
        return tf.includes("q1") || tf.includes("q2") || tf.includes("q3") || tf.includes("q4");
      })
      .map(row => {
        const mode = row["Metric Mode"] || "";
        const name = `${row[firstCol]}${mode ? ` (${mode})` : ""}`;
        const dataPoint = { name };

        headers.forEach(h => {
          const lh = h.toLowerCase();
          if (
            h !== firstCol && 
            lh !== "metric mode" && 
            lh !== "execution grade" && 
            !lh.includes("summary") && 
            !lh.includes("comment") && 
            !lh.includes("note")
          ) {
            let valStr = row[h];
            if (valStr) {
              valStr = valStr.replace(/\*\*?/g, "").replace(/%/g, "").trim().replace(/,/g, "");
              const numVal = parseFloat(valStr);
              if (!isNaN(numVal)) {
                // Remove units to clean up header, e.g. "Revenue (INR Mn)" -> "Revenue"
                const cleanHeader = h.replace(/\s*\(.*\)/, "").trim();
                dataPoint[cleanHeader] = numVal;
              }
            }
          }
        });
        return dataPoint;
      })
      .reverse(); // Reverse to present chronologically (since ledgers usually list Q4 down to Q1)
  }

  // Otherwise: Format where rows are metrics, columns are timeframes (CUB, PVRINOX)
  const dataColumns = headers.filter(h => {
    const lh = h.toLowerCase();
    return lh !== firstCol.toLowerCase() && 
           lh !== "units" && 
           !lh.includes("target") && 
           !lh.includes("guidance") && 
           !lh.includes("summary") && 
           !lh.includes("commentary") && 
           !lh.includes("full year") && 
           !lh.includes("total") && 
           !lh.includes("significance") && 
           lh !== "trend";
  });

  const chartData = dataColumns.map(col => {
    const cleanCol = col.replace(/<br\s*\/?>/gi, " ").replace(/\s+/g, " ").trim();
    const dataPoint = { name: cleanCol };
    
    metricsTable.rows.forEach(row => {
      const metricName = row[firstCol]?.replace(/\*\*?/g, "").trim();
      let rawVal = row[col];
      
      if (rawVal) {
        let valString = rawVal.replace(/\*\*?/g, "").replace(/%/g, "").trim().replace(/,/g, "");
        const numVal = parseFloat(valString);
        if (!isNaN(numVal)) {
          dataPoint[metricName] = numVal;
        }
      }
    });

    return dataPoint;
  });

  return chartData;
}

/**
 * Parses a growth triggers markdown file into structured sections and triggers.
 */
export function parseGrowthTriggers(markdownText) {
  if (!markdownText) return [];

  const lines = markdownText.split("\n");
  const sections = [];
  let currentSection = null;
  let currentTrigger = null;

  let i = 0;
  while (i < lines.length) {
    const line = lines[i].trim();

    // Check for top-level headings (H1 or H2)
    const topHeadingMatch = line.match(/^(#{1,2})\s+(.*)$/);
    if (topHeadingMatch) {
      if (currentSection) {
        if (currentTrigger) {
          currentSection.triggers.push(currentTrigger);
          currentTrigger = null;
        }
        sections.push(currentSection);
      }

      const rawTitle = topHeadingMatch[2].replace(/\*\*?/g, "").trim();
      currentSection = {
        title: rawTitle,
        level: topHeadingMatch[1].length,
        content: [],
        bullets: [],
        triggers: [],
        tables: []
      };
      i++;
      continue;
    }

    if (!currentSection) {
      i++;
      continue;
    }

    const titleLower = currentSection.title.toLowerCase();
    const isSection2 = titleLower.includes("growth triggers") || titleLower.includes("section 2");

    // Check for tables
    if (line.startsWith("|")) {
      const tableLines = [];
      while (i < lines.length && lines[i].trim().startsWith("|")) {
        tableLines.push(lines[i].trim());
        i++;
      }
      
      const parsedTable = parseMarkdownTable(tableLines);
      if (parsedTable) {
        currentSection.tables.push(parsedTable);
      }
      continue;
    }

    if (isSection2) {
      const h3Match = line.match(/^(###+)\s+(.*)$/);
      const numListMatch = line.match(/^(\d+)\.\s+(.*)$/);

      if (h3Match) {
        if (currentTrigger) {
          currentSection.triggers.push(currentTrigger);
        }
        let title = h3Match[2].replace(/\*\*?/g, "").trim();
        const numPrefixMatch = title.match(/^\d+\.\s*(.*)$/);
        if (numPrefixMatch) {
          title = numPrefixMatch[1];
        }

        currentTrigger = {
          title: title,
          bullets: [],
          content: []
        };
        i++;
        continue;
      } else if (numListMatch) {
        if (currentTrigger) {
          currentSection.triggers.push(currentTrigger);
        }
        let title = numListMatch[2].replace(/\*\*?/g, "").trim();
        currentTrigger = {
          title: title,
          bullets: [],
          content: []
        };
        i++;
        continue;
      }

      if (currentTrigger) {
        const bulletMatch = line.match(/^[\*\-\+]\s+(.*)$/);
        if (bulletMatch) {
          currentTrigger.bullets.push(bulletMatch[1].trim());
        } else if (line !== "") {
          currentTrigger.content.push(line);
        }
      } else {
        const bulletMatch = line.match(/^[\*\-\+]\s+(.*)$/);
        if (bulletMatch) {
          currentSection.bullets.push(bulletMatch[1].trim());
        } else if (line !== "") {
          currentSection.content.push(line);
        }
      }
    } else {
      const h3Match = line.match(/^(###+)\s+(.*)$/);
      if (h3Match) {
        currentSection.bullets.push(`**${h3Match[2].trim()}**`);
      } else {
        const bulletMatch = line.match(/^[\*\-\+]\s+(.*)$/);
        if (bulletMatch) {
          currentSection.bullets.push(bulletMatch[1].trim());
        } else if (line !== "") {
          currentSection.content.push(line);
        }
      }
    }

    i++;
  }

  if (currentSection) {
    if (currentTrigger) {
      currentSection.triggers.push(currentTrigger);
    }
    sections.push(currentSection);
  }

  return sections;
}

