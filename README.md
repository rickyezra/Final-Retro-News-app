# 📰 The Retro Herald - News Reading Web Application

A vintage-styled news reading application with a retro newspaper aesthetic. Features include user authentication, category-based news browsing, and a "Night Edition" dark mode.

## 🎨 Features

- **Retro/Vintage Design**: Old newspaper and 90s website aesthetic
- **User Authentication**: Simple login and registration system
- **News Categories**: General, Technology, Sports, Business
- **Night Edition**: Dark mode with vintage styling
- **Real-time News**: Fetches news from NewsAPI (or uses mock data for demo)
- **Responsive Design**: Works on desktop and mobile devices

## 🚀 Quick Start

### Prerequisites

- Node.js (v14 or higher)
- npm (comes with Node.js)

### Installation & Running

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Start the server:**
   ```bash
   npm start
   ```

3. **Open your browser:**
   ```
   http://localhost:3000
   ```

4. **Login with demo account:**
   - Username: `demo`
   - Password: `demo123`

That's it! The app should now be running.

## 📁 Project Structure

```
News app/
├── server.js              # Backend Express server
├── package.json           # Project dependencies
├── README.md             # This file
└── public/               # Frontend files
    ├── index.html        # Home page (news feed)
    ├── login.html        # Login page
    ├── register.html     # Registration page
    ├── styles.css        # Retro styling
    └── app.js            # Frontend logic
```

## 🔑 Authentication System

The app uses a simple in-memory authentication system:

- **Registration**: New users are stored in server memory
- **Login**: Issues a session token stored in localStorage
- **Session**: Token validates user access to news pages
- **Demo Account**: Pre-configured `demo/demo123` for testing

**Note**: User data is lost when server restarts (intentional for demo purposes).

## 📡 News API Setup (Optional)

The app works out-of-the-box with mock data. For real news:

1. Get a free API key from [NewsAPI.org](https://newsapi.org/)
2. Open `server.js`
3. Replace line 59:
   ```javascript
   const NEWS_API_KEY = 'YOUR_API_KEY_HERE';
   ```
   with your actual key:
   ```javascript
   const NEWS_API_KEY = 'your-actual-api-key';
   ```
4. Restart the server

## 🎯 Pages

### 1. Login Page (`/login.html`)
- Username and password authentication
- Demo credentials displayed
- Link to registration page

### 2. Register Page (`/register.html`)
- Create new account
- Password confirmation
- Automatic redirect to login on success

### 3. Home Page (`/index.html`)
- Newspaper-style masthead with current date
- Category navigation (General, Tech, Sports, Business)
- News article cards with title, description, and link
- Night Edition toggle button
- Logout functionality

## 🌙 Night Edition (Dark Mode)

Click the "NIGHT EDITION" button to toggle dark mode. The preference is saved in localStorage and persists across sessions.

## 🎨 Design Philosophy

The app embraces a retro aesthetic inspired by:
- Old newspaper layouts
- 90s websites
- Monospace fonts (Courier New)
- Boxy layouts with thick borders
- Beige/off-white backgrounds (light mode)
- No modern gradients or rounded corners

## 🛠️ Technology Stack

- **Backend**: Node.js with Express
- **Frontend**: Vanilla HTML/CSS/JavaScript (no frameworks)
- **API**: NewsAPI.org (optional)
- **Storage**: In-memory (no database required)

## 📝 API Endpoints

### Authentication
- `POST /api/register` - Register new user
- `POST /api/login` - Login and get token
- `POST /api/logout` - Logout and clear session
- `POST /api/verify` - Verify token validity

### News
- `GET /api/news/:category` - Fetch news by category
  - Categories: `general`, `technology`, `sports`, `business`

## 🔧 Customization

### Change Port
Edit `server.js` line 6:
```javascript
const PORT = 3000; // Change to your preferred port
```

### Modify Categories
Edit `server.js` to add more categories, and update the category buttons in `index.html`.

### Customize Colors
Edit CSS variables in `styles.css` (lines 7-14 for light mode, 17-24 for dark mode):
```css
:root {
    --bg-primary: #f4f1e8;
    --text-primary: #1a1a1a;
    /* etc. */
}
```

## 🐛 Troubleshooting

### "Cannot GET /" or blank page
- Make sure server is running (`npm start`)
- Check console for errors
- Verify you're accessing `http://localhost:3000`

### News not loading
- Check browser console for errors
- If using real API, verify your API key is correct
- Mock data should work without API key

### Login issues
- Use demo account: `demo` / `demo123`
- Or register a new account
- Clear browser cache/localStorage if issues persist

## 📄 License

This is a demo project. Feel free to modify and use as needed.

## 🎉 Enjoy!

You now have a working retro news reading application. Happy reading! 📰

---

**Made with ❤️ and nostalgia for the good old web**
