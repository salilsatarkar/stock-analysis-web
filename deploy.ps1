param (
    [Parameter(Mandatory=$true)]
    [string]$ProjectId
)

$ErrorActionPreference = "Stop"

Write-Host "=========================================================================" -ForegroundColor Cyan
Write-Host "Deploying Stock Vault to Google Cloud Run (Windows PowerShell)" -ForegroundColor Cyan
Write-Host "=========================================================================" -ForegroundColor Cyan

Write-Host "Setting target Google Cloud Project to: $ProjectId..." -ForegroundColor Yellow
gcloud config set project $ProjectId

Write-Host "Enabling required Google Cloud APIs (Cloud Run, Cloud Build, Google Drive, Artifact Registry)..." -ForegroundColor Yellow
gcloud services enable run.googleapis.com cloudbuild.googleapis.com drive.googleapis.com artifactregistry.googleapis.com

# Get project number to identify default service accounts
Write-Host "Retrieving project details to configure permissions..." -ForegroundColor Yellow
$ProjectNumber = gcloud projects describe $ProjectId --format="value(projectNumber)"

if ($ProjectNumber) {
    $ComputeSA = "$ProjectNumber-compute@developer.gserviceaccount.com"
    $BuildSA = "$ProjectNumber@cloudbuild.gserviceaccount.com"
    
    Write-Host "Configuring IAM policy bindings for service accounts..." -ForegroundColor Yellow
    Write-Host "  - Granting Artifact Registry Writer and Logs Writer to Compute Service Account..." -ForegroundColor Yellow
    gcloud projects add-iam-policy-binding $ProjectId --member="serviceAccount:$ComputeSA" --role="roles/artifactregistry.writer" --quiet | Out-Null
    gcloud projects add-iam-policy-binding $ProjectId --member="serviceAccount:$ComputeSA" --role="roles/logging.logWriter" --quiet | Out-Null
    
    Write-Host "  - Granting Artifact Registry Writer and Logs Writer to Cloud Build Service Account..." -ForegroundColor Yellow
    gcloud projects add-iam-policy-binding $ProjectId --member="serviceAccount:$BuildSA" --role="roles/artifactregistry.writer" --quiet | Out-Null
    gcloud projects add-iam-policy-binding $ProjectId --member="serviceAccount:$BuildSA" --role="roles/logging.logWriter" --quiet | Out-Null
}

$ImageName = "stock-vault"
$ServiceName = "stock-vault"
$Region = "asia-south1"
$RepositoryName = "stock-vault-repo"

# Ensure the Artifact Registry repository exists in the selected region
Write-Host "Ensuring Artifact Registry repository '$RepositoryName' exists in '$Region'..." -ForegroundColor Yellow
$repoCheck = gcloud artifacts repositories list --location=$Region --filter="name:projects/$ProjectId/locations/$Region/repositories/$RepositoryName" --format="value(name)"
if (-not $repoCheck) {
    Write-Host "Creating Artifact Registry repository '$RepositoryName'..." -ForegroundColor Yellow
    gcloud artifacts repositories create $RepositoryName --repository-format=docker --location=$Region --description="Stock Vault Docker images"
}

$ImageTag = "$Region-docker.pkg.dev/$ProjectId/$RepositoryName/$ImageName"

Write-Host "Building Docker container in the cloud using Google Cloud Build..." -ForegroundColor Yellow
gcloud builds submit --tag $ImageTag

Write-Host "Deploying container to Google Cloud Run..." -ForegroundColor Yellow
gcloud run deploy $ServiceName `
  --image $ImageTag `
  --platform managed `
  --region $Region `
  --allow-unauthenticated `
  --port 3000

Write-Host "=========================================================================" -ForegroundColor Green
Write-Host "Deployment Completed!" -ForegroundColor Green
Write-Host "Please configure the Env Variables in GCP Console for this service:" -ForegroundColor Yellow
Write-Host "  - GOOGLE_DRIVE_FOLDER_ID"
Write-Host "  - GOOGLE_APPLICATION_CREDENTIALS_JSON"
Write-Host "  - GOOGLE_CLIENT_ID"
Write-Host "  - GOOGLE_CLIENT_SECRET"
Write-Host "  - ALLOWED_EMAILS"
Write-Host "  - NEXTAUTH_SECRET"
Write-Host "  - NEXTAUTH_URL (the URL provided above)"
Write-Host "=========================================================================" -ForegroundColor Green
