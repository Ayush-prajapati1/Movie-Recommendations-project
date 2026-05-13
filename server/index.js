require('dotenv').config();
const express = require('express');
const cors = require('cors');
const axios = require('axios');

const app = express();
const PORT = process.env.PORT || 5000;

// TMDB API Configuration
const TMDB_API_KEY = process.env.TMDB_API_KEY;
const TMDB_BASE_URL = 'https://api.themoviedb.org/3';
const TMDB_IMAGE_BASE_URL = 'https://image.tmdb.org/t/p/w500';

// Middleware
app.use(cors());
app.use(express.json());

// Cache for genres (to avoid repeated API calls)
let genreCache = null;
let genreMap = {};

// Initialize genre cache
const initializeGenres = async () => {
  try {
    const response = await axios.get(`${TMDB_BASE_URL}/genre/movie/list`, {
      params: { api_key: TMDB_API_KEY }
    });
    genreCache = response.data.genres;
    genreMap = {};
    genreCache.forEach(genre => {
      genreMap[genre.id] = genre.name;
    });
    console.log('Genre cache initialized');
  } catch (error) {
    console.error('Error initializing genres:', error.message);
  }
};

// Convert TMDB movie data to our structure
const convertTMDBMovie = async (tmdbMovie) => {
  const year = tmdbMovie.release_date ? new Date(tmdbMovie.release_date).getFullYear() : null;
  const genre = tmdbMovie.genre_ids && tmdbMovie.genre_ids.length > 0 
    ? genreMap[tmdbMovie.genre_ids[0]] || 'Unknown' 
    : 'Unknown';
  
  // Get director from credits if available, otherwise use placeholder
  let director = 'Unknown';
  if (tmdbMovie.credits && tmdbMovie.credits.crew) {
    const directorInfo = tmdbMovie.credits.crew.find(person => person.job === 'Director');
    if (directorInfo) {
      director = directorInfo.name;
    }
  }

  return {
    id: tmdbMovie.id,
    title: tmdbMovie.title,
    genre: genre,
    year: year,
    rating: tmdbMovie.vote_average || 0,
    description: tmdbMovie.overview || 'No description available.',
    poster: tmdbMovie.poster_path 
      ? `${TMDB_IMAGE_BASE_URL}${tmdbMovie.poster_path}` 
      : 'https://via.placeholder.com/400x600?text=No+Poster',
    director: director,
    duration: tmdbMovie.runtime || null // Duration in minutes
  };
};

// Fetch movie with credits (for director)
const fetchMovieWithCredits = async (movieId) => {
  try {
    const [movieResponse, creditsResponse] = await Promise.all([
      axios.get(`${TMDB_BASE_URL}/movie/${movieId}`, {
        params: { api_key: TMDB_API_KEY }
      }),
      axios.get(`${TMDB_BASE_URL}/movie/${movieId}/credits`, {
        params: { api_key: TMDB_API_KEY }
      })
    ]);

    const movie = movieResponse.data;
    movie.credits = creditsResponse.data;
    return movie;
  } catch (error) {
    console.error(`Error fetching movie ${movieId}:`, error.message);
    throw error;
  }
};

// Initialize genres on server start
initializeGenres();

// Fetch full movie details including runtime
const fetchMovieDetails = async (movieId) => {
  try {
    const response = await axios.get(`${TMDB_BASE_URL}/movie/${movieId}`, {
      params: { api_key: TMDB_API_KEY }
    });
    return response.data;
  } catch (error) {
    console.error(`Error fetching movie details ${movieId}:`, error.message);
    return null;
  }
};

// Get all movies (popular movies from TMDB)
app.get('/api/movies', async (req, res) => {
  try {
    const page = req.query.page || 1;
    const response = await axios.get(`${TMDB_BASE_URL}/movie/popular`, {
      params: {
        api_key: TMDB_API_KEY,
        page: page,
        language: 'en-US'
      }
    });

    // Fetch full details for each movie to get runtime
    const moviesWithDetails = await Promise.all(
      response.data.results.map(async (movie) => {
        const details = await fetchMovieDetails(movie.id);
        if (details) {
          movie.runtime = details.runtime;
        }
        return movie;
      })
    );

    const movies = await Promise.all(
      moviesWithDetails.map(movie => convertTMDBMovie(movie))
    );

    res.json(movies);
  } catch (error) {
    console.error('Error fetching movies:', error.message);
    res.status(500).json({ message: 'Error fetching movies', error: error.message });
  }
});

// Get movie by ID
app.get('/api/movies/:id', async (req, res) => {
  try {
    const movieId = req.params.id;
    const tmdbMovie = await fetchMovieWithCredits(movieId);
    const movie = await convertTMDBMovie(tmdbMovie);
    res.json(movie);
  } catch (error) {
    console.error('Error fetching movie:', error.message);
    if (error.response && error.response.status === 404) {
      res.status(404).json({ message: 'Movie not found' });
    } else {
      res.status(500).json({ message: 'Error fetching movie', error: error.message });
    }
  }
});

// Get movies by genre
app.get('/api/movies/genre/:genre', async (req, res) => {
  try {
    const genreName = req.params.genre;
    
    // Find genre ID from cache
    const genre = genreCache?.find(g => 
      g.name.toLowerCase() === genreName.toLowerCase()
    );

    if (!genre) {
      return res.status(404).json({ message: 'Genre not found' });
    }

    const response = await axios.get(`${TMDB_BASE_URL}/discover/movie`, {
      params: {
        api_key: TMDB_API_KEY,
        with_genres: genre.id,
        language: 'en-US',
        sort_by: 'popularity.desc'
      }
    });

    // Fetch full details for runtime
    const moviesWithDetails = await Promise.all(
      response.data.results.map(async (movie) => {
        const details = await fetchMovieDetails(movie.id);
        if (details) {
          movie.runtime = details.runtime;
        }
        return movie;
      })
    );

    const movies = await Promise.all(
      moviesWithDetails.map(movie => convertTMDBMovie(movie))
    );

    res.json(movies);
  } catch (error) {
    console.error('Error fetching movies by genre:', error.message);
    res.status(500).json({ message: 'Error fetching movies', error: error.message });
  }
});

// Get movie suggestions based on preferences
app.post('/api/suggestions', async (req, res) => {
  try {
    const { genre, minRating, year, duration } = req.body;
    const params = {
      api_key: TMDB_API_KEY,
      language: 'en-US',
      sort_by: 'vote_average.desc',
      'vote_count.gte': 100 // Only movies with at least 100 votes for better quality
    };

    // Add genre filter if provided
    if (genre) {
      const genreObj = genreCache?.find(g => 
        g.name.toLowerCase() === genre.toLowerCase()
      );
      if (genreObj) {
        params.with_genres = genreObj.id;
      }
    }

    // Add rating filter
    if (minRating) {
      params['vote_average.gte'] = minRating;
    }

    // Add year filter
    if (year) {
      params['primary_release_date.gte'] = `${year}-01-01`;
    }

    // Add duration filter using TMDB runtime parameters
    if (duration) {
      const durationRanges = {
        'short': { min: 0, max: 90 },      // Less than 90 minutes
        'medium': { min: 90, max: 120 },   // 90-120 minutes
        'long': { min: 120, max: 999 }     // More than 120 minutes
      };
      
      if (durationRanges[duration]) {
        params['with_runtime.gte'] = durationRanges[duration].min;
        params['with_runtime.lte'] = durationRanges[duration].max;
      }
    }

    const response = await axios.get(`${TMDB_BASE_URL}/discover/movie`, {
      params: params
    });

    // Fetch full details for runtime
    const moviesWithDetails = await Promise.all(
      response.data.results.slice(0, 20).map(async (movie) => {
        const details = await fetchMovieDetails(movie.id);
        if (details) {
          movie.runtime = details.runtime;
        }
        return movie;
      })
    );

    let movies = await Promise.all(
      moviesWithDetails.map(movie => convertTMDBMovie(movie))
    );

    // Additional client-side filtering for exact matches
    if (genre) {
      movies = movies.filter(m => 
        m.genre.toLowerCase() === genre.toLowerCase()
      );
    }

    if (minRating) {
      movies = movies.filter(m => m.rating >= minRating);
    }

    if (year) {
      movies = movies.filter(m => m.year >= year);
    }

    // Filter by duration if provided
    if (duration) {
      const durationRanges = {
        'short': { min: 0, max: 90 },
        'medium': { min: 90, max: 120 },
        'long': { min: 120, max: 999 }
      };
      
      if (durationRanges[duration]) {
        movies = movies.filter(m => {
          if (!m.duration) return false;
          return m.duration >= durationRanges[duration].min && 
                 m.duration <= durationRanges[duration].max;
        });
      }
    }

    // Sort by rating (highest first)
    movies.sort((a, b) => b.rating - a.rating);

    // Limit to 6 suggestions
    movies = movies.slice(0, 6);

    res.json(movies);
  } catch (error) {
    console.error('Error fetching suggestions:', error.message);
    res.status(500).json({ message: 'Error fetching suggestions', error: error.message });
  }
});

// Get random movie suggestions
app.get('/api/random', async (req, res) => {
  try {
    // Get a random page (TMDB has many pages of popular movies)
    const randomPage = Math.floor(Math.random() * 10) + 1;
    
    const response = await axios.get(`${TMDB_BASE_URL}/movie/popular`, {
      params: {
        api_key: TMDB_API_KEY,
        page: randomPage,
        language: 'en-US'
      }
    });

    // Shuffle and take 6 random movies
    const shuffled = response.data.results.sort(() => 0.5 - Math.random());
    const randomMovies = shuffled.slice(0, 6);

    // Fetch full details for runtime
    const moviesWithDetails = await Promise.all(
      randomMovies.map(async (movie) => {
        const details = await fetchMovieDetails(movie.id);
        if (details) {
          movie.runtime = details.runtime;
        }
        return movie;
      })
    );

    const movies = await Promise.all(
      moviesWithDetails.map(movie => convertTMDBMovie(movie))
    );

    res.json(movies);
  } catch (error) {
    console.error('Error fetching random movies:', error.message);
    res.status(500).json({ message: 'Error fetching random movies', error: error.message });
  }
});

// Get all unique genres
app.get('/api/genres', async (req, res) => {
  try {
    // Refresh genre cache if needed
    if (!genreCache) {
      await initializeGenres();
    }

    if (!genreCache) {
      return res.status(500).json({ message: 'Unable to fetch genres' });
    }

    const genres = genreCache.map(genre => genre.name);
    res.json(genres);
  } catch (error) {
    console.error('Error fetching genres:', error.message);
    res.status(500).json({ message: 'Error fetching genres', error: error.message });
  }
});

app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});

