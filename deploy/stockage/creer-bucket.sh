#!/bin/sh
# Crée le bucket des fichiers audio et des images, privé : aucune lecture
# anonyme, tout passe par des URL signées de 5 minutes émises par l'API.
set -eu

ENDPOINT="http://stockage:9000"

if aws --endpoint-url "$ENDPOINT" s3api head-bucket --bucket "$S3_BUCKET" 2>/dev/null; then
  echo "Bucket « $S3_BUCKET » déjà présent."
else
  aws --endpoint-url "$ENDPOINT" s3api create-bucket --bucket "$S3_BUCKET"
  echo "Bucket « $S3_BUCKET » créé."
fi

# Bloque explicitement tout accès public.
aws --endpoint-url "$ENDPOINT" s3api put-public-access-block --bucket "$S3_BUCKET" \
  --public-access-block-configuration \
  "BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true" \
  || echo "Blocage d'accès public non pris en charge : le bucket reste privé par défaut."

# Le navigateur lit la forme d'onde (JSON) par fetch : le stockage doit l'y autoriser
# depuis l'adresse du front. L'audio, lu par <audio>, n'en a pas besoin.
cat > /tmp/cors.json <<JSON
{"CORSRules": [{"AllowedOrigins": ["${WEB_URL}", "http://localhost:5173"], "AllowedMethods": ["GET", "HEAD"],
  "AllowedHeaders": ["*"], "MaxAgeSeconds": 3600}]}
JSON
aws --endpoint-url "$ENDPOINT" s3api put-bucket-cors --bucket "$S3_BUCKET" \
  --cors-configuration file:///tmp/cors.json \
  || echo "CORS non pris en charge par ce stockage : la forme d'onde ne s'affichera pas."
