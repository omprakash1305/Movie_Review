import { Link } from 'react-router-dom';
import './ReviewCard.css';

const ReviewCard = ({ review }) => {
  const formatDate = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    });
  };

  const renderStars = (rating) => {
    const fullStars = Math.floor(rating);
    const hasHalfStar = rating % 1 >= 0.5;
    
    return (
      <div className="stars">
        {[...Array(5)].map((_, index) => (
          <span key={index} className={`star ${index < fullStars ? 'full' : index === fullStars && hasHalfStar ? 'half' : 'empty'}`}>
            ★
          </span>
        ))}
        <span className="rating-text">({rating}/5)</span>
      </div>
    );
  };

  return (
    <div className="review-card">
      <div className="review-header">
        <div className="reviewer-info">
          <Link to={`/profile/${review.user.id}`} className="reviewer-link">
            <img 
              src={`https://ui-avatars.com/api/?name=${review.user.username}&background=random`}
              alt={review.user.username}
              className="reviewer-avatar"
            />
            <span className="reviewer-name">{review.user.username}</span>
          </Link>
        </div>
        <div className="review-meta">
          {renderStars(review.rating)}
          <span className="review-date">{formatDate(review.created_at)}</span>
        </div>
      </div>
      
      {review.movie && (
        <div className="movie-info">
          <img 
            src={review.movie.poster_path || '/placeholder-movie.jpg'} 
            alt={review.movie.title}
            className="movie-poster-small"
          />
          <div className="movie-details">
            <Link to={`/movie/${review.movie_id}`} className="movie-title-link">
              <h4>{review.movie.title}</h4>
            </Link>
            {review.movie.release_year && (
              <p className="movie-year">{review.movie.release_year}</p>
            )}
          </div>
        </div>
      )}
      
      {review.review_text && (
        <div className="review-content">
          <p>{review.review_text}</p>
        </div>
      )}
    </div>
  );
};

export default ReviewCard;