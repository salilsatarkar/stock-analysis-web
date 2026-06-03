# Stock Vault 📈
> **Long-Term Equity Accountability Ledgers & Narrative Drift Logs**

Stock Vault is a clean, modern web application designed for long-term equity investors to track, audit, and analyze companies. Instead of managing complex databases, Stock Vault dynamically parses standard human-readable Markdown files and folders, turning them into high-density dashboards, interactive charts, and KPI tracking scoreboards.

---

## 🚀 Key Features

*   📊 **Financial Database & Charts**: Extracts metrics dynamically from simple markdown tables (e.g., Revenue, margins) and plots them in interactive trend charts (via Recharts).
*   🎯 **Strategic Drift & Warning Tracker**: Highlights "Avoidance Criteria" and structural shifts in a business narrative before they show up in yearly reports.
*   ⚡ **Growth Triggers Thesis**: Displays a conviction scoreboard with classification badges (High Conviction, Medium Conviction, Optionality) for key milestones.
*   📓 **Investment Memos**: Seamlessly parses and displays side-by-side Bull Case and Bear Case memos.
*   📂 **Dual-Engine Data Integration**:
    *   **Local Fallback Mode** (Development): Automatically scans and reads folders and markdown files directly from your local filesystem.
    *   **Google Drive Mode** (Production): Syncs with a specified Google Drive folder, fetching notes dynamically.
*   🔐 **Secure Access**: Protected by Google OAuth (NextAuth) and secured via a strict whitelist of email addresses (`ALLOWED_EMAILS`).

---

## 📁 Expected Stock Folder Structure

Stock Vault looks for directories named after stock tickers (e.g., `Sansera`, `PVRINOX`) containing the following optional files:

```text
📁 stock-analysis/ (Parent Workspace)
├── 📁 web-app/            # The web dashboard code (this repository)
└── 📁 TickerName/         # e.g., PVRINOX, Sansera
    ├── ledger.md          # Contains quarterly financial metrics tables & drifts
    ├── growth_triggers.md # Snapshot, conviction milestones & scoreboard
    ├── industry_primer.md # Sector & archetype metadata
    ├── bull_case_memo.md  # Investment thesis narrative
    ├── bear_case_memo.md  # Risks and counter-thesis narrative
    └── *.pdf              # Quarterly investor presentations / concalls
```

---

## 🛠️ Setup & Local Running Instructions

### 1. Configure the Environment
Create a `.env.local` file inside the `web-app` folder (you can use `.env.example` as a template):

```ini
# Gmail account whitelisted for login
ALLOWED_EMAILS=your.gmail@gmail.com

# 32-character secret string (e.g. openssl rand -base64 32)
NEXTAUTH_SECRET=your_32_character_secret_key_goes_here

# Local Development URL
NEXTAUTH_URL=http://localhost:3000
```

### 2. Run the Development Server
Install dependencies and boot up the development server:

```powershell
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser. 

> [!NOTE]
> When running in local development mode without Google Drive credentials set, the app will run in **Local Mode**. It will automatically scan the parent directory for stock folders on your local machine.

---

## 🌐 Deploying to Production
For deployment (such as Google Cloud Run):
1. Configure a **Google Cloud Platform Service Account** with Read Access to your Google Drive.
2. Share your master Google Drive folder with the Service Account email.
3. Configure the GCP keys inside `GOOGLE_APPLICATION_CREDENTIALS_JSON` and set your master folder ID in `GOOGLE_DRIVE_FOLDER_ID` environment variables on your server.
