from app import mongo, bcrypt
from datetime import datetime

# Create a test user
hashed_password = bcrypt.hashpw('test123'.encode('utf-8'), bcrypt.gensalt())
user = {
    'email': 'test@example.com',
    'username': 'testuser',
    'password': hashed_password,
    'created_at': datetime.utcnow(),
    'following': [],
    'followers': []
}

result = mongo.db.users.insert_one(user)
print('Test user created with ID:', str(result.inserted_id))
print('Username: testuser')
print('Password: test123')