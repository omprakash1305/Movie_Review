import requests

try:
    response = requests.get('https://api.themoviedb.org/3/movie/550?api_key=744c0d7d4a12f960d470711e23637a9f', timeout=10)
    print('TMDB Response:', response.status_code)
    print('Response preview:', response.text[:200])
except Exception as e:
    print('Error:', e)