# Google Cloud Platform Deployment Guide

This guide explains how to deploy the Insights Application to Google Cloud Run using Google Cloud Secret Manager for secure environment variable management.

## Table of Contents

1. [Prerequisites](#prerequisites)
2. [Quick Start](#quick-start)
3. [Manual Deployment Steps](#manual-deployment-steps)
4. [Secret Management](#secret-management)
5. [Configuration Options](#configuration-options)
6. [Troubleshooting](#troubleshooting)

## Prerequisites

Before deploying, ensure you have:

1. **Google Cloud SDK** installed and configured

    ```bash
    # Install gcloud CLI
    curl https://sdk.cloud.google.com | bash
    exec -l $SHELL

    # Initialize and authenticate
    gcloud init
    gcloud auth login
    ```

2. **Docker** installed (for local testing)

3. **Google Cloud Project** created

    ```bash
    # Create a new project (if needed)
    gcloud projects create YOUR_PROJECT_ID

    # Set as active project
    gcloud config set project YOUR_PROJECT_ID
    ```

4. **Billing enabled** on your Google Cloud project

5. **Environment file** configured

    ```bash
    # Copy example and configure
    cp insights-api/.env.example insights-api/.env

    # Edit with your actual values
    nano insights-api/.env
    ```

## Quick Start

### Option 1: Automated Deployment (Recommended)

The easiest way to deploy is using the provided deployment script:

```bash
# Make script executable
chmod +x deploy-gcp.sh

# Deploy with default settings
GOOGLE_CLOUD_PROJECT_ID=hackathon-476317 ./deploy-gcp.sh

# Or with custom options
./deploy-gcp.sh \
  --project hackathon-476317 \
  --region us-central1 \
  --service-name insights-app \
  --secret-name insights-env
```

The script will automatically:

-   Enable required APIs
-   Create service account with appropriate permissions
-   Create/update secrets in Secret Manager
-   Build and push Docker image
-   Deploy to Cloud Run
-   Display service URL

### Option 2: Manual Deployment

Follow the [Manual Deployment Steps](#manual-deployment-steps) section below.

## Manual Deployment Steps

### Step 1: Enable Required APIs

```bash
gcloud services enable \
  run.googleapis.com \
  secretmanager.googleapis.com \
  cloudbuild.googleapis.com \
  containerregistry.googleapis.com \
  --project=hackathon-476317
```

### Step 2: Create Service Account

```bash
# Create service account
gcloud iam service-accounts create insights-app-identity \
  --display-name="Service account for Insights App" \
  --project=YOUR_PROJECT_ID

# Grant Secret Manager access
gcloud projects add-iam-policy-binding YOUR_PROJECT_ID \
  --member="serviceAccount:insights-app-identity@YOUR_PROJECT_ID.iam.gserviceaccount.com" \
  --role="roles/secretmanager.secretAccessor"
```

### Step 3: Create Secret in Secret Manager

```bash
# Create secret from .env file
gcloud secrets create insights-env \
  --data-file=insights-api/.env \
  --replication-policy="automatic" \
  --project=YOUR_PROJECT_ID

# Verify secret was created
gcloud secrets describe insights-env --project=YOUR_PROJECT_ID
```

### Step 4: Build and Push Docker Image

```bash
# Set image name
IMAGE=gcr.io/YOUR_PROJECT_ID/insights-app

# Build and push using Cloud Build
gcloud builds submit --tag=$IMAGE --project=YOUR_PROJECT_ID .

# Or build locally and push
docker build -t $IMAGE .
docker push $IMAGE
```

### Step 5: Deploy to Cloud Run

```bash
gcloud run deploy insights-app \
  --image=gcr.io/YOUR_PROJECT_ID/insights-app \
  --service-account=insights-app-identity@YOUR_PROJECT_ID.iam.gserviceaccount.com \
  --region=us-central1 \
  --platform=managed \
  --port=8080 \
  --set-secrets="/app/insights-api/.env=insights-env:latest" \
  --allow-unauthenticated \
  --memory=1Gi \
  --cpu=1 \
  --timeout=300 \
  --max-instances=10 \
  --min-instances=0 \
  --project=YOUR_PROJECT_ID
```

### Step 6: Get Service URL

```bash
gcloud run services describe insights-app \
  --region=us-central1 \
  --project=YOUR_PROJECT_ID \
  --format="value(status.url)"
```

## Secret Management

### Why Use Secret Manager?

Google Cloud Secret Manager provides:

-   **Security**: Secrets are encrypted at rest and in transit
-   **Access Control**: Fine-grained IAM permissions
-   **Versioning**: Track changes and rollback if needed
-   **Audit Logging**: Monitor secret access
-   **Rotation**: Easy secret updates without redeployment

### Updating Secrets

To update environment variables without redeploying:

```bash
# Update secret with new version
gcloud secrets versions add insights-env \
  --data-file=insights-api/.env \
  --project=YOUR_PROJECT_ID

# Cloud Run will pick up the latest version automatically
# No need to redeploy unless you want to force immediate update
```

To force immediate update:

```bash
gcloud run services update insights-app \
  --update-secrets="/app/insights-api/.env=insights-env:latest" \
  --region=us-central1 \
  --project=YOUR_PROJECT_ID
```

### Viewing Secret Versions

```bash
# List all versions
gcloud secrets versions list insights-env --project=YOUR_PROJECT_ID

# View specific version (requires secretmanager.secretAccessor role)
gcloud secrets versions access latest --secret=insights-env --project=YOUR_PROJECT_ID
```

### Using Multiple Secrets

If you need to separate different types of secrets:

```bash
# Create multiple secrets
gcloud secrets create api-keys --data-file=api-keys.env
gcloud secrets create db-credentials --data-file=db.env

# Mount multiple secrets
gcloud run deploy insights-app \
  --image=$IMAGE \
  --set-secrets="/app/api-keys.env=api-keys:latest,/app/db.env=db-credentials:latest"
```

### Environment Variables vs. Secret Files

You can also mount secrets as individual environment variables:

```bash
# Create individual secrets
gcloud secrets create google-api-key --data-binary="your-api-key"

# Mount as environment variable
gcloud run deploy insights-app \
  --image=$IMAGE \
  --set-secrets="GOOGLE_API_KEY=google-api-key:latest"
```

## Configuration Options

### Deployment Configuration

| Option           | Description                | Default        |
| ---------------- | -------------------------- | -------------- |
| `--project`      | Google Cloud Project ID    | Required       |
| `--region`       | Deployment region          | `us-central1`  |
| `--service-name` | Cloud Run service name     | `insights-app` |
| `--secret-name`  | Secret Manager secret name | `insights-env` |

### Cloud Run Options

Common Cloud Run configuration options:

```bash
gcloud run deploy insights-app \
  --image=$IMAGE \
  --memory=2Gi \                    # Memory allocation (256Mi to 32Gi)
  --cpu=2 \                         # CPU allocation (1, 2, 4, 8)
  --timeout=600 \                   # Request timeout in seconds (max 3600)
  --max-instances=100 \             # Maximum number of instances
  --min-instances=1 \               # Minimum number of instances (for reduced cold starts)
  --concurrency=80 \                # Max concurrent requests per instance (1-1000)
  --cpu-throttling \                # Throttle CPU when not handling requests
  --no-cpu-throttling \             # Keep CPU always allocated
  --ingress=all \                   # all, internal, internal-and-cloud-load-balancing
  --vpc-connector=CONNECTOR_NAME \  # VPC access connector (if needed)
  --allow-unauthenticated          # Public access (or --no-allow-unauthenticated)
```

### Environment-Specific Deployments

Deploy to different environments:

```bash
# Development
./deploy-gcp.sh \
  --project=my-project-dev \
  --service-name=insights-app-dev \
  --secret-name=insights-env-dev

# Staging
./deploy-gcp.sh \
  --project=my-project-staging \
  --service-name=insights-app-staging \
  --secret-name=insights-env-staging

# Production
./deploy-gcp.sh \
  --project=my-project-prod \
  --service-name=insights-app \
  --secret-name=insights-env \
  --region=us-central1
```

## Troubleshooting

### Common Issues

#### 1. Permission Denied Errors

```bash
# Ensure you have necessary roles
gcloud projects add-iam-policy-binding YOUR_PROJECT_ID \
  --member="user:your-email@example.com" \
  --role="roles/run.admin"

gcloud projects add-iam-policy-binding YOUR_PROJECT_ID \
  --member="user:your-email@example.com" \
  --role="roles/secretmanager.admin"
```

#### 2. Secret Not Found

```bash
# Verify secret exists
gcloud secrets list --project=YOUR_PROJECT_ID

# Check secret permissions
gcloud secrets get-iam-policy insights-env --project=YOUR_PROJECT_ID
```

#### 3. Service Account Issues

```bash
# Verify service account exists
gcloud iam service-accounts list --project=YOUR_PROJECT_ID

# Check service account has correct permissions
gcloud projects get-iam-policy YOUR_PROJECT_ID \
  --flatten="bindings[].members" \
  --filter="bindings.members:serviceAccount:insights-app-identity@YOUR_PROJECT_ID.iam.gserviceaccount.com"
```

#### 4. Container Fails to Start

```bash
# Check logs
gcloud run services logs read insights-app \
  --region=us-central1 \
  --project=YOUR_PROJECT_ID \
  --limit=50

# View real-time logs
gcloud run services logs tail insights-app \
  --region=us-central1 \
  --project=YOUR_PROJECT_ID
```

#### 5. Secret Not Being Read

Ensure the secret path matches where your application expects it:

```bash
# In the deployment, use the correct path
--set-secrets="/app/insights-api/.env=insights-env:latest"

# Check container filesystem
gcloud run services describe insights-app \
  --region=us-central1 \
  --format="yaml(spec.template.spec.containers[0].env)"
```

### Debugging Tips

1. **Test locally first**:

    ```bash
    docker build -t insights-app .
    docker run -p 80:80 --env-file insights-api/.env insights-app
    ```

2. **Check Cloud Build logs**:

    ```bash
    gcloud builds list --limit=5 --project=YOUR_PROJECT_ID
    gcloud builds log BUILD_ID --project=YOUR_PROJECT_ID
    ```

3. **Use Cloud Run revision history**:

    ```bash
    # List revisions
    gcloud run revisions list --service=insights-app --region=us-central1

    # Rollback to previous revision
    gcloud run services update-traffic insights-app \
      --to-revisions=REVISION_NAME=100 \
      --region=us-central1
    ```

## Cost Optimization

### Tips for Reducing Costs

1. **Use minimum instances wisely**: `--min-instances=0` for dev/staging
2. **Enable CPU throttling**: `--cpu-throttling` to reduce idle costs
3. **Set appropriate memory**: Don't over-provision
4. **Use request timeout**: `--timeout=300` prevents hanging requests
5. **Monitor usage**: Use Cloud Monitoring to track requests and costs

### Cost Estimation

Cloud Run pricing (approximate):

-   **CPU**: $0.00002400/vCPU-second
-   **Memory**: $0.00000250/GiB-second
-   **Requests**: $0.40 per million requests
-   **Free tier**: 2 million requests/month, 360,000 GiB-seconds, 180,000 vCPU-seconds

Example monthly cost for moderate usage:

-   1 million requests
-   Average 200ms response time
-   1 vCPU, 1GiB memory
-   Estimated: $10-20/month

## Additional Resources

-   [Cloud Run Documentation](https://cloud.google.com/run/docs)
-   [Secret Manager Documentation](https://cloud.google.com/secret-manager/docs)
-   [Cloud Run Pricing](https://cloud.google.com/run/pricing)
-   [Best Practices for Cloud Run](https://cloud.google.com/run/docs/best-practices)
-   [Container Runtime Contract](https://cloud.google.com/run/docs/container-contract)

## Next Steps

After successful deployment:

1. **Set up custom domain**: Configure Cloud Run with your own domain
2. **Configure CI/CD**: Automate deployments with Cloud Build triggers
3. **Monitor performance**: Set up Cloud Monitoring and alerting
4. **Implement logging**: Use Cloud Logging for structured logs
5. **Add authentication**: Implement IAM or Identity Platform if needed
