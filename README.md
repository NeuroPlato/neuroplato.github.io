<div align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/logo/neuroplato-logo-dark.svg">
    <img alt="NeuroPlato" src="assets/logo/neuroplato-logo.svg" width="455">
  </picture>

  <h3>A foundation model of visual brain activity across modalities and species</h3>

  <p>
    <b>Dongyang Li</b><sup>1,3,4</sup> &nbsp;·&nbsp;
    <b>Fan Ye</b><sup>1,3,4</sup> &nbsp;·&nbsp;
    <b>Zimo Zhangren</b><sup>1,3,4</sup> &nbsp;·&nbsp;
    <b>Ying Zhou</b><sup>1,3,4</sup> &nbsp;·&nbsp;
    <b>Liyuan Wang</b><sup>2,3,&#42;</sup> &nbsp;·&nbsp;
    <b>Xiaoxuan Jia</b><sup>1,3,4,&#42;</sup>
  </p>
  <p>
    <sup>1</sup>Center for Life Sciences and Artificial Intelligence, School of Life Sciences, Tsinghua University<br>
    <sup>2</sup>Department of Psychological and Cognitive Sciences, Tsinghua University<br>
    <sup>3</sup>IDG/McGovern Institute for Brain Research, Tsinghua University<br>
    <sup>4</sup>Tsinghua-Peking Center for Life Sciences, Tsinghua University, Beijing, China<br>
    <sup>&#42;</sup>Corresponding authors
  </p>

  <p>
    <a href="https://neuroplato.github.io"><img alt="Project page" src="https://img.shields.io/badge/Project-Page-2a78d6?style=for-the-badge"></a>&nbsp;<a href="https://arxiv.org/abs/2612.24909"><img alt="arXiv 2612.24909" src="https://img.shields.io/badge/arXiv-2612.24909-b31b1b?style=for-the-badge"></a>&nbsp;<a href="https://github.com/NeuroPlato/NeuroPlato"><img alt="Code on GitHub" src="https://img.shields.io/badge/Code-GitHub-24292f?style=for-the-badge&logo=github"></a>&nbsp;<a href="https://huggingface.co/NeuroPlato/neuroplato-base"><img alt="Weights on Hugging Face" src="https://img.shields.io/badge/%F0%9F%A4%97_Weights-neuroplato--base-ffcc4d?style=for-the-badge"></a>&nbsp;<a href="https://huggingface.co/spaces/NeuroPlato/NeuroPlato"><img alt="Demo on Hugging Face" src="https://img.shields.io/badge/%F0%9F%A4%97_Demo-Live-ffcc4d?style=for-the-badge"></a>
  </p>
</div>

This repository holds the source of the NeuroPlato project page, **<https://neuroplato.github.io>**.

NeuroPlato maps between images and brain recordings of humans, macaques and mice (EEG, MEG, fMRI, multi-unit activity, LFP, spikes and calcium imaging) through one shared representation space. The page summarizes the results and lets you explore decoding, encoding, conversion between recordings and the mouse results in the browser.

| | |
|:--|:--|
| 🌐 Project page | <https://neuroplato.github.io> |
| 📄 Paper | [arXiv:2612.24909](https://arxiv.org/abs/2612.24909) · [PDF](https://arxiv.org/pdf/2612.24909) |
| 🧰 Code | [NeuroPlato/NeuroPlato](https://github.com/NeuroPlato/NeuroPlato) (inference package, command line, examples) |
| 🤗 Weights | [NeuroPlato/neuroplato-base](https://huggingface.co/NeuroPlato/neuroplato-base) (sizes XL, L, M and S, first release as revision `v1`, MITNC-1.0) |
| 🎮 Demo | [Hugging Face Space](https://huggingface.co/spaces/NeuroPlato/NeuroPlato) |

## Repository contents

The page is plain HTML, CSS and JavaScript with no build step.

| Path | Content |
|:--|:--|
| `index.html`, `style.css`, `page.js` | the page |
| `paper/` | the paper as submitted to arXiv (version 1) |
| `assets/fig/` | figures of the page |
| `assets/demo/` | data and pictures of the interactive sections |
| `assets/video/` | mouse video reconstruction |
| `assets/logo/`, `assets/fonts/` | logo, Outfit font |

## Citation

```bibtex
@article{neuroplato,
  title   = {A foundation model of visual brain activity across modalities and species},
  author  = {Li, Dongyang and Ye, Fan and Zhangren, Zimo and Zhou, Ying and Wang, Liyuan and Jia, Xiaoxuan},
  journal = {arXiv preprint arXiv:2612.24909},
  year    = {2026},
  url     = {https://arxiv.org/abs/2612.24909}
}
```

## Acknowledgements

This work was supported by the Beijing Major Science and Technology Project (No. Z261100001226068, No. Z251100008125058), the NSFC Project (No. T2622023), the Beijing Nova Program (No. 202604841279), and Tsinghua University Dushi Program.

We thank the participants and the teams behind the datasets we build on, including THINGS, THINGSplus, THINGS-EEG2, THINGS-data, TVSD, the Natural Scenes Dataset, LAION-fMRI, Sensorium 2022 and 2023, Du et al. 2025 and the Allen Brain Observatory ([full list](https://github.com/NeuroPlato/NeuroPlato/blob/main/docs/DATA.md)).

Material shown on the page:

- **Pictures of concepts:** [THINGSplus](https://osf.io/jum2f/) (CC0). They show the same concepts as the stimuli, not the stimuli.
- **Mouse stimuli:** Du et al. 2025 (CC BY 4.0) and Sensorium 2023 (Turishcheva et al. 2023).
- **Mouse calcium example of the first screen and the 3-D view:** Du et al. 2025 (CC BY 4.0), one mouse, one natural texture.
- **Mouse spike example of the 3-D view:** Allen Brain Observatory Visual Coding Neuropixels. The natural scene is not shown; the picture beside it is a THINGSplus (CC0) example of its main object (bear).
- **fMRI example and its cortical surface:** Natural Scenes Dataset (Allen et al. 2022), under its terms of use. The scenes are not shown; the picture beside each is a licence-free THINGSplus (CC0) example of its labelled object (flying disc, kite, pizza, train).
- **LAION-fMRI example and its cortical surface:** participant 3 of LAION-fMRI (public release, CC0 part), with the participant's own FreeSurfer surfaces and region labels. The pictures are the THINGSplus (CC0) test images that were shown; no LAION images are shown.
- **Cortical areas:** HCP-MMP1.0 (Glasser et al. 2016) on fsaverage.
- **Font:** [Outfit](https://github.com/Outfitio/Outfit-Fonts), SIL Open Font License 1.1 ([`assets/fonts/Outfit-OFL.txt`](assets/fonts/Outfit-OFL.txt)).

## License

The code of the page (HTML, CSS, JavaScript) is released under the [MIT + NO CLAUDE License (MITNC-1.0)](LICENSE). The paper, figures, videos and logo are © 2026 The NeuroPlato authors; please cite the paper when you reuse them. Third-party material listed above keeps its own terms.

<p align="center">
  <a href="https://jiaxx.github.io/">Neural Coding Lab</a> (Xiaoxuan Jia) · <a href="https://github.com/THU-NeuroML">THU-NeuroML</a> (Liyuan Wang) · Tsinghua University
</p>
