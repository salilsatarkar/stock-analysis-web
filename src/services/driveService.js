import { google } from "googleapis";
import fs from "fs";
import path from "path";

let driveInstance = null;
let isInitialized = false;

export function getDriveInstance() {
  if (isInitialized) return driveInstance;

  isInitialized = true;
  try {
    let auth;
    
    // 1. Try Loading from raw JSON string in environment variable (best for Cloud Run env)
    if (process.env.GOOGLE_APPLICATION_CREDENTIALS_JSON) {
      const credentials = JSON.parse(process.env.GOOGLE_APPLICATION_CREDENTIALS_JSON);
      auth = new google.auth.GoogleAuth({
        credentials,
        scopes: ["https://www.googleapis.com/auth/drive.readonly"],
      });
    } 
    // 2. Try Loading from standard GCP file path environment variable
    else if (process.env.GOOGLE_APPLICATION_CREDENTIALS) {
      auth = new google.auth.GoogleAuth({
        keyFile: process.env.GOOGLE_APPLICATION_CREDENTIALS,
        scopes: ["https://www.googleapis.com/auth/drive.readonly"],
      });
    }
    // 3. Fallback to GCP Application Default Credentials (ADC) when in production
    // This allows Cloud Run to authenticate via its own runtime service account.
    else if (process.env.NODE_ENV === "production") {
      auth = new google.auth.GoogleAuth({
        scopes: ["https://www.googleapis.com/auth/drive.readonly"],
      });
    }
    // 4. If no credentials, we will throw and fall back to local file system for dev mode
    else {
      throw new Error("No Google Credentials found in environment.");
    }

    driveInstance = google.drive({ version: "v3", auth });
    console.log("Successfully initialized Google Drive API client.");
    return driveInstance;
  } catch (error) {
    if (process.env.NODE_ENV === "production") {
      console.error("CRITICAL: Drive API Auth failed in production:", error);
      throw error;
    }
    console.warn("Drive API Auth failed or not configured, running in Local Development Mode:", error.message);
    driveInstance = null; // Set explicitly to null
    return null; // Return null to indicate local dev fallback
  }
}

// Check if running in local fallback mode
export const isLocalMode = () => {
  if (process.env.NODE_ENV === "production") return false;
  return getDriveInstance() === null;
};

// Get local workspace parent directory path for local fallback mode
const getLocalWorkspacePath = () => {
  // If we are in web-app folder, local workspace is parent directory
  return path.resolve(process.cwd(), "..");
};

/**
 * Lists all stock folders inside the parent folder.
 */
export async function listStockFolders() {
  const drive = getDriveInstance();
  const rootFolderId = process.env.GOOGLE_DRIVE_FOLDER_ID;

  if (!drive || !rootFolderId) {
    // Local fallback mode: Scan parent directories
    console.log("Local Mode: Scanning parent directory for stock folders...");
    const workspacePath = getLocalWorkspacePath();
    const directories = fs.readdirSync(workspacePath, { withFileTypes: true })
      .filter(dirent => dirent.isDirectory() && 
                        !dirent.name.startsWith(".") && 
                        dirent.name !== "web-app" && 
                        dirent.name !== "node_modules")
      .map(dirent => ({
        id: dirent.name, // In local mode, folder name is used as the ID
        name: dirent.name,
      }));
    return directories;
  }

  // Google Drive mode
  const response = await drive.files.list({
    q: `'${rootFolderId}' in parents and mimeType = 'application/vnd.google-apps.folder' and trashed = false`,
    fields: "files(id, name)",
    orderBy: "name",
  });
  
  const folders = response.data.files || [];
  return folders.filter(f => {
    const nameLower = f.name.toLowerCase();
    return !f.name.startsWith(".") && 
           nameLower !== "web-app" && 
           nameLower !== "node_modules";
  });
}

/**
 * Lists all files inside a specific stock folder.
 */
export async function getStockFolderFiles(folderId) {
  const drive = getDriveInstance();

  if (!drive) {
    // Local fallback mode: Scan folderId (which is the directory name)
    const workspacePath = getLocalWorkspacePath();
    const folderPath = path.join(workspacePath, folderId);
    
    if (!fs.existsSync(folderPath)) {
      throw new Error(`Local folder ${folderId} does not exist.`);
    }

    const files = fs.readdirSync(folderPath, { withFileTypes: true })
      .filter(dirent => dirent.isFile() && !dirent.name.startsWith("."))
      .map(dirent => ({
        id: dirent.name, // Local file name acts as ID
        name: dirent.name,
        mimeType: dirent.name.endsWith(".pdf") ? "application/pdf" : "text/markdown",
      }));
    return files;
  }

  // Google Drive mode
  let resolvedFolderId = folderId;
  const rootFolderId = process.env.GOOGLE_DRIVE_FOLDER_ID;

  if (rootFolderId) {
    try {
      // Search for the folder by name (e.g. "PVRINOX") inside the root folder to resolve its ID
      const folderSearch = await drive.files.list({
        q: `'${rootFolderId}' in parents and name = '${folderId}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false`,
        fields: "files(id)",
      });

      if (folderSearch.data.files && folderSearch.data.files.length > 0) {
        resolvedFolderId = folderSearch.data.files[0].id;
        console.log(`Resolved stock folder name "${folderId}" to Google Drive ID: ${resolvedFolderId}`);
      }
    } catch (err) {
      console.warn(`Failed to resolve folder name "${folderId}" to ID, fallback to direct ID usage:`, err.message);
    }
  }

  const response = await drive.files.list({
    q: `'${resolvedFolderId}' in parents and trashed = false`,
    fields: "files(id, name, mimeType)",
    orderBy: "name",
  });
  return response.data.files || [];
}

/**
 * Fetches file content as text (for Markdown/txt files)
 */
export async function getFileContent(fileId, folderId = "") {
  const drive = getDriveInstance();

  if (!drive) {
    // Local fallback mode: fileId is the file name, folderId is the folder name
    const workspacePath = getLocalWorkspacePath();
    const filePath = path.join(workspacePath, folderId, fileId);
    if (!fs.existsSync(filePath)) {
      throw new Error(`Local file not found: ${filePath}`);
    }
    return fs.readFileSync(filePath, "utf-8");
  }

  // Google Drive mode
  const response = await drive.files.get({
    fileId: fileId,
    alt: "media",
  }, { responseType: "text" });
  return response.data;
}

/**
 * Streams file content as binary (for PDF download/viewing)
 */
export async function getFileStream(fileId, folderId = "") {
  const drive = getDriveInstance();

  if (!drive) {
    // Local fallback mode: fileId is the file name, folderId is the folder name
    const workspacePath = getLocalWorkspacePath();
    const filePath = path.join(workspacePath, folderId, fileId);
    if (!fs.existsSync(filePath)) {
      throw new Error(`Local file not found: ${filePath}`);
    }
    return fs.createReadStream(filePath);
  }

  // Google Drive mode
  const response = await drive.files.get({
    fileId: fileId,
    alt: "media",
  }, { responseType: "stream" });
  return response.data;
}

/**
 * Reads the content of 000_Stock_Vault_MOC.md from the local filesystem or Google Drive.
 */
export async function getMocContent() {
  const drive = getDriveInstance();
  const rootFolderId = process.env.GOOGLE_DRIVE_FOLDER_ID;

  if (!drive || !rootFolderId) {
    const workspacePath = getLocalWorkspacePath();
    const filePath = path.join(workspacePath, "000_Stock_Vault_MOC.md");
    if (!fs.existsSync(filePath)) {
      return null;
    }
    return fs.readFileSync(filePath, "utf-8");
  }

  // Google Drive mode
  try {
    const searchResponse = await drive.files.list({
      q: `'${rootFolderId}' in parents and name = '000_Stock_Vault_MOC.md' and trashed = false`,
      fields: "files(id)",
    });
    const files = searchResponse.data.files || [];
    if (files.length === 0) return null;
    
    const response = await drive.files.get({
      fileId: files[0].id,
      alt: "media",
    }, { responseType: "text" });
    return response.data;
  } catch (err) {
    console.warn("Error fetching MOC from Google Drive:", err.message);
    return null;
  }
}

