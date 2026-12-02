# Global Problems

A public notebook by Fabricio: one question at a time, one entry a week, closed with a synthesis.

## Cómo publicar (lo único que tienes que hacer)

Todo se hace desde **app.pagescms.org** (entras con tu cuenta de GitHub).

1. **Abrir una pregunta**: *Questions* → *Open a new question*. Escribe la pregunta, por qué te importa, si es global o local, sus áreas y el idioma. Guarda.
2. **Escribir una entrada** (una por semana): *Entries* → *New entry*. Título, elige la pregunta, escribe el texto y guarda.
3. **Cerrar una pregunta**: en su última entrada activa *This entry closes the question (synthesis)*.
4. **Nota suelta** (sin pregunta): *Notes* → *New note*.

Al guardar, la web se actualiza sola en uno o dos minutos. La fecha, la semana, la trayectoria, el estado de la pregunta, la portada, el índice y el feed RSS se calculan solos.

Si quieres guardar algo sin publicarlo todavía, activa *Draft*.

## Editar textos fijos

- *About page*: el texto de la página About.
- *Site settings*: nombre, frase, intro de la portada, autor y email de contacto.

## Para desarrolladores

```
npm install
npm run dev      # http://localhost:4321 (los borradores se ven solo aquí)
npm run build    # genera la web en dist/
```

Hecha con Astro. El contenido vive en `src/content/` como archivos Markdown. El formulario de publicación se define en `.pages.yml`.
