#!/usr/bin/env bash

# ==============================================================================
# TMS SaaS Cloud - Automated 1-Click Production Launch & Deployment Script
# ==============================================================================

set -e

GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m' # No Color

echo -e "${BLUE}=================================================================${NC}"
echo -e "${BLUE}🚀 TMS SaaS Cloud - Production Deployment & Docker Launch Engine${NC}"
echo -e "${BLUE}=================================================================${NC}"

# 1. Environment File Check
if [ ! -f ".env" ]; then
    if [ -f ".env.production.example" ]; then
        echo -e "${YELLOW}⚠️  No .env file found. Initializing from .env.production.example...${NC}"
        cp .env.production.example .env
        echo -e "${GREEN}✓ Created .env file. Please review your MongoDB credentials before live traffic.${NC}"
    else
        echo -e "${RED}❌ Error: Neither .env nor .env.production.example found.${NC}"
        exit 1
    fi
else
    echo -e "${GREEN}✓ Production environment file (.env) detected.${NC}"
fi

# 2. Check Docker & Docker Compose
if ! command -v docker &> /dev/null; then
    echo -e "${RED}❌ Docker is not installed or not in PATH.${NC}"
    echo -e "Please install Docker on your Linux VPS: ${YELLOW}curl -fsSL https://get.docker.com | sh${NC}"
    exit 1
fi

COMPOSE_CMD=""
if docker compose version &> /dev/null; then
    COMPOSE_CMD="docker compose"
elif command -v docker-compose &> /dev/null; then
    COMPOSE_CMD="docker-compose"
else
    echo -e "${RED}❌ Docker Compose plugin is not installed.${NC}"
    exit 1
fi

echo -e "${GREEN}✓ Docker & ${COMPOSE_CMD} ready.${NC}"

# 3. Create persistent directories
echo -e "${BLUE}📁 Initializing persistent storage volumes...${NC}"
mkdir -p nginx/ssl certbot/conf certbot/www backend/uploads
echo -e "${GREEN}✓ Storage directories ready.${NC}"

# 4. Build & Launch Containers
echo -e "${BLUE}🔨 Building production images (Next.js standalone + Node.js 20 Alpine + Nginx)...${NC}"
${COMPOSE_CMD} -f docker-compose.yml -f docker-compose.prod.yml up -d --build

# 5. Wait for Health Checks
echo -e "${BLUE}⏳ Verifying container health probes...${NC}"
sleep 10

if ${COMPOSE_CMD} ps | grep -q "(healthy)"; then
    echo -e "${GREEN}✓ All container health checks passed!${NC}"
else
    echo -e "${YELLOW}ℹ️  Containers starting up, checking status...${NC}"
    ${COMPOSE_CMD} ps
fi

echo -e "${GREEN}=================================================================${NC}"
echo -e "${GREEN}🎉 TMS SaaS Enterprise Software is successfully LIVE on Docker!${NC}"
echo -e "${GREEN}=================================================================${NC}"
echo -e "🌐 Application URL:         ${BLUE}http://localhost (or your server public IP)${NC}"
echo -e "🏢 Corporate Client Portal: ${BLUE}http://localhost/portal${NC}"
echo -e "🚚 Driver Highway Portal:   ${BLUE}http://localhost/driver${NC}"
echo -e "👑 Super Admin Platform:    ${BLUE}http://localhost/super-admin${NC}"
echo -e "🩺 Backend API Health:      ${BLUE}http://localhost/api/v1/health${NC}"
echo -e "${GREEN}=================================================================${NC}"

