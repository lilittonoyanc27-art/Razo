# RAZ 7 — El mundo es tuyo

Juego 3D para aprender español (A1–A2) con traducción al armenio.
React + TypeScript + Vite + Three.js (React Three Fiber). Sin assets externos: modelos, texturas, música y efectos se generan por código. Voz: Web Speech API (es-ES).

## Ejecutar
```
npm install
npm run dev      # http://localhost:5173
npm run build    # carpeta dist/
```

## Publicar
- **Vercel**: importar el repositorio (usa `vercel.json`).
- **Netlify**: importar el repositorio (usa `netlify.toml`), publish dir `dist`.

## Modos
Mundo abierto (ciudad, coches, tráfico, peatones, día/noche, lluvia, mini-mapa, GPS),
Carreras (8 trazados + campeonato), Moto Extreme, Jet Ski, Fútbol (7 modos), El Gran Millón,
Super Parkour, Laser Arena, Duelo de campeones, La Ruleta, Sky Adventure, Escape Room,
Isla del tesoro, Misión secreta, Entrega contra reloj, Súper Torneo, Garaje, Mis logros,
Modo profesor (temas, nivel, preguntas propias, errores, nota 0–10, alumno contra profesor), Configuración.

Progreso guardado en `localStorage`. Banco de 250+ preguntas en `src/data/questions.ts`.
