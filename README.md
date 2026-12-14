# Portfolio Website for William Ma

Static HTML, CSS, and JavaScript. No build step or package installation is required.

## Local development

From the project folder, start the local server:

```powershell
python -m http.server 8000
```

Then open http://localhost:8000/ in your browser.

The homepage is `index.html` in the project root; other HTML pages live in `html/`.
Keep serving the project folder so the shared CSS, JavaScript, and assets remain
accessible. The site root `/` serves the homepage directly.

Use the local server rather than opening HTML files directly: the JavaScript entry
point uses native browser modules.

## Where to make changes

| Change                                                  | File                                                    |
| ------------------------------------------------------- | ------------------------------------------------------- |
| Home page content and project timeline                  | `index.html`                                            |
| Engineering project content                             | `html/project-*.html`                                   |
| Artwork, photography, and collection links              | `html/art.html`, `html/photo.html`, `html/gallery.html` |
| Resume page and PDF                                     | `html/resume.html`, `assets/William_Ma_Resume.pdf`      |
| Colors, type, spacing, and global defaults              | `css/base.css`                                          |
| Shared buttons                                         | `css/components.css`                                    |
| Site header, navigation, and page wrapper               | `css/layout.css`                                        |
| Home page layout                                        | `css/home.css`                                          |
| Section focus, navigation, wireframes, and grain         | `js/home.js`, `js/ocean.js`                              |
| Artwork and photography layout, motion, and viewer      | `css/gallery.css`, `js/gallery.js`, `js/atmosphere.js`  |
| Pedestrian bridge blueprint page and its motion         | `css/bridge.css`, `js/bridge.js`                        |
| Compact masthead menu (all pages)                       | `js/menu.js`                                            |
| Typed section titles (all pages)                        | `js/titles.js`, `css/titles.css`                        |
| Shared project layouts and image galleries              | `css/projects.css`                                      |
| Project page layout, guided drawing and chapters        | `css/tour.css`                                          |
| Swerve power and results diagrams                       | `css/swerve.css`                                        |
| Resume and image preview dialog styles                  | `css/resume.css`, `css/lightbox.css`                    |
| Clock and image previews                               | Corresponding files in `js/`                            |
| Guided drawing camera shots, per project                | `js/tours/*.js`                                         |
| Guided drawing behavior and WebGL renderer              | `js/tour.js`, `js/tour-renderer.js`                     |
| Robot viewer setup and loading                         | `js/robot-viewer-config.js`, `js/robot-model.js`        |

`styles.css` imports the stylesheets in cascade order. The site uses system fonts.

Browsers can keep serving an old stylesheet that `styles.css` imports, because
simple static servers send no caching headers. After changing the homepage's
styles, raise the `?v=` date on `styles.css` in `index.html` and on the
`css/home.css` import, so browsers fetch both again.
Responsive rules live with their component or page styles. Keep new styles in the
appropriate file and use named classes instead of inline styles.

`script.js` initializes shared behaviors. Each initializer returns immediately on
pages without that feature. Each project page loads its `js/tours/` script
separately; on the FTC, Swerve, Robot Tour, and Electric Vehicle pages the configuration script must run before the
external model-viewer module.

To add a project, copy the closest `html/project-*.html` layout into `html/`, update
its content and image descriptions, and add a link in the home page timeline.
Links between pages in `html/` use filenames such as `project-swerve.html`; links
back to the homepage use `../index.html`. These pages load shared resources with
paths such as `../styles.css`, `../script.js`, and `../assets/Engineering/...`.
The root homepage uses `html/` for page links and `styles.css`, `script.js`, and
`assets/Engineering/...` for shared resources.
Pages keep their
navigation in HTML; update each relevant header when adding a navigation item.

Contact links open an email client directly. There is no contact form or backend.

## Homepage motion

Each of the four sections has a permanent anchor, a `.chapter-body`, and a heading
with `data-title`. For future title effects, target `[data-title] span` in
`css/home.css`. The section supplies `--offset` (from -1 above the viewport through 0
in focus to 1 below it), `--focus` (0 to 1), and the `.active` class.
Add motion inside the existing no-preference media query.

`js/scroll-reveal.js` lets native scrolling finish before settling a partially visible
section. Visitors can scroll freely within taller sections. Reduced motion turns
off snapping, fades, and animation. `js/ocean.js` draws the wave and grain locally.

Homepage images in `assets/previews/` are lightweight WebP copies. When updating
a project or gallery thumbnail, export a new preview with the same aspect ratio
and a longest edge of 960 px for projects or 640 px for galleries. The gallery
image's `data-src` points to the full original for the lightbox.

### Typed section titles

Every `[data-title]` heading, plus the photography roll headings, is typed out
letter by letter at an uneven pace, behind a caret that blinks out at the end.
Each title plays once, when the visitor reaches it: it must be in the upper part
of the window (on the home and project pages, in the active chapter) while the
page is at rest, or, on the artwork and photography pages, scrolling at reading
speed. Sections passed on the way to a link's destination, or before the
browser reaches `#section` in a page address, keep their titles until the
visitor comes back to them.
`js/titles.js` wraps each character in a span; screen readers get one plain copy
of the title. Reduced motion shows titles at once.

### Portrait previews and skill panels

Open `html/portrait-options.html` to compare three alternate frames. Each link
previews the homepage with a temporary `?portrait=tide`, `?portrait=sweep`, or
`?portrait=gyro` parameter. The base URL shows three independent portrait lines.
In `css/portrait.css`, each line has a rotation period, stretch period, and
starting angle. Reduced motion keeps the three outlines stationary.

Each skill in `index.html` has a button linked to a native dialog through
`aria-controls`. Edit its definition list to update the tools and techniques.
The related project link sits below that list.

## Artwork and photography pages

`html/art.html` and `html/photo.html` share the home page's masthead, water and
grain, but have their own motion. The root's `data-gallery` (`art` or `photo`)
selects it:

- Artwork: drifting pigment blooms (`initPigment` in `js/atmosphere.js`). Each
  piece washes in behind a dry-brush edge (`assets/textures/wash.svg`), and its
  title gains a pen underline. Pieces tilt slightly toward the pointer as light
  moves across them. In the opening, pencil construction lines draw before the
  featured painting washes over them.
- Photography: drifting bokeh that racks focus and blurs during fast scrolling
  (`initLight`). Each photograph develops from washed out to full contrast and
  shifts slightly inside its frame as the page scrolls. Autofocus brackets close
  in on hover. In the opening, a viewfinder hunts for focus, locks, and fires.

Both pages open a piece in a full-screen viewer (the loupe in `js/gallery.js`)
with previous and next buttons, arrow keys and swipes. It morphs out of the piece
with a view transition where the browser supports one. Reduced motion shows
everything at once, with no transitions. Without JavaScript, each piece links to
its original file.

To add a piece, copy a `figure.piece` and give the next number. Point the link at
the original in `assets/Artwork/` or `assets/Photography/` and the image at its
preview. Set the image's `width` and `height` to the preview's size: photograph
rows are sized from them, so no frame is cropped. Artwork alternates large and
small pieces in a repeating pattern of four. On the photography page, update the
roll's frame count and the totals in the opening.

Run `python scripts/gallery_previews.py` (requires Pillow) to export
`assets/previews/gallery/`: WebP copies with a longest edge of 1280 px. It prints
each size for the markup.

## Pedestrian bridge page

`html/project-bridge.html` is laid out as a drawing set on blueprint paper, with
its own stylesheet and script instead of the guided drawing. Each `section.sheet`
has a sheet number (`data-sheet`) and title (`data-label`). As the visitor reads,
the fixed title strip in the sheet border shows them, and the masthead link given
by `data-nav` (or the section's id) is marked. The border's zone letters and
numbers follow the pointer, with faint crosshair guides.

- Inline SVG drawings with the class `plot` draw themselves: each shape in their
  `.ink` group plots in turn, then the `.late` group (dimensions, hatching and
  notes) fades in. Shared hatching, net and arrowheads are defined once in the
  hidden SVG at the top of the page. Drawing units are inches.
- Photographs in a `.scan` frame print in cyanotype, then a scan head passes and
  leaves full colour. Cut drawings wipe in left to right. Test results are stamped
  row by row, and `[data-count]` numbers count up.
- `.ghost` images are the CAD drawings printed faintly behind a sheet. Their
  position, width and angle are set inline (`--x`, `--y`, `--w`, `--r`), and they
  drift slightly as the page scrolls.

Images with `data-zoom` open in the shared image preview. The cut drawings set
`data-src` to the original screenshots, which are black on white. Reduced motion,
or no JavaScript, shows every drawing complete.

Run `python scripts/bridge_assets.py` (requires Pillow) to rebuild
`assets/previews/bridge/` from `assets/Engineering/Bridge/`. It converts the CAD
screenshots to white lines on a transparent background and exports the photographs
with a longest edge of 1600 px. It also writes the timeline preview,
`assets/previews/PedestrianBridge.webp`, and prints each size for the markup.

The elevation and Section A–A are drawn from the CAD model's measurements: six
posts and five net panels a side, with the posts inside the edge beams. Run
`python scripts/bridge_wireframes.py` (requires numpy and scipy) to redraw the
wireframe views from `assets/Models/Bridge/Bridge OBJ.obj`, which is kept out of
the repository. It writes the `wire-*.svg` prints used as `.ghost.wire` images,
and `wire-cover.txt`, the paths of the cover's isometric to paste into its
`<g class="ink">`.

## Resume preview

The homepage Résumé widget opens `assets/William_Ma_Resume.pdf` directly in the
browser's standard PDF viewer. The separate resume page fits a full-page PNG preview
into the available viewport, without an embedded PDF scrollbar. Open PDF and
Download PDF link to the original document;
Read text version switches to selectable, reflowing HTML for mobile and assistive
technology. This optional reading view uses normal page scrolling.

When replacing `assets/William_Ma_Resume.pdf`, regenerate
`assets/William_Ma_Resume.png` and update the text between the `resume-text` comments
in `html/resume.html` to match. The preview is a single-page US Letter document.

## Formatting and checks

`.editorconfig` sets UTF-8, LF line endings, and indentation. `.prettierrc.json`
defines formatting for Prettier-compatible editors; `.prettierignore` excludes
assets and the third-party decoder. Use your editor's Format Document command.

Run the dependency-free structural and local-reference check:

```powershell
python scripts/check_site.py
```

This checks HTML tag nesting, duplicate IDs, local files and anchors, CSS imports,
and JavaScript imports. It also checks filename case for deployment to
case-sensitive hosts. It does not fetch external services or render the pages.
After changing interactions, check image previews with the mouse and keyboard,
the resume preview and text toggle, and each project's model load/retry controls in a browser. After
changing layout, check both desktop and mobile widths.

## Swerve 3D preview

The page automatically loads `assets/Models/Swerve_Assembly.web.glb` when opened. Keep `assets/Models/Swerve_Assembly.gltf` as the original CAD
export; the `.gltf.gz` file is not used by the viewer. Interactive model poster images
are stored in `assets/ModelPreviews/`.

The Swerve, FTC, and Electric Vehicle viewers load near the top of their pages.
Robot Tour opens with a guided wireframe and loads the interactive viewer near the
last section or when a visitor requests the popup. Each viewer uses a single built-in poster during loading, with no separate preview
image or overlay. The responsive viewer height stays fixed while loading.
`js/robot-model.js` reports loading status and shows a retry button only if
loading fails. Automatic loading does not move keyboard focus or scroll the page.

The viewer applies `orientation="0deg 90deg 0deg"` to align the CAD export's
negative Z up direction with the viewer's positive Y up direction. Keep this
rotation on the viewer so dragging orbits around the robot's upright axis.

Regenerate the web asset with [gltfpack 1.3](https://meshoptimizer.org/gltf/):

```powershell
gltfpack -i assets/Models/Swerve_Assembly.gltf -o assets/Models/Swerve_Assembly.web.glb -si 0.15 -se 0.001 -sp -mm -cc
```

This merges static geometry by material, simplifies it toward 15% of the original
triangle count with a 0.1% relative simplification error limit, quantizes vertex
data, removes CAD metadata, and applies `EXT_meshopt_compression`. The result is
a display model, so use the original export for precise engineering inspection.
After regenerating, visually check curved surfaces and small parts in the viewer.

| Metric                                       | Original export | Web preview |
| -------------------------------------------- | --------------: | ----------: |
| File size (decimal MB)                       |          142.42 |        5.41 |
| Estimated draw calls                         |          84,927 |          61 |
| Rendered triangles, including repeated parts |       5,851,437 |     912,825 |

Draw calls and triangle counts come from gltfpack's scene report; they are not
browser frame-rate measurements. The viewer uses a low-power GPU preference,
disables automatic camera prompts and tap-to-recenter raycasting, and allows
adaptive resolution down to 25% while moving. It renders on demand and skips
offscreen models through model-viewer's built-in behavior.

`assets/vendor/meshoptimizer/meshopt_decoder.js` is the classic browser decoder
from meshoptimizer v0.22, which supports the `EXT_meshopt_compression` format
emitted by `-cc`. It is served locally with its MIT license. Keep this decoder
configured before model-viewer initializes; it is required to load the GLB.

## FTC 3D preview

The FTC page automatically loads `assets/Models/FTC_Robot3DModel.web.glb` when opened, using the same decoder, loading/retry controls, and
rendering settings as the Swerve preview. The original `assets/Models/FTC_Robot3DModel.gltf`
stays local and is excluded from Git. Only the optimized GLB is needed for hosting.

This export uses positive X as up. The viewer's `orientation="90deg 0deg 0deg"`
aligns it with positive Y so the robot stays upright while orbiting.

The original contains Draco-compressed geometry, which gltfpack 1.3 cannot read
directly. Decode it into temporary files first, then apply the same gltfpack
settings used for Swerve. The Python packages are conversion tools only; the
website still requires no package installation or build step.

```powershell
python -m pip install DracoPy==2.2.0 numpy
python scripts/decode_draco_gltf.py assets/Models/FTC_Robot3DModel.gltf "$env:TEMP/ftc-decoded.gltf"
gltfpack -i "$env:TEMP/ftc-decoded.gltf" -o assets/Models/FTC_Robot3DModel.web.glb -si 0.15 -se 0.001 -sp -mm -cc
```

The converter writes `ftc-decoded.gltf` and `ftc-decoded.bin` together in the
temporary directory and leaves the source untouched. Keep both intermediate
files until gltfpack finishes.

| Metric                                       | Original export | Web preview |
| -------------------------------------------- | --------------: | ----------: |
| File size (decimal MB)                        |          496.32 |       36.43 |
| Estimated draw calls                         |         219,587 |          48 |
| Rendered triangles, including repeated parts |      62,925,648 |   9,444,595 |

This reduces file size by 92.7%. Counts are from the scene data and gltfpack's
report, not browser frame-rate measurements. As with Swerve, the simplified GLB
is for display; retain the original export for engineering inspection.

## Project walkthroughs

Every page in `html/project-*.html` follows the same layout: the opening
sections (`.step`) share one sticky drawing, followed by ordinary chapters. Pages
use the shared navigation, depth, focus and snap logic in `js/chapters.js` and
`js/scroll-reveal.js`. Project links open in the same tab.

Each page's `js/tours/<project>.js` lists one shot per `.step`, in order. On the
FTC, Swerve, Robot Tour and Electric Vehicle pages a shot gives the azimuth and
elevation in radians, a zoom, a center in millimeters, and `focus`, the part
groups to highlight. Shot 0 is the slowly rotating overview. `js/tour.js` blends
between shots as the page scrolls, and `js/tour-renderer.js` draws the faces and
crease edges in WebGL 2. The depth test separates solid visible lines from dotted
hidden lines. The separate full GLB viewer keeps its camera when expanded into a
modal dialog.

| Project          | Highlighted groups                                    |
| ---------------- | ----------------------------------------------------- |
| Robot Tour       | 1 drivetrain, 2 frame, 3 Raspberry Pi                 |
| Swerve           | 1 featured module, 2 other modules, 3 arm, 4 controllers |
| Electric Vehicle | 1 rear drive, 2 steering, 3 Arduino, 4 odometry pod   |
| FTC              | 1 drivetrain, 2 intake, 3 sorter and pusher, 4 turret |

To rebuild the drawings from the local Onshape exports, install NumPy (and
DracoPy for the Draco-compressed FTC export) and run
`python scripts/tour_geometry.py`, or name projects, for example
`python scripts/tour_geometry.py swerve ev`. It writes
`assets/Models/tour/<project>.bin`; serve these as ordinary binary files, and the
renderer decompresses their gzip payload. Groups are assigned by node name and
position (Robot Tour by mesh number); check them after re-exporting the CAD, and
keep the shot centers in `js/tours/` in step with the group centers the script
prints. The FTC export takes several minutes. Matching stills,
`assets/previews/<project>-0.webp` onward, provide the fallback when WebGL 2 or
browser decompression is unavailable; capture them from the page canvas after
changing a shot.

Lever and JarvisSort have no 3D export yet. Their drawing is a crease sketch of
the CAD render with the shaded render showing through a spotlight, made by
`python scripts/tour_stills.py` (requires Pillow). Their shots give the spot as
`[x, y, radius]` in percent of the image, plus a zoom. To give them highlighted
3D parts, add the glTF export to `assets/Models/`, a project to
`scripts/tour_geometry.py`, and a canvas and shots like the other pages.

## Robot Tour and Electric Vehicle 3D previews

These pages use the same automatic loading, retry controls, local meshopt decoder, and
rendering settings as the FTC and Swerve previews. The original `.gltf` exports
remain local and are excluded from Git; host the optimized `.web.glb` assets.
Both exports already use positive Y as up, so no orientation correction is needed.
The Electric Vehicle preview starts at a diagonal camera angle to show its length.

Regenerate with the same gltfpack 1.3 settings:

```powershell
gltfpack -i assets/Models/Robot_Tour_Model.gltf -o assets/Models/Robot_Tour_Model.web.glb -si 0.15 -se 0.001 -sp -mm -cc
gltfpack -i assets/Models/EV_3D_Model.gltf -o assets/Models/EV_3D_Model.web.glb -si 0.15 -se 0.001 -sp -mm -cc
```

| Metric                                       | Robot Tour original | Robot Tour preview | EV original | EV preview |
| -------------------------------------------- | ------------------: | -----------------: | ----------: | ---------: |
| File size (decimal MB)                       |               68.84 |               1.36 |      112.18 |       1.92 |
| Estimated draw calls                         |              23,702 |                 29 |      19,000 |         33 |
| Rendered triangles, including repeated parts |           1,465,343 |            236,803 |   2,777,990 |    418,302 |

File sizes drop by 98.0% for Robot Tour and 98.3% for Electric Vehicle.
Counts come from gltfpack's scene report, not browser frame-rate measurements.
These are simplified display models; retain the original exports for precise
engineering inspection.
