# Third-party notices

The code in this repository is MIT-licensed, data we made is CC0, and files from other sources keep their own terms (see [LICENSE](LICENSE)). The work below keeps its own terms.

## Ideas

- **music-video-studio** by JR Morton (https://github.com/JR-Morton/music-video-studio, MIT). This repo was made
  after reading it, and takes these ideas from it: the repo's shape as a worked example a coding agent can follow
  end to end, a short rules file for agents, a demo that runs with no song of your own, and the habit of saying in
  the README what the example's media may and may not be reused for. No code is copied from it.

## Software installed by `tools/setup.sh` (not committed)

- **three.js** 0.170.0, MIT, Copyright 2010-2024 three.js authors. The engine imports it, and its post-processing
  passes (bloom, output, shader pass) from `three/examples/jsm`.
- **playwright-core** 1.56.0, Apache License 2.0, Microsoft. `engine/render.mjs` and `engine/tele.mjs` drive Chromium
  with it, inside the Playwright image (`mcr.microsoft.com/playwright`, pinned by digest).
- The tools image is built from `python:3.12-slim` (pinned by digest) with ffmpeg, git, numpy and PyYAML, each under
  its own license.

## Data

- **The star field** (`engine/assets/sky/`): 181,809 stars to magnitude 9 from the SAO Star Catalog (Smithsonian
  Astrophysical Observatory Staff 1966; J2000 positions and proper motions from USNO; ADC 1990), CDS catalog I/131A,
  with star names from the IAU Working Group on Star Names. Neither the catalog's ReadMe nor HEASARC's page states
  usage terms, and the 1966 publication's copyright status is not established. Film 1 uses its positions and
  magnitudes as facts, and credits the catalog on screen.

## Film 1's pictures (`engine/assets/algol/`)

Each picture's full record (what it shows, who made it, the page it came from, the license as that page states it,
the date it was read, and notes on orientation and how its public-domain status was judged) is in
`engine/assets/algol/credits.json`. In short:

| File | License as stated by its source | Credit |
|---|---|---|
| perseus_urania.jpg | Public domain | Sidney Hall, Urania's Mirror, 1825 · Library of Congress · restored by Adam Cuerden |
| perseus_hevelius.jpg | Public domain | Johannes Hevelius, Uranographia, 1690 |
| perseus_bayer.jpg | Public domain | Johann Bayer, Uranometria, 1603 · ETH-Bibliothek Zürich (e-rara) |
| pickering_bain.jpg | Public domain | Bain News Service · Library of Congress |
| vogel_1905.jpg | Not in copyright (Internet Archive) | Photo: Selle & Kuntze, Potsdam · from H. Macpherson, Astronomers of To-day, 1905 |
| harvard_obs_stereo.jpg | Public domain | Robert N. Dennis collection of stereoscopic views · The New York Public Library |
| harvard_obs_1899.jpg | Public domain | Harvard College Observatory, c. 1899 |
| potsdam_obs_1900.jpg | Public domain | Postcard, c. 1900 · Zeno.org |
| chara_dome.jpg | CC BY 4.0 | NOIRLab/NSF/AURA |
| chara_aerial_2000.jpg | Public domain | Gerard T. van Belle, 2000 |
| milkyway_eso0932a.jpg | CC BY 4.0 | ESO/S. Brunier |
| goodricke_1783_p474.jpg | Public domain (Biodiversity Heritage Library) | Philosophical Transactions of the Royal Society, vol. 73, 1783 · Biodiversity Heritage Library, contributed by the Natural History Museum Library, London |
| pickering_1880_table8_p22.jpg | Not in copyright (Internet Archive) | E. C. Pickering, Proceedings of the American Academy of Arts and Sciences 16, 1880 · Biodiversity Heritage Library, contributed by the MBLWHOI Library |
| stebbins_1910_fig3_p199.jpg | None stated (published 1910) | J. Stebbins, The Astrophysical Journal 32, 185 (1910) |
| goodricke_scouler.jpg | Public domain | James Scouler, about 1785 · Royal Astronomical Society |
| algol_chara_movie_sheet.jpg | **CC BY-SA 3.0** | Dr Fabien Baron, Dept. of Astronomy, University of Michigan |
| algol_chara_triple.jpg | **CC BY-SA 3.0** | Dr Fabien Baron, Dept. of Astronomy, University of Michigan |

The two CC BY-SA 3.0 images are shared under that license, not MIT: if you change them, share your changed versions
under CC BY-SA 3.0 too. Public-domain claims for scans of old flat works rest on the US rule that a faithful
reproduction of a public-domain flat work gets no new copyright; other countries may differ. Three files had embedded
editing metadata (XMP and IPTC) removed; their pixels are unchanged.

## Film 1's media

The film "Why Does That Star Wink?" (https://youtu.be/2HrWNP4aksM), its narration and its sound track are not in this
repo. Its script, shot list and timing are here so you can study and reproduce the picture; please don't re-upload
the film.
