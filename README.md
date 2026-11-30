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
| Buttons and shared image wrappers                      | `css/components.css`                                    |
| Site header, navigation, and page wrapper               | `css/layout.css`                                        |
| Home page layout                                        | `css/home.css`                                          |
| Shared project layouts and image galleries              | `css/projects.css`                                      |
| Swerve layout and diagrams                              | `css/swerve.css`                                        |
| FTC layout and text rows                                | `css/ftc.css`                                           |
| Electric Vehicle layout and text rows                   | `css/ev.css`                                            |
| Resume and image preview dialog styles                  | `css/resume.css`, `css/lightbox.css`                    |
| Clock, scroll reveal, and image previews                | Corresponding files in `js/`                            |
| Robot viewer setup and loading                         | `js/robot-viewer-config.js`, `js/robot-model.js`, `js/ftc-model.js`, `js/swerve-model.js`, `js/robot-tour-model.js`, `js/ev-model.js` |

`styles.css` imports the stylesheets in cascade order and loads the font once.
Responsive rules live with their component or page styles. Keep new styles in the
appropriate file and use named classes instead of inline styles.

`script.js` initializes shared behaviors. Each initializer returns immediately on
pages without that feature. The FTC, Swerve, Robot Tour, and Electric Vehicle pages
load their viewer scripts separately; the configuration script must run before the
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

## Resume preview

The resume page fits a full-page PNG preview into the available viewport, without an
embedded PDF scrollbar. Open PDF and Download PDF link to the original document;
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

All four viewers load automatically using `src` and `loading="eager"`. Each
viewer appears near the top of its project page, below the introduction and before
the project photos and specifications. Each page gives the introduction, interactive
CAD, and prototype photo or design overview separate sections with headings and
dividers. Each viewer uses a single built-in poster during loading, with no separate preview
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
