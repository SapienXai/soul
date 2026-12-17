<p align="center">
  <img src="media/soul.png" width="100%" alt="Soul — Digital Living Beings">
</p>

<h2 align="center">A face you can play like an instrument.</h2>

<p align="center">
  Sing a note. Tilt your head. Rest a finger on a cheek.<br>
  Watch Lira and Nova answer in glances, expressions and waves of light.
</p>

<p align="center">
  <img src="media/lira.jpg" width="30%" alt="Lira in Portrait, framed by blue and violet light">
  <img src="media/morph.webp" width="30%" alt="Animated loop of Lira becoming Nova and returning to Lira">
  <img src="media/nova.jpg" width="30%" alt="Nova in Portrait, framed by amber and turquoise light">
</p>

<p align="center"><strong>Lira &nbsp; · &nbsp; One continuous transformation &nbsp; · &nbsp; Nova</strong></p>

<p align="center">
  <a href="#first-minute">Your first minute</a> &nbsp; / &nbsp;
  <a href="#music">Music</a> &nbsp; / &nbsp;
  <a href="#privacy">Privacy</a> &nbsp; / &nbsp;
  <a href="#run">Run Soul</a>
</p>

## Watch the eyes

Tap **Morph face** and follow one eye all the way across the change. The cheekbones shift, the light turns from violet to amber, and the same particles settle into a new expression. The whole passage takes 3.8 seconds.

<p align="center">
  <img src="media/lira-light.jpg" width="19%" alt="Lira in violet particles">
  <img src="media/first-wave.jpg" width="19%" alt="A wave lifts particles from the left side of Lira’s face">
  <img src="media/crossing.jpg" width="19%" alt="Halfway between Lira and Nova">
  <img src="media/second-wave.jpg" width="19%" alt="Warm light moves across Nova’s eyes">
  <img src="media/nova-light.jpg" width="19%" alt="The particles settle into Nova">
</p>

<a id="first-minute"></a>
## Your first minute with Soul

1. **Meet Lira.** Start in **Portrait**. Drag slowly across the screen to turn her head. Hold a cheek for a moment and lift your finger to catch a smile.
2. **Make eye contact.** Tap the eye, choose **Enable camera** and move gently from side to side. Watch the eyes lead and the head follow. Step away for a few seconds, then come back.
3. **Let the face drift.** Switch to **Morph** and tap **Scatter**. The edges break into currents while the eyes and lips hold their shape. Tap **Gather** to draw the particles back.
4. **Find Nova.** Tap **Morph face**, then switch back to **Portrait**. Nova stays with you.

<p align="center">
  <img src="media/release.jpg" width="30%" alt="A soft current passing across Lira’s cheek">
  <img src="media/scatter.jpg" width="30%" alt="Bands of light drift across Lira in Scatter">
  <img src="media/gold.jpg" width="30%" alt="Nova behind flowing amber and cyan particles">
</p>

> **Try this in full screen.** In Settings, turn on **Tilt parallax**. Hold your phone still for a moment, then tip it gently. Look at the distance between the nose and the strands of light behind the face.

<a id="music"></a>
## Give them a song

<p align="center">
  <img src="media/singing.jpg" width="33%" alt="Lira performing the built-in song in Morph">
  <img src="media/solo.jpg" width="33%" alt="Nova performing the same song in Portrait">
</p>

**Start with the built-in performance.** Choose **Song** and press play. In *Eternal Light* by Soundwave Sphere, the vocal shapes the mouth while the instruments move the surrounding light. Switch faces mid-phrase and the music keeps playing.

**Bring your own track.** Choose **Load song** and pick an audio file on your device. Soul estimates mouth shapes and timing from the sound. Try a clear solo vocal first. Dense mixes and instrumental passages can make the lip movement less precise.

**Use your voice.** Enable the microphone and try a whisper, a sustained vowel and a quick laugh. Soul animates the face from the sound of your voice. It does not transcribe your words or generate conversational replies.

<a id="privacy"></a>
## Your camera is optional

Touch, portraits, particle transformations and music work with the camera off. If you enable eye contact, Soul processes the front camera on your device. It does not upload or record the footage or identify you. Tap the eye again to stop tracking.

The first camera session downloads the tracking models and runtime. Your microphone and selected audio files are processed locally, too.

<a id="run"></a>
## Run Soul

The application runs in a browser. No account, paid API key or build step is required.

```sh
git clone https://github.com/SapienXai/soul.git
cd soul
python3 -m http.server 8080 --directory dist
```

Open [Portrait](http://localhost:8080/?mode=portrait) or [Morph](http://localhost:8080/?mode=morph) on the same computer. For a phone, serve the contents of `dist/` on an HTTPS static host and open the secure address in your mobile browser. Camera, microphone and tilt support depend on browser permissions and hardware.

<details>
<summary><strong>Inside V8.7</strong> · Rendering, motion comparison and tests</summary>

Soul uses a shared facial surface for both characters. WebGL 2 animates the particles, with a lighter Canvas 2D path for devices without WebGL 2. The runtime adjusts detail to the device. During a transformation it holds the particle count steady and eases camera influence down, then brings the gaze back to you.

Open [Compare particles](http://localhost:8080/?mode=morph&compare=1) locally or use **Settings → Compare particles**. A uses V8.6 motion. B uses the V7.8 particle flow with the newer facial expressions. Select a version between takes and tap **Morph face**. Turn on **Show performance** to check frame timing on your own device.

Run the tests with Node.js 24. The additional portrait inference check uses ImageMagick.

```sh
for test in tests/*.mjs; do node "$test" || exit 1; done
node tests/v81.mjs --portraits
```

The gallery and animation were rendered with the V8.7 graphics code at a mobile aspect ratio, with controls hidden. Actual frame rate and detail vary by device.

</details>

[Music, artwork, motion and model credits](CREDITS.md) · [Third-party runtime license](dist/v8/models/LICENSE.txt)
