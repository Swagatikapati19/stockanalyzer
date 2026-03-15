# 📈 StockAnalyzer Web App (MERN + LLM)

## Project Goal

Build a full-stack Stock Analyzer web application using the MERN stack
that: - Separates US and EU stocks - Fetches technical indicators, news,
analyst ratings - Sends structured data to an LLM for analysis -
Generates a score and recommendation (Strong Buy, Buy, Hold, Sell) -
Supports authentication, watchlist, and search functionality

------------------------------------------------------------------------

# 🏗 Architecture Overview

## Frontend (React)

-   Tabs: US Stocks \| EU Stocks
-   Stock table (sortable, filterable)
-   Stock detail page
-   Watchlist page
-   Search bar (ticker or name)
-   Authentication (login/register)
-   Rating badge display

## Backend (Node.js + Express)

-   JWT Authentication
-   Stock aggregation service
-   LLM analysis service
-   Scoring engine
-   Watchlist API
-   User profile API

## Database (MongoDB)

Collections: - Users - StocksCache - Watchlists - Sessions - LLMReports

------------------------------------------------------------------------

# 📊 Feature Specifications

## 1️⃣ Region-Based Stock Tabs

Stock schema example:

{ ticker: "AAPL", name: "Apple Inc.", region: "US", exchange: "NASDAQ" }

API Routes:

GET /api/stocks?region=US\
GET /api/stocks?region=EU

------------------------------------------------------------------------

## 2️⃣ Data Aggregation Requirements

### Technical Indicators

-   RSI
-   MACD
-   SMA / EMA
-   Volume
-   ATR
-   Price change %
-   52-week high/low

### News & Geopolitical Updates

-   Filter by region (US/EU)
-   Filter by ticker

### Analyst Ratings

Example:

{ strongBuy: 12, buy: 8, hold: 3, sell: 1 }

------------------------------------------------------------------------

## 3️⃣ LLM Prompt Structure

Use structured prompt format:

Stock: {ticker} Region: {region}

Technical Indicators: - RSI: {value} - MACD: {status} - SMA50 vs SMA200:
{trend}

Price Movement: - 5-day: {value} - 1-month: {value}

Analyst Ratings: - Strong Buy: {value} - Buy: {value} - Hold: {value} -
Sell: {value}

Recent News: - Headline 1 - Headline 2

Return: 1. Summary 2. Risk Level (Low/Medium/High) 3. Recommendation
(Strong Buy / Buy / Hold / Sell) 4. Score (0--100)

------------------------------------------------------------------------

## 4️⃣ Hybrid Scoring Engine

Example logic:

score = 0

RSI: - if \< 30 → +15 - if \> 70 → -10

MACD: - Bullish → +15 - Bearish → -15

Analyst Ratings: - strongBuy \* 2 - buy \* 1 - sell \* -2

Momentum: - 1-month \> 5% → +10

Normalize to 0--100

Rating Bands: - 90--100 → Strong Buy - 75--89 → Buy - 55--74 → Hold -
35--54 → Sell - 0--34 → Strong Sell

------------------------------------------------------------------------

## 5️⃣ Authentication & User Profiles

User Schema:

{ name, email, passwordHash, regionPreference, riskProfile, watchlist:
\[ticker\], createdAt }

Use: - bcrypt - JWT - Express middleware for protected routes

------------------------------------------------------------------------

## 6️⃣ Watchlist Feature

Schema:

{ userId, stocks: \["AAPL", "TSLA", "SAP.DE"\] }

Routes:

POST /api/watchlist/add\
DELETE /api/watchlist/remove\
GET /api/watchlist

------------------------------------------------------------------------

## 7️⃣ Search Functionality

Frontend: - Input field for ticker or name

Backend:

GET /api/stocks/search?q=tesla

MongoDB text index: db.stocks.createIndex({ name: "text", ticker: "text"
})

------------------------------------------------------------------------

# 🔥 Advanced Features (Optional)

-   Auto-refresh job (cron every 30 minutes)
-   Portfolio simulation (virtual capital tracking)
-   Sector filtering
-   Risk heatmap
-   Redis caching for API optimization

------------------------------------------------------------------------

# 📂 Suggested Folder Structure

server/ controllers/ routes/ services/ marketService.js llmService.js
scoringService.js models/ jobs/

client/ components/ pages/ hooks/ context/

------------------------------------------------------------------------

# ⚠ Disclaimer

This application is for educational purposes only and does not
constitute financial advice.

------------------------------------------------------------------------

# 💡 Development Strategy

1.  Build authentication first.
2.  Implement stock fetching + caching layer.
3.  Build scoring engine independently.
4.  Integrate LLM analysis.
5.  Add watchlist and search.
6.  Optimize API usage and caching.

------------------------------------------------------------------------

# 🎯 Objective

Create a production-ready, scalable stock analysis platform
demonstrating: - API integration - AI integration - Backend architecture
design - Scoring algorithms - Full authentication system - Clean
frontend UX
