import { useEffect, useState } from 'react';
import MovieCard from '../components/MovieCard';
import ReviewCard from '../components/ReviewCard';
import api from '../services/api';
import './Home.css';

const Home = () => {
  const [trendingMovies, setTrendingMovies] = useState([]);
  const [recentReviews, setRecentReviews] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchHomeData();
  }, []);

  const fetchHomeData = async () => {
    try {
      setLoading(true);
      
      // Fetch trending movies from TMDB
      const tmdbResponse = await fetch(
        `https://api.themoviedb.org/3/trending/movie/week?api_key=${process.env.REACT_APP_TMDB_API_KEY}`
      );
      const tmdbData = await tmdbResponse.json();
      
      // Enhance with local review data
      const enhancedMovies = await Promise.all(
        tmdbData.results.slice(0, 10).map(async (movie) => {
          try {
            const response = await api.get(`/movies/${movie.id}`);
            // Merge TMDB data with backend response (backend has local reviews)
            return {
              ...movie,
              ...response.data,
              poster_path: response.data.poster_path || (movie.poster_path ? `https://image.tmdb.org/t/p/w500${movie.poster_path}` : null),
              backdrop_path: response.data.backdrop_path || (movie.backdrop_path ? `https://image.tmdb.org/t/p/w1280${movie.backdrop_path}` : null)
            };
          } catch (error) {
            // If API fails, return TMDB data with default local review values
            console.warn(`Failed to fetch details for movie ${movie.id}:`, error);
            return {
              ...movie,
              poster_path: movie.poster_path ? `https://image.tmdb.org/t/p/w500${movie.poster_path}` : null,
              backdrop_path: movie.backdrop_path ? `https://image.tmdb.org/t/p/w1280${movie.backdrop_path}` : null,
              local_review_count: 0,
              local_avg_rating: 0,
              local_reviews: []
            };
          }
        })
      );
      
      setTrendingMovies(enhancedMovies);
      
      // Fetch recent reviews from the feed
      const reviewsResponse = await api.get('/feed?limit=5');
      setRecentReviews(reviewsResponse.data.reviews);
      
    } catch (error) {
      console.error('Error fetching home data:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="loading-container">
        <div className="loading-spinner"></div>
        <p>Loading movies...</p>
      </div>
    );
  }

  return (
    <div className="home-page">
      <section className="hero-section">
        <h1>Welcome to MovieSocial</h1>
        <p>Discover, rate, and review movies. Follow friends and see what they're watching.</p>
      </section>

      <section className="trending-section">
        <h2>🔥 Trending This Week</h2>
        <div className="movies-grid">
          {trendingMovies.map((movie) => (
            <MovieCard key={movie.id} movie={movie} />
          ))}
        </div>
      </section>

      <div className="home-layout">
        <section className="recent-reviews">
          <h2>📝 Recent Reviews</h2>
          {recentReviews.length > 0 ? (
            <div className="reviews-list">
              {recentReviews.map((review) => (
                <ReviewCard key={review.id} review={review} />
              ))}
            </div>
          ) : (
            <div className="empty-state">
              <p>No recent reviews. Follow some users to see their reviews!</p>
            </div>
          )}
        </section>

        <aside className="sidebar">
          <div className="sidebar-card">
            <h3>🎬 How it works</h3>
            <ul className="feature-list">
              <li>Search for movies using the search bar</li>
              <li>Rate and review movies you've watched</li>
              <li>Follow other reviewers to see their ratings</li>
              <li>Build your personalized movie feed</li>
            </ul>
          </div>
          
          <div className="sidebar-card">
            <h3>🏆 Top Reviewers</h3>
            <p className="coming-soon">Coming soon!</p>
          </div>
        </aside>
      </div>
    </div>
  );
};

export default Home;