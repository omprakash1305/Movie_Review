from flask import Flask, request, jsonify
from flask_pymongo import PyMongo
from flask_cors import CORS
from bson.objectid import ObjectId
from bson.json_util import dumps
import json
import requests
import os
from dotenv import load_dotenv
import bcrypt
import jwt
from datetime import datetime, timedelta
from functools import wraps

load_dotenv()

app = Flask(__name__)
CORS(app, supports_credentials=True, origins=['http://localhost:3000', 'http://localhost:5173'])

# Configuration
app.config['MONGO_URI'] = os.getenv('MONGO_URI', 'mongodb://localhost:27017/movie_social')
app.config['SECRET_KEY'] = os.getenv('SECRET_KEY', 'your-secret-key-here')
app.config['TMDB_API_KEY'] = os.getenv('TMDB_API_KEY', 'your-tmdb-api-key')

mongo = PyMongo(app)

# TMDB API Configuration
TMDB_BASE_URL = "https://api.themoviedb.org/3"
TMDB_IMAGE_BASE = "https://image.tmdb.org/t/p/w500"

# Authentication Decorator
def token_required(f):
    @wraps(f)
    def decorated(*args, **kwargs):
        token = None
        if 'Authorization' in request.headers:
            token = request.headers['Authorization'].split(" ")[1]
        
        if not token:
            return jsonify({'message': 'Token is missing!'}), 401
        
        try:
            data = jwt.decode(token, app.config['SECRET_KEY'], algorithms=["HS256"])
            current_user = mongo.db.users.find_one({"_id": ObjectId(data['user_id'])})
            if not current_user:
                return jsonify({'message': 'User not found!'}), 401
        except:
            return jsonify({'message': 'Token is invalid!'}), 401
        
        return f(current_user, *args, **kwargs)
    
    return decorated

# User Routes
@app.route('/api/register', methods=['POST'])
def register():
    data = request.json
    email = data.get('email')
    username = data.get('username')
    password = data.get('password')
    
    if mongo.db.users.find_one({'$or': [{'email': email}, {'username': username}]}):
        return jsonify({'message': 'User already exists!'}), 400
    
    hashed_password = bcrypt.hashpw(password.encode('utf-8'), bcrypt.gensalt())
    
    user = {
        'email': email,
        'username': username,
        'password': hashed_password,
        'created_at': datetime.utcnow(),
        'following': [],
        'followers': []
    }
    
    result = mongo.db.users.insert_one(user)
    
    token = jwt.encode({
        'user_id': str(result.inserted_id),
        'exp': datetime.utcnow() + timedelta(days=7)
    }, app.config['SECRET_KEY'])
    
    return jsonify({
        'token': token,
        'user': {
            'id': str(result.inserted_id),
            'username': username,
            'email': email
        }
    }), 201

@app.route('/api/login', methods=['POST'])
def login():
    data = request.json
    username = data.get('username')
    password = data.get('password')
    
    user = mongo.db.users.find_one({'username': username})
    
    if not user or not bcrypt.checkpw(password.encode('utf-8'), user['password']):
        return jsonify({'message': 'Invalid credentials!'}), 401
    
    token = jwt.encode({
        'user_id': str(user['_id']),
        'exp': datetime.utcnow() + timedelta(days=7)
    }, app.config['SECRET_KEY'])
    
    return jsonify({
        'token': token,
        'user': {
            'id': str(user['_id']),
            'username': user['username'],
            'email': user['email']
        }
    }), 200

# Movie API Routes
@app.route('/api/movies/search', methods=['GET'])
def search_movies():
    query = request.args.get('q')
    page = request.args.get('page', 1)
    
    if not query:
        return jsonify({'results': [], 'total_pages': 0})
    
    url = f"{TMDB_BASE_URL}/search/movie"
    params = {
        'api_key': app.config['TMDB_API_KEY'],
        'query': query,
        'page': page,
        'language': 'en-US'
    }
    
    response = requests.get(url, params=params)
    data = response.json()
    
    movies = []
    for movie in data.get('results', []):
        movies.append({
            'id': movie['id'],
            'title': movie['title'],
            'overview': movie['overview'],
            'release_date': movie.get('release_date', ''),
            'poster_path': f"{TMDB_IMAGE_BASE}{movie['poster_path']}" if movie.get('poster_path') else None,
            'vote_average': movie.get('vote_average', 0),
            'vote_count': movie.get('vote_count', 0)
        })
    
    return jsonify({
        'results': movies,
        'page': data.get('page', 1),
        'total_pages': data.get('total_pages', 0),
        'total_results': data.get('total_results', 0)
    })

@app.route('/api/movies/<int:movie_id>', methods=['GET'])
def get_movie_details(movie_id):
    try:
        # Fetch local reviews from database
        local_reviews = list(mongo.db.reviews.find({'movie_id': movie_id}))
        local_review_count = len(local_reviews)
        local_avg_rating = 0
        
        if local_review_count > 0:
            avg_result = list(mongo.db.reviews.aggregate([
                {'$match': {'movie_id': movie_id}},
                {'$group': {'_id': None, 'avg_rating': {'$avg': '$rating'}}}
            ]))
            if avg_result:
                local_avg_rating = round(avg_result[0]['avg_rating'], 1)
        
        # Serialize reviews with user info
        enriched_reviews = []
        for review in local_reviews:
            user = mongo.db.users.find_one({'_id': review['user_id']})
            if user:
                enriched_reviews.append({
                    'id': str(review['_id']),
                    'user': {
                        'id': str(user['_id']),
                        'username': user['username']
                    },
                    'rating': review['rating'],
                    'review_text': review.get('review_text', ''),
                    'created_at': review['created_at']
                })
        
        # Try to fetch from TMDB, but don't fail if API key is missing
        movie_data = {
            'local_reviews': enriched_reviews,
            'local_avg_rating': local_avg_rating,
            'local_review_count': local_review_count
        }
        
        try:
            tmdb_url = f"{TMDB_BASE_URL}/movie/{movie_id}"
            params = {
                'api_key': app.config['TMDB_API_KEY'],
                'append_to_response': 'credits'
            }
            
            response = requests.get(tmdb_url, params=params, timeout=5)
            response.raise_for_status()
            
            tmdb_data = response.json()
            
            # Extract director and cast from credits
            director = 'Unknown'
            cast = []
            if 'credits' in tmdb_data and 'crew' in tmdb_data['credits']:
                directors = [person for person in tmdb_data['credits']['crew'] if person.get('job') == 'Director']
                if directors:
                    director = directors[0].get('name', 'Unknown')
            
            if 'credits' in tmdb_data and 'cast' in tmdb_data['credits']:
                cast = [{'name': person.get('name'), 'character': person.get('character')} 
                       for person in tmdb_data['credits']['cast'][:10]]
            
            # Build full image URLs
            poster_path = f"{TMDB_IMAGE_BASE}{tmdb_data.get('poster_path')}" if tmdb_data.get('poster_path') else None
            backdrop_path = f"{TMDB_IMAGE_BASE}{tmdb_data.get('backdrop_path')}" if tmdb_data.get('backdrop_path') else None
            
            movie_data.update({
                'id': tmdb_data.get('id'),
                'title': tmdb_data.get('title'),
                'overview': tmdb_data.get('overview'),
                'release_date': tmdb_data.get('release_date'),
                'poster_path': poster_path,
                'backdrop_path': backdrop_path,
                'vote_average': tmdb_data.get('vote_average', 0),
                'vote_count': tmdb_data.get('vote_count', 0),
                'runtime': tmdb_data.get('runtime', 0),
                'genres': [genre['name'] for genre in tmdb_data.get('genres', [])],
                'director': director,
                'cast': cast
            })
        except Exception as e:
            # TMDB fetch failed, return what we have
            print(f"Warning: Could not fetch from TMDB for movie {movie_id}: {str(e)}")
            movie_data['id'] = movie_id
            movie_data['title'] = f'Movie {movie_id}'
            movie_data['poster_path'] = None
            movie_data['backdrop_path'] = None
        
        return jsonify(movie_data)
        
    except Exception as e:
        print(f"Error in get_movie_details: {str(e)}")
        return jsonify({
            'error': 'Failed to fetch movie details',
            'details': str(e)
        }), 500

# Review Routes
@app.route('/api/reviews', methods=['POST'])
@token_required
def create_review(current_user):
    data = request.json
    movie_id = data.get('movie_id')
    rating = data.get('rating')
    review_text = data.get('review_text', '')
    
    if not movie_id or not rating:
        return jsonify({'message': 'Movie ID and rating are required!'}), 400
    
    # Check if user already reviewed this movie
    existing_review = mongo.db.reviews.find_one({
        'user_id': ObjectId(current_user['_id']),
        'movie_id': movie_id
    })
    
    if existing_review:
        return jsonify({'message': 'You have already reviewed this movie!'}), 400
    
    review = {
        'user_id': ObjectId(current_user['_id']),
        'movie_id': movie_id,
        'rating': rating,
        'review_text': review_text,
        'created_at': datetime.utcnow(),
        'updated_at': datetime.utcnow()
    }
    
    result = mongo.db.reviews.insert_one(review)
    
    return jsonify({
        'message': 'Review created successfully!',
        'review_id': str(result.inserted_id)
    }), 201

@app.route('/api/reviews/<review_id>', methods=['PUT'])
@token_required
def update_review(current_user, review_id):
    data = request.json
    rating = data.get('rating')
    review_text = data.get('review_text', '')
    
    review = mongo.db.reviews.find_one({
        '_id': ObjectId(review_id),
        'user_id': ObjectId(current_user['_id'])
    })
    
    if not review:
        return jsonify({'message': 'Review not found!'}), 404
    
    mongo.db.reviews.update_one(
        {'_id': ObjectId(review_id)},
        {'$set': {
            'rating': rating,
            'review_text': review_text,
            'updated_at': datetime.utcnow()
        }}
    )
    
    return jsonify({'message': 'Review updated successfully!'}), 200

# Feed Generation Route (Intermediate Challenge Solution)
@app.route('/api/feed', methods=['GET'])
@token_required
def get_feed(current_user):
    page = int(request.args.get('page', 1))
    limit = int(request.args.get('limit', 20))
    skip = (page - 1) * limit
    
    # Get IDs of users being followed
    following_ids = [ObjectId(user_id) for user_id in current_user.get('following', [])]
    
    # Query reviews from followed users, sorted by date
    reviews_cursor = mongo.db.reviews.find(
        {'user_id': {'$in': following_ids}}
    ).sort('created_at', -1).skip(skip).limit(limit)
    
    reviews = []
    for review in reviews_cursor:
        user = mongo.db.users.find_one({'_id': review['user_id']})
        
        # Get movie details from TMDB
        movie_url = f"{TMDB_BASE_URL}/movie/{review['movie_id']}"
        movie_params = {'api_key': app.config['TMDB_API_KEY'], 'language': 'en-US'}
        movie_response = requests.get(movie_url, params=movie_params)
        movie_data = movie_response.json() if movie_response.status_code == 200 else {}
        
        reviews.append({
            'id': str(review['_id']),
            'movie_id': review['movie_id'],
            'rating': review['rating'],
            'review_text': review.get('review_text', ''),
            'created_at': review['created_at'].isoformat(),
            'user': {
                'id': str(user['_id']),
                'username': user['username']
            },
            'movie': {
                'title': movie_data.get('title', 'Unknown'),
                'poster_path': f"{TMDB_IMAGE_BASE}{movie_data.get('poster_path', '')}" if movie_data.get('poster_path') else None,
                'release_year': movie_data.get('release_date', '').split('-')[0] if movie_data.get('release_date') else ''
            } if movie_data else {}
        })
    
    # Get total count for pagination
    total_reviews = mongo.db.reviews.count_documents({'user_id': {'$in': following_ids}})
    
    return jsonify({
        'reviews': reviews,
        'page': page,
        'total_pages': (total_reviews + limit - 1) // limit,
        'total_reviews': total_reviews
    })

# Follow/Unfollow Routes
@app.route('/api/follow/<user_id>', methods=['POST'])
@token_required
def follow_user(current_user, user_id):
    if str(current_user['_id']) == user_id:
        return jsonify({'message': 'You cannot follow yourself!'}), 400
    
    target_user = mongo.db.users.find_one({'_id': ObjectId(user_id)})
    if not target_user:
        return jsonify({'message': 'User not found!'}), 404
    
    # Add to current user's following
    mongo.db.users.update_one(
        {'_id': ObjectId(current_user['_id'])},
        {'$addToSet': {'following': user_id}}
    )
    
    # Add to target user's followers
    mongo.db.users.update_one(
        {'_id': ObjectId(user_id)},
        {'$addToSet': {'followers': str(current_user['_id'])}}
    )
    
    return jsonify({'message': f'Now following {target_user["username"]}!'}), 200

@app.route('/api/unfollow/<user_id>', methods=['POST'])
@token_required
def unfollow_user(current_user, user_id):
    # Remove from current user's following
    mongo.db.users.update_one(
        {'_id': ObjectId(current_user['_id'])},
        {'$pull': {'following': user_id}}
    )
    
    # Remove from target user's followers
    mongo.db.users.update_one(
        {'_id': ObjectId(user_id)},
        {'$pull': {'followers': str(current_user['_id'])}}
    )
    
    return jsonify({'message': 'Unfollowed successfully!'}), 200

# User Profile Route
@app.route('/api/users/<user_id>', methods=['GET'])
def get_user_profile(user_id):
    user = mongo.db.users.find_one({'_id': ObjectId(user_id)})
    
    if not user:
        return jsonify({'message': 'User not found!'}), 404
    
    # Get user's reviews
    reviews_cursor = mongo.db.reviews.find({'user_id': ObjectId(user_id)}).sort('created_at', -1).limit(10)
    reviews = []
    for review in reviews_cursor:
        movie_url = f"{TMDB_BASE_URL}/movie/{review['movie_id']}"
        movie_params = {'api_key': app.config['TMDB_API_KEY']}
        movie_response = requests.get(movie_url, params=movie_params)
        movie_data = movie_response.json() if movie_response.status_code == 200 else {}
        
        reviews.append({
            'id': str(review['_id']),
            'movie_id': review['movie_id'],
            'rating': review['rating'],
            'review_text': review.get('review_text', ''),
            'created_at': review['created_at'].isoformat(),
            'movie': {
                'title': movie_data.get('title', 'Unknown'),
                'poster_path': f"{TMDB_IMAGE_BASE}{movie_data.get('poster_path', '')}" if movie_data.get('poster_path') else None
            } if movie_data else {}
        })
    
    user_data = {
        'id': str(user['_id']),
        'username': user['username'],
        'email': user['email'],
        'created_at': user['created_at'].isoformat(),
        'following_count': len(user.get('following', [])),
        'followers_count': len(user.get('followers', [])),
        'reviews': reviews,
        'review_count': mongo.db.reviews.count_documents({'user_id': ObjectId(user_id)})
    }
    
    return jsonify(user_data)

if __name__ == '__main__':
    debug_mode = os.getenv('FLASK_DEBUG', 'True').lower() == 'true'
    app.run(debug=debug_mode, port=5000)