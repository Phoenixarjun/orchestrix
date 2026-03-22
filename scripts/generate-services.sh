#!/usr/bin/env bash
set -euo pipefail

BASE_URL="https://start.spring.io/starter.zip"

generate_service() {
  NAME=$1
  DEPS=$2

  # SAFETY CHECK: If the folder exists, skip it so we don't delete your code!
  if [ -d "${NAME}" ]; then
    echo "⚠️  Directory '${NAME}' already exists. Skipping generation to protect your code."
    echo "---------------------------------------"
    return
  fi

  echo "Generating ${NAME}..."

  curl -s -L -w "%{http_code}" \
    -d language=java \
    -d type=maven-project \
    -d javaVersion=21 \
    -d dependencies="${DEPS}" \
    -d groupId=com.orchestrix \
    -d artifactId="${NAME}" \
    -d name="${NAME}" \
    -o "${NAME}.zip" \
    "${BASE_URL}" > status_code.txt

  STATUS=$(cat status_code.txt)
  rm status_code.txt

  if [ "$STATUS" != "200" ]; then
    echo "Failed to generate ${NAME}. HTTP status: $STATUS"
    cat "${NAME}.zip"
    exit 1
  fi

  if unzip -t "${NAME}.zip" > /dev/null 2>&1; then
    unzip -q "${NAME}.zip" -d "${NAME}"
    rm "${NAME}.zip"
  else
    echo "Downloaded file for ${NAME} is not a valid zip."
    exit 1
  fi

  echo "✅ ${NAME} generated successfully."
  echo "---------------------------------------"
}

cd ..
cd backend

# Existing Services (Will be skipped automatically by the safety check)
generate_service "api-gateway" "cloud-gateway,actuator"
generate_service "auth-service" "web,security,data-jpa,postgresql,actuator,validation"
generate_service "saga-orchestrator" "data-jpa,postgresql,kafka,actuator"

generate_service "user-service" "web,data-jpa,postgresql,actuator,validation"

generate_service "order-service" "web,data-jpa,postgresql,kafka,data-redis,actuator,validation"

generate_service "inventory-service" "web,data-jpa,postgresql,kafka,data-redis,actuator,validation"

generate_service "payment-service" "web,data-jpa,postgresql,kafka,actuator,validation"

generate_service "bpo-service" "web,data-jpa,postgresql,kafka,actuator,validation"

cd ..
echo "🎉 All services checked/generated successfully."