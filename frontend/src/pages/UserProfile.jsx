import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import ReviewCard from '../components/ReviewCard';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import './UserProfile.css';

const UserProfile = () => {
  const { id } = useParams();
  const { user: currentUser } = useAuth();
  
  const [profileUser, setProfileUser] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isFollowing, setIsFollowing] = useState(false);
  const [followLoading, setFollowLoading] = useState(false);

  useEffect(() => {
    fetchUserProfile();
  }, [id]);

  const fetchUserProfile = async () => {
    try {
      setLoading(true);
      const response = await api.get(`/users/${id}`);
      setProfileUser(response.data);
      setReviews(response.data.reviews);
      
      // Check if current user is following this user
      if (currentUser) {
        const followingResponse = await api.get(`/users/${currentUser.id}`);
        setIsFollowing(followingResponse.data.following?.includes(id) || false);
      }
      
    } catch (error) {
      console.error('Error fetching user profile:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleFollowToggle = async () => {
    if (!currentUser) return;
    
    try {
      setFollowLoading(true);
      
      if (isFollowing) {
        await api.post(`/unfollow/${id}`);
      } else {
        await api.post(`/follow/${id}`);
      }
      
      setIsFollowing(!isFollowing);
      fetchUserProfile(); // Refresh to update counts
      
    } catch (error) {
      console.error('Error toggling follow:', error);
    } finally {
      setFollowLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="loading-container">
        <div className="loading-spinner"></div>
        <p>Loading profile...</p>
      </div>
    );
  }

  if (!profileUser) {
    return (
      <div className="error-container">
        <h2>User not found</h2>
      </div>
    );
  }

  const isOwnProfile = currentUser && currentUser.id === id;

  return (
    <div className="user-profile-page">
      {/* Profile Header */}
      <div className="profile-header">
        <div className="profile-avatar">
          <img 
            src={`https://ui-avatars.com/api/?name=${profileUser.username}&size=150&background=random&color=fff&bold=true`}
            alt={profileUser.username}
            className="avatar-image"
          />
        </div>
        
        <div className="profile-info">
          <h1 className="profile-username">{profileUser.username}</h1>
          <p className="profile-email">{profileUser.email}</p>
          <p className="profile-join-date">
            Member since {new Date(profileUser.created_at).toLocaleDateString()}
          </p>
          
          <div className="profile-stats">
            <div className="stat">
              <span className="stat-number">{profileUser.review_count}</span>
              <span className="stat-label">Reviews</span>
            </div>
            <div className="stat">
              <span className="stat-number">{profileUser.following_count}</span>
              <span className="stat-label">Following</span>
            </div>
            <div className="stat">
              <span className="stat-number">{profileUser.followers_count}</span>
              <span className="stat-label">Followers</span>
            </div>
          </div>
          
          {!isOwnProfile && currentUser && (
            <button 
              onClick={handleFollowToggle}
              disabled={followLoading}
              className={`follow-button ${isFollowing ? 'unfollow' : 'follow'}`}
            >
              {followLoading ? '...' : isFollowing ? 'Unfollow' : 'Follow'}
            </button>
          )}
        </div>
      </div>

      {/* Recent Reviews */}
      <div className="profile-reviews">
        <h2>Recent Reviews</h2>
        
        {reviews.length > 0 ? (
          <div className="reviews-list">
            {reviews.map((review) => (
              <ReviewCard key={review.id} review={review} />
            ))}
          </div>
        ) : (
          <div className="no-reviews">
            <p>{isOwnProfile ? 'You haven' : `${profileUser.username} hasn't`} written any reviews yet.</p>
          </div>
        )}
        
        {profileUser.review_count > reviews.length && (
          <div className="view-all-reviews">
            <button className="view-all-button">
              View All Reviews ({profileUser.review_count})
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default UserProfile;