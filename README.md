# Foodics POS — Restaurant Management System

A full-featured Point of Sale and Restaurant Management System built with:

- **Frontend**: React 18 + TypeScript + Vite + Tailwind CSS + shadcn/ui
- **Backend**: Node.js + Express + TypeScript
- **Database**: PostgreSQL + Prisma ORM
- **Real-time**: Socket.io (Kitchen Display)
- **Auth**: JWT
- **Monorepo**: pnpm workspaces

## Features

| Module | Description |
|---|---|
| POS Screen | Cashier interface — products, modifiers, cart, payment |
| Menu Management | Categories, products, modifier groups |
| Order Management | Order history, status updates, cancellations |
| Table Management | Visual floor plan, table status |
| Kitchen Display (KDS) | Real-time orders via Socket.io |
| Inventory | Ingredients, recipes, stock movements |
| Employee Management | Staff, roles, clock-in/out |
| Reports & Analytics | Dashboard, sales, product reports |

## Quick Start

### Prerequisites
- Node.js 18+
- pnpm (`npm install -g pnpm`)
- PostgreSQL (running locally or via Docker)

### 1. Install dependencies

```bash
pnpm install
```

### 2. Configure the API

```bash
cp apps/api/.env.example apps/api/.env
# Edit apps/api/.env with your PostgreSQL connection string
```

### 3. Set up the database

```bash
# Generate Prisma client
pnpm --filter @foodics/api db:generate

# Run migrations
pnpm --filter @foodics/api db:migrate

# Seed with demo data
pnpm --filter @foodics/api db:seed
```

### 4. Start development servers

```bash
pnpm dev
```

This starts:
- API server at **http://localhost:4000**
- Web app at **http://localhost:5173**

## Demo Credentials

| Role | Email | Password |
|---|---|---|
| Owner | admin@foodics.demo | admin123 |
| Cashier | cashier@foodics.demo | cashier123 |
| Kitchen | kitchen@foodics.demo | kitchen123 |

## API Endpoints

| Method | Path | Description |
|---|---|---|
| POST | /api/auth/login | Login |
| GET | /api/auth/me | Get current user |
| GET/POST/PUT/DELETE | /api/categories | Category CRUD |
| GET/POST/PUT/DELETE | /api/products | Product CRUD |
| GET/POST/PUT/DELETE | /api/modifier-groups | Modifier group CRUD |
| GET | /api/tables | Get all table sections |
| PATCH | /api/tables/:id/status | Update table status |
| GET/POST | /api/orders | List / create orders |
| PATCH | /api/orders/:id/status | Update order status |
| POST | /api/orders/:id/payment | Process payment |
| POST | /api/orders/:id/cancel | Cancel order |
| GET/POST | /api/inventory/ingredients | Ingredient CRUD |
| GET/POST | /api/inventory/movements | Stock movements |
| GET/PUT | /api/inventory/recipes/:productId | Manage recipes |
| GET/POST/PUT | /api/employees | Employee management |
| POST | /api/employees/:id/clock-in | Clock in |
| POST | /api/employees/:id/clock-out | Clock out |
| GET | /api/reports/dashboard | Today's stats |
| GET | /api/reports/sales | Sales report |
| GET | /api/reports/products | Product report |

## Database with Docker (optional)

```bash
docker run -d \
  --name foodics-pg \
  -e POSTGRES_USER=postgres \
  -e POSTGRES_PASSWORD=password \
  -e POSTGRES_DB=foodics \
  -p 5432:5432 \
  postgres:16
```
