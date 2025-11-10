#!/bin/bash
set -e

# ==============================================================================
# Google Cloud Run Deployment Script with Secret Manager Integration
# ==============================================================================

# Configuration
PROJECT_ID="${GOOGLE_CLOUD_PROJECT_ID:-}"
REGION="${REGION:-us-central1}"
SERVICE_NAME="${SERVICE_NAME:-insights-app}"
SERVICE_ACCOUNT="${SERVICE_ACCOUNT:-${SERVICE_NAME}-identity}"
IMAGE_NAME="${IMAGE_NAME:-gcr.io/${PROJECT_ID}/${SERVICE_NAME}}"
SECRET_NAME="${SECRET_NAME:-insights-env}"

# Color codes for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# ==============================================================================
# Helper Functions
# ==============================================================================

log_info() {
    echo -e "${GREEN}[INFO]${NC} $1"
}

log_warn() {
    echo -e "${YELLOW}[WARN]${NC} $1"
}

log_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

check_prerequisites() {
    log_info "Checking prerequisites..."
    
    # Check if gcloud is installed
    if ! command -v gcloud &> /dev/null; then
        log_error "gcloud CLI is not installed. Please install it from: https://cloud.google.com/sdk/docs/install"
        exit 1
    fi
    
    # Check if project ID is set
    if [ -z "$PROJECT_ID" ]; then
        log_error "PROJECT_ID is not set. Please set GOOGLE_CLOUD_PROJECT_ID environment variable or use --project flag"
        exit 1
    fi
    
    # Check if .env file exists
    if [ ! -f "insights-api/.env" ]; then
        log_error "insights-api/.env file not found. Please create it from insights-api/.env.example"
        exit 1
    fi
    
    log_info "Prerequisites check passed"
}

enable_apis() {
    log_info "Enabling required Google Cloud APIs..."
    
    gcloud services enable \
        run.googleapis.com \
        secretmanager.googleapis.com \
        cloudbuild.googleapis.com \
        containerregistry.googleapis.com \
        --project="$PROJECT_ID"
    
    log_info "APIs enabled successfully"
}

create_service_account() {
    log_info "Creating service account: $SERVICE_ACCOUNT"
    
    # Check if service account exists
    if gcloud iam service-accounts describe "${SERVICE_ACCOUNT}@${PROJECT_ID}.iam.gserviceaccount.com" \
        --project="$PROJECT_ID" &> /dev/null; then
        log_warn "Service account already exists, skipping creation"
    else
        gcloud iam service-accounts create "$SERVICE_ACCOUNT" \
            --display-name="Service account for $SERVICE_NAME" \
            --project="$PROJECT_ID"
        log_info "Service account created successfully"
    fi
    
    # Grant necessary permissions
    log_info "Granting permissions to service account..."
    
    # Secret Manager Secret Accessor role
    gcloud projects add-iam-policy-binding "$PROJECT_ID" \
        --member="serviceAccount:${SERVICE_ACCOUNT}@${PROJECT_ID}.iam.gserviceaccount.com" \
        --role="roles/secretmanager.secretAccessor" \
        --condition=None
    
    log_info "Permissions granted successfully"
}

create_or_update_secret() {
    log_info "Creating or updating secret: $SECRET_NAME"
    
    # Check if secret exists
    if gcloud secrets describe "$SECRET_NAME" --project="$PROJECT_ID" &> /dev/null; then
        log_warn "Secret already exists, creating new version..."
        gcloud secrets versions add "$SECRET_NAME" \
            --data-file="insights-api/.env" \
            --project="$PROJECT_ID"
    else
        log_info "Creating new secret..."
        gcloud secrets create "$SECRET_NAME" \
            --data-file="insights-api/.env" \
            --replication-policy="automatic" \
            --project="$PROJECT_ID"
    fi
    
    log_info "Secret created/updated successfully"
}

build_image() {
    log_info "Building Docker image: $IMAGE_NAME"
    log_info "Using Cloud Build to ensure correct architecture (linux/amd64) for Cloud Run"
    
    gcloud builds submit \
        --tag="$IMAGE_NAME" \
        --project="$PROJECT_ID" \
        --timeout=20m \
        .
    
    log_info "Image built successfully"
}

deploy_to_cloud_run() {
    log_info "Deploying to Cloud Run..."
    
    gcloud run deploy "$SERVICE_NAME" \
        --image="$IMAGE_NAME" \
        --service-account="${SERVICE_ACCOUNT}@${PROJECT_ID}.iam.gserviceaccount.com" \
        --region="$REGION" \
        --platform=managed \
        --port=8080 \
        --set-secrets="/secrets/.env=${SECRET_NAME}:latest" \
        --set-env-vars="ENV_FILE=/secrets/.env" \
        --allow-unauthenticated \
        --memory=1Gi \
        --cpu=1 \
        --timeout=300 \
        --max-instances=10 \
        --min-instances=0 \
        --project="$PROJECT_ID"
    
    log_info "Deployment completed successfully"
}

get_service_url() {
    SERVICE_URL=$(gcloud run services describe "$SERVICE_NAME" \
        --region="$REGION" \
        --project="$PROJECT_ID" \
        --format="value(status.url)")
    
    log_info "Service URL: $SERVICE_URL"
    echo ""
    echo "======================================================================"
    echo "Deployment Complete!"
    echo "======================================================================"
    echo "Service Name: $SERVICE_NAME"
    echo "Service URL: $SERVICE_URL"
    echo "Region: $REGION"
    echo "Project: $PROJECT_ID"
    echo "======================================================================"
}

# ==============================================================================
# Main Execution
# ==============================================================================

main() {
    log_info "Starting deployment to Google Cloud Run"
    echo ""
    
    check_prerequisites
    enable_apis
    create_service_account
    create_or_update_secret
    build_image
    deploy_to_cloud_run
    get_service_url
}

# Parse command line arguments
while [[ $# -gt 0 ]]; do
    case $1 in
        --project)
            PROJECT_ID="$2"
            shift 2
            ;;
        --region)
            REGION="$2"
            shift 2
            ;;
        --service-name)
            SERVICE_NAME="$2"
            shift 2
            ;;
        --secret-name)
            SECRET_NAME="$2"
            shift 2
            ;;
        --help)
            echo "Usage: $0 [OPTIONS]"
            echo ""
            echo "Options:"
            echo "  --project PROJECT_ID          Google Cloud Project ID"
            echo "  --region REGION               Region to deploy to (default: us-central1)"
            echo "  --service-name NAME           Cloud Run service name (default: insights-app)"
            echo "  --secret-name NAME            Secret Manager secret name (default: insights-env)"
            echo "  --help                        Show this help message"
            echo ""
            echo "Environment Variables:"
            echo "  GOOGLE_CLOUD_PROJECT_ID       Alternative way to set project ID"
            echo "  REGION                        Alternative way to set region"
            echo "  SERVICE_NAME                  Alternative way to set service name"
            echo "  SECRET_NAME                   Alternative way to set secret name"
            exit 0
            ;;
        *)
            log_error "Unknown option: $1"
            echo "Use --help for usage information"
            exit 1
            ;;
    esac
done

# Run main deployment
main
