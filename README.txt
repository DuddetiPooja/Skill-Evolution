RUN ORDER: 1) database  2) backend  3) frontend
1) database: cd database        -> docker compose up -d
2) backend:  cd backend         -> npm install, npm run seed, npm run dev   (runs on http://localhost:5000)
3) frontend: cd frontend        -> npx serve -l 5500   (or VS Code Live Server on port 5500)
Open http://localhost:5500/login.html
Login: student@skillevolution.com / Student@123
