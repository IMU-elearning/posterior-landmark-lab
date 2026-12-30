# Posterior Landmark Lab

A browser lab where students find and explain four landmarks on the back, using their own hand, a mouse, touch, a keyboard or a VR headset with hand tracking.

Educational anatomy and clinical reasoning simulation. Not a diagnostic or treatment tool. The content needs review by qualified anatomy and chiropractic staff before teaching use.

- No build step and no outside requests: it is a plain static website. Upload this folder to any HTTPS host.
- `js/content.js` holds all lesson text, questions and references.
- `js/app.js` runs the lesson, `js/hand.js` and `js/gestures.js` read the hand, `js/scene.js` draws the body, `js/demos.js` holds the four demonstrations.
- `js/vr.js` is the VR mode (WebXR), `js/card.js` redraws the lesson onto floating cards, and `js/surface.js` finds where a finger meets the skin. **Enter VR** appears only when a headset is available.
- It cannot be opened by double-clicking `index.html`. Use a web server on localhost, or an HTTPS address.
- Add `?unlock` to the address to open every stage, or `?debug` to see speed and gesture readings.

Credits and licences: `THIRD_PARTY_NOTICES.md`
