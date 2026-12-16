<p align="center"><img src="assets/logo/neuroplato-logo.svg" alt="NeuroPlato" width="420"></p>

<p align="center"><b>A foundation model of visual brain activity across modalities and species</b></p>

<p align="center"><a href="paper/NeuroPlato_arXiv_v1.pdf">Paper (PDF)</a> · <a href="https://github.com/NeuroPlato/NeuroPlato">Code</a></p>

This repository holds the project page. Plain HTML, CSS and JavaScript, no build step.

## Preview

```bash
python3 -m http.server 8137 --bind 127.0.0.1
```

Then open <http://127.0.0.1:8137/>.

## Layout

| Path | Content |
| --- | --- |
| `index.html`, `style.css`, `page.js` | the page |
| `paper/` | the paper as submitted to arXiv (version 1) |
| `assets/fig/` | figures |
| `assets/demo/` | data and pictures of the interactive parts |
| `assets/video/` | mouse video reconstruction, fallback video of the encoding view |
| `assets/logo/`, `assets/fonts/` | logo, Outfit font |

## Sources and licences

- **Pictures of concepts:** THINGSplus (CC0). They show the same concepts as the stimuli, not the stimuli.
- **Mouse stimuli:** Du et al. 2025 (CC BY 4.0) and Sensorium 2023 (Turishcheva et al. 2023).
- **fMRI example and its cortical surface:** Natural Scenes Dataset (Allen et al. 2022), under its terms of use. The scene is not shown.
- **Cortical areas:** HCP-MMP1.0 (Glasser et al. 2016) on fsaverage.
- **Font:** Outfit, SIL Open Font License 1.1 (`assets/fonts/Outfit-OFL.txt`).
