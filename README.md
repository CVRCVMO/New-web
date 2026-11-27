# CVRCVMO Creative Studio · Beyond visuals

Sitio de CVRCVMO Creative Studio (video, diseño y páginas web · Playa del Carmen). Proyecto independiente de la página anterior.

**En línea:** https://cvrcvmo.github.io/New-web/

## Qué hay aquí

| Ruta | Qué es |
|---|---|
| `index.html` | La página, en español (HTML) e inglés (atributos `data-en`) |
| `css/estilos.css` | Diseño: obsidiana `#111111`, marfil `#F0EEE9`, plata `#A6A6A6` |
| `js/escultura.js` | Familia escultórica en WebGL, sin librerías: monolito con la C grabada (identidad), fragmentos, diafragma, traza, arco ojival, fotogramas, portal, dintel, módulos y visión |
| `js/sonido.js` | Ambiente sonoro sintetizado en el navegador; solo suena si el visitante lo activa |
| `js/app.js` | Idioma, precios, WhatsApp, revelación de la portada, menú, exposición, scroll |
| `img/escultura/` | Imágenes de la escultura para navegadores sin WebGL |
| `terminos/` | Términos y garantía |
| `ejemplo-3d/` | Anuncio 3D interactivo (caso Hustlers Ambition) |

## Publicar

GitHub Pages desde la rama `main`, carpeta raíz. Todas las rutas son relativas. Si cambia la dirección del sitio, actualícela en `index.html` (canonical, hreflang, `og:url`, `og:image` y el bloque JSON-LD) y en `terminos/index.html` (`og:image`).

## Precios

Hasta el 30 de noviembre de 2026 se muestran los precios de lanzamiento (`data-launch`) con la tarifa nueva debajo; desde el 1 de diciembre a las 00:00 de Cancún, la página muestra sola las tarifas nuevas (`data-p`) y esconde la promoción.

## Accesibilidad y rendimiento

- Con "reducir movimiento" no hay animaciones de entrada, vuelos ni acercamientos; las esculturas aparecen compuestas y quietas.
- Sin WebGL se muestran imágenes de la escultura.
- En celulares la malla y la resolución son menores; si un equipo va lento, baja la resolución sola.
- Los videos se cargan al acercarse; solo se reproduce el que está al centro.
- El sonido nunca se reproduce automáticamente.
