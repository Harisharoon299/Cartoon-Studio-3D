# Cartoon Studio 3D

A complete mobile 3D cartoon animation studio for Android. Create characters, add voices, animate movements, sync lips automatically, build 3D scenes, and export cartoon videos — all on the phone.

The app uses a local **Three.js (r128)** 3D engine inside an Android **WebView**, with a small Java bridge for Android features (Gallery saving, sharing, file picker and microphone permission). Everything runs offline on the device.

---

## Download and install

- **Direct APK download:** [CartoonStudio3D.apk](https://github.com/Harisharoon299/Cartoon-Studio-3D/raw/main/dist/CartoonStudio3D.apk)
- Release page: [github.com/Harisharoon299/Cartoon-Studio-3D/releases/tag/v1.0.0](https://github.com/Harisharoon299/Cartoon-Studio-3D/releases/tag/v1.0.0)
- All releases: [github.com/Harisharoon299/Cartoon-Studio-3D/releases](https://github.com/Harisharoon299/Cartoon-Studio-3D/releases)
- Repository: [github.com/Harisharoon299/Cartoon-Studio-3D](https://github.com/Harisharoon299/Cartoon-Studio-3D)
- APK also in this repo: `dist/CartoonStudio3D.apk` (build output: `build/CartoonStudio3D.apk`)
- Source archive: `dist/CartoonStudio3D-source.zip`
- Android 10+ (minSdk 29), targetSdk 34
- Package: `com.cartoon.studio`
- App name: **Cartoon Studio 3D**

Download the APK on the phone and open it. Allow "Install unknown apps" if Android asks. The app asks for microphone permission only when you record a voice.

---

## Features

### Home
- Professional 3D studio home screen.
- Create New Project, My Projects, Recent Projects, Character Library, Background Library and Animation Templates.
- Saved projects and characters persist in IndexedDB. Recent projects show scene count, duration and date.

### 3D Character Creator
- Male, female, boy, girl and fantasy/alien characters.
- Face controls: head size, eye size, nose size, mouth size, eye color.
- Hair styles: short, long, bun, bald, spiky, ponytail, plus hair color.
- Outfits: T-shirt, hoodie, dress, suit; shirt, pants, shoes and skin colors.
- Accessories: glasses, cap, headphones, crown, beard, mustache.
- Add multiple characters per scene, duplicate or delete them.
- Upload a character picture (PNG with a clear background works best, JPG also works) with the "Upload character photo / PNG" button. The picture becomes a movable, talking character on the stage; use "Image size" to fit it.
- Import custom 3D character models (`.glb` / single-file `.gltf`). The imported model replaces the built-in body and plays its first animation clip if it has one.
- Save characters to My Library and add them to any project.
- A short "3 easy steps" guide is shown at the top of the Cast panel to make the first video simple to start.

### Voice and Audio Studio
- Record voice directly with the phone microphone (Web Audio + MediaRecorder).
- Upload voice files (MP3 / WAV / M4A and other formats the device can decode).
- Background music upload with volume control.
- Built-in sound effects (pop, ding, whoosh, boom, boing, clap, sparkle, drum) and custom SFX upload, each placed at a chosen time.
- Multiple character voices: every character has its own voice track, start time and volume.

### Automatic AI Lip Sync
- Mouth movement follows the real voice volume envelope. Works with Urdu, English, Hindi and any other language because it is audio-driven, not text-driven.
- Extra talking gestures, head movement and eyebrow motion while speaking.
- Lip sync uses a live audio analyser during playback and a pre-computed envelope while scrubbing.
- "Auto lip sync + fit voice timing" analyses all voices and extends scene duration when a voice needs more time.

### Character Movement
- 14 animations: idle, stand, walk, run, sit, dance, talk, laugh, cry, wave, nod, jump, point, clap.
- Click an animation to key it at the current timeline time.
- Drag a character directly in the 3D view to move it at the current time (creates/updates a keyframe).
- Full keyframe editor: position, rotation, animation, add/update/delete keys, clear keys.
- Walk/Run automatically face the movement direction.
- "Suggest movement" adds a ready-made movement sequence or a wave to dialogue scenes.

### 3D Background Studio
- 13 procedural 3D backgrounds: Home, Bedroom, School, Classroom, Office, Village, City, Park, Jungle, Road, Beach, Restaurant and Night Market.
- Import your own background image.
- Import a 3D background model (single-file `.glb` / `.gltf`).
- Realistic lighting: ACES filmic tone mapping, sRGB color, soft shadows, gradient sky, distance fog, and four lighting setups (Day, Sunset, Night, Studio) with key, fill and rim lights.
- Weather: Clear, Rain, Snow.

### Camera and Scene Editor
- 360° orbit camera: drag in the 3D view, pinch to zoom, two-finger pan.
- Close-up, Wide and Reset camera presets.
- Camera sliders: yaw, pitch, zoom, target height.
- Camera keyframes can be added at any time; they override the manual camera during playback.
- Multiple scenes, scene copy/paste, add/delete scene.
- Scene transitions: Cut, Fade, White flash.
- Scene duration up to 180 seconds.

### Timeline
- Scene chips, key markers (character keys, camera keys, voice starts, SFX), draggable time slider.
- Voice start timing and SFX timing per scene.
- Preview single scene or preview all scenes before export.

### AI Tools (on-device, free)
- **Text to cartoon scenes**: write a script using `Name: dialogue` lines and `Scene: title` or `---` separators. The app detects speakers, creates characters, assigns dialogue bubbles, talk animations, scene backgrounds and timing.
- **Character from text prompt**: for example `girl with red dress, long hair and glasses`, `old man with beard and blue shirt`, `green alien with crown`.
- **Background from text**: for example `rainy beach at sunset`, `night market in the city`, `quiet village at evening`.
- **Suggest character movements**.
- **Auto lip sync** for all voice tracks.

### Export Video
- Records the real 3D animation with voices, music and sound effects in real time.
- Formats: 16:9 YouTube, 9:16 Shorts / TikTok / Reels, 1:1 Square.
- Quality: 720p, 1080p, 4K (4K is enabled only when the device GPU supports it).
- MP4 is attempted first. If the WebView cannot encode MP4, the app automatically falls back to WebM.
- On Android, videos are saved to **Gallery → Movies / CartoonStudio** through MediaStore. No storage permission is needed on Android 10+.
- Share button opens the Android share sheet for the last exported video.
- In a desktop browser, export downloads the file instead.

### Mobile Design
- Landscape and portrait friendly, large touch targets, bottom-scrollable panels.
- English and Urdu UI with RTL layout.
- Dark and light themes.
- Safe-area padding for notched phones.
- Automatic save of projects, characters, voices, music and imported models in IndexedDB.

---

## AI and paid APIs

All AI features in this build run **on the device** and are free:

- Script parsing and dialogue detection.
- Character generation from keywords.
- Background selection from keywords.
- Movement suggestions.
- Audio-driven lip sync in any language.

No backend server and no API key are required. There is no paid API connected in this offline build.

Features that would need a paid third-party API if added later:

- Photoreal or generative image models that create brand-new background pictures.
- Realistic neural text-to-speech voices.
- Generative text-to-video models.

The app clearly shows this note in the AI panel.

---

## Technical architecture

| Part | Files |
| --- | --- |
| Android shell | `app/src/main/java/com/cartoon/studio/MainActivity.java` |
| Manifest / resources | `app/src/main/AndroidManifest.xml`, `app/src/main/res/` |
| 3D engine + audio + export | `app/src/main/assets/engine.js` |
| App logic, projects, AI helpers, UI | `app/src/main/assets/app.js` |
| UI layout and styles | `app/src/main/assets/index.html`, `style.css` |
| Local libraries | `app/src/main/assets/three.min.js` (Three.js r128), `GLTFLoader.js` |
| Icons | `app/src/main/res/mipmap-*/ic_launcher.png` |
| Build script | `build_apk.sh` |

### Android WebView setup
- Assets are served from the secure local origin `https://appassets.androidplatform.net/assets/...` through `shouldInterceptRequest`. This gives a secure context so microphone recording (`getUserMedia`) works without a server.
- `WebChromeClient` handles file chooser and microphone permission requests.
- Java bridge (`window.Android`) provides:
  - `begin(name, mime)` / `chunk(base64)` / `end()`: writes the exported video to MediaStore in `Movies/CartoonStudio`.
  - `shareLast()`: opens the Android share sheet for the last video.
- `MainActivity` handles the Android back button: closes modals, returns from the studio to Home, then exits.

### 3D and performance
- Procedural low-poly characters made from primitives; no external character assets needed.
- Shared animation poses driven by keyframes.
- Geometry and material disposal when rebuilding characters or scenes.
- Capped device pixel ratio, no real-time shadows, simple materials, small texture set, pooled/limited particle count for rain and snow.
- Export re-renders `cast` and `world` at scene boundaries and uses `canvas.captureStream(30)` + `MediaRecorder` with an audio track from `MediaStreamAudioDestinationNode`.

### Data model
A project contains scenes. Each scene has background, duration, lighting, weather, camera, camera keys, sound effects and characters. Each character has appearance, keys (time, x, z, animation, optional rotation and optional dialogue text) and one voice track. Music is project-wide.

---

## Build from source

Requirements:

- Linux with bash, `zip`
- JDK 17
- Android SDK with `platforms;android-34` and `build-tools;34.0.0`
- Internet access only for the first toolchain download (the app itself works offline)

Run:

```bash
export JAVA_HOME=/path/to/jdk-17
export ANDROID_HOME=/path/to/android-sdk
./build_apk.sh
```

The script uses `aapt2`, `javac`, `d8`, `zipalign` and `apksigner` directly (no Gradle download needed). It:

1. Compiles resources with `aapt2 compile`.
2. Links resources and the asset folder with `aapt2 link`.
3. Compiles `MainActivity.java` and `R.java`.
4. Converts classes to DEX with `d8`.
5. Packages and zip-aligns the APK.
6. Creates a debug keystore (`android/debug.keystore`) if missing and signs the APK.
7. Verifies the signature and prints badging info.

Output: `build/CartoonStudio3D.apk` and `dist/CartoonStudio3D.apk`.

### GitHub Actions (automatic APK build)

`.github/workflows/build-apk.yml` builds the APK on GitHub on every push.

- Every run uploads the APK and source zip as workflow artifacts.
- A commit with `[release]` in its message, or a `v*` tag, also publishes a GitHub Release with the APK installer attached.
- The workflow installs JDK 17, Android SDK platform 34, build-tools 34.0.0, then runs `build_apk.sh`.

> The included keystore is a debug key for testing. For Play Store publishing, create your own release keystore and sign with it.

---

## Tested in this build

Verified in the chat workspace:

- Web app loads in Chromium with no JavaScript runtime errors.
- Home renders 13 backgrounds, 6 templates and 12 preset characters.
- Create project, templates, character generation from prompt, animation keying, background change, camera presets, orbit drag and character drag work.
- Script-to-scenes creates the expected scenes, characters, backgrounds and dialogue keys.
- Voice upload decodes audio, builds the lip-sync envelope, plays, and shows a live analyser.
- Video export produces a real `video/mp4` blob (H.264 with Opus audio in the Chromium test browser) with a 9:16 canvas.
- Urdu/English toggle keeps all form controls intact; dark/light theme toggles.
- `.gltf` model import replaces the character body and loads through GLTFLoader.
- APK builds, is zip-aligned, and verifies with `apksigner` (APK Signature Scheme v3; Android 9+).
- APK badging confirms package `com.cartoon.studio`, label `Cartoon Studio 3D`, minSdk 29, targetSdk 34 and launchable `MainActivity`.
- APK contains `classes.dex`, `AndroidManifest.xml`, icon resources and all assets (`index.html`, `style.css`, `app.js`, `engine.js`, `three.min.js`, `GLTFLoader.js`).

Not verified here (no Android emulator or physical device in the cloud VM):

- Installing and launching the APK on a real phone.
- Microphone recording through Android WebView on a real device.
- Gallery save and share sheet on a real device.
- On-device MP4 vs WebM fallback and 4K export performance.
- Exact frame rate on low-end Android devices.

These use standard Android/WebView APIs and should be checked on the target phone.
