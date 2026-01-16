// ============================================
// RETRO NEWS APP - Frontend JavaScript
// ============================================

// Global state
let currentCategory = 'general';
let currentToken = null;
let currentUsername = null;
let isNightMode = false;
let allArticles = [];
let filteredArticles = [];
let currentPage = 1;
let lastUpdated = null;
let readingList = [];

const PAGE_SIZE = 6;

// Category-specific fallback images to keep the layout visual even without API photos
const categoryImageFallbacks = {
    general: 'https://images.unsplash.com/photo-1529124086204-757a2ff86b0f?auto=format&fit=crop&w=1200&q=80',
    technology: 'https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=1200&q=80',
    sports: 'https://images.unsplash.com/photo-1505764706515-aa95265c5abc?auto=format&fit=crop&w=1200&q=80',
    business: 'https://images.unsplash.com/photo-1454165205744-3b78555e5572?auto=format&fit=crop&w=1200&q=80'
};

// ============================================
// INITIALIZATION
// ============================================

document.addEventListener('DOMContentLoaded', () => {
    // Check if user is logged in
    checkAuth();
    
    // Set up event listeners
    setupEventListeners();
    
    // Display current date
    displayCurrentDate();

    // Load saved reading list
    readingList = loadReadingListFromStorage();
    renderReadingList();
    
    // Load news for default category
    loadNews(currentCategory);
    
    // Check for saved night mode preference
    const savedNightMode = localStorage.getItem('nightMode');
    if (savedNightMode === 'true') {
        toggleNightMode();
    }
});

// ============================================
// AUTHENTICATION
// ============================================

function checkAuth() {
    const token = localStorage.getItem('token');
    const username = localStorage.getItem('username');

    if (!token || !username) {
        // Redirect to login if not authenticated
        window.location.href = 'login.html';
        return;
    }

    currentToken = token;
    currentUsername = username;

    // Display username in nav
    const navUser = document.getElementById('navUser');
    if (navUser) {
        navUser.textContent = `Subscriber: ${username.toUpperCase()}`;
    }

    // Verify token with backend (optional)
    verifyToken(token);
}

async function verifyToken(token) {
    try {
        const response = await fetch('http://localhost:3000/api/verify', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ token })
        });

        const data = await response.json();

        if (!data.valid) {
            // Token is invalid, clear storage and redirect
            localStorage.removeItem('token');
            localStorage.removeItem('username');
            window.location.href = 'login.html';
        }
    } catch (error) {
        console.error('Token verification error:', error);
    }
}

async function logout() {
    try {
        // Call logout endpoint
        await fetch('http://localhost:3000/api/logout', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ token: currentToken })
        });

        // Clear local storage
        localStorage.removeItem('token');
        localStorage.removeItem('username');

        // Redirect to login
        window.location.href = 'login.html';
    } catch (error) {
        console.error('Logout error:', error);
        // Still redirect even if request fails
        localStorage.removeItem('token');
        localStorage.removeItem('username');
        window.location.href = 'login.html';
    }
}

// ============================================
// EVENT LISTENERS
// ============================================

function setupEventListeners() {
    // Logout button
    const logoutBtn = document.getElementById('logoutBtn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', logout);
    }

    // Night mode button
    const nightModeBtn = document.getElementById('nightModeBtn');
    if (nightModeBtn) {
        nightModeBtn.addEventListener('click', toggleNightMode);
    }

    // Category buttons
    const categoryButtons = document.querySelectorAll('.category-btn');
    categoryButtons.forEach(btn => {
        btn.addEventListener('click', (e) => {
            const category = e.target.dataset.category;
            selectCategory(category);
        });
    });

    const searchInput = document.getElementById('searchInput');
    if (searchInput) {
        searchInput.addEventListener('input', () => applyFilters());
    }

    const clearSearchBtn = document.getElementById('clearSearchBtn');
    if (clearSearchBtn && searchInput) {
        clearSearchBtn.addEventListener('click', () => {
            searchInput.value = '';
            applyFilters();
            searchInput.focus();
        });
    }

    const loadMoreBtn = document.getElementById('loadMoreBtn');
    if (loadMoreBtn) {
        loadMoreBtn.addEventListener('click', () => {
            currentPage += 1;
            renderArticles();
        });
    }

    const readingListContainer = document.getElementById('readingList');
    if (readingListContainer) {
        readingListContainer.addEventListener('click', (event) => {
            const target = event.target;
            if (target.classList.contains('remove-reading-item')) {
                const url = target.dataset.url;
                removeFromReadingList(url);
            }
        });
    }
}

// ============================================
// UI FUNCTIONS
// ============================================

function displayCurrentDate() {
    const dateElement = document.getElementById('currentDate');
    if (dateElement) {
        const today = new Date();
        const formattedDate = today.toLocaleDateString('en-US', {
            weekday: 'long',
            year: 'numeric',
            month: 'long',
            day: 'numeric'
        });
        dateElement.textContent = formattedDate;
    }
}

function toggleNightMode() {
    isNightMode = !isNightMode;
    document.body.classList.toggle('night-mode');
    
    // Save preference
    localStorage.setItem('nightMode', isNightMode);

    // Update button text
    const nightModeBtn = document.getElementById('nightModeBtn');
    if (nightModeBtn) {
        nightModeBtn.textContent = isNightMode ? 'DAY EDITION' : 'NIGHT EDITION';
    }
}

function selectCategory(category) {
    currentCategory = category;

    // Update active button
    const categoryButtons = document.querySelectorAll('.category-btn');
    categoryButtons.forEach(btn => {
        btn.classList.remove('active');
        if (btn.dataset.category === category) {
            btn.classList.add('active');
        }
    });

    // Load news for selected category
    loadNews(category);
}

function showLoading() {
    const loading = document.getElementById('loading');
    if (loading) {
        loading.classList.add('active');
    }

    toggleLoadMore(false);
}

function hideLoading() {
    const loading = document.getElementById('loading');
    if (loading) {
        loading.classList.remove('active');
    }
}

// ============================================
// NEWS FUNCTIONS
// ============================================

async function loadNews(category) {
    showLoading();

    try {
        const response = await fetch(`http://localhost:3000/api/news/${category}`);
        const data = await response.json();

        if (data.articles && data.articles.length > 0) {
            allArticles = normalizeArticles(data.articles, category);
            lastUpdated = new Date();
            updateLastUpdated();
            applyFilters();
        } else {
            displayNoNews();
        }
    } catch (error) {
        console.error('Error loading news:', error);
        displayError();
    } finally {
        hideLoading();
    }
}

function applyFilters() {
    const query = getSearchQuery();
    filteredArticles = allArticles.filter(article => matchesQuery(article, query));
    currentPage = 1;
    renderArticles();
}

function renderArticles() {
    const heroCount = Math.min(2, filteredArticles.length);
    const heroArticles = filteredArticles.slice(0, heroCount);
    const start = heroCount;
    const end = start + currentPage * PAGE_SIZE;
    const listArticles = filteredArticles.slice(start, end);

    renderHero(heroArticles);
    renderNewsGrid(listArticles);
    updateResultsCount();
    toggleLoadMore(end < filteredArticles.length);
}

function renderHero(articles) {
    const heroGrid = document.getElementById('heroGrid');
    const heroSection = document.getElementById('heroSection');
    if (!heroGrid || !heroSection) return;

    heroGrid.innerHTML = '';

    if (!articles || articles.length === 0) {
        heroSection.style.display = 'none';
        return;
    }

    heroSection.style.display = 'block';

    articles.forEach(article => {
        const card = createHeroCard(article);
        heroGrid.appendChild(card);
    });
}

function renderNewsGrid(articles) {
    const newsGrid = document.getElementById('newsGrid');
    if (!newsGrid) return;

    newsGrid.innerHTML = '';

    if (!articles || articles.length === 0) {
        displayNoNews();
        return;
    }

    articles.forEach(article => {
        const card = createNewsCard(article);
        newsGrid.appendChild(card);
    });
}

function createHeroCard(article) {
    const card = document.createElement('article');
    card.className = 'hero-card';

    const title = sanitizeText(article.title || 'Untitled');
    const source = sanitizeText(article.source || 'Unknown');
    const dateText = formatDate(article.publishedAt);
    const imageUrl = getArticleImage(article, article.category);
    const articleUrl = getArticleUrl(article);

    card.innerHTML = `
        <img src="${imageUrl}" alt="${title}">
        <div class="hero-card-overlay">
            <div class="hero-card-meta">${source} • ${dateText}</div>
            <h3 class="hero-card-title">${title}</h3>
            <div class="news-card-features hero-features">
                <button class="feature-btn summarize-btn" title="Summarize">🔍</button>
                <button class="feature-btn tweets-btn" title="Related Tweets">🐦</button>
                <button class="feature-btn translate-btn" title="Translate">🌍</button>
                <button class="feature-btn readout-btn" title="Read Out">🔊</button>
            </div>
            <a href="${articleUrl}" class="news-link" target="_blank" rel="noopener noreferrer">READ FULL STORY →</a>
        </div>
    `;

    // Feature button event listeners for hero card
    setTimeout(() => {
        const summarizeBtn = card.querySelector('.summarize-btn');
        if (summarizeBtn) {
            summarizeBtn.addEventListener('click', () => summarizeArticle(article));
        }

        const tweetsBtn = card.querySelector('.tweets-btn');
        if (tweetsBtn) {
            tweetsBtn.addEventListener('click', () => showRelatedTweets(article));
        }

        const translateBtn = card.querySelector('.translate-btn');
        if (translateBtn) {
            translateBtn.addEventListener('click', () => translateArticle(article));
        }

        const readoutBtn = card.querySelector('.readout-btn');
        if (readoutBtn) {
            readoutBtn.addEventListener('click', () => readOutArticle(article));
        }
    }, 0);

    return card;
}

function createNewsCard(article) {
    const card = document.createElement('article');
    card.className = 'news-card';

    const title = sanitizeText(article.title || 'Untitled');
    const description = sanitizeText(article.description || 'No description available.');
    const imageUrl = getArticleImage(article, article.category);
    const articleUrl = getArticleUrl(article);
    const source = sanitizeText(article.source || 'Unknown');
    const author = sanitizeText(article.author || 'Staff Writer');
    const formattedDate = formatDate(article.publishedAt);

    card.innerHTML = `
        <div class="news-card-image">
            <img src="${imageUrl}" alt="${title}">
        </div>
        <div class="news-card-header">
            <div class="news-category-tag">${article.category.toUpperCase()}</div>
            <h3 class="news-title">${title}</h3>
            <div class="news-date">${formattedDate}</div>
        </div>
        <p class="news-description">
            ${truncateText(description, 220)}
        </p>
        <div class="news-meta">By ${author} • Source: ${source}</div>
        <div class="news-card-features">
            <button class="feature-btn summarize-btn" title="Summarize">🔍 Summarize</button>
            <button class="feature-btn tweets-btn" title="Related Tweets">🐦 Tweets</button>
            <button class="feature-btn translate-btn" title="Translate">🌍 Translate</button>
            <button class="feature-btn readout-btn" title="Read Out">🔊 Read Out</button>
        </div>
        <div class="news-card-actions">
            <a href="${articleUrl}" target="_blank" class="news-link" rel="noopener noreferrer">
                READ FULL STORY →
            </a>
            <button class="save-button" aria-label="Save article">SAVE</button>
        </div>
    `;

    const saveBtn = card.querySelector('.save-button');
    if (saveBtn) {
        saveBtn.addEventListener('click', () => addToReadingList(article));
    }

    // Feature button event listeners
    const summarizeBtn = card.querySelector('.summarize-btn');
    if (summarizeBtn) {
        summarizeBtn.addEventListener('click', () => summarizeArticle(article));
    }

    const tweetsBtn = card.querySelector('.tweets-btn');
    if (tweetsBtn) {
        tweetsBtn.addEventListener('click', () => showRelatedTweets(article));
    }

    const translateBtn = card.querySelector('.translate-btn');
    if (translateBtn) {
        translateBtn.addEventListener('click', () => translateArticle(article));
    }

    const readoutBtn = card.querySelector('.readout-btn');
    if (readoutBtn) {
        readoutBtn.addEventListener('click', () => readOutArticle(article));
    }

    return card;
}

function displayNoNews() {
    const newsGrid = document.getElementById('newsGrid');
    if (!newsGrid) return;

    newsGrid.innerHTML = `
        <div style="grid-column: 1/-1; text-align: center; padding: 60px 20px;">
            <h2 style="font-size: 24px; margin-bottom: 15px; letter-spacing: 3px;">
                NO ARTICLES AVAILABLE
            </h2>
            <p style="font-size: 14px; color: var(--text-secondary);">
                Check back later for updates.
            </p>
        </div>
    `;

    const heroSection = document.getElementById('heroSection');
    if (heroSection) {
        heroSection.style.display = 'none';
    }

    toggleLoadMore(false);
    updateResultsCount();
}

function displayError() {
    const newsGrid = document.getElementById('newsGrid');
    if (!newsGrid) return;

    newsGrid.innerHTML = `
        <div style="grid-column: 1/-1; text-align: center; padding: 60px 20px; border: 3px solid var(--border-color);">
            <h2 style="font-size: 24px; margin-bottom: 15px; letter-spacing: 3px;">
                CONNECTION ERROR
            </h2>
            <p style="font-size: 14px; color: var(--text-secondary); margin-bottom: 20px;">
                Unable to fetch news at this time.
            </p>
            <button onclick="loadNews('${currentCategory}')" class="btn-vintage">
                TRY AGAIN
            </button>
        </div>
    `;

    toggleLoadMore(false);

    const heroSection = document.getElementById('heroSection');
    if (heroSection) {
        heroSection.style.display = 'none';
    }
}

function updateResultsCount() {
    const resultsCount = document.getElementById('resultsCount');
    if (!resultsCount) return;
    const total = filteredArticles.length;
    const heroCount = Math.min(2, total);
    const visible = Math.min(total, heroCount + currentPage * PAGE_SIZE);
    resultsCount.textContent = total ? `Showing ${visible} of ${total} articles` : 'No articles found';
}

function toggleLoadMore(show) {
    const loadMoreBtn = document.getElementById('loadMoreBtn');
    if (!loadMoreBtn) return;
    loadMoreBtn.style.display = show ? 'inline-block' : 'none';
}

function getSearchQuery() {
    const searchInput = document.getElementById('searchInput');
    return (searchInput?.value || '').trim().toLowerCase();
}

function matchesQuery(article, query) {
    if (!query) return true;
    const haystack = [
        article.title,
        article.description,
        article.author,
        article.source
    ].join(' ').toLowerCase();
    return haystack.includes(query);
}

function updateLastUpdated() {
    const lastUpdatedEl = document.getElementById('lastUpdated');
    if (!lastUpdatedEl) return;
    if (!lastUpdated) {
        lastUpdatedEl.textContent = '';
        return;
    }
    const formatted = formatDate(lastUpdated, { includeTime: true });
    lastUpdatedEl.textContent = `Last updated: ${formatted}`;
}

// ============================================
// UTILITY FUNCTIONS
// ============================================

function normalizeArticles(articles, category) {
    return (articles || []).map((article, index) => ({
        id: `${category}-${index}-${article.url || article.title || 'item'}`,
        title: article.title || 'Untitled',
        description: article.description || 'No description available.',
        url: article.url || '#',
        urlToImage: article.urlToImage,
        author: article.author || 'Staff Writer',
        source: (article.source && article.source.name) || 'Unknown',
        publishedAt: article.publishedAt || new Date().toISOString(),
        category
    }));
}

function formatDate(input, options = { includeTime: true }) {
    if (!input) return '';
    const date = new Date(input);
    const base = {
        month: 'short',
        day: 'numeric',
        year: 'numeric'
    };
    if (options.includeTime) {
        base.hour = '2-digit';
        base.minute = '2-digit';
    }
    return date.toLocaleDateString('en-US', base);
}

function getArticleImage(article, category) {
    const imageUrl = article.urlToImage;
    const isValid = typeof imageUrl === 'string' && /^https?:\/\//i.test(imageUrl);
    if (isValid) return imageUrl;
    return categoryImageFallbacks[category] || categoryImageFallbacks.general;
}

function getArticleUrl(article) {
    const url = article.url;
    const isValid = typeof url === 'string' && /^https?:\/\//i.test(url);
    return isValid ? url : '#';
}

// Format text to prevent XSS (basic sanitization)
function sanitizeText(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// Truncate long text
function truncateText(text, maxLength) {
    if (text.length <= maxLength) return text;
    return text.substring(0, maxLength) + '...';
}

// ============================================
// READING LIST
// ============================================

function loadReadingListFromStorage() {
    try {
        const saved = localStorage.getItem('readingList');
        return saved ? JSON.parse(saved) : [];
    } catch (error) {
        console.error('Failed to load reading list', error);
        return [];
    }
}

function saveReadingListToStorage() {
    try {
        localStorage.setItem('readingList', JSON.stringify(readingList));
    } catch (error) {
        console.error('Failed to save reading list', error);
    }
}

function addToReadingList(article) {
    if (!article || !article.url) return;
    const exists = readingList.some(item => item.url === article.url);
    if (exists) return;
    readingList.push({
        title: article.title,
        url: article.url,
        source: article.source,
        author: article.author,
        publishedAt: article.publishedAt,
        category: article.category
    });
    saveReadingListToStorage();
    renderReadingList();
}

function removeFromReadingList(url) {
    readingList = readingList.filter(item => item.url !== url);
    saveReadingListToStorage();
    renderReadingList();
}

function renderReadingList() {
    const listContainer = document.getElementById('readingList');
    const emptyState = document.getElementById('readingListEmpty');
    if (!listContainer || !emptyState) return;

    listContainer.innerHTML = '';

    if (!readingList.length) {
        emptyState.style.display = 'block';
        return;
    }

    emptyState.style.display = 'none';

    readingList.forEach(item => {
        const card = document.createElement('div');
        card.className = 'reading-list-card';
        const title = sanitizeText(item.title || 'Untitled');
        const meta = `${sanitizeText(item.source || 'Unknown')} • ${formatDate(item.publishedAt)}`;

        card.innerHTML = `
            <h4>${title}</h4>
            <div class="meta">${meta}</div>
            <div class="reading-list-actions">
                <a href="${getArticleUrl(item)}" class="news-link" target="_blank" rel="noopener noreferrer">READ</a>
                <button class="save-button remove-reading-item" data-url="${item.url}">REMOVE</button>
            </div>
        `;

        listContainer.appendChild(card);
    });
}

// ============================================
// NEW FEATURES: SUMMARIZE, TWEETS, TRANSLATE, READ OUT
// ============================================

// 1. SUMMARIZE FEATURE - Simple JS Summary Logic
function summarizeArticle(article) {
    const title = sanitizeText(article.title || 'Untitled');
    const description = sanitizeText(article.description || 'No description available.');
    
    // Simple summarization logic: Take first 2-3 sentences
    let summary = description;
    const sentences = description.match(/[^.!?]+[.!?]+/g) || [description];
    
    if (sentences.length > 2) {
        summary = sentences.slice(0, 2).join(' ').trim();
    }
    
    // Create popup modal
    showModal('Summary: ' + title, summary, 'summary-modal');
}

// 2. RELATED TWEETS FEATURE - Mock Twitter API
function showRelatedTweets(article) {
    const title = sanitizeText(article.title || 'Untitled');
    
    // Mock tweets data based on article keywords
    const keywords = extractKeywords(title);
    const mockTweets = generateMockTweets(keywords, title);
    
    let tweetsHTML = '<div class="tweets-container">';
    mockTweets.forEach(tweet => {
        tweetsHTML += `
            <div class="tweet-card">
                <div class="tweet-header">
                    <span class="tweet-username">@${tweet.username}</span>
                    <span class="tweet-time">${tweet.time}</span>
                </div>
                <div class="tweet-text">${tweet.text}</div>
                <div class="tweet-stats">
                    <span>❤️ ${tweet.likes}</span>
                    <span>🔄 ${tweet.retweets}</span>
                </div>
            </div>
        `;
    });
    tweetsHTML += '</div>';
    
    showModal('🐦 Related Tweets: ' + title, tweetsHTML, 'tweets-modal');
}

function extractKeywords(text) {
    // Remove common words and extract meaningful keywords
    const commonWords = ['the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of', 'with', 'by', 'from', 'as', 'is', 'was', 'are', 'were', 'been', 'be', 'have', 'has', 'had', 'do', 'does', 'did'];
    const words = text.toLowerCase().split(/\s+/);
    return words.filter(word => word.length > 3 && !commonWords.includes(word)).slice(0, 3);
}

function generateMockTweets(keywords, title) {
    const usernames = ['NewsBreaker', 'WorldWatch', 'InfoHub', 'TrendyNews', 'GlobalUpdate', 'NewsNow'];
    const tweets = [];
    const times = ['2h ago', '4h ago', '6h ago', '1d ago', '2d ago'];
    
    // Generate 5 mock tweets
    for (let i = 0; i < 5; i++) {
        const keyword = keywords[i % keywords.length] || 'news';
        const templates = [
            `Breaking: ${keyword} update! This is significant. #${keyword}`,
            `Just saw this about ${keyword}. Thoughts? 🤔`,
            `${keyword} making headlines today. What do you think?`,
            `Update on ${keyword} situation. Stay tuned for more!`,
            `Interesting development regarding ${keyword}. #Breaking`
        ];
        
        tweets.push({
            username: usernames[i % usernames.length],
            text: templates[i],
            time: times[i % times.length],
            likes: Math.floor(Math.random() * 1000) + 100,
            retweets: Math.floor(Math.random() * 500) + 50
        });
    }
    
    return tweets;
}

// 3. TRANSLATE FEATURE - Using LibreTranslate API (free)
let currentTranslation = null;

function translateArticle(article) {
    const title = sanitizeText(article.title || 'Untitled');
    const description = sanitizeText(article.description || 'No description available.');
    
    const translateHTML = `
        <div class="translate-container">
            <div class="translate-buttons">
                <button class="translate-lang-btn" data-lang="hi">Hindi (हिन्दी)</button>
                <button class="translate-lang-btn" data-lang="te">Telugu (తెలుగు)</button>
                <button class="translate-lang-btn" data-lang="en">English</button>
            </div>
            <div class="translate-loading" style="display: none;">Translating...</div>
            <div class="translate-result">
                <h4>Original:</h4>
                <p><strong>${title}</strong></p>
                <p>${description}</p>
            </div>
        </div>
    `;
    
    const modal = showModal('🌍 Translate Article', translateHTML, 'translate-modal');
    
    // Add event listeners for language buttons
    setTimeout(() => {
        const langButtons = document.querySelectorAll('.translate-lang-btn');
        langButtons.forEach(btn => {
            btn.addEventListener('click', async () => {
                const targetLang = btn.getAttribute('data-lang');
                await performTranslation(title, description, targetLang);
            });
        });
    }, 100);
}

async function performTranslation(title, description, targetLang) {
    const loadingEl = document.querySelector('.translate-loading');
    const resultEl = document.querySelector('.translate-result');
    
    if (!loadingEl || !resultEl) return;
    
    loadingEl.style.display = 'block';
    
    try {
        // Using LibreTranslate API (free, self-hosted option available)
        const translateText = async (text, lang) => {
            const response = await fetch('https://libretranslate.com/translate', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    q: text,
                    source: 'en',
                    target: lang,
                    format: 'text'
                })
            });
            
            if (!response.ok) {
                throw new Error('Translation failed');
            }
            
            const data = await response.json();
            return data.translatedText;
        };
        
        const translatedTitle = await translateText(title, targetLang);
        const translatedDesc = await translateText(description, targetLang);
        
        loadingEl.style.display = 'none';
        resultEl.innerHTML = `
            <h4>Original:</h4>
            <p><strong>${title}</strong></p>
            <p>${description}</p>
            <h4 style="margin-top: 20px;">Translated (${targetLang.toUpperCase()}):</h4>
            <p><strong>${translatedTitle}</strong></p>
            <p>${translatedDesc}</p>
        `;
    } catch (error) {
        console.error('Translation error:', error);
        loadingEl.style.display = 'none';
        resultEl.innerHTML = `
            <h4>Original:</h4>
            <p><strong>${title}</strong></p>
            <p>${description}</p>
            <h4 style="margin-top: 20px; color: #c00;">Translation Error</h4>
            <p>Unable to translate at this time. Please try again later.</p>
            <p style="font-size: 0.9em; color: #666;">Note: Using free LibreTranslate API which may have rate limits.</p>
        `;
    }
}

// 4. READ OUT FEATURE - Browser Speech Synthesis API
let currentSpeech = null;

function readOutArticle(article) {
    const title = sanitizeText(article.title || 'Untitled');
    const description = sanitizeText(article.description || 'No description available.');
    
    // Check if browser supports speech synthesis
    if (!('speechSynthesis' in window)) {
        alert('Sorry, your browser does not support text-to-speech.');
        return;
    }
    
    const readHTML = `
        <div class="readout-container">
            <div class="readout-controls">
                <button class="readout-btn play-btn" id="playBtn">▶️ Play</button>
                <button class="readout-btn pause-btn" id="pauseBtn">⏸️ Pause</button>
                <button class="readout-btn stop-btn" id="stopBtn">⏹️ Stop</button>
            </div>
            <div class="readout-text">
                <h4>${title}</h4>
                <p>${description}</p>
            </div>
            <div class="readout-status" id="readoutStatus">Ready to read</div>
        </div>
    `;
    
    const modal = showModal('🔊 Read Out Article', readHTML, 'readout-modal');
    
    // Setup speech synthesis
    setTimeout(() => {
        const textToRead = title + '. ' + description;
        setupSpeechControls(textToRead);
    }, 100);
}

function setupSpeechControls(text) {
    const playBtn = document.getElementById('playBtn');
    const pauseBtn = document.getElementById('pauseBtn');
    const stopBtn = document.getElementById('stopBtn');
    const statusEl = document.getElementById('readoutStatus');
    
    if (!playBtn || !pauseBtn || !stopBtn || !statusEl) return;
    
    playBtn.addEventListener('click', () => {
        if (window.speechSynthesis.paused) {
            window.speechSynthesis.resume();
            statusEl.textContent = 'Playing...';
        } else if (!window.speechSynthesis.speaking) {
            currentSpeech = new SpeechSynthesisUtterance(text);
            currentSpeech.rate = 1.0;
            currentSpeech.pitch = 1.0;
            currentSpeech.volume = 1.0;
            
            currentSpeech.onstart = () => {
                statusEl.textContent = 'Playing...';
            };
            
            currentSpeech.onend = () => {
                statusEl.textContent = 'Finished reading';
            };
            
            currentSpeech.onerror = (event) => {
                statusEl.textContent = 'Error: ' + event.error;
            };
            
            window.speechSynthesis.speak(currentSpeech);
        }
    });
    
    pauseBtn.addEventListener('click', () => {
        if (window.speechSynthesis.speaking) {
            window.speechSynthesis.pause();
            statusEl.textContent = 'Paused';
        }
    });
    
    stopBtn.addEventListener('click', () => {
        window.speechSynthesis.cancel();
        statusEl.textContent = 'Stopped';
    });
}

// MODAL UTILITY FUNCTION
function showModal(title, content, className = '') {
    // Remove any existing modal
    const existingModal = document.querySelector('.feature-modal');
    if (existingModal) {
        existingModal.remove();
    }
    
    // Create modal
    const modal = document.createElement('div');
    modal.className = 'feature-modal ' + className;
    modal.innerHTML = `
        <div class="feature-modal-overlay"></div>
        <div class="feature-modal-content">
            <div class="feature-modal-header">
                <h3>${title}</h3>
                <button class="feature-modal-close">&times;</button>
            </div>
            <div class="feature-modal-body">
                ${content}
            </div>
        </div>
    `;
    
    document.body.appendChild(modal);
    
    // Add close handlers
    const closeBtn = modal.querySelector('.feature-modal-close');
    const overlay = modal.querySelector('.feature-modal-overlay');
    
    const closeModal = () => {
        // Stop any ongoing speech
        if (window.speechSynthesis && window.speechSynthesis.speaking) {
            window.speechSynthesis.cancel();
        }
        modal.remove();
    };
    
    closeBtn.addEventListener('click', closeModal);
    overlay.addEventListener('click', closeModal);
    
    // Close on escape key
    const escHandler = (e) => {
        if (e.key === 'Escape') {
            closeModal();
            document.removeEventListener('keydown', escHandler);
        }
    };
    document.addEventListener('keydown', escHandler);
    
    return modal;
}

console.log('📰 Retro News App - Frontend Loaded');
