# NeuroPlato project page

Static project page of NeuroPlato, a foundation model of visual brain activity across neural modalities and species.
Plain HTML and CSS, no build step.

**Status: draft.** Authors, links and some content are placeholders (dashed yellow boxes on the page).

## Preview

```bash
python3 -m http.server 8137
```

then open <http://localhost:8137/>. Opening `index.html` directly in a browser works as well.

## Layout

| Path | Content |
| --- | --- |
| `index.html` | the page |
| `style.css` | styles |
| `assets/fig/` | figures shown on the page |
| `assets/logo/` | wordmark (`neuroplato-wordmark.svg`, `-dark.svg`), icon (`neuroplato-mark.svg`) and the script that draws them |
| `.nojekyll` | serve the files as they are on GitHub Pages |

## Editing

- Placeholders carry the classes `tbf`, `tbf-box` and `btn todo` in `index.html`; search for them to find what is still to be filled.
- The wordmark is drawn by `assets/logo/make_logo.py` (no font file needed). `python3 assets/logo/make_logo.py apply` rewrites the SVG files and the two inline copies in `index.html`.
- The page asks search engines not to index it (`<meta name="robots" ...>` in `index.html`); remove that line when the page goes public.
