# Ndange Construction Group

A scroll-driven website for a construction company. Scrolling lowers a container onto a truck, drives it past the company story, raises a fifteen-storey tower and walks through a flat while it is fitted out.

**Live site:** https://ramahanindange.github.io/ndange-construction-group/

The projects, figures and contact details are sample content. Replace them before using the site for business.

Plain HTML, CSS and JavaScript, with nothing to install or build. GitHub Pages serves the files as they are. A change shows on the live site within about ten minutes.

## Put in your own details

| To change | Edit |
| --- | --- |
| Phone, WhatsApp, email and address | `js/config.js`. Set `sample` to `false` and the call, WhatsApp and email buttons switch on |
| Headings, project text, figures and services | `index.html` |
| Colours, type and spacing | `css/site.css` |
| Pictures | `media/`. Keep the same file names and shapes |
| Listing in Google | Delete the `robots` line near the top of `index.html` |

## Look at it on your own computer

The page loads its 3D models and frames as separate files, so it needs a small local server. In this folder, run:

```
python -m http.server 8000
```

Then open http://localhost:8000

## Folders

| Folder | What it holds |
| --- | --- |
| `js/` | The scroll story: the crane and truck, the tower, the flat, the menu and the quote form |
| `media/` | Photographs, renders and the frames of the flight into the tower |
| `vendor/` | three.js and Lenis, the two libraries it uses |
| `fonts/` | Barlow Condensed for headings and buttons, Lato for text |
| `licences/` | Licence texts |

Sources of the pictures, models and code are in [CREDITS.md](CREDITS.md).
