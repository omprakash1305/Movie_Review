from datetime import datetime
from bson import ObjectId

class User:
    def __init__(self, email, username, password):
        self.email = email
        self.username = username
        self.password = password
        self.created_at = datetime.utcnow()
        self.following = []
        self.followers = []
    
    def to_dict(self):
        return {
            'email': self.email,
            'username': self.username,
            'password': self.password,
            'created_at': self.created_at,
            'following': self.following,
            'followers': self.followers
        }

class Review:
    def __init__(self, user_id, movie_id, rating, review_text=''):
        self.user_id = ObjectId(user_id)
        self.movie_id = movie_id
        self.rating = rating
        self.review_text = review_text
        self.created_at = datetime.utcnow()
        self.updated_at = datetime.utcnow()
    
    def to_dict(self):
        return {
            'user_id': self.user_id,
            'movie_id': self.movie_id,
            'rating': self.rating,
            'review_text': self.review_text,
            'created_at': self.created_at,
            'updated_at': self.updated_at
        }