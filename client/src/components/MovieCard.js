import React from 'react';
import './MovieCard.css';

const MovieCard = ({ movie }) => {
  const getRatingColor = (rating) => {
    if (rating >= 8.5) return '#4CAF50';
    if (rating >= 7.0) return '#FF9800';
    return '#F44336';
  };

  return (
    <div className="movie-card">
      <div className="movie-poster">
        <img src={movie.poster} alt={movie.title} />
        <div className="movie-overlay">
          <div className="movie-rating" style={{ backgroundColor: getRatingColor(movie.rating) }}>
            ⭐ {movie.rating}
          </div>
        </div>
      </div>
      
      <div className="movie-info">
        <h3 className="movie-title">{movie.title}</h3>
        <div className="movie-meta">
          <span className="movie-year">{movie.year}</span>
          <span className="movie-genre">{movie.genre}</span>
          {movie.duration && (
            <span className="movie-duration">⏱ {movie.duration} min</span>
          )}
        </div>
        <p className="movie-description">{movie.description}</p>
        <div className="movie-director">
          <span>Director:</span> {movie.director}
        </div>
      </div>
    </div>
  );
};

export default MovieCard;

