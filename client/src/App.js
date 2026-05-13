import React, { useState, useEffect } from 'react';
import './App.css';
import MovieCard from './components/MovieCard';
import FilterPanel from './components/FilterPanel';
import Header from './components/Header';
import axios from 'axios';

function App() {
  const [movies, setMovies] = useState([]);
  const [filteredMovies, setFilteredMovies] = useState([]);
  const [genres, setGenres] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({
    genre: '',
    minRating: 0,
    year: '',
    duration: ''
  });

  useEffect(() => {
    fetchMovies();
    fetchGenres();
  }, []);

  useEffect(() => {
    applyFilters();
  }, [filters, movies]);

  const fetchMovies = async () => {
    try {
      const response = await axios.get('/api/movies');
      setMovies(response.data);
      setFilteredMovies(response.data);
      setLoading(false);
    } catch (error) {
      console.error('Error fetching movies:', error);
      setLoading(false);
    }
  };

  const fetchGenres = async () => {
    try {
      const response = await axios.get('/api/genres');
      setGenres(response.data);
    } catch (error) {
      console.error('Error fetching genres:', error);
    }
  };

  const applyFilters = async () => {
    try {
      const params = {};
      if (filters.genre) params.genre = filters.genre;
      if (filters.minRating > 0) params.minRating = filters.minRating;
      if (filters.year) params.year = filters.year;
      if (filters.duration) params.duration = filters.duration;

      if (Object.keys(params).length > 0) {
        const response = await axios.post('/api/suggestions', params);
        setFilteredMovies(response.data);
      } else {
        setFilteredMovies(movies);
      }
    } catch (error) {
      console.error('Error applying filters:', error);
    }
  };

  const handleFilterChange = (newFilters) => {
    setFilters(newFilters);
  };

  const getRandomSuggestions = async () => {
    try {
      const response = await axios.get('/api/random');
      setFilteredMovies(response.data);
    } catch (error) {
      console.error('Error fetching random movies:', error);
    }
  };

  const resetFilters = () => {
    setFilters({
      genre: '',
      minRating: 0,
      year: '',
      duration: ''
    });
    setFilteredMovies(movies);
  };

  return (
    <div className="App">
      <Header />
      <div className="container">
        <FilterPanel
          genres={genres}
          filters={filters}
          onFilterChange={handleFilterChange}
          onRandomClick={getRandomSuggestions}
          onResetClick={resetFilters}
        />
        
        {loading ? (
          <div className="loading">
            <div className="spinner"></div>
            <p>Loading amazing movies...</p>
          </div>
        ) : (
          <div className="movies-grid">
            {filteredMovies.length > 0 ? (
              filteredMovies.map(movie => (
                <MovieCard key={movie.id} movie={movie} />
              ))
            ) : (
              <div className="no-results">
                <h2>No movies found</h2>
                <p>Try adjusting your filters</p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default App;

