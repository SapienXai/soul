# Lira V8.1 · Eye contact

The camera path uses the face detector, face landmark and blendshape TFLite files from [Google MediaPipe Face Landmarker, float16 v1](https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task). The input index ordering in the tracker follows [face_blendshapes_graph.cc](https://github.com/google-ai-edge/mediapipe/blob/master/mediapipe/tasks/cc/vision/face_landmarker/face_blendshapes_graph.cc), copyright 2023 The MediaPipe Authors. The TensorFlow Lite JS and WebAssembly runtime files are distributed unmodified from [@tensorflow/tfjs-tflite 0.0.1-alpha.10](https://www.npmjs.com/package/@tensorflow/tfjs-tflite/v/0.0.1-alpha.10), The TensorFlow Authors. See [Apache License 2.0](dist/v8/models/LICENSE.txt).

Only the supported runtime variant loads after camera approval. A single local worker handles detection and expression measurements. Closing the camera terminates that worker and stops the video track. No identity matching, uploads, saved frames or external model requests.

# Lira V6.4 · Portrait and Morph

Both characters use the same facial registration in Portrait and Morph. One local timeline keeps character selection, speech and expression continuous between views. The original V5.3 comparison is a historical Lira-only plate. The Flow tab has been retired.

Morph uses two traveling depth waves and a peripheral current. Scatter keeps a dense core of particles around the eyes and lips. The entrance and sleep animations retain independent envelopes. The software renderer uses a simplified version of the field. Character selection is stored locally on the device.

# Lira V6.3 · Continuous Morph

The two faces share a registered surface. A spatially timed transition moves their features and changes their light and material while keeping the same particles. Scatter is independent of character selection.

The built-in English greeting and speech sample were synthesized offline using Carnegie Mellon University’s Flite CMU US SLT voice. The timing data in dist/speech.js is derived from the segment durations of those recordings. The welcome can also use a local English system voice. No voice model is downloaded or API key required.

# Lira V6.2 · Morph

The WebGL 2 renderer uses the same two authored characters, recordings and performance sources as V5.4. A procedural controller maps the performance onto 52 local movement channels. The frontal 3D surface has a rotating mandible, independent lid and gaze controls and additional cheek and mouth deformation. It supports limited head rotations.

The animation runs on the device. Particle positions, eye and lip detail sampling, depth-dependent optical effects and spring motion run in shaders. Half-float framebuffer support enables a persistent velocity field. Devices without that support use analytic motion. A reduced Canvas 2D version handles devices without WebGL 2. The optional performance panel measures animation-loop timing locally. It does not measure GPU execution time or collect telemetry.

# Lira V5.4 · Morph

Lira and Nova are fictional AI-generated portraits created for this project. The updated portrait uses a relief mesh with separate eyelids, an analytic eye model and procedural oral surfaces. The V5.3 portrait is available from the comparison menu.

Morph samples the live facial surface into color, depth and projected anchor maps. A stable sequence of WebGL 2 point sprites follows that geometry, with a reversible dispersion field and a shared expression clock across characters. The CPU fallback samples the projected portrait at reduced resolution. This is a frontal rig for the two authored faces. No video or remote rendering service is required.

# Lira V5.3

Portrait acting, touch responses, breathing and spring-damped hair motion are computed locally. The six-expression controls from V5.2 also work with the software renderer. The greeting can use local speech synthesis with word boundary tracking. The listening interlude uses sound levels and pauses only. It neither records nor transcribes audio.

# Lira V5.1

The portrait retains the original artwork, recordings and gesture sources. The new attention controller, anatomical motion, eye shading, dental and tongue surfaces, and 180 light filaments are procedural. Head and gaze respond to touch. The portrait does not use the camera.

# Lira V5

Lira's portrait uses the original AI-generated character designed for this project. The control loops and facial relief are fitted specifically to the 941 × 1672 artwork. The eye, jaw, mouth, lighting, and particle rendering run locally with WebGL 2. Speech and song use the performance sources credited below. The microphone drives live approximate lip movement without recording or playing the input back.

# Lira V4.9

The gesture data in dist/phrases.js is adapted from [Andreas singing in Northern Frisian](https://commons.wikimedia.org/wiki/File:Andreas_singing_in_Northern_Frisian.webm) by Wikitongues Inc. The original recording and adapted gesture data are licensed under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). MediaPipe Face Landmarker was used offline to extract rotations and expression weights from 1,200 samples. These channels were smoothed, centered, scaled, resampled and quantized. No source imagery or audio from that recording is included.

For local files, Lira estimates vocal activity, musical dynamics and mouth poses on the device. The demo's hand-timed score is used exclusively for demo playback.

## Lira V4.8

“Eternal Light” by Soundwave Sphere, Free Music Archive. Licensed under [Creative Commons Attribution 4.0 International](https://creativecommons.org/licenses/by/4.0/).
[Original recording](https://freemusicarchive.org/music/soundwave-sphere/single/eternal-lightmp3/)

The 30-second Lira edit uses 94.88–124.88 seconds of the recording. Changes include stem separation, vocal balance, a short reverb tail, fades, gain adjustment and MP3 encoding. The original vocal performance is used. No vocal synthesis or artist endorsement is implied.

A 50 Hz score stores separate dynamics for the vocal, low frequencies and upper instruments. The mouth score uses manually adjusted sound boundaries from this excerpt and the same articulation controls as speech. Larger movements follow phrases and the rhythm, with smaller captured facial gestures blended in. The audio output clock drives all cues. Uploaded files still use the general audio mode.

## Motion

Motion in Lira V4.7 is adapted from "WIKITONGUES: Ela speaking Turkish" by Wikitongues.
https://commons.wikimedia.org/wiki/File:WIKITONGUES-_Ela_speaking_Turkish.webm
Licensed under Creative Commons Attribution 3.0 Unported (CC BY 3.0).
https://creativecommons.org/licenses/by/3.0/
MediaPipe Face Landmarker was run offline. Expression curves were filtered, normalized, selected, retimed and mapped to the existing Lira character. No source video, audio, facial geometry or textures are included. The speaker in this source does not voice Lira.

The built-in demo uses the fitted mouth and upper-face curves. Audio files retain spectrum-based articulation with optional upper-face gestures. The switch in settings restores the procedural animation.

V4.6 uses the original recording and timing data. Each lip, jaw and tongue control blends overlapping sound intervals. The player aligns these movements to the audio output clock when the browser provides a timestamp. Eye movements and facial gestures are procedural. Audio file playback uses approximate articulation based on spectral features.

V4.4 adds directional scattering through the projected density field, depth-dependent blur, shared eddies, and a radial speech history. The highest WebGL setting targets 60 frames per second. Resolution, particle count and light scattering adjust to frame times. The software renderer targets 30 frames per second with simplified lighting.

V4.5 adds overlapping gestures for attention, curiosity, thought and recognition. No semantic or biometric analysis is performed.

The eyes, cheeks, eyebrows and head respond to relative voice pitch, intensity and pauses. These reactions are procedural and do not infer emotions. When the face recedes its points follow the same curves as the surrounding particles.

The animation uses a procedural field of particles moving on 19 continuously deforming currents. Voice amplitude, timing, frequency content and touch drive the flow. WebGL 2 provides additive splats and multiscale light diffusion. A lower-density Canvas implementation covers browsers without WebGL 2. The animated relief shares the same lighting and the same interaction field as the currents.

The 3D point cloud in dist/relief.bin is derived from the MakeHuman CC0 base mesh and adult female morph. The surface was subdivided, sculpted and resampled along curved contours with procedurally modeled corneal highlights, eyelids, iris fibers and lips.

- https://github.com/makehumancommunity/makehuman/blob/master/makehuman/data/3dobjs/base.obj
- https://github.com/makehumancommunity/makehuman/blob/master/makehuman/data/targets/macrodetails/caucasian-female-young.target

The retired Turkish demo was synthesized with Piper and the Turkish İlkiz voice by ilkeraktuna (MIT), normalized and encoded as MP3. The phoneme timeline comes from the duration tensor of the same inference, converted to sample positions. The live visualizer uses a separate small classifier trained on synthetic Turkish utterances, with spectral balance and loudness to estimate mouth shapes. It does not transcribe or retain audio. The live estimate is approximate and no speech synthesis model runs in the browser.

- https://huggingface.co/ilkeraktuna/piper-tts-tr-ilkiz-medium
