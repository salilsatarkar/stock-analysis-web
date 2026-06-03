#!/bin/bash

# Exit immediately if a command exits with a non-zero status
set -e

echo "========================================================================="
echo "📊 Deploying Stock Vault to Google Cloud Run via Cloud Build"
echo "========================================================================="

# Check if project ID is provided
if [ -z "$1" ]; then
  echo "❌ Error: Google Cloud Project ID is required."
  echo "Usage: ./deploy.sh [YOUR_GCP_PROJECT_ID]"
  exit 1
fi

GCP_PROJECT=$1
IMAGE_NAME="stock-vault"
SERVICE_NAME="stock-vault"
REGION="asia-south1"
REPOSITORY_NAME="stock-vault-repo"

echo "Setting target Google Cloud Project to: $GCP_PROJECT..."
gcloud config set project "$GCP_PROJECT"

echo "Enabling required Google Cloud APIs (Cloud Run, Cloud Build, Google Drive, Artifact Registry)..."
gcloud services enable run.googleapis.com cloudbuild.googleapis.com drive.googleapis.com artifactregistry.googleapis.com

echo "Retrieving project details to configure permissions..."
PROJECT_NUMBER=$(gcloud projects describe "$GCP_PROJECT" --format="value(projectNumber)")

if [ -n "$PROJECT_NUMBER" ]; then
  COMPUTE_SA="$PROJECT_NUMBER-compute@developer.gserviceaccount.com"
  BUILD_SA="$PROJECT_NUMBER@cloudbuild.gserviceaccount.com"
  
  echo "Configuring IAM policy bindings for service accounts..."
  echo "  - Granting Artifact Registry Writer and Logs Writer to Compute Service Account..."
  gcloud projects add-iam-policy-binding "$GCP_PROJECT" --member="serviceAccount:$COMPUTE_SA" --role="roles/artifactregistry.writer" --quiet > /dev/null
  gcloud projects add-iam-policy-binding "$GCP_PROJECT" --member="serviceAccount:$COMPUTE_SA" --role="roles/logging.logWriter" --quiet > /dev/null
  
  echo "  - Granting Artifact Registry Writer and Logs Writer to Cloud Build Service Account..."
  gcloud projects add-iam-policy-binding "$GCP_PROJECT" --member="serviceAccount:$BUILD_SA" --role="roles/artifactregistry.writer" --quiet > /dev/null
  gcloud projects add-iam-policy-binding "$GCP_PROJECT" --member="serviceAccount:$BUILD_SA" --role="roles/logging.logWriter" --quiet > /dev/null
fi

# Ensure the Artifact Registry repository exists in the selected region
echo "Ensuring Artifact Registry repository '$REPOSITORY_NAME' exists in '$REGION'..."
repo_check=$(gcloud artifacts repositories list --location="$REGION" --filter="name:projects/$GCP_PROJECT/locations/$REGION/repositories/$REPOSITORY_NAME" --format="value(name)")
if [ -z "$repo_check" ]; then
  echo "Creating Artifact Registry repository '$REPOSITORY_NAME'..."
  gcloud artifacts repositories create "$REPOSITORY_NAME" --repository-format=docker --location="$REGION" --description="Stock Vault Docker images"
fi

IMAGE_TAG="$REGION-docker.pkg.dev/$GCP_PROJECT/$REPOSITORY_NAME/$IMAGE_NAME"

echo "Building Docker container in the cloud using Google Cloud Build..."
gcloud builds submit --tag "$IMAGE_TAG"

echo "Deploying container to Google Cloud Run..."
gcloud run deploy "$SERVICE_NAME" \
  --image "$IMAGE_TAG" \
  --platform managed \
  --region "$REGION" \
  --allow-unauthenticated \
  --port 3000

echo "========================================================================="
echo "✅ Deployment Triggered Successfully!"
echo "Please configure your environment variables in GCP Console for 'stock-vault':"
echo "  - GOOGLE_DRIVE_FOLDER_ID"
echo "  - GOOGLE_APPLICATION_CREDENTIALS_JSON"
echo "  - GOOGLE_CLIENT_ID"
echo "  - GOOGLE_CLIENT_SECRET"
echo "  - ALLOWED_EMAILS"
echo "  - NEXTAUTH_SECRET"
echo "  - NEXTAUTH_URL (the URL provided above)"
echo "========================================================================="
