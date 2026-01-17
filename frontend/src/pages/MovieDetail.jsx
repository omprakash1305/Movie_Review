import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import ReviewCard from '../components/ReviewCard';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import './MovieDetail.css';

const MovieDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  
  const [movie, setMovie] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  
  const [rating, setRating] = useState(0);
  const [reviewText, setReviewText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [userReview, setUserReview] = useState(null);

  useEffect(() => {
    fetchMovieDetails();
  }, [id]);

  const fetchMovieDetails = async () => {
    try {
      setLoading(true);
      const response = await api.get(`/movies/${id}`);
      
      // Enhance poster and backdrop paths with full TMDB URLs
      const movieData = response.data;
      if (movieData.poster_path && !movieData.poster_path.startsWith('http')) {
        movieData.poster_path = `https://image.tmdb.org/t/p/w500${movieData.poster_path}`;
      }
      if (movieData.backdrop_path && !movieData.backdrop_path.startsWith('http')) {
        movieData.backdrop_path = `https://image.tmdb.org/t/p/w1280${movieData.backdrop_path}`;
      }
      
      setMovie(movieData);
      
      // Check if user has already reviewed this movie
      if (user && movieData.local_reviews) {
        const userReview = movieData.local_reviews.find(
          review => review.user.id === user.id
        );
        if (userReview) {
          setUserReview(userReview);
          setRating(userReview.rating);
          setReviewText(userReview.review_text);
        }
      }
      
    } catch (error) {
      console.error('Error fetching movie:', error);
      console.error('Response status:', error.response?.status);
      console.error('Response data:', error.response?.data);
      if (error.response?.status === 503) {
        if (error.response.data?.error_type === 'connection_error') {
          setError('Unable to connect to movie database. This may be due to network restrictions or firewall settings. Please check your internet connection and try again.');
        } else if (error.response.data?.error_type === 'ssl_error') {
          setError('SSL connection error. There may be an issue with secure connections to the movie database.');
        } else {
          setError('Service temporarily unavailable. The movie database is currently unreachable.');
        }
      } else if (error.response?.status === 504) {
        setError('Request timed out. The movie database is taking too long to respond. Please try again.');
      } else if (error.response?.status === 500) {
        setError('Server error occurred while fetching movie details. Please try again later.');
      } else {
        setError('Movie not found or unable to load movie details.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSubmitReview = async (e) => {
    e.preventDefault();
    
    if (!rating) {
      return alert('Please select a rating');
    }
    
    try {
      setSubmitting(true);
      
      if (userReview) {
        // Update existing review
        await api.put(`/reviews/${userReview.id}`, {
          rating,
          review_text: reviewText
        });
      } else {
        // Create new review
        await api.post('/reviews', {
          movie_id: parseInt(id),
          rating,
          review_text: reviewText
        });
      }
      
      // Refresh movie data
      fetchMovieDetails();
      
      // Reset form for new review
      if (!userReview) {
        setRating(0);
        setReviewText('');
      }
      
      alert(userReview ? 'Review updated!' : 'Review submitted!');
      
    } catch (error) {
      console.error('Error submitting review:', error);
      alert('Failed to submit review');
    } finally {
      setSubmitting(false);
    }
  };

  const handleStarClick = (starValue) => {
    setRating(starValue);
  };

  if (loading) {
    return (
      <div className="loading-container">
        <div className="loading-spinner"></div>
        <p>Loading movie details...</p>
      </div>
    );
  }

  if (error || !movie) {
    return (
      <div className="error-container">
        <h2>Movie not found</h2>
        <button onClick={() => navigate('/')} className="back-button">
          Go back home
        </button>
      </div>
    );
  }

  return (
    <div className="movie-detail-page">
      {/* Movie Header */}
      <div 
        className="movie-backdrop"
        style={{
          backgroundImage: `linear-gradient(rgba(0, 0, 0, 0.7), rgba(0, 0, 0, 0.7)), url(${movie.backdrop_path || movie.poster_path})`
        }}
      >
        <div className="movie-header-content">
          <img 
            src={movie.poster_path} 
            alt={movie.title}
            className="movie-poster-large"
          />
          
          <div className="movie-header-info">
            <h1>{movie.title} <span className="release-year">({movie.release_date?.split('-')[0]})</span></h1>
            
            <div className="movie-meta">
              <span className="runtime">{movie.runtime || 'N/A'} min</span>
              <span className="genres">{movie.genres ? movie.genres.join(', ') : 'N/A'}</span>
              <span className="director">Directed by {movie.director || 'Unknown'}</span>
            </div>

            <div className="ratings">
              <div className="tmdb-rating">
                <span className="rating-label">TMDB Rating:</span>
                <span className="rating-value">
                  ⭐ {movie.vote_average ? movie.vote_average.toFixed(1) : 'N/A'}/10
                </span>
                <span className="rating-count">({movie.vote_count || 0} votes)</span>
              </div>
              
              {movie.local_review_count > 0 && (
                <div className="local-rating">
                  <span className="rating-label">Community Rating:</span>
                  <span className="rating-value">
                    ⭐ {movie.local_avg_rating.toFixed(1)}/5
                  </span>
                  <span className="rating-count">({movie.local_review_count} reviews)</span>
                </div>
              )}
            </div>

            <p className="movie-overview">{movie.overview}</p>
          </div>
        </div>
      </div>

      <div className="movie-content">
        {/* Review Form */}
        <div className="review-form-section">
          <h2>{userReview ? 'Update Your Review' : 'Write a Review'}</h2>
          
          <form onSubmit={handleSubmitReview} className="review-form">
            <div className="star-rating">
              <p>Your Rating:</p>
              <div className="stars-input">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    className={`star-button ${rating >= star ? 'active' : ''}`}
                    onClick={() => handleStarClick(star)}
                    disabled={submitting}
                  >
                    ★
                  </button>
                ))}
                <span className="selected-rating">
                  {rating > 0 ? `${rating}/5` : 'Select rating'}
                </span>
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="reviewText">Review (optional):</label>
              <textarea
                id="reviewText"
                value={reviewText}
                onChange={(e) => setReviewText(e.target.value)}
                placeholder="Share your thoughts about this movie..."
                rows={4}
                disabled={submitting}
              />
            </div>

            <button 
              type="submit" 
              className="submit-review-button"
              disabled={submitting || !rating}
            >
              {submitting ? 'Submitting...' : userReview ? 'Update Review' : 'Submit Review'}
            </button>
          </form>
        </div>

        {/* Community Reviews */}
        <div className="community-reviews">
          <h2>Community Reviews ({movie.local_reviews.length})</h2>
          
          {movie.local_reviews.length > 0 ? (
            <div className="reviews-list">
              {movie.local_reviews.map((review) => (
                <ReviewCard key={review.id} review={review} />
              ))}
            </div>
          ) : (
            <div className="no-reviews">
              <p>No reviews yet. Be the first to review this movie!</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default MovieDetail;