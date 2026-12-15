# 🚀 TMS SaaS Enterprise Cloud - Production Deployment & Docker Handbook

Complete production deployment guide for launching **TMS SaaS Software (Goods Transport Management Cloud)** on any Linux Cloud VPS (AWS EC2, DigitalOcean Droplet, Hetzner, Linode, Google Cloud Compute, Azure VM).

---

## 📌 Architecture Overview

```mermaid
flowchart TD
    Client["Clients & Transporters<br/>(Web Browser / Mobile Phone)"] -->|Port 80 / 443| Nginx["Nginx Reverse Proxy & SSL Engine<br/>(Rate Limiting, Gzip, Caching)"]
    Nginx -->|/ (SSR & Static)| NextFrontend["Next.js 14 Frontend<br/>(Port 3000 Internal)"]
    Nginx -->|/api/* (REST & WebSockets)| NodeBackend["Node.js 20 Backend API<br/>(Port 5001 Internal)"]
    Nginx -->|/uploads/* (Direct Cache)| StaticStorage[("Persistent Uploads Volume<br/>PODs, Invoices, Bilty Slips")]
    NodeBackend -->|TLS Connection| MongoAtlas[("MongoDB Atlas Cluster<br/>(Replica Set Database)")]
```

---

## 🛠️ System Requirements
* **Operating System**: Ubuntu 22.04 LTS, Ubuntu 24.04 LTS, or Debian 12
* **Hardware Specs**:
  * Minimum: 2 vCPU, 4 GB RAM, 25 GB SSD
  * Recommended: 4 vCPU, 8 GB RAM, 50 GB SSD
* **Open Inbound Ports**:
  * `22` (SSH Access)
  * `80` (HTTP Ingress / Let's Encrypt ACME)
  * `443` (HTTPS Secure Ingress)

---

## ⚡ 1-Step Automated Quick Launch

Clone your repository onto your VPS and execute the automated deployment script:

```bash
# 1. Enter the project directory
cd "TMS SaaS Software"

# 2. Make the deployment script executable
chmod +x deploy.sh

# 3. Launch automated build & deployment
./deploy.sh
```

---

## 📖 Manual Step-by-Step Installation

### Step 1: Install Docker & Docker Compose Plugin
```bash
# Update system packages
sudo apt update && sudo apt upgrade -y

# Install Docker engine
curl -fsSL https://get.docker.com -o get-docker.sh
sudo sh get-docker.sh

# Enable Docker service
sudo systemctl enable docker
sudo systemctl start docker

# Verify installation
docker --version
docker compose version
```

### Step 2: Configure Production Environment (`.env`)
```bash
cp .env.production.example .env
nano .env
```
Ensure your MongoDB Atlas URI, JWT Secret, and Domain are properly configured:
```env
MONGO_URI=mongodb+srv://user:password@cluster.mongodb.net/tms-saas-software
NODE_ENV=production
JWT_SECRET=your_super_strong_production_secret_key_here
CLIENT_URL=https://transport.yourcompany.com
NEXT_PUBLIC_API_URL=/api/v1
```

### Step 3: Build & Launch Multi-Container Stack
```bash
# Start all containers in detached mode with build cache
docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d --build
```

### Step 4: Verify Container Health
```bash
docker compose ps
```
All containers (`tms_backend`, `tms_frontend`, `tms_nginx`) should display `(healthy)` status.

---

## 🔒 Free Let's Encrypt SSL/HTTPS Setup (Certbot)

To secure your production domain with free, auto-renewing SSL certificates:

```bash
# 1. Install certbot standalone
sudo apt install certbot -y

# 2. Issue SSL certificate for your domain
sudo certbot certonly --webroot -w ./certbot/www -d transport.yourdomain.com

# 3. Enable HTTPS block in nginx/nginx.conf
# Uncomment the SSL listener block in nginx/nginx.conf pointing to /etc/letsencrypt/live/transport.yourdomain.com/fullchain.pem

# 4. Reload Nginx without downtime
docker compose exec nginx nginx -s reload
```

---

## 🔧 Operational Maintenance & Daily Commands

### View Live Container Logs
```bash
# View all logs in real-time
docker compose logs -f

# View Backend API logs only
docker compose logs -f backend

# View Nginx access & error logs
docker compose logs -f nginx
```

### Zero-Downtime Application Update (Git Pull & Deploy)
```bash
git pull origin main
./deploy.sh
```

### Automated MongoDB Database Backup
```bash
# Export full database dump to local disk
mongodump --uri="YOUR_MONGO_URI" --out="./backups/$(date +%Y%m%d_%H%M%S)"
```

---

## 🌐 Production URLs & Access Points
* **Main Transport Operations**: `https://yourdomain.com/admin`
* **Super Admin Multi-Company SaaS**: `https://yourdomain.com/super-admin`
* **Corporate Client Portal**: `https://yourdomain.com/portal`
* **Driver Highway Transit Portal**: `https://yourdomain.com/driver`
* **Public Consignment Tracking**: `https://yourdomain.com/track`
* **Backend Health Endpoint**: `https://yourdomain.com/api/v1/health`

