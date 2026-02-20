const http = require('http');
const fs = require('fs');
const path = require('path');

class MyCinemaFramework {
    constructor() {
        this.routes = {};
    }

    addRoute(method, path, handler) {
        if (!this.routes[path]) this.routes[path] = {};
        this.routes[path][method] = handler;
    }

    get(path, handler) { this.addRoute('GET', path, handler); }
    post(path, handler) { this.addRoute('POST', path, handler); }
    put(path, handler) { this.addRoute('PUT', path, handler); }
    patch(path, handler) { this.addRoute('PATCH', path, handler); }
    delete(path, handler) { this.addRoute('DELETE', path, handler); }

    listen(port, callback) {
        const server = http.createServer((req, res) => {
            res.status = (code) => { res.statusCode = code; return res; };
            res.json = (data) => {
                res.setHeader('Content-Type', 'application/json');
                res.end(JSON.stringify(data, null, 2));
            };

            const parsedUrl = new URL(req.url, `http://${req.headers.host}`);
            const pathName = parsedUrl.pathname;
            req.query = Object.fromEntries(parsedUrl.searchParams);

            let handler = null;
            req.params = {};

            for (const route in this.routes) {
                const routeParts = route.split('/');
                const pathParts = pathName.split('/');

                if (routeParts.length === pathParts.length) {
                    const isMatch = routeParts.every((part, i) => {
                        if (part.startsWith(':')) {
                            req.params[part.slice(1)] = pathParts[i];
                            return true;
                        }
                        return part === pathParts[i];
                    });

                    if (isMatch && this.routes[route][req.method]) {
                        handler = this.routes[route][req.method];
                        break;
                    }
                }
            }

            if (handler) {
                if (['POST', 'PUT', 'PATCH'].includes(req.method)) {
                    let body = '';
                    req.on('data', chunk => body += chunk.toString());
                    req.on('end', () => {
                        try {
                            req.body = JSON.parse(body || '{}');
                            handler(req, res);
                        } catch (e) {
                            res.status(400).json({ error: "Invalid JSON body" });
                        }
                    });
                } else {
                    handler(req, res);
                }
            } else {
                res.status(404).json({ error: "Route not found" });
            }
        });

        server.listen(port, callback);
    }
}

const app = new MyCinemaFramework();

const readData = (file) => JSON.parse(fs.readFileSync(path.join(__dirname, file), 'utf-8'));
const writeData = (file, data) => fs.writeFileSync(path.join(__dirname, file), JSON.stringify(data, null, 2));

// --- МАРШРУТЫ ДЛЯ ФИЛЬМОВ ---

app.get('/movies', (req, res) => {
    const data = readData('movies.json');
    res.json(data.movies);
});

app.get('/movies/:id', (req, res) => {
    const data = readData('movies.json');
    const movie = data.movies.find(m => m.id === req.params.id);
    movie ? res.json(movie) : res.status(404).json({ error: "Movie not found" });
});

app.post('/movies', (req, res) => {
    const data = readData('movies.json');
    const newMovie = { id: Date.now().toString(), ...req.body };
    data.movies.push(newMovie);
    writeData('movies.json', data);
    res.status(201).json(newMovie);
});

app.put('/movies/:id', (req, res) => {
    const data = readData('movies.json');
    const index = data.movies.findIndex(m => m.id === req.params.id);
    if (index !== -1) {
        data.movies[index] = { id: req.params.id, ...req.body };
        writeData('movies.json', data);
        res.json(data.movies[index]);
    } else {
        res.status(404).json({ error: "Movie not found" });
    }
});

app.delete('/movies/:id', (req, res) => {
    const data = readData('movies.json');
    const initialLength = data.movies.length;
    data.movies = data.movies.filter(m => m.id !== req.params.id);
    if (data.movies.length !== initialLength) {
        writeData('movies.json', data);
        res.json({ message: "Deleted successfully" });
    } else {
        res.status(404).json({ error: "Movie not found" });
    }
});

// --- ЗАПУСК ---
const PORT = 3000;
// --- МАРШРУТЫ ДЛЯ ЗАЛОВ (HALLS) ---

// GET /halls — все залы [cite: 76, 84]
app.get('/halls', (req, res) => {
    const data = readData('halls.json');
    res.json(data.halls);
});

// GET /halls/:id — конкретный зал [cite: 85]
app.get('/halls/:id', (req, res) => {
    const data = readData('halls.json');
    const hall = data.halls.find(h => h.id === req.params.id);
    hall ? res.json(hall) : res.status(404).json({ error: "Hall not found" });
});

// POST /halls — новый зал [cite: 86, 87]
app.post('/halls', (req, res) => {
    const data = readData('halls.json');
    const newHall = { id: "H" + Date.now(), ...req.body };
    data.halls.push(newHall);
    writeData('halls.json', data);
    res.status(201).json(newHall);
});
// PATCH /movies/:id — частичное обновление 
app.patch('/movies/:id', (req, res) => {
    const data = readData('movies.json');
    const index = data.movies.findIndex(m => m.id === req.params.id);

    if (index !== -1) {
        // Обновляем только те поля, которые прислали в body
        data.movies[index] = { ...data.movies[index], ...req.body };
        
        // Пример неидемпотентности: добавляем метку о времени правки в массив [cite: 70, 82]
        if (!data.movies[index].history) data.movies[index].history = [];
        data.movies[index].history.push(`Updated at ${new Date().toISOString()}`);

        writeData('movies.json', data);
        res.json(data.movies[index]);
    } else {
        res.status(404).json({ error: "Movie not found" });
    }
});
app.listen(PORT, () => {
    console.log(`Сервер запущен на http://localhost:${PORT}`);
});