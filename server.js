const express = require('express');
const cors = require('cors');
const axios = require('axios');
const path = require('path');
const mongoose = require('mongoose');
require('dotenv').config();

const User = require('./models/User');

const app = express();
const PORT = process.env.PORT || 3000;

// In-memory fallback users are used when MongoDB is unavailable.
const DEMO_USERNAME = 'demo';
const DEMO_PASSWORD = 'demo123';
const fallbackUsers = new Map([[DEMO_USERNAME, DEMO_PASSWORD]]);
const MONGO_RETRY_MS = 10000;
let useFallbackAuth = false;
let mongoRetryTimer = null;

function normalizeUsername(value) {
  return String(value || '').trim().toLowerCase();
}

function isMongoReady() {
  return !useFallbackAuth && mongoose.connection.readyState === 1;
}

async function ensureDemoUser() {
  if (!isMongoReady()) {
    return;
  }

  try {
    const demoUser = await User.findOne({ username: DEMO_USERNAME });
    if (!demoUser) {
      const user = new User({ username: DEMO_USERNAME, password: DEMO_PASSWORD });
      await user.save();
      console.log('✅ Demo user created in MongoDB');
    }
  } catch (error) {
    console.error('Demo user setup error:', error.message);
  }
}

async function syncFallbackUsersToMongo() {
  if (!isMongoReady() || fallbackUsers.size === 0) {
    return;
  }

  for (const [username, password] of fallbackUsers.entries()) {
    try {
      const existingUser = await User.findOne({ username });
      if (!existingUser) {
        const user = new User({ username, password });
        await user.save();
        console.log('✅ Synced fallback user to MongoDB:', username);
      }
    } catch (error) {
      console.error(`Fallback sync error for ${username}:`, error.message);
    }
  }
}

async function connectToMongo() {
  if (mongoose.connection.readyState === 1 || mongoose.connection.readyState === 2) {
    return;
  }

  if (!process.env.MONGODB_URI) {
    useFallbackAuth = true;
    console.warn('⚠️ MONGODB_URI not set. Using in-memory authentication fallback.');
    return;
  }

  try {
    await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
    useFallbackAuth = false;
    console.log('✅ MongoDB Connected');
    await ensureDemoUser();
    await syncFallbackUsersToMongo();
  } catch (err) {
    useFallbackAuth = true;
    console.error('❌ MongoDB Connection Error:', err.message);
    console.warn('⚠️ Using in-memory authentication fallback.');
  }
}

function startMongoReconnectLoop() {
  if (mongoRetryTimer || !process.env.MONGODB_URI) {
    return;
  }

  mongoRetryTimer = setInterval(() => {
    if (!isMongoReady()) {
      connectToMongo();
    }
  }, MONGO_RETRY_MS);
}

mongoose.connection.on('disconnected', () => {
  useFallbackAuth = true;
  console.warn('⚠️ MongoDB disconnected. Using in-memory authentication fallback.');
});

connectToMongo();
startMongoReconnectLoop();

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static('public'));

// In-memory session storage (for simplicity - in production use Redis or JWT)
const sessions = new Map();

// Generate simple session token
function generateToken() {
  return Math.random().toString(36).substring(2) + Date.now().toString(36);
}

// ============================================
// AUTH ENDPOINTS
// ============================================

// Register endpoint
app.post('/api/register', async (req, res) => {
  try {
    const username = normalizeUsername(req.body?.username);
    const password = String(req.body?.password || '');

    if (!username || !password) {
      return res.status(400).json({ error: 'Username and password required' });
    }

    if (username.length < 3 || password.length < 4) {
      return res.status(400).json({ error: 'Username must be 3+ chars and password 4+ chars' });
    }

    if (isMongoReady()) {
      // Check if user already exists
      const existingUser = await User.findOne({ username });
      if (existingUser) {
        return res.status(400).json({ error: 'Username already exists' });
      }

      // Create new user (password is hashed by User model pre-save hook)
      const user = new User({ username, password });
      await user.save();
    } else {
      if (fallbackUsers.has(username)) {
        return res.status(400).json({ error: 'Username already exists' });
      }

      fallbackUsers.set(username, password);
    }

    console.log('✅ New user registered:', username);
    res.json({ success: true, message: 'Registration successful' });
  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({ error: 'Registration failed' });
  }
});

// Login endpoint
app.post('/api/login', async (req, res) => {
  try {
    const username = normalizeUsername(req.body?.username);
    const password = String(req.body?.password || '');

    if (!username || !password) {
      return res.status(400).json({ error: 'Username and password required' });
    }

    if (isMongoReady()) {
      // Find user in database
      const user = await User.findOne({ username });
      if (!user) {
        return res.status(401).json({ error: 'Invalid credentials' });
      }

      // Check password
      const isPasswordValid = await user.comparePassword(password);
      if (!isPasswordValid) {
        return res.status(401).json({ error: 'Invalid credentials' });
      }
    } else {
      const savedPassword = fallbackUsers.get(username);
      if (!savedPassword || savedPassword !== password) {
        return res.status(401).json({ error: 'Invalid credentials' });
      }
    }

    // Create session
    const token = generateToken();
    sessions.set(token, username);

    console.log('✅ User logged in:', username);
    res.json({ success: true, token, username });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Login failed' });
  }
});

// Logout endpoint
app.post('/api/logout', (req, res) => {
  const { token } = req.body;
  sessions.delete(token);
  res.json({ success: true });
});

// Verify token endpoint
app.post('/api/verify', (req, res) => {
  const { token } = req.body;
  const username = sessions.get(token);

  if (username) {
    res.json({ valid: true, username });
  } else {
    res.json({ valid: false });
  }
});

// ============================================
// NEWS API ENDPOINTS
// ============================================

// NewsAPI.org free tier key from environment variable
const NEWS_API_KEY = process.env.NEWS_API_KEY || 'YOUR_API_KEY_HERE';

// Fetch news by category
app.get('/api/news/:category', async (req, res) => {
  const category = req.params.category;
  
  try {
    // Using NewsAPI.org - free tier allows 100 requests/day
    // For demo purposes, we'll use a fallback if no API key
    if (NEWS_API_KEY === 'YOUR_API_KEY_HERE') {
      // Return mock data for demo
      console.log('Using mock data - add your NewsAPI key for real data');
      return res.json({
        articles: getMockNews(category)
      });
    }

    const url = `https://newsapi.org/v2/top-headlines?category=${category}&country=us&apiKey=${NEWS_API_KEY}`;
    const response = await axios.get(url);
    
    res.json(response.data);
  } catch (error) {
    console.error('Error fetching news:', error.message);
    // Return mock data as fallback
    res.json({
      articles: getMockNews(category)
    });
  }
});

// Mock news data for demo purposes
function getMockNews(category) {
  const mockArticles = {
    general: [
      {
        title: 'Breaking: Major Event Shakes Nation',
        description: 'Officials confirm sweeping changes are imminent. Communities brace while analysts unpack the implications.',
        url: '#',
        urlToImage: 'https://images.unsplash.com/photo-1504711331083-9c895941bf81?auto=format&fit=crop&w=1200&q=80',
        author: 'Alex Rivera',
        source: { name: 'Daily Ledger' },
        publishedAt: new Date().toISOString()
      },
      {
        title: 'Local Community Celebrates Historic Achievement',
        description: 'After years of dedication, the milestone is finally reached. Neighbors gather for a block-long celebration.',
        url: '#',
        urlToImage: 'https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=1200&q=80',
        author: 'Priya Das',
        source: { name: 'Community Herald' },
        publishedAt: new Date().toISOString()
      },
      {
        title: 'Weather Patterns Shift: What to Expect',
        description: 'Meteorologists flag unseasonal patterns for the next ten days. Practical prep tips from experts.',
        url: '#',
        urlToImage: 'https://images.unsplash.com/photo-1504384308090-c894fdcc538d?auto=format&fit=crop&w=1200&q=80',
        author: 'Dana Kim',
        source: { name: 'Climate Desk' },
        publishedAt: new Date().toISOString()
      }
    ],
    technology: [
      {
        title: 'Revolutionary Computing Breakthrough Announced',
        description: 'Researchers unveil a chip architecture that promises dramatic efficiency gains. Early adopters line up.',
        url: '#',
        urlToImage: 'https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=1200&q=80',
        author: 'Jamie Chen',
        source: { name: 'Tech Gazette' },
        publishedAt: new Date().toISOString()
      },
      {
        title: 'Silicon Valley Startup Secures Major Funding',
        description: 'An automation platform lands a Series B to scale globally. Hiring spree already underway.',
        url: '#',
        urlToImage: 'https://images.unsplash.com/photo-1504384764586-bb4cdc1707b0?auto=format&fit=crop&w=1200&q=80',
        author: 'Morgan Patel',
        source: { name: 'Venture Beatnik' },
        publishedAt: new Date().toISOString()
      },
      {
        title: 'Cybersecurity Experts Issue New Guidelines',
        description: 'Following a spike in phishing, a joint task force releases a concise playbook for teams of any size.',
        url: '#',
        urlToImage: 'https://images.unsplash.com/photo-1556740749-887f6717d7e4?auto=format&fit=crop&w=1200&q=80',
        author: 'Riley Thornton',
        source: { name: 'Infosec Weekly' },
        publishedAt: new Date().toISOString()
      }
    ],
    sports: [
      {
        title: 'Championship Finals: Underdog Claims Victory',
        description: 'In a thriller that went to the last minute, the underdogs sealed a once-in-a-generation win.',
        url: '#',
        urlToImage: 'https://images.unsplash.com/photo-1461896836934-ffe607ba8211?auto=format&fit=crop&w=1200&q=80',
        author: 'Casey Miller',
        source: { name: 'Field Report' },
        publishedAt: new Date().toISOString()
      },
      {
        title: 'Star Athlete Signs Record-Breaking Contract',
        description: 'A multi-year deal resets the market, with incentives tied to community programs and leadership.',
        url: '#',
        urlToImage: 'https://images.unsplash.com/photo-1521417531039-5b22b0566853?auto=format&fit=crop&w=1200&q=80',
        author: 'Jordan Ellis',
        source: { name: 'Sports Desk' },
        publishedAt: new Date().toISOString()
      },
      {
        title: 'Olympic Committee Announces New Regulations',
        description: 'Updated rules focus on safety and fairness, with clear timelines ahead of the next games.',
        url: '#',
        urlToImage: 'https://images.unsplash.com/photo-1502810190503-8303352d0d00?auto=format&fit=crop&w=1200&q=80',
        author: 'Samira Holt',
        source: { name: 'Olympic Watch' },
        publishedAt: new Date().toISOString()
      }
    ],
    business: [
      {
        title: 'Stock Market Reaches All-Time High',
        description: 'Major indices hit record highs on surprising earnings beats. Analysts weigh sustainability.',
        url: '#',
        urlToImage: 'https://images.unsplash.com/photo-1508387028003-4e1d9181ce3b?auto=format&fit=crop&w=1200&q=80',
        author: 'Leah Brown',
        source: { name: 'Market Journal' },
        publishedAt: new Date().toISOString()
      },
      {
        title: 'Major Corporation Announces Merger',
        description: 'A landmark merger valued at billions reshapes the sector, pending regulatory review.',
        url: '#',
        urlToImage: 'https://images.unsplash.com/photo-1450101215322-bf5cd27642fc?auto=format&fit=crop&w=1200&q=80',
        author: 'Taylor Brooks',
        source: { name: 'Financial Chronicle' },
        publishedAt: new Date().toISOString()
      },
      {
        title: 'Economic Indicators Show Positive Trends',
        description: 'New data points to steady recovery across manufacturing and services, with cautious optimism.',
        url: '#',
        urlToImage: 'https://images.unsplash.com/photo-1460925895917-afdab827c52f?auto=format&fit=crop&w=1200&q=80',
        author: 'Imani Grant',
        source: { name: 'Macro Weekly' },
        publishedAt: new Date().toISOString()
      }
    ]
  };

  return mockArticles[category] || mockArticles.general;
}

// ============================================
// START SERVER
// ============================================

app.listen(PORT, () => {
  console.log('===========================================');
  console.log('📰 RETRO NEWS APP - Server Running');
  console.log('===========================================');
  console.log(`🌐 Open: http://localhost:${PORT}`);
  console.log(`📡 API: http://localhost:${PORT}/api`);
  console.log(`🗄️  Database: MongoDB (${mongoose.connection.readyState === 1 ? 'Connected' : 'Connecting...'})`);
  console.log('');
  console.log(`Authentication: ${isMongoReady() ? 'MongoDB-backed' : 'In-memory fallback mode'}`);
  console.log(`Demo account: ${DEMO_USERNAME} / ${DEMO_PASSWORD}`);
  console.log('Register new users at /register.html');
  console.log('');
  console.log('Note: Using mock news data for demo.');
  console.log('Get free API key at https://newsapi.org/');
  console.log('===========================================');
});
