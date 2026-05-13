import React from 'react';
import './FilterPanel.css';

const FilterPanel = ({ genres, filters, onFilterChange, onRandomClick, onResetClick }) => {
  const handleChange = (field, value) => {
    onFilterChange({
      ...filters,
      [field]: value
    });
  };

  return (
    <div className="filter-panel">
      <div className="filter-header">
        <h2>Find Your Perfect Movie</h2>
        <p>Filter by your preferences</p>
      </div>
      
      <div className="filters">
        <div className="filter-group">
          <label htmlFor="genre">Genre</label>
          <select
            id="genre"
            value={filters.genre}
            onChange={(e) => handleChange('genre', e.target.value)}
          >
            <option value="">All Genres</option>
            {genres.map(genre => (
              <option key={genre} value={genre}>{genre}</option>
            ))}
          </select>
        </div>

        <div className="filter-group">
          <label htmlFor="rating">Minimum Rating</label>
          <input
            type="range"
            id="rating"
            min="0"
            max="10"
            step="0.1"
            value={filters.minRating}
            onChange={(e) => handleChange('minRating', parseFloat(e.target.value))}
          />
          <span className="rating-value">{filters.minRating.toFixed(1)}</span>
        </div>

        <div className="filter-group">
          <label htmlFor="year">Year (From)</label>
          <input
            type="number"
            id="year"
            min="1900"
            max="2024"
            placeholder="Any year"
            value={filters.year}
            onChange={(e) => handleChange('year', e.target.value)}
          />
        </div>

        <div className="filter-group">
          <label htmlFor="duration">Duration</label>
          <select
            id="duration"
            value={filters.duration}
            onChange={(e) => handleChange('duration', e.target.value)}
          >
            <option value="">Any Duration</option>
            <option value="short">Short (&lt; 90 min)</option>
            <option value="medium">Medium (90-120 min)</option>
            <option value="long">Long (&gt; 120 min)</option>
          </select>
        </div>
      </div>

      <div className="filter-actions">
        <button className="btn btn-random" onClick={onRandomClick}>
           Random Suggestions
        </button>
        <button className="btn btn-reset" onClick={onResetClick}>
          Reset Filters
        </button>
      </div>
    </div>
  );
};

export default FilterPanel;

