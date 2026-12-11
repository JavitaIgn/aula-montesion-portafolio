# Aula virtual MonteSion · Portafolio

**Javiera Quezada** · +56 9 4570 9461

Proyecto real (2026): implementación del aula Moodle de un colegio online de 4° básico en Chile, hecha **con apoyo de IA (Claude)**. Yo definí lo que se necesitaba, dirigí el trabajo por etapas, revisé cada resultado en la plataforma real y aprobé cada cambio.

▶️ **Demo en vivo:** abre `index.html` (o el enlace de GitHub Pages de este repositorio). Ahí se pueden jugar los juegos y conversar con Robi.

🎬 **Video (47 s):** `video-portafolio.mp4`

![Zona de juegos](img-juegos_aula.jpg)

## Qué incluye el proyecto

| Área | Qué se hizo |
|---|---|
| Contenido | 3 asignaturas completas, 21 módulos y 168 clases (video, presentación, guía, controlito y solucionario); revisión de más de 650 preguntas |
| Diseño | Tema visual para niños, portada de bienvenida y portadas por asignatura |
| Motivación | 21 insignias con animación, barra de progreso de colores, mensaje al terminar cada clase y certificado automático |
| Ayuda | 56 páginas de pistas graduadas, diccionario de 76 palabras con enlace automático y foro de dudas |
| Robi | Asistente tipo chat en JavaScript, sin costo: ubica clases, explica unas 240 palabras, da pistas por ejercicio, muestra el avance del alumno y responde con cuidado ante situaciones de riesgo |
| Juegos | 7 tipos de juegos para cada módulo de las tres asignaturas: memorice, trivia contrarreloj, adivina la palabra, carrera, clasifica, ordena la secuencia y un juego especial por asignatura (mapa de América, recta numérica, capas de la Tierra), con estrellas, niveles y 12 logros |

## Decisión sobre IA generativa

Se evaluó dar a Robi un chat con IA generativa:

- **IA local en el navegador (WebLLM):** gratis y privada, pero en un computador con gráficos integrados no respondió en más de 2 minutos. Descartada.
- **API de Gemini o ChatGPT:** la versión gratis de Gemini prohíbe su uso en sitios para menores de 18 años, y ChatGPT tiene costo y exige protecciones adicionales para menores de 13. Descartada.
- **Elegida:** Robi basado en reglas y en el material del colegio, que tiene costo cero, responde al instante y no inventa información.

## Estructura

```
index.html          Portafolio (página principal, compatible con GitHub Pages)
demo-*.html         Juegos y Robi funcionando fuera de Moodle
codigo-juegos.*     Código del motor de juegos (JavaScript y CSS)
codigo-robi.*       Código del asistente Robi (JavaScript y CSS)
img-*.jpg           Capturas de la plataforma
```

## Tecnologías

Moodle 4.5 (cursos, finalización de actividades, insignias, plugins, filtros y servicios web) · HTML · CSS · JavaScript · SVG · Web Audio · agentes de IA que operan el navegador.

---
El contenido educativo pertenece al Colegio MonteSion. En las demos, los enlaces internos del aula están desactivados.
