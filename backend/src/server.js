import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';

import authRoutes from './routes/auth.routes.js';


// Initialize the Express application
const app = express();

// ==========================================
// GLOBAL MIDDLEWARE (The "Bouncers")
// ==========================================

// 1. Helmet: Secures HTTP headers (hides that we are using Express, prevents clickjacking)
app.use(helmet());

// 2. CORS: Cross-Origin Resource Sharing (Allows your Vite React app to talk to this API)
app.use(cors({
    origin: 'http://localhost:5173', // Your Vite frontend URL
    credentials: true
}));

// 3. JSON Parser: Allows Express to understand incoming JSON body payloads
app.use(express.json());

app.get('/api/health', (req, res) => {
    res.status(200).json({ status: 'success', message: 'AudioSin API is running smoothly.' });
});

// PLUG IN THE AUTH ROUTES
// This means our register URL is now: POST http://localhost:5000/api/auth/register
app.use('/api/auth', authRoutes);

// Health Check Endpoint (To verify the server is alive)
app.get('/api/health', (req, res) => {
    res.status(200).json({ 
        status: 'success', 
        message: 'AudioSin API is running smoothly.',
        timestamp: new Date().toISOString()
    });
});

// ==========================================
// SERVER STARTUP
// ==========================================
const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
    
    console.log(`========================================`);
    console.log(`\n [AudioSin Backend] Server initialized.`);
    console.log(`   Security Headers: Active (Helmet)`);
    console.log(`   Listening on: http://localhost:${PORT}`);
});