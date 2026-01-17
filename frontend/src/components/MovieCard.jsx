import { Link } from 'react-router-dom';
import './MovieCard.css';

const MovieCard = ({ movie }) => {
  // Construct full image URL if poster_path exists and is a relative path
  let posterUrl = '/placeholder-movie.jpg';
  if (movie.poster_path) {
    if (movie.poster_path.startsWith('http')) {
      posterUrl = movie.poster_path; // Already a full URL
    } else {
      posterUrl = `https://image.tmdb.org/t/p/w500${movie.poster_path}`; // Construct full URL
    }
  }
  const rating = movie.vote_average ? (movie.vote_average / 2).toFixed(1) : 'N/A';
  
  return (
    <div className="movie-card">
      <Link to={`/movie/${movie.id}`}>
        <div className="movie-poster">
          <img src={posterUrl} alt={movie.title} />
          <div className="movie-rating">
            <span className="rating-star">⭐</span>
            <span className="rating-value">{rating}</span>
          </div>
        </div>
        <div className="movie-info">
          <h3 className="movie-title">{movie.title}</h3>
          <p className="movie-year">
            {movie.release_date ? movie.release_date.split('-')[0] : 'N/A'}
          </p>
          {movie.local_review_count > 0 && (
            <div className="local-reviews">
              <span className="review-count">
                👥 {movie.local_review_count} reviews
              </span>
              {movie.local_avg_rating > 0 && (
                <span className="local-rating">
                  ⭐ {movie.local_avg_rating.toFixed(1)}/5
                </span>
              )}
            </div>
          )}
        </div>
      </Link>
    </div>
  );
};

export default MovieCard;