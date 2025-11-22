# Expense Tracker

A multi-user expense tracking web application with shared data backend. Track daily expenses by category (fuel, food, travel, snacks, etc.) with analytics, charts, and user comparison features.

## Features

- **Multi-user support**: Create and manage multiple users
- **Category-based tracking**: Organize expenses by fuel, food, travel, snacks, and other
- **Analytics & Charts**: 
  - Weekly spending trends
  - Monthly category breakdown (pie chart)
  - User comparison view
- **Shared data**: All data is stored in a SQLite database, accessible across devices
- **Built-in calculator**: Quick calculator for expense calculations
- **Export data**: Download all data as JSON

## Tech Stack

- **Frontend**: HTML, CSS, Vanilla JavaScript
- **Backend**: Node.js with Express
- **Database**: SQLite (better-sqlite3)
- **Charts**: Chart.js

## Installation

1. Clone or download this repository

2. Install dependencies:
```bash
npm install
```

3. Start the server:
```bash
npm start
```

For development with auto-reload:
```bash
npm run dev
```

4. Open your browser and navigate to:
```
http://localhost:3000
```

## Project Structure

```
expense-tracker/
├── index.html          # Main HTML file
├── styles.css          # Stylesheet
├── app.js              # Frontend JavaScript (API client)
├── server.js           # Backend Express server
├── package.json        # Node.js dependencies
├── expenses.db         # SQLite database (created automatically)
└── README.md           # This file
```

## API Endpoints

### Users
- `GET /api/users` - Get all users
- `POST /api/users` - Create a new user
- `DELETE /api/users/:name` - Delete a user and their expenses

### Expenses
- `GET /api/expenses` - Get all expenses (optional `?user=name` query param)
- `POST /api/expenses` - Create a new expense
- `DELETE /api/expenses/:id` - Delete an expense

### Data
- `GET /api/data` - Get all users and expenses (for export)
- `POST /api/seed` - Seed demo data (Alex, Jordan, Maya with sample expenses)

## Deployment

### Option 1: Railway / Render / Fly.io

1. Push your code to GitHub
2. Connect your repository to Railway/Render/Fly.io
3. Set the start command: `npm start`
4. The platform will automatically deploy your app

### Option 2: VPS (DigitalOcean, AWS EC2, etc.)

1. SSH into your server
2. Install Node.js (v18+)
3. Clone your repository
4. Run `npm install`
5. Use PM2 or systemd to keep the server running:
```bash
npm install -g pm2
pm2 start server.js --name expense-tracker
pm2 save
pm2 startup
```

### Option 3: Docker

Create a `Dockerfile`:
```dockerfile
FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN npm install
COPY . .
EXPOSE 3000
CMD ["node", "server.js"]
```

Build and run:
```bash
docker build -t expense-tracker .
docker run -p 3000:3000 expense-tracker
```

## Environment Variables

- `PORT` - Server port (default: 3000)

## Database

The SQLite database (`expenses.db`) is created automatically on first run. It contains:
- `users` table: User names
- `expenses` table: All expense records

**Note**: For production, consider using PostgreSQL or MySQL for better scalability and concurrent access.

## License

MIT

