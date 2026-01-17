import { useEffect, useState } from 'react';
import ReviewCard from '../components/ReviewCard';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import './Feed.css';

const Feed = () => {
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const { user } = useAuth();

  useEffect(() => {
    fetchFeed();
  }, [page]);

  const fetchFeed = async () => {
    try {
      setLoading(true);
      const response = await api.get(`/feed?page=${page}&limit=10`);
      setReviews(response.data.reviews);
      setTotalPages(response.data.total_pages);
    } catch (error) {
      console.error('Error fetching feed:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading && reviews.length === 0) {
    return (
      <div className="loading-container">
        <div className="loading-spinner"></div>
        <p>Loading your feed...</p>
      </div>
    );
  }

  return (
    <div className="feed-page">
      <div className="feed-header">
        <h1>Your Feed</h1>
        <p className="feed-subtitle">
          Latest reviews from people you follow
        </p>
      </div>

      {reviews.length === 0 ? (
        <div className="empty-feed">
          <div className="empty-feed-icon">📰</div>
          <h3>Your feed is empty</h3>
          <p>Follow some users to see their movie reviews here!</p>
          <button 
            className="explore-button"
            onClick={() => window.location.href = '/'}
          >
            Explore Movies
          </button>
        </div>
      ) : (
        <>
          <div className="reviews-feed">
            {reviews.map((review) => (
              <ReviewCard key={review.id} review={review} />
            ))}
          </div>
          
          {totalPages > 1 && (
            <div className="pagination">
              <button 
                onClick={() => setPage(p => Math.max(1, p - 1))}
                disabled={page === 1}
                className="pagination-button"
              >
                ← Previous
              </button>
              
              <span className="page-info">
                Page {page} of {totalPages}
              </span>
              
              <button 
                onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                disabled={page === totalPages}
                className="pagination-button"
              >
                Next →
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default Feed;