// Configuration variables
let plexUrl = '';
let plexToken = '';
let libraryId = '';
let rotationInterval = 10000; // 10 seconds default
let movies = [];
let currentIndex = 0;
let intervalId = null;

// DOM Elements
const posterDisplay = document.getElementById('poster-display');
const movieTitle = document.getElementById('movie-title');
const movieYear = document.getElementById('movie-year');
const loading = document.getElementById('loading');
const errorDiv = document.getElementById('error');
const configModal = document.getElementById('config-modal');
const configForm = document.getElementById('config-form');
const settingsButton = document.getElementById('settings-button');

// Check if config exists in localStorage
window.addEventListener('DOMContentLoaded', () => {
    const savedConfig = loadConfig();
    if (savedConfig) {
        plexUrl = savedConfig.plexUrl;
        plexToken = savedConfig.plexToken;
        libraryId = savedConfig.libraryId || '';
        rotationInterval = savedConfig.rotationInterval || 10000;
        configModal.style.display = 'none';
        settingsButton.style.display = 'flex';
        startSlideshow();
    }
});

// Form submission
configForm.addEventListener('submit', (e) => {
    e.preventDefault();
    
    plexUrl = document.getElementById('plex-url').value.trim();
    plexToken = document.getElementById('plex-token').value.trim();
    libraryId = document.getElementById('library-id').value.trim();
    rotationInterval = parseInt(document.getElementById('rotation-interval').value) * 1000;
    
    // Remove trailing slash from URL if present
    if (plexUrl.endsWith('/')) {
        plexUrl = plexUrl.slice(0, -1);
    }
    
    saveConfig({
        plexUrl,
        plexToken,
        libraryId,
        rotationInterval
    });
    
    configModal.style.display = 'none';
    settingsButton.style.display = 'flex';
    startSlideshow();
});

// Save config to localStorage
function saveConfig(config) {
    localStorage.setItem('plexConfig', JSON.stringify(config));
}

// Load config from localStorage
function loadConfig() {
    const config = localStorage.getItem('plexConfig');
    return config ? JSON.parse(config) : null;
}

// Show config modal
function showConfig() {
    stopSlideshow();
    configModal.style.display = 'flex';
    
    // Populate form with current values
    const savedConfig = loadConfig();
    if (savedConfig) {
        document.getElementById('plex-url').value = savedConfig.plexUrl;
        document.getElementById('plex-token').value = savedConfig.plexToken;
        document.getElementById('library-id').value = savedConfig.libraryId || '';
        document.getElementById('rotation-interval').value = savedConfig.rotationInterval / 1000;
    }
}

// Start the slideshow
async function startSlideshow() {
    showLoading();
    
    try {
        await fetchMovies();
        
        if (movies.length === 0) {
            showError('Nessun film trovato nella libreria');
            return;
        }
        
        hideLoading();
        displayMovie(0);
        
        // Start rotation
        intervalId = setInterval(() => {
            currentIndex = (currentIndex + 1) % movies.length;
            displayMovie(currentIndex);
        }, rotationInterval);
        
    } catch (error) {
        console.error('Error:', error);
        showError(error.message || 'Errore nella connessione a Plex');
    }
}

// Stop the slideshow
function stopSlideshow() {
    if (intervalId) {
        clearInterval(intervalId);
        intervalId = null;
    }
}

// Fetch movies from Plex
async function fetchMovies() {
    try {
        // If no library ID provided, find the movie library
        let targetLibraryId = libraryId;
        
        if (!targetLibraryId) {
            const librariesResponse = await fetch(`${plexUrl}/library/sections?X-Plex-Token=${plexToken}`, {
                headers: {
                    'Accept': 'application/json'
                }
            });
            
            if (!librariesResponse.ok) {
                throw new Error(`Errore HTTP: ${librariesResponse.status}`);
            }
            
            const librariesData = await librariesResponse.json();
            const movieLibrary = librariesData.MediaContainer.Directory.find(
                lib => lib.type === 'movie'
            );
            
            if (!movieLibrary) {
                throw new Error('Nessuna libreria film trovata');
            }
            
            targetLibraryId = movieLibrary.key;
        }
        
        // Fetch recently added movies
        const moviesResponse = await fetch(
            `${plexUrl}/library/sections/${targetLibraryId}/recentlyAdded?X-Plex-Token=${plexToken}`,
            {
                headers: {
                    'Accept': 'application/json'
                }
            }
        );
        
        if (!moviesResponse.ok) {
            throw new Error(`Errore HTTP: ${moviesResponse.status}`);
        }
        
        const moviesData = await moviesResponse.json();
        
        if (!moviesData.MediaContainer.Metadata) {
            throw new Error('Nessun film trovato');
        }
        
        // Get top 5 movies
        movies = moviesData.MediaContainer.Metadata.slice(0, 5).map(movie => ({
            title: movie.title,
            year: movie.year,
            thumb: movie.thumb,
            art: movie.art
        }));
        
    } catch (error) {
        throw new Error(`Errore nel recupero dei film: ${error.message}`);
    }
}

// Display a specific movie
function displayMovie(index) {
    const movie = movies[index];
    
    // Fade out
    posterDisplay.classList.add('fade-out');
    
    setTimeout(() => {
        // Update poster (use thumb for the movie poster, not art)
        const posterUrl = movie.thumb;
        const fullPosterUrl = `${plexUrl}${posterUrl}?X-Plex-Token=${plexToken}`;
        
        posterDisplay.style.backgroundImage = `url('${fullPosterUrl}')`;
        
        // Update info
        movieTitle.textContent = movie.title;
        movieYear.textContent = movie.year || '';
        
        // Reset animation
        const movieInfo = document.getElementById('movie-info');
        movieInfo.style.animation = 'none';
        setTimeout(() => {
            movieInfo.style.animation = '';
        }, 10);
        
        // Fade in
        posterDisplay.classList.remove('fade-out');
        posterDisplay.classList.add('fade-in');
    }, 500);
}

// Show loading state
function showLoading() {
    loading.style.display = 'block';
    errorDiv.style.display = 'none';
    posterDisplay.style.backgroundImage = '';
}

// Hide loading state
function hideLoading() {
    loading.style.display = 'none';
}

// Show error
function showError(message) {
    loading.style.display = 'none';
    errorDiv.style.display = 'block';
    errorDiv.querySelector('p').textContent = message;
}

// Handle keyboard shortcuts
document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && configModal.style.display === 'flex') {
        configModal.style.display = 'none';
        if (movies.length > 0) {
            startSlideshow();
        }
    }
    
    if (e.key === 'ArrowRight' && movies.length > 0) {
        stopSlideshow();
        currentIndex = (currentIndex + 1) % movies.length;
        displayMovie(currentIndex);
    }
    
    if (e.key === 'ArrowLeft' && movies.length > 0) {
        stopSlideshow();
        currentIndex = (currentIndex - 1 + movies.length) % movies.length;
        displayMovie(currentIndex);
    }
    
    if (e.key === ' ' && movies.length > 0) {
        e.preventDefault();
        if (intervalId) {
            stopSlideshow();
        } else {
            startSlideshow();
        }
    }
});
