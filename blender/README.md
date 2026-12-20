# Blender assets (ChamJam - Radaa Al-Zalam)

Every 3D element of the game is rebuilt in Blender 4.2 by a Python script typed
live into Blender's text editor, step by step, with a screen recording of the
whole process as proof that no asset is AI-generated.

- `<gov>/NN_name.py`  – the exact script typed in the video (steps split by `#---STEP`)
- `<gov>/NN_name.blend` – the Blender scene saved at the end of the video
- `<gov>/NN_name.glb` – game-ready export (procedural materials baked to JPEG textures)

Videos (MP4) are kept in the project files: `blender-video/<gov>/NN_name.mp4`.
Coordinates: Blender Z-up is converted to glTF Y-up by the exporter, so the
GLB loads in three.js with the same axes the game uses.
