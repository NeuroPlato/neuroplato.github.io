# NeuroPlato project page

Static project page of NeuroPlato, a foundation model of visual brain activity across neural modalities and species.
Plain HTML and CSS, no build step.

**Status: draft.** Authors, links and some content are placeholders (dashed yellow boxes on the page).

## Preview

```bash
python3 -m http.server 8137 --bind 127.0.0.1
```

Open <http://127.0.0.1:8137/> on this computer. Keep this unpublished draft local. The page also opens without a server by double-clicking `index.html` (the data files are scripts, `assets/demo/*.js`).

## Layout

| Path | Content |
| --- | --- |
| `index.html` | the page |
| `style.css` | styles (light page) |
| `page.js` | the interactive parts: 3-D view of the first screen, wall of reconstructions, decoding explorer, encoding comparisons, result tabs, figure zoom. No library |
| `assets/demo/` | data of the interactive parts: `stage.js` (positions and measured responses of the 3-D view), `explorer.js`, `pic/` (licence-free pictures of the concepts), `recon/` (reconstructions, model outputs) |
| `assets/fig/` | figures shown on the page |
| `assets/fonts/` | Outfit (latin subset, woff2), SIL Open Font License 1.1 (`Outfit-OFL.txt`), from Google Fonts: wordmark, headings, names and buttons. The logo in `index.html` and `assets/logo/neuroplato-logo.svg` is the mark "three walls, one form" (`neuroplato-mark-corner*.svg/png`: an inner corner seen from inside, on each wall a different outline of one hidden form) beside "NeuroPlato" in Outfit Bold as outlines (made by `_build/make_wordmark.py`, not in the repository) |
| `assets/fig/lab_preview.jpg` | screenshot of NeuroPlato Lab (the interactive demo, kept in its own Hugging Face Space), made by the code-release session; THINGSplus concept pictures only. The Demo buttons link to the Space NeuroPlato/NeuroPlato-EEG (private for now; planned public name NeuroPlato-Lab: change both links in index.html if it is renamed) |
| `assets/demo/encoding/` | Interactive examples from six datasets. The NSD and THINGS-fMRI maps use the opening view’s renderer. EEG, MEG, MUA and LFP each have paired response sequences and traces. |
| `assets/video/` | `encoding.mp4` and its poster provide a fallback if the interactive comparison cannot load. |
| `assets/demo/cortex.js` | cortex view of the first screen: template cortex mesh (flat map of fsaverage as flattened in pycortex's fsaverage subject, both hemispheres, the occipital pole at the midline, drawn as a square lattice of 1.25 mm over all 163,842 vertices a hemisphere, as the fMRI map; two greys from the unsmoothed curvature, white outlines around ten visual regions; the surface colours come with the mesh), borders and names of HCP-MMP1.0 atlas areas (Glasser et al. 2016), source estimates of the EEG and MEG example responses over time (MNE-Python, dSPM, template anatomy; sources whose course does not repeat between halves of the presentations, split-half reliability below 10 %, are left grey) and an fMRI response to one natural scene on the participant's own flattened cortex with the regions measured in that participant (Natural Scenes Dataset, Allen et al. 2022, one participant: flat map, curvature, voxel-to-surface positions and region labels of the data set; the response is made from the data set's whole-brain single-trial betas, z-scored within the scan session, three presentations averaged, voxels with a noise ceiling of 10 % or more; NSD terms of use apply, also to this anatomy; the encoding comparison shows the same scene). Made for this page; not an analysis of the paper |
| `assets/demo/mouse/` | Image reconstruction on Du et al. (2025, stimuli CC BY 4.0). The columns show the seen image, NeuroPlato and ridge regression. |
| `assets/video/mouse_rec.mp4`, `mouse_rec_narrow.mp4` | Six Sensorium 2023 test clips of one mouse, reconstructed by NeuroPlato and by our seven-model rerun of Bauer et al. (2025), in sync for 8 seconds at 10 fps (wide: three clips a row; narrow: two). Same grey scale, full frame. Made by `_build/make_mouse.py --video-only --no-seen`. The seen videos are NOT on the page. `mouse_bauer*.mp4` (with the seen video) stay in the folder but are not used: **confirm the licence of the Sensorium 2023 videos before showing them.** |
| `assets/logo/` | wordmark (`neuroplato-wordmark.svg`, `-dark.svg`), icon (`neuroplato-mark.svg`) and the script that draws them |
| `.nojekyll` | serve the files as they are on GitHub Pages |

## Editing

After a change of `style.css`, `page.js` or a data file in `assets/demo/`, run `python3 _build/stamp.py`: it writes one version into the two addresses in `index.html` (`style.css?v=…`, `page.js?v=…`; `page.js` passes it on to the data files), so that a browser does not show the new page with an old style sheet.

- The video, the 3-D view and the explorer run only while they are on screen (`page.js`); readers who ask for reduced motion get still pictures with controls.
- The 3-D view cycles through the six recording types until a tab is chosen; dragging rotates it, the bar sets the time.
- The encoding view opens on NSD. Drag the divider, select the prediction or measurement, or choose Pair. Shared coverage restricts the measurement to the prediction mask. The reported correlation always uses the shared voxels and is independent of the display mode.
- The NSD recording uses the exact lattice and response values in `cortex.js` for participant 1, scene 51988. NeuroPlato predictions cover the available benchmark voxels. Both use a 1.25 mm lattice, a noise ceiling of at least 10%, projected coverage above 0.5 and the same colour limits. The THINGS-fMRI examples apply those criteria on that participant’s own surface. Each pair uses one colour scale based on the measured response.
- The THINGSplus CC0 photographs illustrate the concepts shown to participants. The NSD scene (a COCO photograph) is not shown: a dashed box stands in its place; `assets/demo/encoding/nsd51988.jpg` stays in the folder but is not loaded. **Confirm the dataset terms before publication.**

- Placeholders carry the classes `tbf`, `tbf-box` and `btn todo` in `index.html`; search for them to find what is still to be filled.
- The wordmark is drawn by `assets/logo/make_logo.py` (no font file needed). `python3 assets/logo/make_logo.py apply` rewrites the SVG files and the two inline copies in `index.html` (the version for light backgrounds; `-dark.svg` is kept for dark slides).
- The page asks search engines not to index it (`<meta name="robots" ...>` in `index.html`); remove that line when the page goes public.
